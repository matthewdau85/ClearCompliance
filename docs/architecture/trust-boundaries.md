# Trust Boundaries

| Field | Value |
|---|---|
| **Document ID** | ARCH-TB-001 |
| **Version** | 1.37.0 |
| **Date** | 2026-02-13 |
| **Classification** | Confidential / Regulator-Accessible |
| **Owner** | Security Engineering |
| **Review Cycle** | Quarterly or on architecture change |

---

## 1. Purpose

This document maps all trust boundaries in the ClearCompliance Automated PAYGW & GST Management System (APGMS). A trust boundary is a demarcation point where data crosses between components operating at different privilege levels, different trust assumptions, or different security domains. Every trust boundary is a potential attack surface that requires specific controls.

This document supports compliance with:
- ATO Digital Service Provider (DSP) Operational Security Framework
- SOC 2 Type II Trust Services Criteria (CC6.1, CC6.6, CC6.7)
- ISO 27001:2022 Annex A Controls (A.8.20 Network Security, A.8.24 Use of Cryptography)
- OWASP Application Security Verification Standard (ASVS) Level 2

---

## 2. Trust Boundary Diagram

```
+===========================================================================+
|                          EXTERNAL NETWORK (Untrusted)                     |
|                                                                           |
|   +-------------+     +------------------+     +---------------------+    |
|   |   Browser    |     |   Tax Agent      |     |   Regulator         |    |
|   |   (Client)   |     |   (Agent Client) |     |   (ATO Auditor)     |    |
|   +------+------+     +--------+---------+     +----------+----------+    |
|          |                      |                          |               |
+==========|======================|==========================|===============+
           |                      |                          |
     [TB-1]| HTTPS/JSON     [TB-5]| HTTPS/JSON         [TB-6]| HTTPS/JSON
     JWT   | Bearer          JWT  | Bearer+homeOrg      Reg  | Token
           |                      |                          |
+==========|======================|==========================|===============+
|          v                      v                          v               |
|   +---------------------------------------------------------------------+ |
|   |                     API GATEWAY (Fastify)                           | |
|   |                                                                     | |
|   |  +------------+  +-----------+  +-----------+  +----------------+   | |
|   |  | Rate Limit |->| Auth MW   |->| Tenant MW |->| Idempotency MW|   | |
|   |  +------------+  +-----------+  +-----------+  +----------------+   | |
|   |                          |                                          | |
|   |                  +-------+--------+                                 | |
|   |                  | RBAC Engine    |                                 | |
|   |                  | (authorizeOr   |                                 | |
|   |                  |  Throw)        |                                 | |
|   |                  +----------------+                                 | |
|   +--+--------------------+------------------+-------------------------+ |
|      |                    |                  |                           |
| [TB-2] SQL/TCP      [TB-3] TCP         [TB-4] HTTPS                    |
|      |                    |                  |                           |
|  +---v---+          +-----v-----+      +-----v-----------+              |
|  |Postgre|          |  Redis    |      | External APIs   |              |
|  |  SQL   |          | (Optional)|      | (Claude, ATO,   |              |
|  |        |          |           |      |  Banking, Xero) |              |
|  +--------+          +-----------+      +-----------------+              |
|                                                                          |
|                     INTERNAL NETWORK (Semi-Trusted)                      |
+=========================================================================+
```

---

## 3. Trust Boundary Specifications

### TB-1: Client to API Gateway

| Property | Value |
|---|---|
| **Protocol** | HTTPS (TLS 1.2+) over TCP/443 |
| **Data Format** | JSON (request/response bodies) |
| **Authentication** | JWT Bearer token in `Authorization` header |
| **Direction** | Bidirectional (request/response) |
| **Sensitivity** | HIGH -- carries user credentials, financial data, tax information |

#### Controls

**Authentication:**

| Control | Implementation | File |
|---|---|---|
| JWT signature verification | HMAC-SHA256 via `jsonwebtoken` library; secret from `JWT_SECRET` env var | `apps/api-gateway/src/services/authService.ts` |
| Token expiry enforcement | Access tokens expire in 15 minutes (configurable); expired tokens rejected | `apps/api-gateway/src/services/authService.ts` (line 43) |
| Refresh token hashing | Refresh tokens stored as SHA-256 hashes; plaintext never persisted | `apps/api-gateway/src/services/authService.ts` (lines 273-275) |
| Header-based auth blocked in production | `isProduction` flag disables X-header fallback; returns 401 | `apps/api-gateway/src/middleware/auth.ts` (lines 133-138) |

