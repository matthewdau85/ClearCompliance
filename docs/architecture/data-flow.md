# Data Flow Architecture

| Field | Value |
|---|---|
| **Document ID** | ARCH-DF-001 |
| **Version** | 1.10.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal / Regulator-Accessible |
| **Owner** | Platform Engineering |
| **Review Cycle** | Quarterly or on data flow change |

---

## 1. Purpose

This document describes every major data flow in the ClearCompliance Automated PAYGW & GST Management System (APGMS). Each flow is documented with: (a) a step-by-step narrative, (b) an ASCII flow diagram, (c) data transformation details, and (d) error handling at each stage.

These flows govern how data enters, moves through, is transformed by, and exits the system. They are the operational backbone for ATO compliance obligations, financial record-keeping, and audit evidence production.

---

## 2. Data Flow Index

| Flow | ID | Critical Path | Audit Trail |
|---|---|---|---|
| Authentication | DF-001 | Yes (all authenticated operations depend on this) | SecurityAuditLog |
| Ledger Posting | DF-002 | Yes (financial record creation) | AuditLog (hash-chained) |
| Period Locking | DF-003 | Yes (freezes financial data for reporting) | AuditLog (hash-chained) |
| BAS Preparation & Lodgement | DF-004 | Yes (ATO tax return submission) | AuditLog (hash-chained) |
| Evidence Pack Generation | DF-005 | Yes (compliance artefact production) | AuditLog (hash-chained) |
| Tax Calculation Pipeline | DF-006 | Yes (PAYGW/GST/Super determination) | None (stateless computation) |
| Agent Organisation Switching | DF-007 | Yes (multi-org access control) | SecurityAuditLog |
| Reconciliation | DF-008 | Yes (lock eligibility determination) | AuditLog (hash-chained) |

---

## 3. Flow Specifications

### DF-001: Authentication

#### 3.1.1 Signup

```
Browser                    API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/auth/signup      |                                  |
  |  { orgName, email, pass }  |                                  |
  |--------------------------->|                                  |
  |                            |  Raw SQL: SELECT COUNT(*)        |
  |                            |  FROM users WHERE email = ?      |
  |                            |--------------------------------->|
  |                            |           count = 0              |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  bcrypt.hash(pass, 12 rounds)    |
  |                            |  [CPU-bound, ~250ms]             |
  |                            |                                  |
  |                            |  $transaction {                  |
  |                            |    INSERT organisations (name)   |
  |                            |    INSERT users (email, hash,    |
  |                            |      role=OWNER, orgId)          |
  |                            |  }                               |
  |                            |--------------------------------->|
  |                            |        org + user created        |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  jwt.sign({ sub, org, role })    |
  |                            |  crypto.randomBytes(48) -> RT    |
  |                            |  sha256(RT) -> tokenHash         |
  |                            |                                  |
  |                            |  INSERT refresh_tokens            |
  |                            |    (userId, orgId, tokenHash,    |
  |                            |     expiresAt = now + 7 days)    |
  |                            |--------------------------------->|
  |                            |         token stored             |
  |                            |<---------------------------------|
  |                            |                                  |
  |  200 { user, org, tokens } |                                  |
  |<---------------------------|                                  |
```

**Data Transformations:**

| Stage | Input | Output | Algorithm |
|---|---|---|---|
| Password hashing | Plaintext password | 60-char bcrypt hash | bcrypt with 12 salt rounds |
| Access token generation | userId, orgId, role | JWT string | HMAC-SHA256, 15-minute expiry |
| Refresh token generation | (none) | 48-byte random token | `crypto.randomBytes(48).toString('base64url')` |
| Refresh token storage | Base64url token | SHA-256 hex digest | `crypto.createHash('sha256')` |

**Error Handling:**

| Stage | Error Condition | HTTP Response | Error Class |
|---|---|---|---|
| Email check | Email already exists | `409 Conflict` | `ConflictError` |
| Password hashing | bcrypt failure | `500 Internal Server Error` | System error |
| Transaction | Database constraint violation | `500 Internal Server Error` | Prisma error |

**Security Notes:**
- The email existence check uses raw SQL (`$queryRaw`) to bypass tenant isolation, because no tenant context exists during signup.
- The user is always created with role `OWNER` (first user in a new organisation).
- The refresh token plaintext is returned to the client exactly once. Only the SHA-256 hash is persisted.

---

#### 3.1.2 Login

```
Browser                    API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/auth/login       |                                  |
  |  { email, password }       |                                  |
  |--------------------------->|                                  |
  |                            |  Raw SQL: SELECT id, email,      |
  |                            |    passwordHash, role, orgId     |
  |                            |    FROM users WHERE email = ?    |
  |                            |    LIMIT 1                       |
  |                            |--------------------------------->|
  |                            |           user row               |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  bcrypt.compare(pass, hash)      |
  |                            |  [CPU-bound, ~250ms]             |
  |                            |                                  |
  |                            |  SELECT * FROM organisations     |
  |                            |    WHERE id = user.orgId         |
  |                            |--------------------------------->|
  |                            |           org row                |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  Generate JWT + Refresh Token    |
  |                            |  (same as signup)                |
  |                            |                                  |
  |  200 { user, org, tokens } |                                  |
  |<---------------------------|                                  |
```

