# Ledger Design

| Field | Value |
|---|---|
| **Document ID** | INT-LD-001 |
| **Version** | 1.33.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal -- Regulator Distributable |
| **Status** | Approved |
| **Owner** | Engineering, ClearCompliance |

---

## 1. Purpose

This document specifies the complete ledger architecture of the ClearCompliance system. The ledger is the system of record for all financial entries related to tax compliance. It enforces immutability, deterministic balance computation, and full audit traceability. The design satisfies the requirements of Australian Taxation Office (ATO) Business Activity Statement (BAS) reporting and general compliance record-keeping.

---

## 2. Architecture Overview

### 2.1 Entity Relationship Diagram

```
+------------------+       +-------------------+       +-----------------+
|   Organisation   |       |      Period       |       |    Account      |
|------------------|       |-------------------|       |-----------------|
| id (PK)          |       | id (PK)           |       | id (PK)         |
| name             |       | organisationId    |<------| organisationId  |
| abn              |       | periodType        |       | code (unique/org|
| ...              |       | startDate         |       | name            |
+--------+---------+       | endDate           |       | accountType     |
         |                 | status            |       | isDesignated-   |
         |                 | version           |       |   TaxAccount    |
         |                 | lockedAt          |       | deletedAt       |
         |                 | lockedByUserId    |       +--------+--------+
         |                 +--------+----------+                |
         |                          |                           |
         |     +--------------------+---------------------------+
         |     |                    |
         |     v                    v
         |  +--+-------------------+---+
         |  |      LedgerEntry         |
         |  |--------------------------|
         +->| id (PK)                  |
            | organisationId (FK->Org) |
            | accountId (FK->Account)  |
            | periodId (FK->Period)    |
            | entryType (enum)         |
            | amountCents (Int)        |
            | description              |
            | metadata (JSON text)     |
            | idempotencyKey           |
            | postedAt                 |
            | createdAt                |
            | updatedAt                |
            +-------+------------------+
                    |
                    | (immutable: no update/delete)
                    |
            +-------v------------------+
            |   IdempotencyRecord      |
            |--------------------------|
            | id (PK)                  |
            | organisationId           |
            | requestFingerprint       |
            | endpoint                 |
            | responseStatusCode       |
            | responseBodyJson         |
            | expiresAt (TTL: 24h)     |
            +--------------------------+

         +---------------------------+
         |     PeriodSnapshot        |
         |---------------------------|
         | id (PK)                   |
         | periodId (FK->Period)     |
         | rootHash (SHA-256)        |
         | canonicalManifest (Text)  |
         | createdAt                 |
         +---------------------------+
         (unique: periodId + rootHash)

         +---------------------------+
         |       AuditLog            |
         |---------------------------|
         | id (PK)                   |
         | organisationId            |
         | entityType                |
         | entityId                  |
         | action                    |
         | actorUserId               |
         | requestId                 |
         | previousHash              |
         | currentHash (SHA-256)     |
         | changes (JSON text)       |
         | metadata (JSON text)      |
         | createdAt                 |
         +---------------------------+
         (immutable: no update/delete)
```

### 2.2 Data Flow Lifecycle

```
    [API Request]
         |
         v
  +------+-------+
  | Input         |
  | Validation    |  validateAmountCents(), period status check,
  |               |  account type rules, REVERSAL metadata check
  +------+-------+
         |
         v
  +------+-------+
  | Idempotency   |  checkDuplicate() -> return cached if duplicate
  | Check         |
  +------+-------+
         |
         v
  +------+-------+
  | Tax Account   |  validateTaxAccountWithdrawal()
  | Rules         |  one-way enforcement for designated tax accounts
  +------+-------+
         |
         v
  +------+-------+
  | Ledger Entry  |  prisma.ledgerEntry.create()
  | Creation      |  (within transaction)
  +------+-------+
         |
         v
  +------+-------+
  | Response      |  idempotencyService.storeResponse()
  | Caching       |  (24-hour TTL)
  +------+-------+
         |
         v
  +------+-------+
  | Audit Event   |  auditLogService.emitAuditEvent()
  | Emission      |  (hash-chained)
  +------+-------+
         |
         v
    [API Response: 201 Created]
```

