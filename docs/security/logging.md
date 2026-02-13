# Security Logging and Audit Trail

| Field             | Value                                      |
|-------------------|--------------------------------------------|
| **Document ID**   | SEC-LOG-001                                |
| **Version**       | 1.10.0                                     |
| **Date**          | 2026-02-13                                 |
| **Classification**| CONFIDENTIAL                               |
| **Scope**         | ClearCompliance Platform Logging Architecture |
| **Regulatory Basis** | Taxation Administration Act 1953 (Cth), ATO Record Keeping Requirements |
| **Status**        | Active                                     |

---

## Table of Contents

1. [Compliance Audit Log](#1-compliance-audit-log)
2. [Hash Chain Construction](#2-hash-chain-construction)
3. [Security Audit Log](#3-security-audit-log)
4. [Privilege-Sensitive Operation Logging](#4-privilege-sensitive-operation-logging)
5. [Request Logging](#5-request-logging)
6. [Error Logging and Sentry Integration](#6-error-logging-and-sentry-integration)
7. [Retention and Access Controls](#7-retention-and-access-controls)
8. [Log Verification Procedures](#8-log-verification-procedures)

---

## 1. Compliance Audit Log

The compliance audit log (`AuditLog` model) is the primary record of all data mutations and access events within the platform. It is designed to meet Australian Taxation Office (ATO) record-keeping requirements and provide a tamper-evident audit trail for regulatory inspection.

### 1.1 Immutability Guarantee

The AuditLog model is protected by the Prisma immutability middleware, which blocks all `update`, `updateMany`, `delete`, and `deleteMany` operations at the database query layer. Any attempt to modify or remove an audit log entry results in a `403 IMMUTABILITY_VIOLATION` error.

This guarantee is enforced regardless of the caller's role, including SYSTEM. The only way to bypass immutability is via direct database access outside the application layer.

### 1.2 Data Model

**Table:** `audit_logs`

| Column           | Type         | Nullable | Description                                              |
|------------------|-------------|----------|----------------------------------------------------------|
| `id`             | String (CUID) | No     | Unique identifier                                         |
| `organisationId` | String       | No       | Tenant identifier (scoped by tenant isolation middleware) |
| `entityType`     | String       | No       | Type of affected entity (e.g., `LedgerEntry`, `Period`, `ConnectorCredential`) |
| `entityId`       | String       | No       | Identifier of the affected entity                        |
| `action`         | String       | No       | Operation type: `CREATE`, `UPDATE`, `DELETE`, `ACCESS`   |
| `actorUserId`    | String       | Yes      | User who performed the action (`null` for system operations) |
| `requestId`      | String       | Yes      | Correlation ID from `X-Request-ID` header for request tracing |
| `previousHash`   | String       | Yes      | Hash of the preceding audit event (`null` for the first event in the chain) |
| `currentHash`    | String       | No       | SHA-256 hash of the canonical JSON representation of this event |
| `changes`        | Text         | Yes      | JSON-encoded diff: `{field: {old: value, new: value}}`   |
| `metadata`       | Text         | Yes      | Additional context as JSON (e.g., IP address, user agent) |
| `createdAt`      | Timestamptz  | No       | Event timestamp (PostgreSQL `TIMESTAMPTZ`, auto-set)     |

**Indexes:**

| Index                                          | Purpose                            |
|------------------------------------------------|------------------------------------|
| `(organisationId, entityType, entityId)`       | Entity-scoped audit trail lookup   |
| `(organisationId, createdAt)`                  | Chronological audit log retrieval  |
| `(currentHash)`                                | Hash chain verification            |
| `(requestId)`                                  | Request correlation                |

### 1.3 Audit Actions

| Action   | Code       | Triggered By                                              |
|----------|------------|-----------------------------------------------------------|
| Create   | `CREATE`   | New entity created (ledger entry, period, account, etc.)  |
| Update   | `UPDATE`   | Entity modified (status change, settings update, etc.)    |
| Delete   | `DELETE`   | Entity deleted or soft-deleted                            |
| Access   | `ACCESS`   | Sensitive data accessed (regulator views, evidence reads) |

### 1.4 Concurrency Control

Audit event emission uses PostgreSQL advisory locks to serialize concurrent writes within a single organisation:

```sql
SELECT pg_advisory_xact_lock(hashtext($organisationId))
```

This ensures:
- The `previousHash` chain link is computed against the correct preceding event.
- Concurrent requests within the same organisation do not produce duplicate or out-of-order chain links.
- The lock is transaction-scoped (`pg_advisory_xact_lock`, not `pg_advisory_lock`) and is automatically released on transaction commit or rollback.

### 1.5 Transaction Handling

The `AuditLogService.emitAuditEvent()` method detects whether it is running inside an existing Prisma transaction:

- **Outside a transaction:** Wraps the audit event emission in a new `$transaction` block (advisory lock + find previous + create new).
- **Inside a transaction:** Executes directly against the transaction client (advisory lock + find previous + create new within the parent transaction).

This ensures audit events are atomic with the business operations they record.

---

## 2. Hash Chain Construction

### 2.1 Hash Computation

Each audit event's `currentHash` is computed as follows:

```
currentHash = SHA-256( canonicalJson(eventFields) )
```

Where `eventFields` is the canonical JSON representation of:

```typescript
{
  organisationId: string,     // Tenant identifier
  entityType: string,         // Entity type
  entityId: string,           // Entity identifier
  action: string,             // CREATE | UPDATE | DELETE | ACCESS
  actorUserId: string | null, // Actor user ID
  requestId: string | null,   // Request correlation ID
  changes: object | null,     // Change diff
  metadata: object | null,    // Additional context
  previousHash: string | null // Hash of preceding event (null for first)
}
```

### 2.2 Canonical JSON

The `canonicalJson()` function produces a deterministic JSON string by:
1. Sorting object keys alphabetically at all nesting levels.
2. Removing `undefined` values.
3. Serializing `null` values explicitly.
4. Using no whitespace (compact representation).

This ensures that the same logical event always produces the same hash, regardless of property insertion order or serialization differences.

**Implementation:** `packages/shared/src/utils/hash.ts` (`canonicalJson` and `sha256` functions).

### 2.3 Chain Structure

```
  Event 1 (first in org)          Event 2                       Event 3
  +------------------------+      +------------------------+    +------------------------+
  | previousHash: null     |      | previousHash: H1       |    | previousHash: H2       |
  | entityType: "Period"   |      | entityType: "Account"  |    | entityType: "Ledger"   |
  | action: "CREATE"       |      | action: "CREATE"       |    | action: "CREATE"       |
  | ...                    |      | ...                    |    | ...                    |
  | currentHash: H1        |      | currentHash: H2        |    | currentHash: H3        |
  |  = SHA-256(canonical(  |      |  = SHA-256(canonical(  |    |  = SHA-256(canonical(  |
  |    fields + null))     |      |    fields + H1))       |    |    fields + H2))       |
  +------------------------+      +------------------------+    +------------------------+
           |                               |                             |
           +---------- chain link ---------+---------- chain link ------+
```

### 2.4 Tamper Detection

If any event in the chain is modified (including insertion, deletion, or field change):

1. The modified event's recomputed hash will not match its stored `currentHash`.
2. All subsequent events will have `previousHash` values that do not match the preceding event's `currentHash`.
3. The chain verification algorithm detects the first broken link and reports the event ID and hash mismatch.

### 2.5 Chain Verification Algorithm

`AuditLogService.verifyChain(organisationId)` performs the following:

```
1. Fetch all audit events for the organisation, ordered by createdAt ASC
2. If no events exist, return { valid: true, totalEvents: 0, verifiedEvents: 0 }
3. Initialize expectedPreviousHash = null
4. For each event in chronological order:
   a. Verify event.previousHash === expectedPreviousHash
      - If mismatch: return { valid: false, brokenAt: { eventId, expected, actual } }
   b. Recompute hash from event fields + previousHash
   c. Verify computedHash === event.currentHash
      - If mismatch: return { valid: false, brokenAt: { eventId, expected, actual } }
   d. Set expectedPreviousHash = event.currentHash
   e. Increment verifiedEvents counter
5. Return { valid: true, totalEvents, verifiedEvents }
```

**API Endpoint:** `GET /v1/audit/verify`
**Required Capability:** `audit:verify` (OWNER, ADMIN, REGULATOR_READONLY, AGENT, SYSTEM)

---

## 3. Security Audit Log

The security audit log (`SecurityAuditLog` model) is a separate logging facility focused on authentication, authorization, and security-specific events. It operates independently from the compliance audit log and is designed for security monitoring and incident response.

### 3.1 Data Model

**Table:** `security_audit_logs`

| Column           | Type         | Nullable | Description                                          |
|------------------|-------------|----------|------------------------------------------------------|
| `id`             | UUID         | No       | Unique identifier (`gen_random_uuid()`)              |
| `eventType`      | VARCHAR(50)  | No       | Security event type (see Event Types below)          |
| `severity`       | Enum         | No       | Event severity: `INFO`, `WARNING`, `ERROR`, `CRITICAL` |
| `userId`         | VARCHAR(255) | Yes      | User associated with the event                       |
| `organisationId` | VARCHAR(255) | Yes      | Organisation context                                 |
| `ipAddress`      | INET         | Yes      | Client IP address (supports IPv4 and IPv6)           |
| `userAgent`      | Text         | Yes      | Client user-agent string                             |
| `requestId`      | VARCHAR(255) | Yes      | Request correlation ID                               |
| `endpoint`       | VARCHAR(500) | Yes      | API endpoint (URL path)                              |
| `method`         | VARCHAR(10)  | Yes      | HTTP method (GET, POST, PUT, DELETE)                 |
| `message`        | Text         | Yes      | Human-readable event description                     |
| `details`        | JSONB        | Yes      | Structured event details (reason, context, etc.)     |
| `riskScore`      | Integer      | No       | Risk score (0-100, default 0)                        |
| `blocked`        | Boolean      | No       | Whether the request was blocked (default false)      |
| `createdAt`      | Timestamptz  | No       | Event timestamp                                      |

**Indexes:**

| Index                                          | Purpose                            |
|------------------------------------------------|------------------------------------|
| `(eventType, createdAt DESC)`                  | Event-type filtering with recency  |
| `(ipAddress)`                                  | IP-based threat hunting            |
| `(userId, createdAt DESC)`                     | User activity timeline             |
| `(organisationId, createdAt DESC)`             | Org-scoped security review         |

### 3.2 Security Event Types

| Event Type           | Severity  | Risk Score | Description                                          |
|----------------------|-----------|------------|------------------------------------------------------|
| `AUTH_SUCCESS`       | INFO      | 0          | Successful user authentication                       |
| `AUTH_FAILURE`       | WARNING   | 30         | Failed authentication attempt (wrong password, etc.) |
| `AUTH_LOCKOUT`       | ERROR     | 80         | Account locked due to repeated failures              |
| `AUTHZ_DENIED`      | WARNING   | 40         | Authorization check denied (insufficient permissions)|
| `RATE_LIMITED`       | WARNING   | 50         | Request rate limit exceeded                          |
| `SUSPICIOUS_REQUEST` | ERROR     | 70         | Suspicious activity detected                         |
| `TOKEN_ISSUED`       | INFO      | 0          | Token (regulator, refresh) issued                    |
| `TOKEN_REVOKED`      | INFO      | 0          | Token revoked                                        |
| `TOKEN_EXPIRED_USE`  | WARNING   | 20         | Attempt to use an expired token                      |
| `CREDENTIAL_CHANGE`  | INFO      | 10         | Password or credential changed                       |
| `ROLE_CHANGE`        | INFO      | 10         | User role modified                                   |
| `DATA_EXPORT`        | INFO      | 0          | Data exported (evidence pack, report)                |
| `CONFIG_CHANGE`      | INFO      | 10         | Organisation or system configuration changed         |

### 3.3 Risk Score Calculation

Risk scores are assigned statically based on event type:

| Score Range | Classification | Action Required                          |
|-------------|----------------|------------------------------------------|
| 0-19        | Informational  | No action; routine logging               |
| 20-39       | Low            | Monitor for patterns                     |
| 40-59       | Medium         | Review within 24 hours                   |
| 60-79       | High           | Review within 4 hours                    |
| 80-100      | Critical       | Immediate investigation required         |

### 3.4 Resilience Design

Security audit logging is designed to **never block business operations**:

```typescript
try {
  await prisma.securityAuditLog.create({ data: { ... } });
} catch (error) {
  // Log to console but don't fail the request
  console.error('Failed to log security event:', error);
}
```

If the security audit log write fails (database unavailable, constraint violation), the error is logged to `stderr` and the original request proceeds normally. This design prevents security logging from becoming a denial-of-service vector.

### 3.5 Sensitive Model Classification

`SecurityAuditLog` is classified as a **sensitive model** in the tenant isolation middleware. This means:
- AGENT users with `LIMITED` access level cannot read security audit logs.
- AGENT users with `READ_ONLY` or `FULL` access level can read security audit logs.
- Standard RBAC permissions apply (no dedicated security audit log read action; access is through `audit:read`).

---

## 4. Privilege-Sensitive Operation Logging

### 4.1 Definition

19 actions are classified as privilege-sensitive (defined in `packages/shared/src/rbac/authorize.ts` as `PRIVILEGE_SENSITIVE_ACTIONS`). These actions represent destructive, administrative, or financially significant operations that require elevated audit scrutiny.

### 4.2 Logging Mechanism

When `requireRole(request, action)` is called and the action is privilege-sensitive, a structured log entry is emitted via the Fastify logger at INFO level:

```typescript
request.server?.log?.info(
  {
    event: 'privilege_check',
    action,
    userId: auth.userId,
    organisationId: auth.organisationId,
    role: auth.role,
    homeOrgId: auth.homeOrgId,
    requestId: request.id,
  },
  `Privilege-sensitive action: ${action} by ${auth.role} user ${auth.userId}`,
);
```

### 4.3 Structured Fields

| Field            | Type   | Description                                              |
|------------------|--------|----------------------------------------------------------|
| `event`          | String | Always `"privilege_check"`                               |
| `action`         | String | The privilege-sensitive action code (e.g., `bas:lodge`)  |
| `userId`         | String | CUID of the user performing the action                   |
| `organisationId` | String | CUID of the tenant context                               |
| `role`           | String | User's role (OWNER, ADMIN, AGENT, etc.)                  |
| `homeOrgId`      | String | Agent's home organisation (present only for switched agents, otherwise `undefined`) |
| `requestId`      | String | Fastify-generated request ID for correlation             |

### 4.4 Complete List of Privilege-Sensitive Actions

```
period:lock, period:reopen, period:delete, period:archive,
account:delete,
ledger:create, ledger:recompute,
evidence:generate,
allocation:execute,
reconciliation:reconcile,
bas:prepare, bas:lodge,
regulator-token:issue, regulator-token:revoke,
org:users:manage, org:settings:manage,
payto:manage,
agent:client:grant, agent:client:revoke
```

### 4.5 Dual Logging

Privilege-sensitive operations produce two independent log records:

1. **Structured application log** (via Fastify logger, `request.server.log.info`) -- Captures the authorization decision with full context. Suitable for log aggregation systems (CloudWatch, Datadog, ELK).

2. **Compliance audit log** (via `AuditLogService.emitAuditEvent`) -- Captures the data mutation with entity type, entity ID, changes, and hash chain. Suitable for regulatory inspection and tamper detection.

These two records are linked by the `requestId` field, enabling correlation between the authorization decision and the resulting data change.

---

## 5. Request Logging

### 5.1 Request Logger Middleware

**Location:** `apps/api-gateway/src/middleware/requestLogger.ts`
**Hook:** Fastify `onResponse` (executes after the response has been sent)

Every HTTP request (except `/health` liveness probes) is logged with the following structured fields:

| Field            | Type     | Description                                           |
|------------------|----------|-------------------------------------------------------|
| `timestamp`      | ISO 8601 | Response completion time                              |
| `requestId`      | String   | Fastify-generated unique request identifier           |
| `method`         | String   | HTTP method (GET, POST, PUT, DELETE, PATCH)           |
| `url`            | String   | Request URL path                                      |
| `statusCode`     | Number   | HTTP response status code                             |
| `durationMs`     | Number   | Request duration in milliseconds (rounded to 2 decimals) |
| `organisationId` | String   | Tenant context (from `request.auth`, if authenticated)|
| `userId`         | String   | Authenticated user ID (from `request.auth`)           |
| `userAgent`      | String   | Client user-agent header                              |
| `ip`             | String   | Client IP address                                     |
| `contentLength`  | Number   | Response content-length (if set)                      |

### 5.2 In-Memory Ring Buffer

Request logs are stored in an in-memory ring buffer with a maximum capacity of 10,000 entries. When the buffer is full, the oldest entries are evicted.

```
Capacity: MAX_LOG_SIZE = 10,000 entries
Eviction: splice(0, length - MAX_LOG_SIZE) when overflow detected
Access:   getRequestLog(limit) returns most recent entries (reversed order)
```

**Production consideration:** The in-memory buffer is intended for development and single-instance deployments. Production systems should flush to a persistent store or log aggregation service (CloudWatch Logs, Elasticsearch, etc.).

### 5.3 Sensitive Header Scrubbing

The request logger does **not** capture the following sensitive headers:
- `authorization` (contains Bearer tokens)
- `cookie` (may contain session data)

These headers are excluded from the log entry. Only the `user-agent` header is captured.

---

## 6. Error Logging and Sentry Integration

### 6.1 Sentry Configuration

**Location:** `apps/api-gateway/src/server.ts`

```typescript
Sentry.init({
  dsn: process.env.SENTRY_DSN,      // Optional; disabled if not set
  tracesSampleRate:
    config.nodeEnv === 'production'
      ? 0.1                          // 10% sampling in production
      : 1.0,                         // 100% sampling in development
});
```

| Environment  | Sample Rate | DSN Required |
|-------------|-------------|--------------|
| Production  | 10%         | Optional (Sentry disabled if `SENTRY_DSN` not set) |
| Development | 100%        | Optional     |

### 6.2 Error Capture Points

Sentry captures exceptions at the following points in the error handler (`apps/api-gateway/src/middleware/errorHandler.ts`):

| Error Type              | Sentry Capture | HTTP Status | Client Response                    |
|-------------------------|----------------|-------------|-------------------------------------|
| `VersionConflictError`  | No             | 409         | `CONFLICT` with message             |
| `AuthorizationError`    | No             | 403         | `AUTHORIZATION_ERROR` with message  |
| `ZodError`              | No             | 400         | `VALIDATION_ERROR` with details     |
| `PrismaClientKnownRequestError` (P2002) | No | 409    | `CONFLICT` with meta               |
| `PrismaClientKnownRequestError` (other) | No | 400    | `DATABASE_ERROR` with Prisma code   |
| Immutability violation  | No             | 403         | `IMMUTABILITY_VIOLATION`            |
| Tenant isolation violation | No          | 403         | `AUTHORIZATION_ERROR: Access denied`|
| Access level violation  | No             | 403         | `AUTHORIZATION_ERROR` with message  |
| Not found               | No             | 404         | `NOT_FOUND` with message            |
| Fastify-shaped errors   | No             | Varies      | Appropriate error code              |
| **Generic Error**       | **Yes**        | 500         | `INTERNAL_ERROR: Internal server error` |
| **Unknown thrown value** | **Yes**       | 500         | `INTERNAL_ERROR: Unexpected error`  |

**Design principle:** Only unexpected 500-level errors are sent to Sentry. Known error types (validation, authorization, conflicts) are handled gracefully without external reporting.

### 6.3 Sensitive Data Scrubbing

Before Sentry captures an exception:
- The error handler sanitizes 500-level responses to a generic message ("Internal server error"), ensuring no internal details (stack traces, database queries, model names) are sent to the client.
- Sentry receives the full exception server-side for debugging purposes.
- Sensitive headers (`authorization`, `cookie`) are scrubbed by Sentry's default integrations before transmission.

---

## 7. Retention and Access Controls

### 7.1 Retention Periods

| Log Type             | Minimum Retention | Basis                                          | Storage          |
|----------------------|-------------------|-------------------------------------------------|------------------|
| Compliance Audit Log | **5 years**       | Taxation Administration Act 1953 (Cth), s. 262A | PostgreSQL       |
| Security Audit Log   | **2 years**       | Security monitoring best practice               | PostgreSQL       |
| Request Log (buffer) | In-memory only    | Development/debugging aid                       | Application heap |
| Application Logs     | Per infrastructure | Log aggregation service retention policy        | CloudWatch / ELK |
| Sentry Events        | Per Sentry plan   | Sentry data retention settings                  | Sentry cloud     |

### 7.2 Compliance Audit Log Retention Rationale

Under the Taxation Administration Act 1953 (Cth), taxpayers and their agents must retain records for the following minimum periods:

| Record Type                        | Retention Period |
|------------------------------------|-----------------|
| Income tax records                 | 5 years from date of lodgement |
| BAS and GST records                | 5 years from date of lodgement |
| FBT records                        | 5 years from date of lodgement |
| Capital gains records              | 5 years from disposal date (or longer if asset held) |
| Superannuation guarantee records   | 5 years from date of contribution |

ClearCompliance applies a **5-year minimum retention** to all audit log records, aligned with the longest standard retention requirement.

### 7.3 Access Controls

| Log Type             | Read Capability  | Verify Capability | Write Capability        |
|----------------------|------------------|-------------------|-------------------------|
| Compliance Audit Log | `audit:read`     | `audit:verify`    | System only (via `AuditLogService`) |
| Security Audit Log   | `audit:read`     | N/A               | System only (via `logSecurityEvent`) |
| Request Log (buffer) | Internal API     | N/A               | Automatic (middleware)  |

**Roles with `audit:read`:** OWNER, ADMIN, MEMBER, REGULATOR_READONLY, AGENT, SYSTEM
**Roles with `audit:verify`:** OWNER, ADMIN, REGULATOR_READONLY, AGENT, SYSTEM

### 7.4 Immutability Controls

| Log Type             | Update Permitted | Delete Permitted | Enforcement Layer      |
|----------------------|------------------|------------------|------------------------|
| Compliance Audit Log | **No**           | **No**           | Prisma immutability middleware |
| Security Audit Log   | Yes (not enforced at middleware) | Yes (not enforced at middleware) | Application convention |
| Request Log (buffer) | N/A (in-memory)  | Yes (`clearRequestLog()` for tests) | N/A |

---

## 8. Log Verification Procedures

### 8.1 Automated Chain Verification

**Endpoint:** `GET /v1/audit/verify`
**Capability Required:** `audit:verify`
**Method:** `AuditLogService.verifyChain(organisationId)`

**Response (success):**
```json
{
  "valid": true,
  "totalEvents": 15432,
  "verifiedEvents": 15432
}
```

**Response (tamper detected):**
```json
{
  "valid": false,
  "totalEvents": 15432,
  "verifiedEvents": 8291,
  "brokenAt": {
    "eventId": "clxyz789...",
    "expectedHash": "a1b2c3d4...",
    "actualHash": "e5f6g7h8..."
  }
}
```

### 8.2 Recommended Verification Schedule

| Frequency  | Trigger                                        | Action                                     |
|------------|------------------------------------------------|--------------------------------------------|
| On-demand  | Regulator audit request                        | Full chain verification via API            |
| Daily      | Automated health check (cron or scheduled task)| Verify chain, alert on failure             |
| On BAS lodgement | `bas:lodge` action triggered              | Verify chain for the period being lodged   |
| On evidence generation | `evidence:generate` triggered       | Verify chain for included periods          |

### 8.3 Investigation Procedure for Chain Break

If chain verification reports `valid: false`:

1. **Identify the broken event:** Note `brokenAt.eventId` from the verification response.
2. **Retrieve the event:** `GET /v1/audit/:eventId` to inspect the full record.
3. **Compare hashes:** Recompute the hash manually using the canonical JSON function and compare with `currentHash`.
4. **Check adjacent events:** Inspect the event immediately before `brokenAt` to confirm its `currentHash` matches `brokenAt.expectedHash` (if not, the preceding event is also compromised).
5. **Check database access logs:** Review PostgreSQL connection logs and query logs for direct SQL modifications.
6. **Escalate:** Report to the organisation OWNER and security team. If regulatory data is affected, notify the relevant tax authority per the organisation's incident response plan.

---

## Document Control

| Version | Date       | Author         | Changes                                |
|---------|------------|----------------|----------------------------------------|
| 1.10.0  | 2026-02-13 | Security Team  | Initial security logging documentation |