**Error Handling:**

| Stage | Error Condition | HTTP Response | Error Class |
|---|---|---|---|
| User lookup | Email not found | `401 Unauthorized` | `UnauthorizedError` |
| User lookup | No passwordHash (OAuth-only user) | `401 Unauthorized` | `UnauthorizedError` |
| Password comparison | Password mismatch | `401 Unauthorized` | `UnauthorizedError` |
| Organisation lookup | Organisation not found | `401 Unauthorized` | `UnauthorizedError` |

**Security Note:** The error message for both "email not found" and "wrong password" is identical (`"Invalid email or password"`) to prevent user enumeration.

---

#### 3.1.3 Token Refresh

```
Browser                    API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/auth/refresh     |                                  |
  |  { refreshToken }          |                                  |
  |--------------------------->|                                  |
  |                            |  sha256(refreshToken)            |
  |                            |    -> tokenHash                  |
  |                            |                                  |
  |                            |  SELECT * FROM refresh_tokens    |
  |                            |    WHERE tokenHash = ?           |
  |                            |--------------------------------->|
  |                            |         token record             |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  Check: revokedAt IS NULL        |
  |                            |  Check: expiresAt > now()        |
  |                            |                                  |
  |                            |  SELECT id, role, orgId          |
  |                            |    FROM users WHERE id = ?       |
  |                            |--------------------------------->|
  |                            |           user row               |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  jwt.sign({ sub, org, role })    |
  |                            |  [new access token only]         |
  |                            |                                  |
  |  200 { accessToken }       |                                  |
  |<---------------------------|                                  |
```

**Key behaviour:** Refresh does NOT issue a new refresh token. The existing refresh token remains valid until its 7-day expiry or explicit revocation. Only a new 15-minute access token is generated.

---

#### 3.1.4 Logout

```
Browser                    API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/auth/logout      |                                  |
  |  { refreshToken }          |                                  |
  |--------------------------->|                                  |
  |                            |  sha256(refreshToken)            |
  |                            |    -> tokenHash                  |
  |                            |                                  |
  |                            |  UPDATE refresh_tokens           |
  |                            |    SET revokedAt = now()          |
  |                            |    WHERE tokenHash = ?           |
  |                            |    AND revokedAt IS NULL         |
  |                            |--------------------------------->|
  |                            |         rows updated             |
  |                            |<---------------------------------|
  |                            |                                  |
  |  200 { success: true }     |                                  |
  |<---------------------------|                                  |
```

**Note:** Logout is idempotent. Revoking an already-revoked token produces no error. The `WHERE revokedAt IS NULL` clause prevents double-revocation.

---

### DF-002: Ledger Posting

```
Browser                    API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/ledger/entries   |                                  |
  |  Headers:                  |                                  |
  |    Authorization: Bearer   |                                  |
  |    Idempotency-Key: xxx    |                                  |
  |  Body:                     |                                  |
  |    { accountId, periodId,  |                                  |
  |      entryType, amountCents|                                  |
  |      description }         |                                  |
  |--------------------------->|                                  |
  |                            |                                  |
  |                    +-------+-------+                          |
  |                    | Request ID MW |                          |
  |                    +-------+-------+                          |
  |                            |                                  |
  |                    +-------+-------+                          |
  |                    | Rate Limit MW |  Check: 100/min          |
  |                    +-------+-------+                          |
  |                            |                                  |
  |                    +-------+-------+                          |
  |                    | Auth MW       |  Verify JWT              |
  |                    | setTenantCtx  |  Set AsyncLocalStorage   |
  |                    +-------+-------+                          |
  |                            |                                  |
  |                    +-------+-------+                          |
  |                    | Tenant Ctx MW |  (noop - already set)    |
  |                    +-------+-------+                          |
  |                            |                                  |
  |                    +-------+-------+                          |
  |                    | Idempotency MW|  Validate key 8-128 chars|
  |                    +-------+-------+                          |
  |                            |                                  |
  |                    +-------+-------+                          |
  |                    | Route Handler |                          |
  |                    | requireRole(  |                          |
  |                    |  LEDGER_CREATE)|                          |
  |                    +-------+-------+                          |
  |                            |                                  |
  |                            |  Validate: amountCents is Int    |
  |                            |  Validate: amountCents != 0      |
  |                            |  Validate: entryType is valid    |
  |                            |                                  |
  |                            |  SELECT * FROM periods           |
  |                            |    WHERE id = ? AND orgId = ?    |
  |                            |--------------------------------->|
  |                            |         period (status=OPEN)     |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  Check: period.status == OPEN    |
  |                            |                                  |
  |                            |  INSERT ledger_entries            |
  |                            |    (orgId, accountId, periodId,  |
  |                            |     entryType, amountCents,      |
  |                            |     description, idempotencyKey) |
  |                            |  [Tenant isolation auto-injects  |
  |                            |   organisationId]                |
  |                            |--------------------------------->|
  |                            |         entry created            |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  AuditLogService.emitAuditEvent  |
  |                            |  { entityType: LedgerEntry,      |
  |                            |    action: CREATE,                |
  |                            |    previousHash -> currentHash } |
  |                            |--------------------------------->|
  |                            |         audit log created        |
  |                            |<---------------------------------|
  |                            |                                  |
  |  201 { entry }             |                                  |
  |<---------------------------|                                  |
```