---

## 3. Immutability Model

### 3.1 Enforcement Mechanism

**Source:** `apps/api-gateway/src/plugins/prisma.ts`

Immutability is enforced at the Prisma middleware layer, which intercepts all database operations before they reach PostgreSQL.

```typescript
const IMMUTABLE_MODELS = ['LedgerEntry', 'AuditLog', 'SecurityAuditLog'];

prisma.$use(async (params, next) => {
  if (
    params.model &&
    IMMUTABLE_MODELS.includes(params.model) &&
    ['update', 'updateMany', 'delete', 'deleteMany', 'upsert']
      .includes(params.action)
  ) {
    throw new Error(
      `Immutability violation: ${params.action} is not allowed ` +
      `on ${params.model}. ${params.model} records are append-only.`
    );
  }
  return next(params);
});
```

### 3.2 Blocked Operations

| Operation | Blocked On | Error Message |
|-----------|-----------|---------------|
| `update` | LedgerEntry, AuditLog | Immutability violation: update is not allowed on {model}. {model} records are append-only. |
| `updateMany` | LedgerEntry, AuditLog | Immutability violation: updateMany is not allowed on {model}. {model} records are append-only. |
| `delete` | LedgerEntry, AuditLog | Immutability violation: delete is not allowed on {model}. {model} records are append-only. |
| `deleteMany` | LedgerEntry, AuditLog | Immutability violation: deleteMany is not allowed on {model}. {model} records are append-only. |
| `upsert` | LedgerEntry, AuditLog | Immutability violation: upsert is not allowed on {model}. {model} records are append-only. |

### 3.3 Middleware Execution Order

The Prisma middleware stack executes in registration order. The immutability middleware is registered first, ensuring that immutability checks occur before any other middleware transformations:

| Priority | Middleware | Purpose |
|----------|-----------|---------|
| 1 (first) | Immutability | Blocks update/delete on LedgerEntry and AuditLog |
| 2 | Soft Delete | Converts hard delete to `SET deletedAt` for Account, Obligation, Alert, Incident |
| 3 (last) | Tenant Isolation | Auto-injects `organisationId` filter on 34 tenant-scoped models |

### 3.4 Correction Mechanism

Since ledger entries cannot be modified or deleted, corrections are made by posting a **REVERSAL** entry:

```
Original entry:
  id: "entry_abc"
  entryType: PAYGW_WITHHELD
  amountCents: 50000  (i.e. $500.00)

Reversal entry:
  entryType: REVERSAL
  amountCents: -50000
  metadata: { "reversesEntryId": "entry_abc" }
```

The REVERSAL entry type requires `metadata.reversesEntryId` to reference the original entry. This creates a traceable correction chain without violating immutability.

---

## 4. Entry Types

### 4.1 LedgerEntryType Enum

**Source:** `infra/prisma/schema.prisma`

| Entry Type | Code | Description | Sign Convention | Applicable Account Types |
|------------|------|-------------|-----------------|--------------------------|
| Funding Allocated | `FUNDING_ALLOCATED` | Transfer of funds to a designated account | Positive (credit to tax account) | TAX_OBLIGATION |
| Payroll Gross | `PAYROLL_GROSS` | Gross salary and wages payment | Positive | OPERATING, EXPENSE |
| PAYGW Withheld | `PAYGW_WITHHELD` | Pay-As-You-Go Withholding tax withheld from employee | Positive (credit to PAYGW tax account) | TAX_OBLIGATION (PAYGW) |
| GST Collected | `GST_COLLECTED` | Goods and Services Tax collected on sales | Positive (credit to GST tax account) | TAX_OBLIGATION (GST) |
| GST Paid | `GST_PAID` | GST paid on purchases (input tax credit) | Positive | OPERATING, EXPENSE |
| Super Contributed | `SUPER_CONTRIBUTED` | Superannuation guarantee contribution | Positive | TAX_OBLIGATION (SUPER) |
| BAS Payment | `BAS_PAYMENT` | Payment against BAS liability (to ATO) | Negative (debit from tax account) | TAX_OBLIGATION |
| Adjustment | `ADJUSTMENT` | Manual adjustment entry | Positive or negative | Any |
| Reversal | `REVERSAL` | Correction of a prior entry | Opposite sign of original | Any |