**Rate Limiting:**

| Endpoint Category | Limit | Purpose |
|---|---|---|
| Auth endpoints (`/v1/auth/*`) | 20 requests/minute | Prevents credential stuffing and brute force |
| Evidence endpoints | 30 requests/minute | Prevents resource exhaustion from pack generation |
| Regulator endpoints | 60 requests/minute | Higher limit for audit workflows |
| All other endpoints | 100 requests/minute | General abuse prevention |

**Idempotency:**

All mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`) require an `Idempotency-Key` header (8-128 characters). Missing or invalid keys produce `400 Bad Request`. Duplicate keys return the cached response from the `IdempotencyRecord` model (24-hour TTL).

**CORS Policy:**

Configured via `@fastify/cors` with origin restriction from `CORS_ORIGIN` environment variable. Default restricts to the configured webapp domain. The `parseCorsOrigin()` utility in `apps/api-gateway/src/utils/cors.ts` handles both string and array origins.

**Security Headers (on every response):**

| Header | Value | Purpose |
|---|---|---|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; frame-ancestors 'none'` | Prevents XSS, clickjacking |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains; preload` (production only) | Enforces HTTPS for 1 year |
| `X-Frame-Options` | `DENY` | Prevents clickjacking |
| `X-Content-Type-Options` | `nosniff` | Prevents MIME sniffing |
| `X-XSS-Protection` | `1; mode=block` | Legacy XSS filter |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Controls referrer leakage |
| `Permissions-Policy` | Disables geolocation, camera, microphone, payment, USB, sensors | Minimises browser API surface |
| `Cache-Control` | `no-store, no-cache, must-revalidate, private` | Prevents caching of sensitive data |
| `X-Powered-By` | (removed) | Hides server technology |

**Request Size Limit:**

`bodyLimit: 1048576` (1 MB) configured on Fastify instance to prevent request-body-based DoS attacks.

#### Threat Surface

| Threat | STRIDE Category | Mitigation |
|---|---|---|
| Stolen JWT used for impersonation | Spoofing | 15-minute token expiry; refresh token revocation |
| Credential stuffing on login | Spoofing | 20/min rate limit on auth endpoints |
| XSS injection in request payloads | Tampering | CSP headers; input validation via Zod schemas |
| Man-in-the-middle interception | Information Disclosure | TLS 1.2+ mandatory; HSTS preload |
| Replay of mutating requests | Tampering | Idempotency-Key enforcement |
| DoS via large payloads | Denial of Service | 1MB body limit; rate limiting |
| Session fixation | Spoofing | Opaque refresh tokens (48 bytes, base64url) |

---

### TB-2: API Gateway to Database

| Property | Value |
|---|---|
| **Protocol** | PostgreSQL wire protocol over TCP/5432 |
| **Data Format** | SQL (parameterised queries via Prisma ORM) |
| **Authentication** | Connection string (`DATABASE_URL` env var) with username/password |
| **Direction** | Bidirectional (query/result) |
| **Sensitivity** | CRITICAL -- contains all financial records, credentials, audit logs |

#### Controls

**Prisma Middleware Stack:**

All database access is mediated through the Prisma ORM with three middleware layers:

| Order | Middleware | Purpose | File |
|---|---|---|---|
| 1 | Immutability | Blocks update/delete on `LedgerEntry` and `AuditLog` | `apps/api-gateway/src/plugins/prisma.ts` |
| 2 | Soft Delete | Converts physical deletes to timestamp-based soft deletes on `Account`, `Obligation`, `Alert`, `Incident` | `apps/api-gateway/src/middleware/softDelete.ts` |
| 3 | Tenant Isolation | Auto-injects `organisationId` filter on 23 tenant-scoped models; rejects cross-tenant access | `apps/api-gateway/src/middleware/tenantIsolation.ts` |

**No raw SQL except authentication flows:**

The only raw SQL queries (`$queryRaw`) in the codebase are in `AuthService` (signup email check, login user lookup) and `auth.ts` middleware (agent user lookup). These bypass tenant isolation by design because they must query across organisations. All other database access goes through the Prisma middleware stack.

**Encryption at rest:**

PostgreSQL configured with `pgcrypto` extension. Connector credentials use application-level AES-256-GCM encryption before storage (`ConnectorCredential.encryptedSecret`). The encryption key is provided via `CONNECTOR_SECRET_KEY` environment variable.

**Connection security:**

`DATABASE_URL` supports `?sslmode=require` for TLS-encrypted database connections in production deployments.

#### Threat Surface

| Threat | STRIDE Category | Mitigation |
|---|---|---|
| SQL injection | Tampering | Prisma parameterised queries; no string concatenation in queries |
| Cross-tenant data access | Information Disclosure | Tenant isolation middleware (default-deny) |
| Modification of immutable records | Tampering | Immutability middleware blocks at ORM layer |
| Connection credential theft | Information Disclosure | `DATABASE_URL` in environment variable (not in code) |
| Privilege escalation via direct SQL | Elevation of Privilege | Application database user has restricted privileges; no DDL access |

---

### TB-3: API Gateway to Redis

| Property | Value |
|---|---|
| **Protocol** | Redis wire protocol over TCP/6379 |
| **Authentication** | Connection string via `REDIS_URL` env var (optional AUTH) |
| **Direction** | Bidirectional (command/response) |
| **Sensitivity** | LOW -- rate limit counters and cache data only |

#### Controls

**Optional dependency with graceful degradation:**

Redis is not required for system operation. If `REDIS_URL` is not configured, the system uses `InMemoryRateLimitStore` (in-process `Map`). If Redis becomes unavailable after startup, the `RedisRateLimitStore` returns a default entry (count: 1) and logs a warning.

**No sensitive data in Redis:**

Redis stores only rate limit counters (keys of format `{clientIP}:{category}` with integer count and TTL). No financial data, user credentials, or tenant data is stored in Redis.

**Connection resilience:**

The `ioredis` client is configured with `maxRetriesPerRequest: 1` and `lazyConnect: true` to prevent Redis failures from blocking application startup or request processing.

#### Threat Surface

| Threat | STRIDE Category | Mitigation |
|---|---|---|
| Redis poisoning (false rate limits) | Denial of Service | Key prefix isolation (`rl:`); Redis AUTH when configured |
| Rate limit bypass via Redis flush | Tampering | Fail-open design (treats as first request, not unlimited) |
| Network sniffing of Redis traffic | Information Disclosure | No sensitive data; TLS support via `rediss://` URL scheme |