**Data Transformations:**

| Stage | Input | Output | Notes |
|---|---|---|---|
| Amount validation | `amountCents` from request body | Integer (validated) | Must be non-zero integer; Prisma enforces `Int` type |
| Tenant injection | (none - auto-injected) | `organisationId` added to INSERT | Tenant isolation middleware |
| Hash chain | Event fields + previousHash | SHA-256 currentHash | Advisory lock serialises concurrent writes |

**Error Handling:**

| Stage | Error Condition | HTTP Response |
|---|---|---|
| Rate limiting | 100+ requests in 60 seconds | `429 Too Many Requests` |
| Authentication | Invalid/expired JWT | `401 Unauthorized` |
| Authorization | Role lacks `ledger:create` | `403 Forbidden` |
| Idempotency | Missing `Idempotency-Key` header | `400 Bad Request` |
| Validation | `amountCents` is zero or non-integer | `400 Bad Request` |
| Period check | Period not found | `404 Not Found` |
| Period check | Period is LOCKED or ARCHIVED | `400 Bad Request` |
| Tenant isolation | Cross-tenant write attempt | `500 Internal Server Error` (should never reach this) |

---

### DF-003: Period Locking

```
Browser                    API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/periods/:id/lock |                                  |
  |  { expectedVersion }       |                                  |
  |--------------------------->|                                  |
  |                            |  [Auth + Tenant + RBAC:          |
  |                            |   period:lock]                   |
  |                            |                                  |
  |                            |  SELECT * FROM periods           |
  |                            |    WHERE id = ? AND orgId = ?    |
  |                            |--------------------------------->|
  |                            |    period (status=OPEN, ver=1)   |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  assertValidTransition(          |
  |                            |    OPEN, LOCKED)  -> OK          |
  |                            |                                  |
  |                            |  Check: expectedVersion == 1     |
  |                            |    -> match, proceed             |
  |                            |                                  |
  |                            |  -- Create Snapshot --           |
  |                            |  Build canonical manifest:       |
  |                            |    { periodId, orgId, type,      |
  |                            |      dates, status, version,     |
  |                            |      lockedAt, lockedByUserId }  |
  |                            |  canonicalJson(manifest)         |
  |                            |  rootHash = sha256(canonical)    |
  |                            |                                  |
  |                            |  INSERT period_snapshots          |
  |                            |    (periodId, rootHash,          |
  |                            |     canonicalManifest)           |
  |                            |--------------------------------->|
  |                            |       snapshot created           |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  -- Lock Period --               |
  |                            |  UPDATE periods                  |
  |                            |    SET status = 'LOCKED',        |
  |                            |        lockedAt = now(),         |
  |                            |        lockedByUserId = ?,       |
  |                            |        version = 2               |
  |                            |    WHERE id = ? AND orgId = ?    |
  |                            |--------------------------------->|
  |                            |        period updated            |
  |                            |<---------------------------------|
  |                            |                                  |
  |  200 { period, snapshot }  |                                  |
  |<---------------------------|                                  |
```

**Data Transformations:**

| Stage | Input | Output | Algorithm |
|---|---|---|---|
| Canonical manifest | Period fields | Deterministic JSON string | `canonicalJson()` -- sorted keys, no whitespace |
| Root hash | Canonical JSON string | 64-char hex SHA-256 digest | `sha256()` |
| Version increment | `version: N` | `version: N + 1` | Integer addition |

**Error Handling:**

| Stage | Error Condition | HTTP Response | Error Class |
|---|---|---|---|
| Period lookup | Not found | `404 Not Found` | `Error` |
| State transition | LOCKED->LOCKED or ARCHIVED->LOCKED | `400 Bad Request` | `PeriodTransitionError` |
| Optimistic lock | `expectedVersion != period.version` | `409 Conflict` | `VersionConflictError` |
| Snapshot unique constraint | Duplicate rootHash for period | `409 Conflict` | Prisma unique constraint error |

---

### DF-004: BAS Preparation and Lodgement

#### 3.4.1 BAS Preparation