### 4.2 Entry Type Relationships

```
PAYROLL_GROSS -----> triggers -----> PAYGW_WITHHELD (via AllocationService)
                                      |
PAYROLL_GROSS -----> triggers -----> SUPER_CONTRIBUTED (via AllocationService)
                                      |
GST_COLLECTED -----> accumulates --> GST tax account balance
                                      |
                       +---+----------+
                       |   Period Lock (reconciliation check)
                       v
              BAS_PAYMENT (withdrawal from tax accounts on BAS lodgment)
```

---

## 5. Account Types

### 5.1 AccountType Enum

**Source:** `infra/prisma/schema.prisma`

| Account Type | Code | Description | Tax Designation |
|-------------|------|-------------|-----------------|
| Operating | `OPERATING` | General business operating account | No |
| Tax Obligation | `TAX_OBLIGATION` | Designated tax holding account | Yes (`isDesignatedTaxAccount = true`) |
| Revenue | `REVENUE` | Revenue/income account | No |
| Expense | `EXPENSE` | Expense account | No |
| Asset | `ASSET` | Asset account | No |
| Liability | `LIABILITY` | Liability account | No |

### 5.2 Designated Tax Accounts

Accounts with `isDesignatedTaxAccount = true` have special rules:

| Rule | Enforcement |
|------|-------------|
| Only positive amounts (deposits) allowed for non-BAS entries | `AllocationService.validateTaxAccountWithdrawal()` |
| Only `BAS_PAYMENT` entries may withdraw (negative amounts) | `AllocationService.validateTaxAccountWithdrawal()` |
| Account code contains tax type identifier | Convention: `PAYGW`, `GST`, `SUPER` in code |

### 5.3 Account Model

| Field | Type | Constraints |
|-------|------|-------------|
| `id` | String | Primary key (CUID) |
| `organisationId` | String | Tenant isolation |
| `code` | String | Unique per organisation (`@@unique([organisationId, code])`) |
| `name` | String | Display name |
| `accountType` | AccountType | Enum |
| `isDesignatedTaxAccount` | Boolean | Default: `false` |
| `deletedAt` | DateTime? | Soft-delete (middleware converts hard delete) |
| `createdAt` | DateTime | Auto-set |
| `updatedAt` | DateTime | Auto-set |

---

## 6. Validation Rules

### 6.1 Entry Posting Validation

**Source:** `apps/api-gateway/src/services/ledgerService.ts` -- `postEntry()`

Validation is performed in the following order within a database transaction:

| Step | Rule | Error on Violation |
|------|------|--------------------|
| 1 | `amountCents` must be a finite integer | `MoneyError: Amount must be integer cents` |
| 2 | `amountCents` must not be zero | `Error: Amount cannot be zero` |
| 3 | Period must exist for the organisation | `Error: Period not found` |
| 4 | Period status must be `OPEN` | `Error: Cannot post to {status} period` |
| 5 | Account must exist for the organisation | `Error: Account not found` |
| 6 | Tax account withdrawal rules (if designated) | `Error: Only BAS payments can withdraw from designated tax accounts` |
| 7 | `REVERSAL` must include `metadata.reversesEntryId` | `Error: REVERSAL must reference prior entry in metadata.reversesEntryId` |

### 6.2 Integer Cents Enforcement

**Source:** `packages/shared/src/utils/money.ts`

