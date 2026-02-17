# Threat Model

| Field             | Value                                      |
|-------------------|--------------------------------------------|
| **Document ID**   | SEC-TM-001                                 |
| **Version**       | 1.33.0                                     |
| **Date**          | 2026-02-13                                 |
| **Classification**| CONFIDENTIAL                               |
| **Methodology**   | STRIDE (Microsoft Threat Modeling)          |
| **Scope**         | ClearCompliance Platform (API Gateway, Webapp, Infrastructure) |
| **Status**        | Active                                     |

---

## Table of Contents

1. [Asset Inventory](#1-asset-inventory)
2. [Threat Actors](#2-threat-actors)
3. [Trust Boundaries](#3-trust-boundaries)
4. [STRIDE Analysis](#4-stride-analysis)
   - 4.1 [Spoofing](#41-spoofing)
   - 4.2 [Tampering](#42-tampering)
   - 4.3 [Repudiation](#43-repudiation)
   - 4.4 [Information Disclosure](#44-information-disclosure)
   - 4.5 [Denial of Service](#45-denial-of-service)
   - 4.6 [Elevation of Privilege](#46-elevation-of-privilege)
5. [Risk Summary Matrix](#5-risk-summary-matrix)
6. [Residual Risks](#6-residual-risks)
7. [Recommended Improvements](#7-recommended-improvements)

---

## 1. Asset Inventory

| Asset ID | Asset                          | Classification | Storage Location          | Protection Mechanism                       |
|----------|--------------------------------|----------------|---------------------------|--------------------------------------------|
| A-01     | User credentials (passwords)   | Critical       | PostgreSQL `users` table  | bcrypt hash (12 salt rounds)               |
| A-02     | Financial data (ledger entries) | Critical      | PostgreSQL `ledger_entries` | Immutability middleware, tenant isolation  |
| A-03     | Tax calculations (PAYGW, FBT, GST) | High      | PostgreSQL, in-memory     | RBAC, tenant isolation                     |
| A-04     | Evidence packs                 | Critical       | PostgreSQL `evidence_packs` | Ed25519 digital signature, SHA-256 checksums |
| A-05     | Connector credentials          | Critical       | PostgreSQL `connector_credentials` | AES-256-GCM encryption at rest    |
| A-06     | JWT signing secret             | Critical       | Environment variable      | Mandatory 32+ char secret in production    |
| A-07     | Refresh tokens                 | High           | PostgreSQL `refresh_tokens` | SHA-256 hash stored (never plaintext)     |
| A-08     | Ed25519 signing keys           | Critical       | Environment variable      | Private key never exposed via API          |
| A-09     | Audit logs (compliance)        | Critical       | PostgreSQL `audit_logs`   | Immutability middleware, hash chain        |
| A-10     | BAS returns                    | High           | PostgreSQL `bas_returns`  | RBAC (BAS_PREPARE, BAS_LODGE), tenant isolation |
| A-11     | PayTo agreements & payments    | High           | PostgreSQL                | RBAC (PAYTO_MANAGE), tenant isolation      |
| A-12     | Agent client access grants     | High           | PostgreSQL `agent_client_access` | RBAC, access level enforcement      |
| A-13     | Security audit logs            | High           | PostgreSQL `security_audit_logs` | Separate from compliance audit log  |
| A-14     | Regulator tokens               | Critical       | PostgreSQL `regulator_tokens` | OWNER-only issuance, revocation logging |

---

## 2. Threat Actors

| Actor ID | Actor                        | Motivation                          | Capability | Access Level |
|----------|------------------------------|-------------------------------------|------------|--------------|
| TA-01    | External attacker            | Financial gain, data theft          | High       | Unauthenticated, network access |
| TA-02    | Malicious insider            | Data exfiltration, sabotage         | High       | Authenticated, role-based access |
| TA-03    | Compromised agent account    | Cross-client data access, fraudulent lodgment | Medium | AGENT role with multi-org switching |
| TA-04    | Regulatory impersonator      | Unauthorized access to compliance data | Medium  | Forged regulator tokens or credentials |
| TA-05    | Automated bot / script       | Credential stuffing, enumeration    | Medium     | Unauthenticated, high-volume |
| TA-06    | Supply chain attacker        | Dependency compromise               | High       | Indirect via compromised packages |

---

## 3. Trust Boundaries

```
                    Internet (Untrusted)
                           |
                    [Load Balancer / WAF]
                           |
               +-----------+-----------+
               |   Trust Boundary 1    |
               |   (Network Perimeter) |
               +-----------+-----------+
                           |
                    [API Gateway]
                    Fastify + Auth MW
                           |
               +-----------+-----------+
               |   Trust Boundary 2    |
               |   (Authentication)    |
               +-----------+-----------+
                           |
                    [RBAC Layer]
                    authorizeOrThrow()
                           |
               +-----------+-----------+
               |   Trust Boundary 3    |
               |   (Authorization)     |
               +-----------+-----------+
                           |
                    [Prisma ORM]
                    Tenant Isolation MW
                           |
               +-----------+-----------+
               |   Trust Boundary 4    |
               |   (Data Layer)        |
               +-----------+-----------+
                           |
                    [PostgreSQL]
```

**Boundary 1 (Network)**: Rate limiting, body size limit (1 MB), TLS termination.
**Boundary 2 (Authentication)**: JWT verification (HS256), header auth disabled in production.
**Boundary 3 (Authorization)**: Static RBAC capability matrix with 6 roles and 94 actions.
**Boundary 4 (Data)**: AsyncLocalStorage-based tenant isolation on 21 models, immutability on LedgerEntry and AuditLog.

---

## 4. STRIDE Analysis

### 4.1 Spoofing

Spoofing threats target identity verification -- an attacker attempts to assume the identity of a legitimate user, organisation, or system component.

#### S-01: JWT Token Forgery

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | High |
| **Threat**       | Attacker forges a JWT access token to impersonate a user |
| **Attack Vector**| Weak JWT secret, algorithm confusion, or brute-force |

**Existing Mitigations:**
- HS256 signing with mandatory 32+ character secret in production (`JWT_SECRET` required at startup)
- Access token expiry: 15 minutes (configurable via `JWT_EXPIRES_IN`)
- Server refuses to start without `JWT_SECRET` in production mode
- Token payload validated against database on every request (user lookup confirms `organisationId` match)

**Residual Risk:** Low. Short-lived tokens limit exploitation window. Algorithm confusion mitigated by explicit `HS256` in `jwt.sign()`.

#### S-02: Refresh Token Theft

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | High |
| **Threat**       | Attacker steals a refresh token to obtain new access tokens indefinitely |
| **Attack Vector**| XSS, network interception, client-side storage compromise |

**Existing Mitigations:**
- Refresh tokens stored as SHA-256 hash in PostgreSQL (plaintext never persisted)
- 7-day expiry (configurable via `JWT_REFRESH_EXPIRES_IN`)
- Explicit revocation via `POST /v1/auth/logout`
- Refresh tokens are 48 bytes of `crypto.randomBytes`, base64url encoded (384 bits of entropy)

**Residual Risk:** Medium. Token is not rotated on refresh (same token valid for full 7-day window). See Recommended Improvements.

#### S-03: Header-Based Auth Bypass in Production

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | Critical (if not mitigated) |
| **Threat**       | Attacker uses `X-Organisation-Id` / `X-User-Id` headers to bypass JWT authentication |
| **Attack Vector**| Direct API request with forged headers |

**Existing Mitigations:**
- Header-based authentication is **programmatically disabled** when `NODE_ENV=production`
- Auth middleware returns `401 Unauthorized` with explicit message: "Header-based authentication is disabled in production"
- Check is based on compile-time config evaluation (not runtime toggle)

**Residual Risk:** Negligible. The code path is unreachable in production deployments.

#### S-04: Regulator Token Impersonation

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | High |
| **Threat**       | Attacker forges or steals a regulator token to access compliance data |
| **Attack Vector**| Token theft, social engineering of OWNER to issue token |

**Existing Mitigations:**
- Regulator token issuance restricted to OWNER role only (`regulator-token:issue`)
- Token revocation restricted to OWNER role only (`regulator-token:revoke`)
- `REGULATOR_READONLY` role has minimal permissions (evidence, audit, and read-only views)
- All token issuance and revocation events are audit-logged
- Tokens are time-limited: 7-day default expiry, 30-day maximum
- Token usage is tracked via `useCount` and `lastUsedAt` fields, enabling anomaly detection
- Tokens are stored as SHA-256 hashes (plaintext never persisted)

**Residual Risk:** Medium. Regulator tokens are opaque secrets; compromise grants read access to financial data. Time-limited expiry (max 30 days) and usage tracking reduce the impact window.

---

### 4.2 Tampering

Tampering threats target data integrity -- an attacker attempts to modify data in transit or at rest without authorization.

#### T-01: Ledger Entry Modification

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | Critical (if not mitigated) |
| **Threat**       | Attacker or insider modifies historical ledger entries to conceal financial irregularities |
| **Attack Vector**| Direct database update, API call, or compromised admin account |

**Existing Mitigations:**
- **Immutability middleware** in Prisma middleware stack blocks all `update`, `updateMany`, `delete`, and `deleteMany` operations on `LedgerEntry`
- Middleware is registered at the database layer (cannot be bypassed by route-level code)
- API returns `403 IMMUTABILITY_VIOLATION` on any attempted modification
- Ledger entries are append-only; corrections require new compensating entries

**Residual Risk:** Low. Direct database access (bypassing Prisma) could modify entries. See Recommended Improvements.

#### T-02: Audit Log Corruption

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | Critical (if not mitigated) |
| **Threat**       | Attacker modifies audit log entries to destroy evidence of malicious activity |
| **Attack Vector**| Direct database access, API manipulation |

**Existing Mitigations:**
- **Immutability middleware** blocks all update/delete operations on `AuditLog` model
- **Hash chain**: each audit event includes `previousHash` and `currentHash` (SHA-256 of canonical JSON)
- Chain verification via `AuditLogService.verifyChain()` detects any insertion, deletion, or modification
- Per-organisation advisory lock (`pg_advisory_xact_lock`) serializes concurrent writes to prevent race conditions
- `audit:verify` capability required to invoke chain verification

**Residual Risk:** Low. An attacker with raw database access could recompute the entire hash chain. See Recommended Improvements.

#### T-03: Evidence Pack Alteration

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | High |
| **Threat**       | Attacker modifies an evidence pack after generation to alter compliance records |
| **Attack Vector**| Direct file/database modification |

**Existing Mitigations:**
- Evidence packs are digitally signed using **Ed25519** asymmetric cryptography
- Each evidence pack includes SHA-256 checksums of all component data
- Signature verification available via `evidence:verify` capability
- Ed25519 private key stored in environment variable (not in database)

**Residual Risk:** Low. Key compromise would allow forging new evidence packs. Key rotation procedure documented in `docs/runbooks/key-rotation.md`.

#### T-04: Duplicate Transaction Injection

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | High |
| **Threat**       | Attacker submits duplicate transactions to inflate or deflate tax liabilities |
| **Attack Vector**| Replay of legitimate API calls, automated submission of crafted entries |

**Existing Mitigations:**
- **Global idempotency system** enforces uniqueness across all mutation endpoints
- Idempotency key required on all ledger entry and financial mutation requests
- Duplicate requests return the cached response from the original request (no side effects)
- Fingerprint includes `organisationId` + endpoint path + request body hash, preventing cross-context replay
- Idempotency records stored with TTL and checked at middleware level before business logic executes

**Residual Risk:** Low. The idempotency system is comprehensive and enforced at the middleware layer.

#### T-05: SQL Injection

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | High (if not mitigated) |
| **Threat**       | Attacker injects malicious SQL via API parameters to read or modify data |
| **Attack Vector**| Crafted input in query parameters, request body fields, or path parameters |

**Existing Mitigations:**
- **Zod schema validation** on all API inputs rejects unexpected types, formats, and values before reaching business logic
- **Prisma ORM** parameterises all queries by default, preventing injection in the query construction layer
- No raw SQL execution in business routes (raw SQL is limited to auth flows for email lookup and user retrieval)
- Input is validated at the API boundary, not at the database layer, following defence-in-depth principles

**Residual Risk:** Low. The combination of Zod validation and Prisma parameterisation provides comprehensive protection. See also RR-06 regarding raw SQL in auth flows.

---

### 4.3 Repudiation

Repudiation threats target accountability -- a user denies having performed an action.

#### R-01: Denial of Privileged Operations

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | High (if not mitigated) |
| **Threat**       | A user performs a destructive or sensitive action and later denies it |
| **Attack Vector**| User claims they did not lock a period, lodge a BAS, or delete an account |

**Existing Mitigations:**
- All 19 privilege-sensitive actions are logged at INFO level with structured fields:
  - `event: "privilege_check"`
  - `action`, `userId`, `organisationId`, `role`, `homeOrgId`, `requestId`
  - Message format: `"Privilege-sensitive action: {action} by {role} user {userId}"`
- AuditLog records every CREATE, UPDATE, DELETE, ACCESS operation with:
  - `actorUserId`: the user who performed the action
  - `requestId`: correlation ID for request tracing
  - `organisationId`: the tenant context
  - `changes`: JSON diff of old/new values
- AuditLog is **immutable** (cannot be updated or deleted via application layer)
- Hash chain enables tamper detection across the full audit trail
- SecurityAuditLog captures authentication and authorization events independently

**Residual Risk:** Low. Comprehensive logging with immutability provides strong non-repudiation.

---

### 4.4 Information Disclosure

Information disclosure threats target confidentiality -- sensitive data is exposed to unauthorized parties.

#### I-01: Cross-Tenant Data Leak

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | Critical |
| **Threat**       | User in Organisation A accesses data belonging to Organisation B |
| **Attack Vector**| Concurrent request race condition, crafted API parameters, agent switching exploits |

**Existing Mitigations:**
- **AsyncLocalStorage-based tenant isolation**: each HTTP request gets its own tenant context via `AsyncLocalStorage`, preventing cross-request contamination in concurrent environments
- **Prisma middleware** automatically injects `organisationId` filter on all queries for 21 tenant-scoped models:
  `Period`, `Account`, `LedgerEntry`, `ConnectorCredential`, `ConnectorIntegration`, `ConnectorSyncLog`, `ConnectorAccountMapping`, `RegulatorToken`, `AuditLog`, `SecurityAuditLog`, `IdempotencyRecord`, `EvidencePack`, `Obligation`, `Alert`, `Incident`, `User`, `BasReturn`, `LearnProgress`, `LearnCertificate`, `AiAnomalyAlert`, `AiChatMessage`, `PayToAgreement`, `PayToPayment`
- **Default-deny**: queries on tenant-scoped models without a tenant context are rejected
- **Cross-tenant write rejection**: explicit `organisationId` mismatch on create/update throws error
- Agent multi-org switching validates `AgentClientAccess` record (not revoked, not expired)
- Agent access levels (FULL, READ_ONLY, LIMITED) enforced at middleware layer

**Residual Risk:** Low. Comprehensive DB-level enforcement. Raw SQL queries (used in auth flows) bypass middleware but are limited to email lookup and user retrieval.

#### I-02: Connector Credential Exposure

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | High |
| **Threat**       | Attacker reads plaintext credentials for connected accounting/payroll systems |
| **Attack Vector**| Database dump, backup exposure, API response leakage |

**Existing Mitigations:**
- Connector credentials encrypted with **AES-256-GCM** before storage
- Encryption key stored in environment variable (`CONNECTOR_ENCRYPTION_KEY`)
- Decryption performed only at point of use (connector sync operations)
- `ConnectorCredential` model classified as sensitive (blocked for LIMITED access agents)
- Connector read API returns metadata only (credentials never in response body)

**Residual Risk:** Medium. Encryption key compromise exposes all credentials. See Recommended Improvements.

#### I-03: JWT Payload Information Leakage

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | Medium |
| **Threat**       | JWT payload exposes user identity and role information to client-side inspection |
| **Attack Vector**| Base64 decoding of JWT token in browser |

**Existing Mitigations:**
- JWT payload contains only operational identifiers: `sub` (userId), `org` (organisationId), `role`
- No sensitive data (email, password hash, financial data) included in payload
- 15-minute expiry limits the window of exposure
- Agent-specific claims (`homeOrg`, `accessLevel`) are operational, not sensitive

**Residual Risk:** Low. User IDs and role names are not considered sensitive. Organisation IDs are UUIDs with no inherent meaning.

#### I-04: Error Response Information Leakage

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | Medium |
| **Threat**       | Stack traces or internal details leak via error responses |
| **Attack Vector**| Triggering application errors via malformed input |

**Existing Mitigations:**
- Structured error handler sanitizes all 500-level errors to generic message: "Internal server error"
- Prisma error codes mapped to safe error codes (e.g., `P2002` returns `CONFLICT` without table names)
- Tenant isolation violations return `"Access denied"` (no model or query details)
- Sentry captures full error details server-side (never sent to client)

**Residual Risk:** Low. Well-structured error handling prevents information leakage.

---

### 4.5 Denial of Service

Denial of service threats target availability -- an attacker prevents legitimate users from accessing the system.

#### D-01: API Rate Exhaustion

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | High |
| **Threat**       | Attacker floods the API with requests to exhaust server resources |
| **Attack Vector**| Automated request tools, botnet |

**Existing Mitigations:**
- **4-tier rate limiting** by endpoint category (IP-based):

| Category   | Limit     | Window  |
|------------|-----------|---------|
| auth       | 20 req    | 60 sec  |
| regulator  | 60 req    | 60 sec  |
| evidence   | 30 req    | 60 sec  |
| default    | 100 req   | 60 sec  |

- Rate limit headers returned on every response: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`
- `429 Too Many Requests` with `Retry-After` header on limit exceeded
- Pluggable backend: in-memory store (single instance) or Redis store (distributed, via `REDIS_URL`)
- Health endpoint (`/health`) excluded from rate limiting
- Rate limiting events logged to SecurityAuditLog

**Residual Risk:** Medium. IP-based limiting can be circumvented by distributed attackers or shared IP (NAT). See Recommended Improvements.

#### D-02: Request Body Amplification

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | Medium |
| **Threat**       | Attacker sends oversized request bodies to exhaust memory or processing |
| **Attack Vector**| Large JSON payloads |

**Existing Mitigations:**
- Fastify `bodyLimit: 1048576` (1 MB maximum body size)
- Zod schema validation rejects malformed payloads early in the request lifecycle
- Prisma query timeouts prevent long-running database operations

**Residual Risk:** Low. 1 MB limit is sufficient for all business operations while preventing abuse.

---

### 4.6 Elevation of Privilege

Elevation of privilege threats target authorization -- an attacker gains higher access than intended.

#### E-01: Horizontal Privilege Escalation (Cross-Tenant)

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | Critical (if not mitigated) |
| **Threat**       | User accesses resources belonging to a different organisation |
| **Attack Vector**| Parameter manipulation (changing organisationId in requests) |

**Existing Mitigations:**
- Tenant context derived from JWT token (not from request parameters)
- Prisma middleware rejects queries where explicit `organisationId` does not match tenant context
- Agent multi-org switching requires valid, non-revoked, non-expired `AgentClientAccess` record
- Agent access levels (FULL, READ_ONLY, LIMITED) enforced at the Prisma middleware layer

**Residual Risk:** Low. Defence-in-depth with multiple enforcement points.

#### E-02: Vertical Privilege Escalation (Role Bypass)

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | High (if not mitigated) |
| **Threat**       | MEMBER user performs OWNER/ADMIN-restricted operations |
| **Attack Vector**| Direct API calls bypassing UI restrictions |

**Existing Mitigations:**
- **Static capability matrix** with 6 roles and 94 actions defined in `packages/shared/src/rbac/capabilities.ts`
- No dynamic permission grants (capabilities are compile-time constants)
- `authorizeOrThrow()` called in every route handler before business logic executes
- Role derived from database lookup on every request (not cached from JWT)
- `SYSTEM` role never assigned to human users (internal operations only)
- `ORG_SETTINGS_MANAGE` restricted to OWNER only (not ADMIN)
- Period reopen and delete restricted to OWNER only

**Residual Risk:** Low. Static, auditable capability matrix with server-side enforcement.

#### E-03: Agent Access Level Bypass

| Attribute        | Value |
|------------------|-------|
| **Risk Rating**  | High |
| **Threat**       | Agent with READ_ONLY or LIMITED access performs write operations on client data |
| **Attack Vector**| Direct API calls, crafted requests |

**Existing Mitigations:**
- Access level enforcement at Prisma middleware layer (cannot be bypassed by route code)
- `READ_ONLY`: all write operations (`create`, `update`, `delete`, `createMany`, `upsert`) blocked
- `LIMITED`: all writes blocked AND sensitive models blocked (`ConnectorCredential`, `RegulatorToken`, `SecurityAuditLog`)
- Access level stored in JWT (`accessLevel` claim) and set via `setAccessLevel()` in AsyncLocalStorage
- Access level validated against `AgentClientAccess` record in database

**Residual Risk:** Low. Middleware-level enforcement provides strong guarantees.

---

## 5. Risk Summary Matrix

| Threat ID | Threat                            | STRIDE    | Inherent Risk | Mitigated Risk | Status      |
|-----------|-----------------------------------|-----------|---------------|----------------|-------------|
| S-01      | JWT Token Forgery                 | Spoofing  | Critical      | Low            | Mitigated   |
| S-02      | Refresh Token Theft               | Spoofing  | High          | Medium         | Partially Mitigated |
| S-03      | Header Auth Bypass (Production)   | Spoofing  | Critical      | Negligible     | Mitigated   |
| S-04      | Regulator Token Impersonation     | Spoofing  | High          | Medium         | Partially Mitigated |
| T-01      | Ledger Entry Modification         | Tampering | Critical      | Low            | Mitigated   |
| T-02      | Audit Log Corruption              | Tampering | Critical      | Low            | Mitigated   |
| T-03      | Evidence Pack Alteration          | Tampering | High          | Low            | Mitigated   |
| R-01      | Denial of Privileged Operations   | Repudiation | High        | Low            | Mitigated   |
| I-01      | Cross-Tenant Data Leak            | Info Disc | Critical      | Low            | Mitigated   |
| I-02      | Connector Credential Exposure     | Info Disc | High          | Medium         | Partially Mitigated |
| I-03      | JWT Payload Leakage               | Info Disc | Medium        | Low            | Mitigated   |
| I-04      | Error Response Leakage            | Info Disc | Medium        | Low            | Mitigated   |
| D-01      | API Rate Exhaustion               | DoS       | High          | Medium         | Partially Mitigated |
| D-02      | Request Body Amplification        | DoS       | Medium        | Low            | Mitigated   |
| E-01      | Cross-Tenant Privilege Escalation | EoP       | Critical      | Low            | Mitigated   |
| E-02      | Vertical Privilege Escalation     | EoP       | High          | Low            | Mitigated   |
| E-03      | Agent Access Level Bypass         | EoP       | High          | Low            | Mitigated   |
| T-04      | Duplicate Transaction Injection   | Tampering | High          | Low            | Mitigated   |
| T-05      | SQL Injection                     | Tampering | High          | Low            | Mitigated   |

---

## 6. Residual Risks

The following residual risks remain after all current mitigations are applied:

| ID    | Residual Risk                                    | Current Rating | Justification |
|-------|--------------------------------------------------|----------------|---------------|
| RR-01 | Refresh token not rotated on use                 | Medium         | Same token valid for full 7-day window; theft grants extended access |
| RR-02 | Audit hash chain recomputable by DB admin        | Low            | Attacker with raw SQL access could recompute full chain |
| RR-03 | Connector encryption key is single point of failure | Medium      | Key compromise exposes all connector credentials |
| RR-04 | IP-based rate limiting bypassable via distributed IPs | Medium   | Botnets or cloud proxies can distribute across many IPs |
| RR-05 | Regulator token is an opaque bearer secret       | Medium         | No additional authentication factor required |
| RR-06 | Raw SQL queries in auth flow bypass tenant isolation | Low        | Limited to email lookup and user retrieval; no write operations |

---

## 7. Recommended Improvements

| Priority | Recommendation                                              | Addresses      | Effort |
|----------|-------------------------------------------------------------|----------------|--------|
| P1       | Implement refresh token rotation (new token issued on each refresh) | RR-01 | Medium |
| P1       | Add WAF (AWS WAF or Cloudflare) for DDoS protection and geo-blocking | RR-04 | Medium |
| P2       | Implement audit log anchoring to external immutable store (e.g., S3 with Object Lock, blockchain timestamp) | RR-02 | High |
| P2       | Implement per-user rate limiting in addition to per-IP      | RR-04          | Low    |
| P2       | Rotate connector encryption key with re-encryption migration support | RR-03 | Medium |
| P3       | Add TOTP/FIDO2 multi-factor authentication for OWNER/ADMIN roles | S-04, E-02 | High |
| P3       | Add mutual TLS for regulator token authentication           | RR-05          | High   |
| P3       | Implement database-level Row Level Security (RLS) as secondary tenant isolation | RR-06 | High |
| P3       | Add HMAC signature to JWT secret derivation to prevent algorithm confusion | S-01 | Low |
| P4       | Implement certificate pinning for external connector API calls | I-02        | Medium |
| P4       | Add Content Security Policy (CSP) headers to webapp         | I-03           | Low    |

---

## Document Control

| Version | Date       | Author         | Changes                  |
|---------|------------|----------------|--------------------------|
| 1.10.0  | 2026-02-13 | Security Team  | Initial threat model     |