```
Browser                    API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/bas/prepare      |                                  |
  |  { periodId,               |                                  |
  |    autoPayOnLodge: true }  |                                  |
  |--------------------------->|                                  |
  |                            |  [Auth + RBAC: bas:prepare]      |
  |                            |                                  |
  |                            |  SELECT * FROM periods           |
  |                            |    WHERE id=? AND orgId=?        |
  |                            |--------------------------------->|
  |                            |   period (status=LOCKED)         |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  Check: status == LOCKED         |
  |                            |                                  |
  |                            |  SELECT * FROM ledger_entries    |
  |                            |    WHERE orgId=? AND periodId=?  |
  |                            |    ORDER BY postedAt, id         |
  |                            |--------------------------------->|
  |                            |   entries[] (all types)          |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  -- Aggregate by entry type --   |
  |                            |  PAYROLL_GROSS  -> W1 (abs sum)  |
  |                            |  PAYGW_WITHHELD -> W2 (sum)      |
  |                            |  W4 = W2                         |
  |                            |  GST_COLLECTED  -> 1A (sum)      |
  |                            |  GST_PAID       -> 1B (abs sum)  |
  |                            |  GST payable = 1A - 1B           |
  |                            |  Label 9 = GST payable + W4     |
  |                            |                                  |
  |                            |  -- Build field mapping --       |
  |                            |  Each BAS field linked to        |
  |                            |  source ledger entry IDs         |
  |                            |                                  |
  |                            |  INSERT bas_returns              |
  |                            |    (orgId, periodId,             |
  |                            |     status='DRAFT',              |
  |                            |     all W/GST/Label fields,      |
  |                            |     fieldMapping JSON)           |
  |                            |--------------------------------->|
  |                            |       basReturn created          |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  AuditLog: CREATE BasReturn      |
  |                            |--------------------------------->|
  |                            |<---------------------------------|
  |                            |                                  |
  |  200 { basReturn }         |                                  |
  |<---------------------------|                                  |
```

**BAS Field Aggregation Table:**

| BAS Field | Label | Source Entry Type | Aggregation | Formula |
|---|---|---|---|---|
| W1 | Total salary & wages | `PAYROLL_GROSS` | `SUM(ABS(amountCents))` | Direct |
| W2 | Amount withheld | `PAYGW_WITHHELD` | `SUM(amountCents)` | Direct |
| W4 | Total PAYGW | (derived) | -- | `W4 = W2` |
| 1A | GST on sales | `GST_COLLECTED` | `SUM(amountCents)` | Direct |
| 1B | GST on purchases | `GST_PAID` | `SUM(ABS(amountCents))` | Direct |
| GST payable | Net GST | (derived) | -- | `1A - 1B` |
| Label 9 | Total payable to ATO | (derived) | -- | `GST payable + W4` |

#### 3.4.2 BAS Lodgement with Auto-Pay

```
Browser                    API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/bas/:id/lodge    |                                  |
  |  { autoPayOverride }       |                                  |
  |--------------------------->|                                  |
  |                            |  [Auth + RBAC: bas:lodge]        |
  |                            |                                  |
  |                            |  $transaction {                  |
  |                            |                                  |
  |                            |    SELECT * FROM bas_returns     |
  |                            |      WHERE id=? AND orgId=?     |
  |                            |  -------------------------------->|
  |                            |    basReturn (status=DRAFT)      |
  |                            |  <--------------------------------|
  |                            |                                  |
  |                            |    Check: status == DRAFT        |
  |                            |                                  |
  |                            |    UPDATE bas_returns             |
  |                            |      SET status='LODGED',        |
  |                            |          lodgedAt=now(),         |
  |                            |          lodgedByUserId=?        |
  |                            |  -------------------------------->|
  |                            |  <--------------------------------|
  |                            |                                  |
  |                            |    AuditLog: DRAFT -> LODGED     |
  |                            |  -------------------------------->|
  |                            |  <--------------------------------|
  |                            |                                  |
  |                            |    -- If autoPayOnLodge --       |
  |                            |                                  |
  |                            |    SELECT * FROM accounts        |
  |                            |      WHERE orgId=?               |
  |                            |      AND isDesignatedTaxAccount  |
  |                            |  -------------------------------->|
  |                            |    taxAccounts[]                 |
  |                            |  <--------------------------------|
  |                            |                                  |
  |                            |    -- PAYGW Payment --           |
  |                            |    Find account: code LIKE PAYGW |
  |                            |    INSERT ledger_entries          |
  |                            |      (entryType=BAS_PAYMENT,     |
  |                            |       amountCents = -W2,         |
  |                            |       idempotencyKey = sha256(   |
  |                            |         "bas_payment_paygw_..."  |
  |                            |       ))                         |
  |                            |  -------------------------------->|
  |                            |    paygwEntry created            |
  |                            |  <--------------------------------|
  |                            |                                  |
  |                            |    -- GST Payment --             |
  |                            |    Find account: code LIKE GST   |
  |                            |    INSERT ledger_entries          |
  |                            |      (entryType=BAS_PAYMENT,     |
  |                            |       amountCents = -(1A-1B),    |
  |                            |       idempotencyKey = sha256(   |
  |                            |         "bas_payment_gst_..."    |
  |                            |       ))                         |
  |                            |  -------------------------------->|
  |                            |    gstEntry created              |
  |                            |  <--------------------------------|
  |                            |                                  |
  |                            |    UPDATE bas_returns             |
  |                            |      SET status='PAID',          |
  |                            |          paidAt=now(),           |
  |                            |          paymentEntryIds=[...]   |
  |                            |  -------------------------------->|
  |                            |  <--------------------------------|
  |                            |                                  |
  |                            |    AuditLog: LODGED -> PAID      |
  |                            |  -------------------------------->|
  |                            |  <--------------------------------|
  |                            |                                  |
  |                            |  } // end $transaction           |
  |                            |                                  |
  |  200 { basReturn(PAID) }   |                                  |
  |<---------------------------|                                  |
```