```typescript
function validateAmountCents(amount: number): number {
  if (!Number.isFinite(amount))
    throw new MoneyError('Amount must be finite number');
  if (!Number.isInteger(amount))
    throw new MoneyError('Amount must be integer cents');
  return amount;
}
```

All amounts entering the ledger pass through this validation. The API rejects:

- Floating-point values (e.g., `100.50`)
- `NaN`
- `Infinity` / `-Infinity`

### 6.3 Tax Account Withdrawal Rules

**Source:** `apps/api-gateway/src/services/allocationService.ts` -- `validateTaxAccountWithdrawal()`

```
IF account.isDesignatedTaxAccount = true:
  IF amountCents < 0 AND entryType != 'BAS_PAYMENT':
    REJECT: "Only BAS payments can withdraw from designated tax accounts"
  ELSE:
    ALLOW
ELSE:
  ALLOW (non-tax accounts have no withdrawal restrictions)
```

This one-way rule ensures that tax holding accounts accumulate funds through allocations and can only be drawn down via BAS payment entries linked to a lodged BAS return.

---

## 7. Balance Computation

### 7.1 Algorithm

**Source:** `apps/api-gateway/src/services/ledgerService.ts` -- `recomputeAccountBalanceCents()`

```
FUNCTION recomputeAccountBalanceCents(orgId, accountId, periodId):
  entries = SELECT * FROM ledger_entries
            WHERE organisationId = orgId
              AND accountId = accountId
              AND periodId = periodId
            ORDER BY createdAt ASC, id ASC

  balance = 0
  FOR EACH entry IN entries:
    balance = balance + entry.amountCents

  RETURN balance
```

### 7.2 Determinism Guarantees

| Property | Implementation |
|----------|---------------|
| Total ordering | `ORDER BY createdAt ASC, id ASC` -- since `id` is unique (CUID), this is a total order |
| Integer arithmetic | `amountCents` is `Int` in Prisma (PostgreSQL `integer`); JavaScript addition of integers within safe range is exact |
| No materialised cache | Balance is recomputed from entries on every call; no stale cache risk |
| Idempotent | Same entries always produce the same sum (addition is commutative and associative) |

### 7.3 Period-Wide Balance Computation

`recomputePeriodBalances()` computes balances for all accounts that have entries in a given period:

```
FUNCTION recomputePeriodBalances(orgId, periodId):
  accounts = SELECT DISTINCT account
             FROM ledger_entries
             WHERE organisationId = orgId AND periodId = periodId

  balances = {}
  FOR EACH account IN accounts:
    balances[account.id] = recomputeAccountBalanceCents(orgId, account.id, periodId)

  RETURN balances
```

---

## 8. Idempotency

### 8.1 Mechanism

**Source:** `apps/api-gateway/src/services/idempotencyService.ts`

The `postEntry()` method is wrapped in an idempotency check to prevent duplicate ledger entries from retried API requests.

### 8.2 Request Fingerprinting

```
fingerprint = sha256(organisationId + "POST" + "/ledger/entries" + canonicalJson(body))
```

The fingerprint is computed from the canonical representation of the request, ensuring that identical requests produce the same fingerprint regardless of JSON key ordering in the HTTP body.

### 8.3 Deduplication Flow

```
1. Compute request fingerprint
2. Look up IdempotencyRecord by (organisationId, requestFingerprint)
3. IF record exists:
     RETURN cached response (statusCode + body)
4. ELSE:
     Execute ledger entry creation
     Store response in IdempotencyRecord
     RETURN new response
```

### 8.4 IdempotencyRecord Schema

| Field | Type | Description |
|-------|------|-------------|
| `id` | String | Primary key (CUID) |
| `organisationId` | String | Tenant isolation |
| `requestFingerprint` | String | SHA-256 hash of request |
| `endpoint` | String | e.g., `POST /ledger/entries` |
| `responseStatusCode` | Int | Cached HTTP status |
| `responseBodyJson` | Text | Redacted cached response JSON |
| `createdAt` | DateTime | Record creation time |
| `expiresAt` | DateTime | TTL expiry (24 hours from creation) |