---

### TB-4: API Gateway to External APIs

| Property | Value |
|---|---|
| **Protocol** | HTTPS (TLS 1.2+) |
| **Data Format** | JSON |
| **Authentication** | API keys, OAuth 2.0 tokens (per connector) |
| **Direction** | Outbound requests from API Gateway |
| **Sensitivity** | HIGH -- may contain financial data and API credentials |

#### Controls

**Connector credential encryption:**

All external API credentials are encrypted at rest using AES-256-GCM before storage in the `ConnectorCredential` table. The `encryptedSecret` field contains the ciphertext. Decryption requires the `CONNECTOR_SECRET_KEY` environment variable. Key versioning (`keyVersion` field) supports rotation.

**Current and planned external integrations:**

| Service | Purpose | Credential Type | Status |
|---|---|---|---|
| Anthropic Claude API | AI features (anomaly detection, NL search, chatbot) | API key (`ANTHROPIC_API_KEY`) | Active (optional) |
| ATO Business Portal | BAS lodgment | OAuth 2.0 | Planned |
| Xero | Accounting data import | OAuth 2.0 | Connector framework ready |
| QuickBooks | Accounting data import | OAuth 2.0 | Connector framework ready |
| MYOB | Accounting data import | OAuth 2.0 | Connector framework ready |
| Reckon | Accounting data import | API key | Connector framework ready |
| KeyPay | Payroll data import | API key | Connector framework ready |
| Employment Hero | Payroll data import | API key | Connector framework ready |
| Big 4 Banks (CBA, ANZ, NAB, WBC) | Banking data import | OAuth 2.0 / Open Banking | Connector framework ready |
| Zepto / Monoova | PayTo payments | API key | Connector framework ready |

**Graceful degradation:**

AI features (anomaly detection, NL search, smart categorisation, compliance chatbot) fall back to rule-based alternatives when `ANTHROPIC_API_KEY` is not configured. The system never hard-fails on external API unavailability.

#### Threat Surface

| Threat | STRIDE Category | Mitigation |
|---|---|---|
| API credential theft from database | Information Disclosure | AES-256-GCM encryption at rest; `CONNECTOR_SECRET_KEY` required |
| API credential exposure in logs | Information Disclosure | Sentry `beforeSend` scrubs `Authorization` headers |
| Man-in-the-middle on API calls | Tampering | TLS 1.2+ for all outbound connections |
| External API compromise | Tampering | Connector status tracking; sync logs for anomaly detection |
| Rate limiting by external provider | Denial of Service | Sync scheduling; retry with exponential backoff |