**BAS State Machine:**

```
  +-------+    lodge    +--------+    pay     +------+
  | DRAFT | ---------> | LODGED | --------> | PAID |
  +-------+            +--------+            +------+
                            |                    ^
                            |  confirmAto        |
                            |  (creates payment  |
                            |   entries if not   |
                            |   already paid)    |
                            +--------------------+
```

**Payment Entry Details:**

| Tax Type | Account Selection | Amount | Description Format |
|---|---|---|---|
| PAYGW | `account.code INCLUDES 'PAYGW'` AND `isDesignatedTaxAccount = true` | `-W2` (negative = withdrawal) | `"BAS payment - PAYGW W2 (Ref: BAS-{id8})"` |
| GST | `account.code INCLUDES 'GST'` AND `isDesignatedTaxAccount = true` | `-(1A - 1B)` (negative = withdrawal) | `"BAS payment - GST 1A-1B (Ref: BAS-{id8})"` |

**Idempotency:** Each payment entry has a deterministic idempotency key derived from `sha256("bas_payment_{type}_{basReturnId}_{amountCents}")`. This prevents duplicate payments on retry.

**Error Handling:**

| Stage | Error Condition | HTTP Response |
|---|---|---|
| BAS lookup | Not found | `404 Not Found` |
| Status check | Not DRAFT | `400 Bad Request` |
| Tax account lookup | No designated tax account found | Payment skipped (no error; 0 entries created) |
| Transaction failure | Any step fails | Entire transaction rolls back; no partial lodgement |

---

#### 3.4.3 ATO Confirmation

```
Browser                    API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/bas/:id/confirm  |                                  |
  |  { atoReferenceNumber }    |                                  |
  |--------------------------->|                                  |
  |                            |  [Auth + RBAC: bas:lodge]        |
  |                            |                                  |
  |                            |  SELECT * FROM bas_returns       |
  |                            |    WHERE id=? AND orgId=?        |
  |                            |--------------------------------->|
  |                            |   basReturn (LODGED or PAID)     |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  Check: status IN (LODGED, PAID) |
  |                            |  Check: atoReferenceNumber NULL  |
  |                            |                                  |
  |                            |  If LODGED (unpaid):             |
  |                            |    Create payment entries        |
  |                            |    -> PAID + ref number          |
  |                            |  If PAID:                        |
  |                            |    Store ref number only         |
  |                            |                                  |
  |  200 { basReturn }         |                                  |
  |<---------------------------|                                  |
```

---

### DF-005: Evidence Pack Generation

```
Browser                    API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/evidence/        |                                  |
  |    generate                |                                  |
  |  { periodId }              |                                  |
  |--------------------------->|                                  |
  |                            |  [Auth + RBAC:                   |
  |                            |   evidence:generate]             |
  |                            |                                  |
  |                            |  -- Step 1: Verify Period --     |
  |                            |  SELECT * FROM periods           |
  |                            |    WHERE id=? AND orgId=?        |
  |                            |--------------------------------->|
  |                            |   period (status=LOCKED)         |
  |                            |<---------------------------------|
  |                            |  Check: status == LOCKED         |
  |                            |                                  |
  |                            |  -- Step 2: Fetch Entries --     |
  |                            |  SELECT * FROM ledger_entries    |
  |                            |    WHERE periodId=? AND orgId=?  |
  |                            |    ORDER BY createdAt, id        |
  |                            |--------------------------------->|
  |                            |   entries[]                      |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  -- Step 3: Fetch Accounts --    |
  |                            |  SELECT * FROM accounts          |
  |                            |    WHERE id IN (...)             |
  |                            |    AND orgId=?                   |
  |                            |--------------------------------->|
  |                            |   accounts[]                     |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  -- Step 4: Compute Balances --  |
  |                            |  For each entry:                 |
  |                            |    balance[accountId] +=         |
  |                            |      entry.amountCents           |
  |                            |                                  |
  |                            |  -- Step 5: Fetch Audit Events --|
  |                            |  SELECT * FROM audit_logs        |
  |                            |    WHERE orgId=?                 |
  |                            |    AND createdAt BETWEEN         |
  |                            |      period.start AND period.end |
  |                            |    ORDER BY createdAt ASC        |
  |                            |--------------------------------->|
  |                            |   auditEvents[]                  |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  -- Step 6: Build 4 Files --     |
  |                            |  period.json                     |
  |                            |  ledger_snapshot.json            |
  |                            |    (includes rootHash =          |
  |                            |     sha256(canonical(entries     |
  |                            |       + balances)))              |
  |                            |  audit_chain.json                |
  |                            |  run_metadata.json               |
  |                            |                                  |
  |                            |  -- Step 7: Build Manifest --    |
  |                            |  For each file:                  |
  |                            |    sha256(fileContent)           |
  |                            |    Buffer.byteLength(content)    |
  |                            |                                  |
  |                            |  -- Step 8: Sign Manifest --     |
  |                            |  Check EVIDENCE_SIGNING_KEY      |
  |                            |  manifestHash = sha256(          |
  |                            |    canonicalJson(manifestBase))  |
  |                            |  signature = Ed25519.sign(       |
  |                            |    manifestHash, signingKey)     |
  |                            |                                  |
  |                            |  -- Step 9: Assemble Pack --     |
  |                            |  manifest.json = manifestBase    |
  |                            |    + signature                   |
  |                            |                                  |
  |  200 { manifest, files }   |                                  |
  |<---------------------------|                                  |
```

