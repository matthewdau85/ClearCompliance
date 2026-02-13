# System Invariants

| Field | Value |
|---|---|
| **Document ID** | ARCH-INV-001 |
| **Version** | 1.10.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal / Regulator-Accessible |
| **Owner** | Platform Engineering |
| **Review Cycle** | Quarterly or on invariant change |

---

## 1. Purpose

This document enumerates every system invariant enforced by the ClearCompliance Automated PAYGW & GST Management System (APGMS). An invariant is a property that must hold true at all times during system operation. Violation of any invariant constitutes a platform defect and triggers an incident response.

Each invariant is documented with five attributes:

| Attribute | Description |
|---|---|
| **What** | The property that must hold |
| **Why** | The business or regulatory reason |
| **Where** | Source file(s) that enforce it |
| **Enforcement Mechanism** | How the invariant is enforced at runtime |
| **Violation Behaviour** | What happens when a violation is attempted |

---

## 2. Invariant Catalogue

### INV-001: Ledger Immutability

| Attribute | Detail |
|---|---|
| **What** | `LedgerEntry` and `AuditLog` models are append-only. No record may be updated, deleted, or upserted after creation. |
| **Why** | Financial ledgers must be tamper-proof to satisfy ATO audit requirements under Taxation Administration Act 1953 (TAA), Division 382. Any modification to posted entries would undermine the integrity of tax obligation calculations, BAS returns, and evidence packs. Corrections are expressed exclusively through REVERSAL entries that create a new, auditable record. |
| **Where** | `apps/api-gateway/src/plugins/prisma.ts` (lines 17-39) |
| **Enforcement Mechanism** | Prisma middleware intercepts all database operations before they reach PostgreSQL. The middleware maintains an `IMMUTABLE_MODELS` array containing `['LedgerEntry', 'AuditLog']`. For any operation matching `update`, `updateMany`, `delete`, `deleteMany`, or `upsert` on these models, the middleware throws before the query is sent to the database. This is the first middleware in the Prisma middleware stack, executing before soft-delete and tenant isolation middleware. |
| **Violation Behaviour** | Throws `Error` with message: `"Immutability violation: {action} is not allowed on {Model}. {Model} records are append-only."` The HTTP error handler translates this to a `500 Internal Server Error` response. The operation is never forwarded to PostgreSQL. |

**Correction Procedure:**

To correct a ledger entry, the system creates a new `LedgerEntry` with `entryType: 'REVERSAL'` that has the inverse `amountCents` value. The original entry remains unchanged. Both entries are linked through `metadata` JSON containing the original entry ID.

```
Original:  { id: "abc", amountCents:  50000, entryType: "PAYGW_WITHHELD" }
Reversal:  { id: "def", amountCents: -50000, entryType: "REVERSAL", metadata: { reversesEntryId: "abc" } }
```

---

### INV-002: Tenant Isolation

| Attribute | Detail |
|---|---|
| **What** | Every query on a tenant-scoped model is automatically filtered by `organisationId`. Cross-tenant reads and writes are rejected. Queries without a tenant context on tenant-scoped models are rejected (default-deny). |
| **Why** | ClearCompliance is a multi-tenant SaaS platform. The Australian Privacy Act 1988, the ATO's Digital Service Provider (DSP) Operational Security Framework, and contractual SLAs require strict data isolation between organisations. A single cross-tenant data leak would constitute a notifiable data breach under the Notifiable Data Breaches (NDB) scheme. |
| **Where** | `apps/api-gateway/src/middleware/tenantIsolation.ts` (all 229 lines) |
| **Enforcement Mechanism** | The middleware operates at three levels: |

**Level 1 -- Context Establishment:**
Node.js `AsyncLocalStorage` maintains a request-scoped `organisationId` via `setTenantContext()`. This is set by the auth middleware after JWT verification or header-based auth. `AsyncLocalStorage` guarantees that concurrent requests on the same Node.js thread cannot contaminate each other's tenant context.

**Level 2 -- Query Injection:**
The Prisma middleware intercepts all database operations. For the 21 tenant-scoped models listed below, the middleware automatically injects `organisationId` into query `where` clauses (reads) and `data` payloads (creates):