---

### TB-5: Agent Organisation to Client Organisation (Logical)

| Property | Value |
|---|---|
| **Protocol** | Logical boundary within the API Gateway |
| **Data Format** | JWT claims (`homeOrg`, `accessLevel`) |
| **Authentication** | JWT with agent-specific claims |
| **Direction** | Agent accesses client data through the gateway |
| **Sensitivity** | CRITICAL -- cross-organisational data access |

#### Controls

**Agent-client access model:**

The `AgentClientAccess` model tracks relationships between agent organisations (tax practices) and client organisations (businesses). Access is governed by three levels:

| Access Level | Read | Write | Sensitive Models |
|---|---|---|---|
| `FULL` | All tenant-scoped models | All permitted by AGENT role | All |
| `READ_ONLY` | All tenant-scoped models | BLOCKED | All |
| `LIMITED` | Non-sensitive models only | BLOCKED | `ConnectorCredential`, `RegulatorToken`, `SecurityAuditLog` BLOCKED |

**JWT claim structure for agent access:**

```json
{
  "sub": "agent-user-id",
  "org": "client-organisation-id",
  "role": "AGENT",
  "homeOrg": "agent-organisation-id",
  "accessLevel": "FULL"
}
```

**Enforcement chain:**

1. Auth middleware detects `homeOrg` claim in JWT.
2. User is looked up via raw SQL in the home organisation (bypassing tenant isolation, which is set to client org).
3. `setTenantContext(clientOrgId)` scopes all subsequent queries to the client.
4. `setAccessLevel(accessLevel)` stores the access level in `AsyncLocalStorage`.
5. Tenant isolation middleware enforces access level on every query:
   - `READ_ONLY`: blocks all write operations (`create`, `createMany`, `update`, `updateMany`, `delete`, `deleteMany`, `upsert`).
   - `LIMITED`: blocks all writes AND blocks reads on `SENSITIVE_MODELS`.

**Access lifecycle controls:**

| Control | Field | Enforcement |
|---|---|---|
| Revocation | `AgentClientAccess.revokedAt` | Checked during JWT generation; revoked access produces no token |
| Expiration | `AgentClientAccess.expiresAt` | Checked during JWT generation; expired access produces no token |
| Audit trail | `grantedByUserId`, `revokedByUserId` | Full attribution of who granted/revoked access |

#### Threat Surface

| Threat | STRIDE Category | Mitigation |
|---|---|---|
| Agent accessing revoked client | Spoofing | Revocation check at token generation; short token expiry (15min) |
| Agent privilege escalation | Elevation of Privilege | Access level enforced in Prisma middleware; AGENT role has scoped capabilities |
| Agent accessing sensitive data on LIMITED | Information Disclosure | SENSITIVE_MODELS array blocks ConnectorCredential, RegulatorToken, SecurityAuditLog |
| Cross-client data mixing | Information Disclosure | JWT contains single `org` claim; tenant isolation middleware enforces per-request |

---

### TB-6: Regulator to Platform

| Property | Value |
|---|---|
| **Protocol** | HTTPS (TLS 1.2+) over TCP/443 |
| **Data Format** | JSON |
| **Authentication** | Time-limited regulator tokens (hashed with SHA-256) |
| **Direction** | Regulator reads compliance data |
| **Sensitivity** | HIGH -- provides read access to financial and compliance data |

#### Controls

**Regulator token model:**

| Field | Purpose |
|---|---|
| `tokenHash` | SHA-256 hash of the token (plaintext never stored) |
| `name` | Human-readable label (e.g., "ATO Audit Q1 2026") |
| `issuedByUserId` | Attribution of the OWNER who issued the token |
| `expiresAt` | Mandatory expiration timestamp |
| `revokedAt` | Optional early revocation |
| `lastUsedAt` | Usage tracking |
| `useCount` | Usage counter for monitoring |

**REGULATOR_READONLY role capabilities (12 actions):**

| Action | Description |
|---|---|
| `evidence:read` | Read evidence packs |
| `evidence:verify` | Verify evidence pack signatures |
| `audit:read` | Read audit log entries |
| `audit:verify` | Verify audit chain integrity |
| `period:read` | Read period metadata |
| `allocation:read` | Read allocation results |
| `reconciliation:read` | Read reconciliation results |
| `obligation:read` | Read compliance obligations |
| `alert:read` | Read compliance alerts |
| `incident:read` | Read security incidents |
| `bas:read` | Read BAS returns |
| `payto:read` | Read PayTo agreements and payments |