**Evidence Pack File Structure:**

| File | Contents | Hash Chain |
|---|---|---|
| `period.json` | Period metadata (id, type, dates, status, version, lockedAt, lockedByUserId) | SHA-256 checksum in manifest |
| `ledger_snapshot.json` | All entries + computed balances + `rootHash` (SHA-256 of canonical entries+balances) | SHA-256 checksum in manifest |
| `audit_chain.json` | Audit events with `previousHash -> currentHash` chain, `firstHash`, `lastHash` | SHA-256 checksum in manifest |
| `run_metadata.json` | Generator version, timestamp, environment, checksum algorithm | SHA-256 checksum in manifest |
| `manifest.json` | File inventory with SHA-256 checksums + Ed25519 signature | Self-referential (signed) |

**Cryptographic Operations:**

| Operation | Algorithm | Input | Output |
|---|---|---|---|
| Root hash | SHA-256 | Canonical JSON of (entries + balances) | 64-char hex digest |
| File checksums | SHA-256 | Raw JSON content of each file | 64-char hex digest |
| Manifest signature | Ed25519 | SHA-256 of canonical manifest (pre-signature) | Base64-encoded signature |

**Error Handling:**

| Stage | Error Condition | HTTP Response |
|---|---|---|
| Period lookup | Not found | `404 Not Found` |
| Period status | Not LOCKED | `400 Bad Request` |
| Signing key | `EVIDENCE_SIGNING_KEY` not set | `500 Internal Server Error` |

---

### DF-006: Tax Calculation Pipeline

```
Browser                    API Gateway                    Tax Calculators
  |                            |                                |
  |  POST /v1/tax/calculate    |                                |
  |  { calculationType,        |                                |
  |    inputs }                |                                |
  |--------------------------->|                                |
  |                            |  [Auth + RBAC: tax:calculate]  |
  |                            |                                |
  |                            |  TaxFacade.calculate(type, in) |
  |                            |------------------------------->|
  |                            |                                |
  |                            |  switch(calculationType) {     |
  |                            |    'PAYGW' -> PAYGWCalculator  |
  |                            |    'GST'   -> GSTCalculator    |
  |                            |    'SUPER' -> SuperCalculator  |
  |                            |    'FBT'   -> FBTCalculator    |
  |                            |    'MEDICARE' -> MedicareCalc  |
  |                            |    'PAYGI' -> PAYGICalculator  |
  |                            |  }                             |
  |                            |                                |
  |                            |  -- Deterministic Calc --      |
  |                            |  All inputs are integers       |
  |                            |  All operations are integer    |
  |                            |  No external state accessed    |
  |                            |  No database queries           |
  |                            |                                |
  |                            |  <- typed result               |
  |                            |<-------------------------------|
  |                            |                                |
  |  200 { result }            |                                |
  |<---------------------------|                                |
```

**Calculator Dispatch Table:**

| Calculator | Input | Output | Reference |
|---|---|---|---|
| `PAYGWCalculator` | Gross earnings (cents), pay frequency, tax-free threshold election | Withholding amount (cents) | ATO NAT 1004 Schedule 1 coefficients |
| `GSTCalculator` | Supply amount (cents), supply type (taxable/GST-free/input-taxed) | GST component (cents) | GST rate: 10% (1/11 of GST-inclusive) |
| `SuperCalculator` | Ordinary time earnings (cents), quarter | SG contribution (cents) | SG rate: 11.5% (2025-26 FY) |
| `FBTCalculator` | Taxable value (cents), Type 1 or Type 2 | FBT amount (cents) | 47% rate, Type 1 gross-up 2.0802, Type 2 gross-up 1.8868 |
| `MedicareCalculator` | Taxable income (cents), family status | Medicare levy (cents) | 2% of taxable income (thresholds apply) |
| `PAYGICalculator` | Business income (cents), instalment rate | PAYG instalment (cents) | Rate method or instalment amount method |

**Key property:** All tax calculations are pure functions. They take integer inputs and produce integer outputs with no side effects, no database queries, and no external API calls. This makes them deterministic and independently testable.

**Error Handling:**