| # | Model | # | Model |
|---|---|---|---|
| 1 | Period | 12 | BasReturn |
| 2 | Account | 13 | LearnProgress |
| 3 | LedgerEntry | 14 | LearnCertificate |
| 4 | ConnectorCredential | 15 | AiAnomalyAlert |
| 5 | ConnectorIntegration | 16 | AiChatMessage |
| 6 | ConnectorSyncLog | 17 | PayToAgreement |
| 7 | ConnectorAccountMapping | 18 | PayToPayment |
| 8 | RegulatorToken | 19 | User |
| 9 | AuditLog | 20 | IdempotencyRecord |
| 10 | SecurityAuditLog | 21 | EvidencePack |
| 11 | Obligation | | |
| | Alert | | Incident |

**Total: 23 models** (Alert and Incident share rows 11 in the table above but are separate models).

**Level 3 -- Mismatch Rejection:**
If a query explicitly provides an `organisationId` that differs from the current tenant context, the middleware throws immediately. This prevents both accidental and intentional cross-tenant access, even from within application code.

| Violation Scenario | Error Message |
|---|---|
| No tenant context set | `"Tenant context required for {Model} queries. Call setTenantContext() before accessing tenant-scoped data."` |
| Cross-tenant read | `"Tenant isolation violation on {Model}.{action}: where.organisationId \"{provided}\" does not match tenant context \"{context}\"."` |
| Cross-tenant write | `"Tenant isolation violation on {Model}.create: data.organisationId \"{provided}\" does not match tenant context \"{context}\"."` |

**Exception -- Authentication Flows:**
The `User` model permits tenant-context-free queries in exactly two cases: (a) `findUnique`/`findFirst` with an `email` filter (login/signup email lookup), and (b) `create` with an explicit `organisationId` in the data payload (signup user creation). All other User queries require tenant context.

---

### INV-003: Period State Machine

| Attribute | Detail |
|---|---|
| **What** | Period status transitions follow a strict directed graph. The only permitted transitions are: `OPEN -> LOCKED`, `LOCKED -> OPEN`, and `LOCKED -> ARCHIVED`. `ARCHIVED` is a terminal state with no outbound transitions. |
| **Why** | The period lifecycle governs when financial data can be modified (OPEN), when it is frozen for reporting (LOCKED), and when it is permanently sealed (ARCHIVED). Incorrect transitions would allow modification of locked data or re-opening of archived periods, undermining BAS return integrity and evidence pack validity. |
| **Where** | `apps/api-gateway/src/services/periodService.ts` (lines 27-50) |
| **Enforcement Mechanism** | A `VALID_TRANSITIONS` map (ReadonlyMap) encodes the state graph. The `assertValidTransition(from, to)` function checks this map before any state change. The transition map is defined as: |

```
VALID_TRANSITIONS = {
  OPEN     -> { LOCKED }
  LOCKED   -> { OPEN, ARCHIVED }
  ARCHIVED -> { } (empty set -- terminal)
}
```

```
                  lock
           +-------------+
           |             |
           v             |
  +------+    +--------+    +----------+
  | OPEN | -->| LOCKED | -->| ARCHIVED |
  +------+    +--------+    +----------+
           ^             |
           |             |
           +-------------+
                reopen
```

| Violation Behaviour | Detail |
|---|---|
| Error class | `PeriodTransitionError` (extends `Error`) |
| HTTP status | `400 Bad Request` |
| Message format | `"Invalid period transition: {from} -> {to}"` |

---

### INV-004: Optimistic Concurrency Control

| Attribute | Detail |
|---|---|
| **What** | Period mutations use a `version` integer field for optimistic locking. The client must supply the `expectedVersion` it read. The server rejects the mutation if the stored version differs. |
| **Why** | Concurrent requests to lock, reopen, or archive a period could produce inconsistent state. Optimistic locking detects and rejects lost updates without requiring database-level locks, preserving system throughput. |
| **Where** | `apps/api-gateway/src/services/periodService.ts` (lines 52-61, 106-138, 140-168) |
| **Enforcement Mechanism** | Before modifying a period, the service reads the current `version`. If the caller provided `expectedVersion` and it does not match `period.version`, a `VersionConflictError` is thrown. On successful mutation, the version is incremented: `version: period.version + 1`. |