**Regulator cannot:**
- Create, update, or delete any records
- Access connector credentials or integration tokens
- Access security audit logs
- Issue or revoke other regulator tokens
- Manage users or organisation settings

**Evidence pack tamper-proofing:**

Evidence packs provided to regulators include Ed25519 signatures and SHA-256 checksums. The regulator can independently verify pack integrity using the platform's public key without requiring platform access.

#### Threat Surface

| Threat | STRIDE Category | Mitigation |
|---|---|---|
| Token theft enabling unauthorized audit access | Spoofing | Time-limited tokens; SHA-256 hashing; revocation support |
| Token reuse after expiration | Spoofing | `expiresAt` checked on every use; `revokedAt` checked on every use |
| Regulator attempting writes | Elevation of Privilege | RBAC enforces read-only; 12 read actions only |
| Evidence tampering before regulator review | Tampering | Ed25519 signatures; SHA-256 hash chain |
| Excessive regulator queries | Denial of Service | 60/min rate limit on regulator endpoints |

---

## 4. Data Classification

All data processed by ClearCompliance is classified into four tiers:

| Classification | Description | Examples | Storage Controls | Transit Controls |
|---|---|---|---|---|
| **RESTRICTED** | Data whose disclosure would cause severe harm | Connector API credentials, JWT signing secret, Evidence signing key, Database password | AES-256-GCM encryption at rest; environment variables only; never in logs | TLS 1.2+ only |
| **CONFIDENTIAL** | Business-sensitive financial data | Ledger entries, BAS returns, Tax calculations, Account balances, Payroll amounts | Tenant-isolated; encrypted at rest (PostgreSQL); access-controlled by RBAC | TLS 1.2+ only; CSP headers |
| **INTERNAL** | Operational data not intended for external disclosure | Audit logs, Rate limit counters, Sync logs, User emails, Organisation names | Tenant-isolated; immutable (audit logs); soft-deleted where applicable | TLS 1.2+ |
| **PUBLIC** | Data that can be freely disclosed | API documentation (OpenAPI spec), Health check status, Rate limit configuration | No special controls | Available via `/docs` endpoint |

**Cross-classification with trust boundaries:**

#### Client, Database & Cache Boundaries

| Data Class | TB-1 (Client) | TB-2 (Database) | TB-3 (Redis) |
|---|---|---|---|
| RESTRICTED | Never sent to client | Encrypted at rest | Never stored |
| CONFIDENTIAL | Sent to authorised users | Stored with tenant isolation | Never stored |
| INTERNAL | Sent to authorised users | Stored with tenant isolation | Counters only |
| PUBLIC | Freely available | Not stored as classified | Not stored |

#### External, Agent & Regulator Boundaries

| Data Class | TB-4 (External) | TB-5 (Agent) | TB-6 (Regulator) |
|---|---|---|---|
| RESTRICTED | Sent as auth headers | Never exposed | Never exposed |
| CONFIDENTIAL | Sent per integration need | Access-level gated | Read-only via token |
| INTERNAL | Not sent | Access-level gated | Audit logs read-only |
| PUBLIC | Not sent | Freely available | Freely available |

---

## 5. Compliance Mapping

| Trust Boundary | SOC 2 TSC | ISO 27001 | OWASP ASVS | ATO DSP-OSF |
|---|---|---|---|---|
| TB-1: Client/Gateway | CC6.1, CC6.6, CC6.7 | A.8.20, A.8.24 | V2, V3, V4, V13 | SEC-01, SEC-03 |
| TB-2: Gateway/Database | CC6.1, CC6.3, CC7.2 | A.8.9, A.8.24, A.8.25 | V6, V14 | SEC-02, DAT-01 |
| TB-3: Gateway/Redis | CC6.6, CC6.7 | A.8.20 | V9 | SEC-03 |
| TB-4: Gateway/External | CC6.1, CC6.7, CC9.2 | A.8.20, A.8.24, A.5.19 | V9, V10 | SEC-03, INT-01 |
| TB-5: Agent/Client | CC6.1, CC6.2, CC6.3 | A.5.15, A.5.18, A.8.3 | V4, V14 | ACC-01, ACC-02 |
| TB-6: Regulator/Platform | CC6.1, CC6.2, CC7.2 | A.5.15, A.5.18 | V4, V13 | REG-01, REG-02 |

---

## 6. Revision History

| Version | Date | Author | Changes |
|---|---|---|---|
| 1.10.0 | 2026-02-13 | Security Engineering | Initial release documenting all 6 trust boundaries |