| Stage | Error Condition | HTTP Response |
|---|---|---|
| Calculator dispatch | Unknown `calculationType` | `400 Bad Request` |
| Input validation | Missing required fields | `400 Bad Request` |
| Calculation | Negative input where unsigned expected | `400 Bad Request` |

---

### DF-007: Agent Organisation Switching

```
Agent Browser              API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/organisations/   |                                  |
  |    clients/:clientId/      |                                  |
  |    switch                  |                                  |
  |--------------------------->|                                  |
  |                            |  [Auth: verify agent JWT]        |
  |                            |  Extract: sub, org (home org)    |
  |                            |                                  |
  |                            |  SELECT * FROM                   |
  |                            |    agent_client_access           |
  |                            |    WHERE agentOrgId = ?          |
  |                            |    AND clientOrgId = ?           |
  |                            |    AND revokedAt IS NULL         |
  |                            |    AND (expiresAt IS NULL        |
  |                            |     OR expiresAt > now())        |
  |                            |--------------------------------->|
  |                            |   access { accessLevel }         |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  Check: access exists            |
  |                            |  Check: not revoked              |
  |                            |  Check: not expired              |
  |                            |                                  |
  |                            |  Generate new JWT:               |
  |                            |  {                               |
  |                            |    sub: agentUserId,             |
  |                            |    org: clientOrgId,             |
  |                            |    role: AGENT,                  |
  |                            |    homeOrg: agentOrgId,          |
  |                            |    accessLevel: "FULL"           |
  |                            |  }                               |
  |                            |                                  |
  |  200 { accessToken }       |                                  |
  |<---------------------------|                                  |
```

**Subsequent request with agent token:**

```
Agent Browser              API Gateway                        PostgreSQL
  |                            |                                  |
  |  GET /v1/ledger/entries    |                                  |
  |  Authorization: Bearer     |                                  |
  |    <agent-switched-jwt>    |                                  |
  |--------------------------->|                                  |
  |                            |  Verify JWT                      |
  |                            |  Detect: homeOrg != org          |
  |                            |    -> agent switched context     |
  |                            |                                  |
  |                            |  Raw SQL: SELECT * FROM users    |
  |                            |    WHERE id = sub LIMIT 1        |
  |                            |  [bypasses tenant isolation to   |
  |                            |   find agent user in home org]   |
  |                            |--------------------------------->|
  |                            |  user (orgId == homeOrg) -> OK   |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  setTenantContext(clientOrgId)   |
  |                            |  setAccessLevel(accessLevel)     |
  |                            |                                  |
  |                            |  request.auth = {                |
  |                            |    organisationId: clientOrgId,  |
  |                            |    userId: agentUserId,          |
  |                            |    role: AGENT,                  |
  |                            |    homeOrgId: agentOrgId,        |
  |                            |    accessLevel: "FULL"           |
  |                            |  }                               |
  |                            |                                  |
  |                            |  -- All subsequent queries --    |
  |                            |  Prisma middleware:               |
  |                            |    Adds orgId = clientOrgId     |
  |                            |    Enforces accessLevel          |
  |                            |                                  |
  |                            |  SELECT * FROM ledger_entries    |
  |                            |    WHERE orgId = clientOrgId     |
  |                            |--------------------------------->|
  |                            |   client's entries               |
  |                            |<---------------------------------|
  |                            |                                  |
  |  200 { entries }           |                                  |
  |<---------------------------|                                  |
```

**Access Level Enforcement in Prisma Middleware:**

| Access Level | Read Operations | Write Operations | Sensitive Models |
|---|---|---|---|
| `FULL` | Allowed (scoped to client org) | Allowed (per AGENT role RBAC) | Allowed |
| `READ_ONLY` | Allowed (scoped to client org) | BLOCKED: `"Read-only access: write operations not permitted"` | Allowed |
| `LIMITED` | Allowed (non-sensitive only) | BLOCKED: `"Limited access: write operations not permitted"` | BLOCKED: `"Limited access: operation not permitted on sensitive data"` |

**Sensitive Models (blocked for LIMITED):** `ConnectorCredential`, `RegulatorToken`, `SecurityAuditLog`

**Error Handling:**

| Stage | Error Condition | HTTP Response |
|---|---|---|
| Access lookup | No active access grant | `403 Forbidden` |
| Access lookup | Grant revoked | `403 Forbidden` |
| Access lookup | Grant expired | `403 Forbidden` |
| User lookup | Agent user not found in home org | `401 Unauthorized` |
| Write on READ_ONLY | Write operation attempted | `500 Internal Server Error` (Prisma middleware throws) |
| Sensitive on LIMITED | Read of sensitive model | `500 Internal Server Error` (Prisma middleware throws) |

---

### DF-008: Reconciliation