| Violation Behaviour | Detail |
|---|---|
| Error class | `VersionConflictError` (extends `Error`) |
| HTTP status | `409 Conflict` |
| Message format | `"Version conflict on {entity}: expected version {expected}, found {actual}. The record was modified concurrently. Refresh and retry."` |

---

### INV-005: Soft Delete

| Attribute | Detail |
|---|---|
| **What** | The models `Account`, `Obligation`, `Alert`, and `Incident` use a `deletedAt` timestamp instead of physical row deletion. Read queries automatically exclude soft-deleted records. Delete operations are converted to `UPDATE SET deletedAt = now()`. |
| **Why** | Physical deletion of compliance-related records would destroy audit trail data required by the ATO for a minimum of five years (TAA s.262A). Soft deletion preserves the record for regulatory queries while hiding it from normal application reads. |
| **Where** | `apps/api-gateway/src/middleware/softDelete.ts` (all 70 lines) |
| **Enforcement Mechanism** | Prisma middleware intercepts operations on the four soft-delete models: |

| Operation | Middleware Behaviour |
|---|---|
| `findFirst`, `findMany`, `findUnique`, `count`, `aggregate`, `groupBy` | Auto-injects `WHERE deletedAt IS NULL` if `deletedAt` is not explicitly present in the query filter |
| `delete` | Converted to `update` with `data: { deletedAt: new Date() }` |
| `deleteMany` | Converted to `updateMany` with `data: { deletedAt: new Date() }` |

**Escape Hatch:** To query soft-deleted records (e.g., for regulator access), pass `{ where: { deletedAt: { not: null } } }` explicitly. The middleware detects the explicit `deletedAt` filter and does not overwrite it.

---

### INV-006: Hash Chain Integrity

| Attribute | Detail |
|---|---|
| **What** | Every `AuditLog` event is linked to the preceding event via a `previousHash -> currentHash` chain. Each `currentHash` is the SHA-256 digest of the canonical JSON representation of the event fields plus the `previousHash` pointer. The first event in a chain has `previousHash = null`. |
| **Why** | Hash chaining creates a tamper-detectable audit trail. If any event is modified, deleted, or inserted out of order, the chain verification will fail. This satisfies SOC 2 CC7.2 (system monitoring) and ATO DSP-OSF requirements for audit integrity. |
| **Where** | `apps/api-gateway/src/services/auditLogService.ts` (lines 51-106 for emission, lines 143-209 for verification) |
| **Enforcement Mechanism** | |

**Emission:**
1. Acquire a per-organisation PostgreSQL advisory lock (`pg_advisory_xact_lock`) to serialize concurrent writes within a transaction.
2. Fetch the most recent `currentHash` for the organisation (`previousHash` for the new event).
3. Build canonical JSON of the event fields (organisationId, entityType, entityId, action, actorUserId, requestId, changes, metadata, previousHash).
4. Compute `currentHash = sha256(canonicalJson(eventFields))`.
5. Store the event with both `previousHash` and `currentHash`.

**Verification:**
The `verifyChain(organisationId)` method walks all events in chronological order, re-computing each hash and verifying: (a) the `previousHash` matches the prior event's `currentHash`, and (b) the recomputed hash matches the stored `currentHash`.

| Violation Behaviour | Detail |
|---|---|
| On verification failure | Returns `{ valid: false, brokenAt: { eventId, expectedHash, actualHash } }` |
| Detection | Exposed via `GET /v1/audit/verify` endpoint |

---

### INV-007: Integer Arithmetic