**Unique Constraint:** `@@unique([organisationId, requestFingerprint])` prevents duplicate records.

### 8.5 TTL and Cleanup

Idempotency records expire after 24 hours. The `expiresAt` field is indexed for efficient periodic cleanup. After expiry, the same request can be submitted again and will be treated as a new request.

---

## 9. Audit Integration

### 9.1 Audit Events for Ledger Operations

Every ledger entry creation triggers an audit event via `AuditLogService.emitAuditEvent()`:

| Audit Field | Value |
|-------------|-------|
| `entityType` | `LedgerEntry` |
| `entityId` | Entry ID |
| `action` | `CREATE` |
| `actorUserId` | Requesting user |
| `requestId` | X-Request-ID correlation header |

### 9.2 Hash Chaining

Each audit event includes:

- `previousHash`: Hash of the most recent prior audit event for the same organisation
- `currentHash`: `sha256(canonicalJson(eventFields + previousHash))`

This creates a tamper-evident chain. Any modification to a historical audit record breaks the chain, which is detectable by `AuditLogService.verifyChain()`.

### 9.3 Serialization of Concurrent Writes

Audit event creation acquires a PostgreSQL advisory lock per organisation:

```sql
SELECT pg_advisory_xact_lock(hashtext(organisationId))
```

This serializes concurrent audit writes within the same organisation, ensuring that `previousHash` always references the most recent event at the time of insertion. The advisory lock is transaction-scoped and automatically released on commit or rollback.

### 9.4 BAS Payment Metadata

When a `BAS_PAYMENT` entry is created as part of BAS lodgment, the entry's `metadata` field includes:

```json
{
  "basReturnId": "bas_xyz"
}
```

This links the payment entry to the specific BAS return, enabling traceability from BAS return to ledger entry to tax account.

### 9.5 Reversal Metadata

When a `REVERSAL` entry is created, the entry's `metadata` field includes:

```json
{
  "reversesEntryId": "entry_abc"
}
```

This creates a bidirectional link: the reversal references the original, and the original can be found by querying for reversals with a matching `reversesEntryId` in metadata.

---

## 10. LedgerEntry Schema

### 10.1 Database Model

**Source:** `infra/prisma/schema.prisma`

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| `id` | String | PK, CUID | Unique entry identifier |
| `organisationId` | String | Indexed, tenant-scoped | Organisation that owns this entry |
| `accountId` | String | FK -> Account | Target account |
| `periodId` | String | FK -> Period | Reporting period |
| `entryType` | LedgerEntryType | Enum | Type of ledger entry |
| `amountCents` | Int | Non-zero integer | Amount in cents |
| `description` | String? | Optional | Human-readable description |
| `metadata` | Text? | Optional JSON | Machine-readable metadata (reversesEntryId, basReturnId, etc.) |
| `idempotencyKey` | String? | Indexed | Client-provided or system-generated idempotency key |
| `postedAt` | DateTime | Default: now() | Timestamp of posting |
| `createdAt` | DateTime | Default: now() | Record creation timestamp |
| `updatedAt` | DateTime | Auto-updated | Last modification timestamp (always equals createdAt due to immutability) |

### 10.2 Indexes

| Index | Columns | Purpose |
|-------|---------|---------|
| Composite | `(organisationId, accountId, periodId)` | Balance computation queries |
| Composite | `(organisationId, periodId)` | Period entry listing |
| Single | `idempotencyKey` | Deduplication lookups |

### 10.3 Foreign Key Constraints

| Relationship | On Delete | Rationale |
|-------------|-----------|-----------|
| `accountId` -> Account | `Restrict` | Cannot delete an account that has ledger entries |
| `periodId` -> Period | `Restrict` | Cannot delete a period that has ledger entries |

---

## 11. Data Lifecycle

### 11.1 Period State Machine

```
   +-------+                  +--------+                 +----------+
   | OPEN  |---[lock]-------->| LOCKED |---[archive]---->| ARCHIVED |
   +-------+                  +--------+                 +----------+
       ^                          |
       |                          |
       +------[reopen]------------+
```