```
Browser                    API Gateway                        PostgreSQL
  |                            |                                  |
  |  POST /v1/reconciliation/  |                                  |
  |    :periodId/reconcile     |                                  |
  |--------------------------->|                                  |
  |                            |  [Auth + RBAC:                   |
  |                            |   reconciliation:reconcile]      |
  |                            |                                  |
  |                            |  -- Step 1: Verify Period --     |
  |                            |  SELECT * FROM periods           |
  |                            |    WHERE id=? AND orgId=?        |
  |                            |--------------------------------->|
  |                            |   period (not ARCHIVED)          |
  |                            |<---------------------------------|
  |                            |                                  |
  |                            |  -- Step 2: Expected Allocs --   |
  |                            |  AllocationService               |
  |                            |    .calculateAllocations(        |
  |                            |      orgId, periodId)            |
  |                            |                                  |
  |                            |  Returns: recommendations[] with |
  |                            |    { taxType, targetAccountId,   |
  |                            |      targetAccountCode,          |
  |                            |      expectedAmountCents }       |
  |                            |                                  |
  |                            |  -- Step 3: Actual Balances --   |
  |                            |  For each recommendation:        |
  |                            |    LedgerService                 |
  |                            |      .recomputeAccountBalanceCents|
  |                            |      (orgId, accountId, periodId)|
  |                            |                                  |
  |                            |  -- Step 4: Compute Variances -- |
  |                            |  For each tax type:              |
  |                            |    varianceCents =               |
  |                            |      actual - expected           |
  |                            |    variancePercent =             |
  |                            |      variance / expected         |
  |                            |    status: MATCHED|UNDER|OVER    |
  |                            |                                  |
  |                            |  -- Step 5: Lock Eligibility --  |
  |                            |  canLock = true (default)        |
  |                            |  For each variance:              |
  |                            |    If UNDER and                  |
  |                            |    |variancePercent| >           |
  |                            |    threshold (default 1%):       |
  |                            |      canLock = false             |
  |                            |      lockBlockReason =           |
  |                            |        "Period has under-        |
  |                            |         allocated tax accounts:  |
  |                            |         {type}: ${X} under"      |
  |                            |                                  |
  |  200 {                     |                                  |
  |    periodId,               |                                  |
  |    status: BALANCED|       |                                  |
  |           UNBALANCED,      |                                  |
  |    canLock,                |                                  |
  |    lockBlockReason?,       |                                  |
  |    variances[],            |                                  |
  |    totalExpectedCents,     |                                  |
  |    totalActualCents,       |                                  |
  |    totalVarianceCents,     |                                  |
  |    thresholdPercent        |                                  |
  |  }                         |                                  |
  |<---------------------------|                                  |
```

**Variance Classification Rules:**

| Condition | Status | Lock Impact |
|---|---|---|
| `varianceCents == 0` | `MATCHED` | No impact |
| `varianceCents < 0` (actual < expected) | `UNDER` | Blocks lock if `abs(variancePercent) > threshold` |
| `varianceCents > 0` (actual > expected) | `OVER` | No impact by default (`allowOverAllocation: true`) |

**Lock Eligibility Decision Matrix:**

| All Variances MATCHED | Any UNDER > Threshold | Any OVER > Threshold (if blocked) | `canLock` |
|---|---|---|---|
| Yes | No | No | `true` |
| No | Yes | (any) | `false` |
| No | No | Yes (if `allowOverAllocation: false`) | `false` |
| No | No | No (or `allowOverAllocation: true`) | `true` |

**Configuration (per-organisation):**

| Setting | Default | Source |
|---|---|---|
| `varianceThresholdPercent` | `0.01` (1%) | `Organisation.reconciliationThresholdPercent` |
| `allowOverAllocation` | `true` | `ReconciliationConfig` default |

**Error Handling:**

| Stage | Error Condition | HTTP Response |
|---|---|---|
| Period lookup | Not found | `404 Not Found` |
| Period status | ARCHIVED | `400 Bad Request` |
| Allocation calculation | No ledger entries for period | Returns empty variances, `canLock: true` |
| Balance computation | No entries for account in period | Returns `actualCents: 0` |

---

## 4. Middleware Execution Order

Every authenticated request passes through the following middleware chain before reaching the route handler:

```
Incoming HTTP Request
        |
        v
  [1] requestIdMiddleware      Assigns unique request ID (X-Request-ID)
        |
        v
  [2] rateLimitMiddleware      IP-based rate limiting (4 tiers)
        |                      Returns 429 if exceeded
        v
  [3] authMiddleware           JWT verification or header fallback
        |                      Sets request.auth and tenant context
        v
  [4] tenantContextMiddleware  (supplemental tenant context setup)
        |
        v
  [5] idempotencyMiddleware    Validates Idempotency-Key for mutations
        |                      Returns 400 if missing/invalid
        v
  [6] Route Handler            Business logic + RBAC check
        |
        v
  [7] securityHeadersMiddleware (onSend hook) Adds security headers
        |
        v
  [8] requestLoggerMiddleware  (onResponse hook) Logs request completion
        |
        v
  HTTP Response
```

---

## 5. Revision History

| Version | Date | Author | Changes |
|---|---|---|---|
| 1.10.0 | 2026-02-13 | Platform Engineering | Initial release documenting all 8 data flows |