| Attribute | Detail |
|---|---|
| **What** | All financial amounts are stored and computed as integer cents (`amountCents: Int` in Prisma schema). No floating-point arithmetic is used in tax calculations, ledger postings, BAS preparation, or reconciliation. |
| **Why** | IEEE 754 floating-point representation cannot exactly represent many decimal values (e.g., `0.1 + 0.2 !== 0.3`). Over thousands of transactions, rounding drift can accumulate to material discrepancies. The ATO requires BAS returns accurate to the cent. Integer arithmetic eliminates this entire category of error. |
| **Where** | `infra/prisma/schema.prisma` (LedgerEntry.amountCents, BasReturn.*Cents fields, Obligation.amountCents, PayToAgreement.maxAmountCents, PayToPayment.amountCents); `apps/api-gateway/src/services/basService.ts`; all tax calculator modules in `packages/shared/src/tax/` |
| **Enforcement Mechanism** | The Prisma schema defines all financial fields as `Int`. PostgreSQL enforces the integer type constraint at the database level. Application-layer validation rejects non-integer input. The BAS service aggregates entries using integer addition: `entries.reduce((sum, e) => sum + e.amountCents, 0)`. |
| **Violation Behaviour** | Prisma throws a type validation error if a non-integer value is provided. PostgreSQL rejects the value with a type cast error. |

**Convention:** Dollar amounts are converted at the API boundary: `cents = Math.round(dollars * 100)`. Internal code never operates on dollar values.

---

### INV-008: Evidence Pack Signing

| Attribute | Detail |
|---|---|
| **What** | Every evidence pack must be cryptographically signed using Ed25519. The `EVIDENCE_SIGNING_KEY` environment variable must be configured. Unsigned evidence packs cannot be generated. |
| **Why** | Evidence packs serve as the primary compliance artefact provided to the ATO and external auditors. A cryptographic signature proves: (a) the pack was generated by the ClearCompliance platform, (b) the pack contents have not been modified since generation, and (c) the generation timestamp is authentic. Without signing, evidence packs have no more probative value than a spreadsheet. |
| **Where** | `apps/api-gateway/src/services/evidenceService.ts` (lines 214-221); `apps/api-gateway/src/server.ts` (lines 50-57, production fail-fast); `packages/shared/src/utils/signing.ts` |
| **Enforcement Mechanism** | |

1. **Server startup (production):** If `NODE_ENV=production` and `EVIDENCE_SIGNING_KEY` is not set, the server exits with code 1 and a FATAL error message.
2. **Evidence generation (all environments):** The `EvidenceService.generateEvidencePack()` method checks for `EVIDENCE_SIGNING_KEY` before signing. If absent, it throws an Error.
3. **Signing process:** The manifest (containing SHA-256 checksums of all 4 evidence files) is canonicalized to JSON, hashed with SHA-256, and signed with Ed25519 via `signData()`. The signature is embedded in the manifest.

**Evidence pack structure:**

| File | Contents |
|---|---|
| `period.json` | Period metadata (id, type, dates, status, version) |
| `ledger_snapshot.json` | All ledger entries + computed account balances + rootHash |
| `audit_chain.json` | Audit events with hash chain for the period's date range |
| `run_metadata.json` | Generator version, timestamp, environment, checksum algorithm |
| `manifest.json` | File checksums (SHA-256) + Ed25519 signature |

| Violation Behaviour | Detail |
|---|---|
| Missing signing key (production startup) | Process exits with code 1 |
| Missing signing key (runtime) | Throws `Error("EVIDENCE_SIGNING_KEY is not configured...")` |
| Tampered pack (verification) | Signature verification returns false |

---

### INV-009: RBAC Enforcement

| Attribute | Detail |
|---|---|
| **What** | Every protected API endpoint checks the caller's role against a capability map before executing business logic. The system defines 6 roles and 42 distinct actions (yielding 94 role-action grants). The `authorizeOrThrow()` function is the single enforcement point. |
| **Why** | Role-Based Access Control ensures that users can only perform actions appropriate to their organisational role. This satisfies the principle of least privilege (SOC 2 CC6.1, ISO 27001 A.9.2.3) and prevents privilege escalation. |
| **Where** | `packages/shared/src/rbac/capabilities.ts` (capability map definition); `packages/shared/src/rbac/authorize.ts` (enforcement functions); `apps/api-gateway/src/middleware/auth.ts` (route-level enforcement via `requireRole()`) |
| **Enforcement Mechanism** | |