**Valid Transitions:**

| From | To | Action | Requirements |
|------|----|--------|-------------- |
| OPEN | LOCKED | Lock period | Reconciliation must pass; version check for optimistic concurrency |
| LOCKED | OPEN | Reopen period | Administrative action (OWNER/ADMIN only) |
| LOCKED | ARCHIVED | Archive period | Period must be locked |
| ARCHIVED | (none) | Terminal state | No transitions permitted |

### 11.2 Entry Lifecycle

```
[Entry Created] --> [Entry Exists (immutable)] --> [Entry Referenced by Snapshot/Evidence]
                                                         |
                            [If correction needed] ------+
                                      |
                                      v
                            [REVERSAL Entry Created]
```

Ledger entries have no lifecycle transitions. Once created, they exist permanently in their original state. Corrections are made by creating new REVERSAL entries.

### 11.3 Snapshot Lifecycle

```
[Period OPEN] --[createPeriodSnapshot]--> [Snapshot Created]
                                               |
                                     rootHash = sha256(canonicalJson(manifest))
                                               |
[Period LOCKED] --[lockPeriod]-------> [Snapshot referenced by locked period]
                                               |
[Evidence Generated] -------> [Evidence pack includes snapshot hash for verification]
```

---

## 12. Integrity Verification Procedures

### 12.1 Balance Verification

To verify that account balances are correct:

```
1. Fetch all LedgerEntry records for (org, account, period)
2. Order by createdAt ASC, id ASC
3. Sum amountCents
4. Compare against reported balance
5. Any discrepancy indicates data corruption
```

### 12.2 Audit Chain Verification

**Source:** `apps/api-gateway/src/services/auditLogService.ts` -- `verifyChain()`

```
1. Fetch all AuditLog records for org, ordered by createdAt ASC
2. For each event:
   a. Verify event.previousHash matches previous event's currentHash
   b. Recompute hash from event fields
   c. Verify computed hash matches event.currentHash
3. If any verification fails, chain is broken (tampering detected)
```

### 12.3 Evidence Pack Verification

```
1. Read manifest.json from evidence pack
2. For each file entry in manifest.files:
   a. Read the referenced file
   b. Compute sha256(fileContent)
   c. Compare against manifest checksum
3. Verify manifest signature using HMAC
4. Any checksum mismatch indicates tampering
```

### 12.4 Cross-Reference Verification

```
1. Compute balance from ledger entries
2. Compare against evidence pack ledger_snapshot.json balances
3. Compare period snapshot rootHash against evidence pack period.json hash
4. Verify all REVERSAL entries reference valid original entries
5. Verify all BAS_PAYMENT entries reference valid BAS returns
```

---

## 13. Authoritative References

| Reference | Path |
|-----------|------|
| Prisma schema | `infra/prisma/schema.prisma` |
| Ledger service | `apps/api-gateway/src/services/ledgerService.ts` |
| Allocation service | `apps/api-gateway/src/services/allocationService.ts` |
| Idempotency service | `apps/api-gateway/src/services/idempotencyService.ts` |
| Audit log service | `apps/api-gateway/src/services/auditLogService.ts` |
| Period service | `apps/api-gateway/src/services/periodService.ts` |
| Evidence service | `apps/api-gateway/src/services/evidenceService.ts` |
| Prisma middleware (immutability) | `apps/api-gateway/src/plugins/prisma.ts` |
| Money utilities | `packages/shared/src/utils/money.ts` |
| Canonical JSON | `packages/shared/src/utils/canonicalJson.ts` |
| SHA-256 hashing | `packages/shared/src/utils/hash.ts` |
| Crypto canonicalization spec | `docs/security/CRYPTO_CANONICALIZATION.md` |

---

## 14. Revision History

| Version | Date | Author | Change |
|---------|------|--------|--------|
| 1.10.0 | 2026-02-13 | Engineering | Initial publication |