**Roles:**

| Role | Description | Approximate Grant Count |
|---|---|---|
| `OWNER` | Organisation owner, full access | 40 actions |
| `ADMIN` | Administrative user, most access except ownership actions | 36 actions |
| `MEMBER` | Standard user, read + limited write | 24 actions |
| `AGENT` | Tax agent, client management + scoped write | 34 actions |
| `REGULATOR_READONLY` | ATO/regulator, read-only on evidence and compliance data | 12 actions |
| `SYSTEM` | Internal operations, all actions | 42 actions |

**Enforcement flow:**
1. Route handler calls `requireRole(request, Action.LEDGER_CREATE)`.
2. `requireRole()` extracts `AuthContext` from `request.auth`.
3. `authorizeOrThrow(auth, action)` checks: (a) auth context exists (401 if not), (b) role is valid (403 if not), (c) `hasCapability(role, action)` returns true (403 if not).
4. `hasCapability()` performs a `Set.has()` lookup on the `CAPABILITY_MAP[role]` set.

| Violation Behaviour | HTTP Status | Code |
|---|---|---|
| No auth context | 401 Unauthorized | `UNAUTHENTICATED` |
| Invalid role string | 403 Forbidden | `INVALID_ROLE` |
| Role lacks capability | 403 Forbidden | `FORBIDDEN` |

**No Bypass Paths:** The `authMiddleware` is registered as a `preHandler` hook on the Fastify instance, meaning it executes for every request except explicitly listed public paths (`/health`, `/health/ready`, `/v1/auth/signup`, `/v1/auth/login`, `/v1/auth/refresh`, `/v1/auth/logout`, and `OPTIONS` preflight).

---

### INV-010: Idempotency

| Attribute | Detail |
|---|---|
| **What** | All mutating HTTP requests (`POST`, `PUT`, `PATCH`, `DELETE`) require an `Idempotency-Key` header. The key must be 8-128 characters. Duplicate submissions with the same key return the cached response without re-executing the operation. |
| **Why** | Network failures, client retries, and user double-clicks can cause duplicate mutations. In a financial system, a duplicated ledger posting or BAS lodgement would produce incorrect balances and potentially double tax payments. Idempotency ensures exactly-once semantics for all write operations. |
| **Where** | `apps/api-gateway/src/middleware/idempotency.ts` (header enforcement); `infra/prisma/schema.prisma` (`IdempotencyRecord` model, lines 255-269) |
| **Enforcement Mechanism** | |

**Layer 1 -- Middleware (header presence):**
The `idempotencyMiddleware` intercepts all `POST`/`PUT`/`PATCH`/`DELETE` requests. If the `Idempotency-Key` header is missing or outside the 8-128 character range, it returns `400 Bad Request` immediately.

**Layer 2 -- Service (deduplication):**
The `IdempotencyRecord` model stores a SHA-256 fingerprint of `(organisationId + endpoint + body)`. The record includes the cached `responseStatusCode` and `responseBodyJson`. Records expire after 24 hours (`expiresAt` field). A unique constraint on `(organisationId, requestFingerprint)` prevents race conditions.

| Violation Behaviour | Detail |
|---|---|
| Missing header | `400 Bad Request`: `"Idempotency-Key header required for mutating requests"` |
| Invalid length | `400 Bad Request`: `"Idempotency-Key must be 8-128 characters"` |
| Duplicate key | Returns cached response (same status code and body as original) |

---

### INV-011: Rate Limiting

| Attribute | Detail |
|---|---|
| **What** | All API requests (except `/health`) are subject to IP-based rate limiting. Four tiers enforce different limits per endpoint category. |
| **Why** | Rate limiting protects the platform against denial-of-service attacks, credential-stuffing on auth endpoints, and abusive API usage patterns. It ensures fair resource allocation across tenants and prevents a single client from degrading service for others. |
| **Where** | `apps/api-gateway/src/middleware/rateLimit.ts` (all 285 lines) |
| **Enforcement Mechanism** | |

**Rate Limit Tiers:**

| Tier | Path Pattern | Requests/Minute | Window |
|---|---|---|---|
| `auth` | `/v1/auth/*` | 20 | 60 seconds |
| `evidence` | `*/evidence*` | 30 | 60 seconds |
| `regulator` | `/v1/regulator*` | 60 | 60 seconds |
| `default` | All other paths | 100 | 60 seconds |

**Storage backends:**
- **In-memory** (default): `InMemoryRateLimitStore` using a `Map<string, RateLimitEntry>` with 60-second cleanup interval. Suitable for single-instance deployments.
- **Redis** (when `REDIS_URL` is set): `RedisRateLimitStore` using `INCR` + `PEXPIRE` atomic operations. Suitable for distributed multi-instance deployments. Falls back to in-memory if Redis is unavailable.

**Key format:** `{clientIP}:{category}` where `clientIP` is extracted from `X-Forwarded-For` header (first entry) or `request.ip`.

**Response headers on every request:**

| Header | Value |
|---|---|
| `X-RateLimit-Limit` | Maximum requests per window |
| `X-RateLimit-Remaining` | Requests remaining in current window |
| `X-RateLimit-Reset` | Seconds until window resets |

| Violation Behaviour | Detail |
|---|---|
| Rate limit exceeded | `429 Too Many Requests` with `Retry-After` header |
| Response body | `{ error: "Too Many Requests", message: "Rate limit exceeded. Try again in {N} seconds.", retryAfter: N }` |

---

## 3. Invariant Interaction Matrix

The Prisma middleware stack executes in a specific order. Understanding this ordering is critical for predicting system behaviour:

```
Request
  |
  v
[1] Immutability Middleware    -- blocks update/delete on LedgerEntry, AuditLog
  |
  v
[2] Soft Delete Middleware     -- converts delete to update(deletedAt) for Account, Obligation, Alert, Incident
  |
  v
[3] Tenant Isolation Middleware -- injects organisationId into all queries on 23 models
  |
  v
PostgreSQL
```

**Key interactions:**

| Scenario | Middleware 1 | Middleware 2 | Middleware 3 | Result |
|---|---|---|---|---|
| Delete LedgerEntry | BLOCKED | (not reached) | (not reached) | Immutability violation error |
| Delete Account | Pass-through | Converts to soft delete | Injects orgId | Soft-deleted successfully |
| Delete AuditLog | BLOCKED | (not reached) | (not reached) | Immutability violation error |
| Read Account (no context) | Pass-through | Adds deletedAt=null | BLOCKED | Tenant context required error |
| Cross-tenant read | Pass-through | Adds deletedAt=null | BLOCKED | Tenant isolation violation error |

---

## 4. Monitoring and Alerting

Each invariant violation should trigger monitoring alerts:

| Invariant | Alert Severity | Detection Method |
|---|---|---|
| INV-001 Immutability | CRITICAL | Application error logs containing "Immutability violation" |
| INV-002 Tenant Isolation | CRITICAL | Application error logs containing "Tenant isolation violation" or "Tenant context required" |
| INV-003 Period State Machine | WARNING | `PeriodTransitionError` in error logs |
| INV-004 Optimistic Concurrency | INFO | `VersionConflictError` (expected under normal operation) |
| INV-005 Soft Delete | INFO | Audit log entries with action "DELETE" on soft-delete models |
| INV-006 Hash Chain | CRITICAL | `GET /v1/audit/verify` returning `{ valid: false }` |
| INV-007 Integer Arithmetic | CRITICAL | Prisma type validation errors on `Int` fields |
| INV-008 Evidence Signing | CRITICAL | Process exit on startup; runtime errors on evidence generation |
| INV-009 RBAC | WARNING | `AuthorizationError` entries in SecurityAuditLog |
| INV-010 Idempotency | INFO | `400` responses for missing Idempotency-Key |
| INV-011 Rate Limiting | WARNING | Sustained `429` responses indicating potential abuse |

---

## 5. Revision History

| Version | Date | Author | Changes |
|---|---|---|---|
| 1.10.0 | 2026-02-13 | Platform Engineering | Initial release documenting all 11 system invariants |
