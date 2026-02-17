# Reconciliation Engine

| Field | Value |
|---|---|
| **Document ID** | INT-RC-001 |
| **Version** | 1.33.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal -- Regulator Distributable |
| **Status** | Approved |
| **Owner** | Engineering, ClearCompliance |

---

## 1. Purpose

This document specifies the reconciliation engine of the ClearCompliance system. The engine compares expected tax obligations against actual allocations to determine whether a reporting period can be safely locked. Reconciliation is a mandatory pre-condition for period locking, ensuring that tax holding accounts are adequately funded before a Business Activity Statement (BAS) is lodged with the Australian Taxation Office (ATO).

---

## 2. Reconciliation Overview

### 2.1 Objective

Prevent locking of periods where tax obligations are under-funded. Detect and quantify discrepancies between expected tax liabilities and actual allocated funds.

### 2.2 Scope

The reconciliation engine covers three tax types:

| Tax Type | Source Entries | Target Account | Calculation Method |
|----------|----------------|----------------|-------------------|
| PAYGW | `PAYROLL_GROSS` entries | Designated PAYGW tax account | PAYGW calculator (NAT 1004 Schedule 1 coefficients) applied to each gross pay entry |
| GST | `GST_COLLECTED` entries | Designated GST tax account | Direct accumulation of GST collected amounts |
| SUPER | `PAYROLL_GROSS` entries | Designated SUPER tax account | Super guarantee calculator (11.5% rate for FY2025, with maximum contribution base cap) |

### 2.3 Design Principles

1. **Conservative by default:** Under-allocation blocks locking; over-allocation is permitted
2. **Deterministic:** Same period state always produces the same reconciliation result
3. **Auditable:** Every reconciliation event is recorded in the audit log with hash chaining
4. **Configurable:** Variance thresholds can be adjusted per organisation

---

## 3. Three-Stage Process

### 3.1 Stage 1: Calculate Expected Allocations

**Source:** `apps/api-gateway/src/services/allocationService.ts` -- `calculateAllocations()`

The allocation service analyses ledger entries for a period and computes the expected tax obligations.

```
FUNCTION calculateAllocations(organisationId, periodId):

  // Fetch all entries for the period
  entries = SELECT * FROM ledger_entries
            WHERE organisationId = :orgId AND periodId = :periodId

  // Fetch designated tax accounts
  taxAccounts = SELECT * FROM accounts
                WHERE organisationId = :orgId AND isDesignatedTaxAccount = true

  // Identify accounts by tax type (convention: code contains PAYGW, GST, SUPER)
  paygwAccount = taxAccounts.find(a => a.code.includes('PAYGW'))
  gstAccount   = taxAccounts.find(a => a.code.includes('GST'))
  superAccount = taxAccounts.find(a => a.code.includes('SUPER'))

  // --- PAYGW ---
  grossPayEntries = entries.filter(e => e.entryType == 'PAYROLL_GROSS')
  expectedPaygw = 0
  FOR EACH entry IN grossPayEntries:
    result = taxCalculationService.calculate({
      taxType: 'PAYGW',
      amountCents: |entry.amountCents|,
      effectiveDate: period.startDate,
      options: {
        payPeriod: period.periodType == 'MONTHLY' ? 'MONTHLY' : 'WEEKLY',
        claimsTaxFreeThreshold: true
      }
    })
    expectedPaygw += result.taxAmountCents

  currentPaygwAllocated = SUM(entries
    .filter(e => e.entryType == 'PAYGW_WITHHELD')
    .map(e => e.amountCents))

  // --- GST ---
  gstCollectedEntries = entries.filter(e => e.entryType == 'GST_COLLECTED')
  expectedGst = SUM(gstCollectedEntries.map(e => e.amountCents))

  currentGstAllocated = SUM(entries
    .filter(e => e.entryType == 'GST_COLLECTED' AND e.account.isDesignatedTaxAccount)
    .map(e => e.amountCents))

  // --- SUPER ---
  expectedSuper = 0
  FOR EACH entry IN grossPayEntries:
    result = taxCalculationService.calculate({
      taxType: 'SUPER',
      amountCents: |entry.amountCents|,
      effectiveDate: period.startDate
    })
    expectedSuper += result.taxAmountCents

  RETURN {
    periodId,
    recommendations: [paygwRec, gstRec, superRec],
    totalExpectedCents,
    totalAllocatedCents,
    totalGapCents: totalExpectedCents - totalAllocatedCents,
    pluginId: 'au-2024'
  }
```

**AllocationRecommendation Schema:**

| Field | Type | Description |
|-------|------|-------------|
| `taxType` | `'PAYGW' \| 'GST' \| 'SUPER'` | Tax obligation type |
| `sourceEntryIds` | `string[]` | Ledger entry IDs that generated this obligation |
| `expectedAmountCents` | `number` | Calculated expected tax amount |
| `currentAllocatedCents` | `number` | Currently allocated amount from existing entries |
| `recommendedAllocationCents` | `number` | Additional allocation needed (`max(0, expected - allocated)`) |
| `targetAccountId` | `string` | Designated tax account to receive allocation |
| `targetAccountCode` | `string` | Account code for display |

### 3.2 Stage 2: Compute Actual Balances

**Source:** `apps/api-gateway/src/services/ledgerService.ts` -- `recomputeAccountBalanceCents()`

For each tax account identified in Stage 1, the reconciliation engine fetches the actual balance from the ledger.

```
FUNCTION recomputeAccountBalanceCents(organisationId, accountId, periodId):
  entries = SELECT * FROM ledger_entries
            WHERE organisationId = :orgId
              AND accountId = :accountId
              AND periodId = :periodId
            ORDER BY createdAt ASC, id ASC

  RETURN SUM(entries.map(e => e.amountCents))
```

**Properties:**

- Deterministic ordering: `(createdAt ASC, id ASC)` is a total order
- Integer arithmetic: no floating-point precision loss
- No cached balances: recomputed from source on every call

### 3.3 Stage 3: Variance Analysis

**Source:** `apps/api-gateway/src/services/reconciliationService.ts` -- `reconcilePeriod()`

For each tax type, the engine computes the variance between expected and actual amounts.

```
FOR EACH recommendation IN allocations.recommendations:
  actualBalance = recomputeAccountBalanceCents(orgId, recommendation.targetAccountId, periodId)

  varianceCents   = actualBalance - recommendation.expectedAmountCents
  variancePercent = IF recommendation.expectedAmountCents > 0:
                      varianceCents / recommendation.expectedAmountCents
                    ELSE IF actualBalance != 0:
                      1.0  (100% variance when expected is zero but actual is non-zero)
                    ELSE:
                      0.0  (both zero: no variance)

  status = IF varianceCents < 0: 'UNDER'
           ELSE IF varianceCents > 0: 'OVER'
           ELSE: 'MATCHED'
```

---

## 4. Lock Eligibility Logic

### 4.1 Decision Algorithm

```
canLock = true
status = 'BALANCED'
underAllocated = []

FOR EACH variance IN variances:
  IF variance.status == 'UNDER':
    underPercent = |variance.variancePercent|
    IF underPercent > config.varianceThresholdPercent:
      canLock = false
      status = 'UNBALANCED'
      shortfallDollars = |variance.varianceCents| / 100
      underAllocated.push("{taxType}: ${shortfallDollars} under")

  IF variance.status == 'OVER' AND NOT config.allowOverAllocation:
    overPercent = variance.variancePercent
    IF overPercent > config.varianceThresholdPercent:
      canLock = false
      status = 'UNBALANCED'

IF underAllocated is not empty:
  lockBlockReason = "Period has under-allocated tax accounts: {join(underAllocated, ', ')}"
```

### 4.2 Decision Matrix

| Scenario | Under-Allocation | Over-Allocation | `canLock` | `status` |
|----------|-----------------|-----------------|-----------|----------|
| All matched (0% variance) | None | None | `true` | `BALANCED` |
| Under within threshold (<=1%) | <=1% | - | `true` | `BALANCED` |
| Under exceeds threshold (>1%) | >1% | - | `false` | `UNBALANCED` |
| Over only (default config) | None | Any | `true` | `BALANCED` |
| Over only (strict config) | None | >threshold | `false` | `UNBALANCED` |
| Mixed: under exceeds, over present | >1% | Any | `false` | `UNBALANCED` |

### 4.3 Quick Check API

The `canLockPeriod()` method provides a simplified boolean check:

```typescript
async canLockPeriod(organisationId, periodId):
  result = await reconcilePeriod(organisationId, periodId)
  return { canLock: result.canLock, reason: result.lockBlockReason }
```

---

## 5. Configuration

### 5.1 Default Configuration

**Source:** `apps/api-gateway/src/services/reconciliationService.ts`

```typescript
const DEFAULT_CONFIG: ReconciliationConfig = {
  varianceThresholdPercent: 0.01,  // 1%
  allowOverAllocation: true,
};
```

### 5.2 Configuration Parameters

| Parameter | Type | Default | Description | Impact |
|-----------|------|---------|-------------|--------|
| `varianceThresholdPercent` | `number` | `0.01` (1%) | Maximum permissible under-allocation as a fraction of expected amount | Values below threshold are treated as BALANCED; values above block locking |
| `allowOverAllocation` | `boolean` | `true` | Whether over-allocation beyond the threshold is permitted | When `false`, over-allocation beyond threshold also blocks locking |

### 5.3 Organisation-Level Override

The `Organisation` model includes a `reconciliationThresholdPercent` field (default `0.01`) allowing per-organisation threshold configuration. The reconciliation service accepts a `ReconciliationConfig` parameter at construction time.

```typescript
// Per-org configuration
const config: ReconciliationConfig = {
  varianceThresholdPercent: org.reconciliationThresholdPercent,
  allowOverAllocation: true,
};
const reconciliationService = new ReconciliationService(prisma, config);
```

### 5.4 Threshold Reference Table

| Threshold | Meaning | Use Case |
|-----------|---------|----------|
| `0.00` (0%) | Exact match required | Strict compliance environments |
| `0.001` (0.1%) | Minimal tolerance | Standard enterprises |
| `0.01` (1%) | Default tolerance | SME and general use (default) |
| `0.05` (5%) | Relaxed tolerance | Early-stage setup, testing |
| `0.10` (10%) | Very relaxed | Development and demo environments |

---

## 6. Output Schema

### 6.1 ReconciliationResult

**Source:** `apps/api-gateway/src/services/reconciliationService.ts`

| Field | Type | Description |
|-------|------|-------------|
| `periodId` | `string` | Period that was reconciled |
| `reconciledAt` | `string` | ISO-8601 timestamp of reconciliation |
| `status` | `'BALANCED' \| 'UNBALANCED'` | Overall reconciliation status |
| `canLock` | `boolean` | Whether period can be locked |
| `lockBlockReason` | `string?` | Human-readable reason if `canLock` is false |
| `variances` | `ReconciliationVariance[]` | Per-tax-type variance details |
| `totalExpectedCents` | `number` | Sum of all expected tax amounts |
| `totalActualCents` | `number` | Sum of all actual tax account balances |
| `totalVarianceCents` | `number` | `totalActualCents - totalExpectedCents` |
| `thresholdPercent` | `number` | Variance threshold used for this reconciliation |

### 6.2 ReconciliationVariance

| Field | Type | Description |
|-------|------|-------------|
| `taxType` | `string` | Tax type (`PAYGW`, `GST`, `SUPER`) |
| `accountId` | `string` | Designated tax account ID |
| `accountCode` | `string` | Account code (e.g., `TAX-PAYGW`) |
| `expectedCents` | `number` | Expected tax obligation in cents |
| `actualCents` | `number` | Actual account balance in cents |
| `varianceCents` | `number` | `actualCents - expectedCents` |
| `variancePercent` | `number` | `varianceCents / expectedCents` (decimal, not percentage) |
| `status` | `'MATCHED' \| 'UNDER' \| 'OVER'` | Variance direction |

---

## 7. Worked Examples

### 7.1 Example 1: Balanced Period (Exact Match)

**Inputs:**

| Entry Type | Amount | Account |
|-----------|--------|---------|
| PAYROLL_GROSS | $10,000.00 (1,000,000 cents) | Operating |
| PAYGW_WITHHELD | $2,150.00 (215,000 cents) | TAX-PAYGW |
| GST_COLLECTED | $500.00 (50,000 cents) | TAX-GST |

**Expected Allocations** (from tax calculators):
- PAYGW: 215,000 cents (calculated from $10,000 gross using NAT 1004)
- GST: 50,000 cents (direct from GST_COLLECTED entries)

**Actual Balances:**
- TAX-PAYGW: 215,000 cents
- TAX-GST: 50,000 cents

**Variance Analysis:**

| Tax Type | Expected | Actual | Variance | Variance % | Status |
|----------|----------|--------|----------|------------|--------|
| PAYGW | 215,000 | 215,000 | 0 | 0.00% | MATCHED |
| GST | 50,000 | 50,000 | 0 | 0.00% | MATCHED |

**Result:** `status: BALANCED`, `canLock: true`

### 7.2 Example 2: Under-Allocated PAYGW (Blocks Locking)

**Inputs:**

| Entry Type | Amount | Account |
|-----------|--------|---------|
| PAYROLL_GROSS | $10,000.00 (1,000,000 cents) | Operating |
| PAYGW_WITHHELD | $2,000.00 (200,000 cents) | TAX-PAYGW |
| GST_COLLECTED | $500.00 (50,000 cents) | TAX-GST |

**Expected Allocations:**
- PAYGW: 215,000 cents
- GST: 50,000 cents

**Actual Balances:**
- TAX-PAYGW: 200,000 cents
- TAX-GST: 50,000 cents

**Variance Analysis:**

| Tax Type | Expected | Actual | Variance | Variance % | Status |
|----------|----------|--------|----------|------------|--------|
| PAYGW | 215,000 | 200,000 | -15,000 | -6.98% | UNDER |
| GST | 50,000 | 50,000 | 0 | 0.00% | MATCHED |

**Decision:**
- PAYGW under-allocation: |{-6.98%}| = 6.98% > 1.00% threshold
- `canLock: false`
- `lockBlockReason: "Period has under-allocated tax accounts: PAYGW: $150.00 under"`

**Result:** `status: UNBALANCED`, `canLock: false`

### 7.3 Example 3: Over-Allocated (Permitted by Default)

**Inputs:**

| Entry Type | Amount | Account |
|-----------|--------|---------|
| PAYROLL_GROSS | $10,000.00 (1,000,000 cents) | Operating |
| PAYGW_WITHHELD | $2,500.00 (250,000 cents) | TAX-PAYGW |

**Expected Allocations:**
- PAYGW: 215,000 cents

**Actual Balances:**
- TAX-PAYGW: 250,000 cents

**Variance Analysis:**

| Tax Type | Expected | Actual | Variance | Variance % | Status |
|----------|----------|--------|----------|------------|--------|
| PAYGW | 215,000 | 250,000 | +35,000 | +16.28% | OVER |

**Decision:**
- PAYGW over-allocation: 16.28% > 1.00% threshold, but `allowOverAllocation: true`
- Over-allocation is permitted by default configuration

**Result:** `status: BALANCED`, `canLock: true`

### 7.4 Example 4: Under-Allocation Within Threshold (Permitted)

**Inputs:**

| Entry Type | Amount | Account |
|-----------|--------|---------|
| PAYROLL_GROSS | $10,000.00 (1,000,000 cents) | Operating |
| PAYGW_WITHHELD | $2,140.00 (214,000 cents) | TAX-PAYGW |

**Expected Allocations:**
- PAYGW: 215,000 cents

**Actual Balances:**
- TAX-PAYGW: 214,000 cents

**Variance Analysis:**

| Tax Type | Expected | Actual | Variance | Variance % | Status |
|----------|----------|--------|----------|------------|--------|
| PAYGW | 215,000 | 214,000 | -1,000 | -0.47% | UNDER |

**Decision:**
- PAYGW under-allocation: |{-0.47%}| = 0.47% <= 1.00% threshold
- Within tolerance

**Result:** `status: BALANCED`, `canLock: true`

---

## 8. Audit Trail

### 8.1 Reconciliation Event Recording

**Source:** `apps/api-gateway/src/services/reconciliationService.ts` -- `recordReconciliation()`

After each reconciliation, an audit event is emitted:

| Audit Field | Value |
|-------------|-------|
| `entityType` | `Reconciliation` |
| `entityId` | Period ID |
| `action` | `CREATE` |
| `actorUserId` | User who triggered reconciliation |
| `requestId` | X-Request-ID correlation header |
| `metadata` | `{ periodId, status, canLock, totalExpectedCents, totalActualCents, totalVarianceCents, varianceCount }` |

### 8.2 Reconciliation History

**Source:** `apps/api-gateway/src/services/reconciliationService.ts` -- `getReconciliationHistory()`

Retrieves all reconciliation-related audit events for a specific period:

```
FUNCTION getReconciliationHistory(organisationId, periodId):
  auditLogs = SELECT * FROM audit_logs
              WHERE organisationId = :orgId
                AND entityType = 'Reconciliation'
              ORDER BY createdAt DESC

  RETURN auditLogs.filter(log =>
    JSON.parse(log.metadata).periodId == periodId
  )
```

This enables auditors to review the complete reconciliation history for any period, including failed attempts and the final successful reconciliation that preceded locking.

### 8.3 Hash Chain Integrity

Reconciliation audit events participate in the organisation-wide hash chain. Each event's `currentHash` includes the `previousHash` of the preceding event, creating a tamper-evident chain. Verification is performed by `AuditLogService.verifyChain()`.

---

## 9. Integration Points

### 9.1 Period Locking

The reconciliation engine is called as a pre-condition for period locking:

```
FUNCTION lockPeriod(periodId, userId, organisationId):
  // Step 1: Reconciliation check
  reconciliation = reconcilePeriod(organisationId, periodId)
  IF NOT reconciliation.canLock:
    THROW "Cannot lock period: " + reconciliation.lockBlockReason

  // Step 2: Create period snapshot (hash of period state)
  snapshot = createPeriodSnapshot(periodId, userId, organisationId)

  // Step 3: Update period status
  period.status = 'LOCKED'
  period.lockedAt = now()
  period.lockedByUserId = userId
  period.version++
```

### 9.2 BAS Preparation

The allocation recommendations feed into BAS field mapping:

| BAS Field | Source |
|-----------|--------|
| W1 (Total salary/wages) | Sum of `PAYROLL_GROSS` entries |
| W2 (Amount withheld) | Sum of `PAYGW_WITHHELD` entries (equals expected PAYGW from reconciliation) |
| W4 (Total PAYGW) | Calculated PAYGW amount |
| 1A (GST on sales) | Sum of `GST_COLLECTED` entries |
| 1B (GST on purchases) | Sum of `GST_PAID` entries |

### 9.3 Dashboard Monitoring

The reconciliation result is surfaced in the compliance dashboard:

| Dashboard Widget | Data Source |
|------------------|-------------|
| Period lock eligibility indicator | `canLockPeriod()` result |
| Variance breakdown table | `reconcilePeriod().variances` |
| Under-allocation alerts | Variances where `status == 'UNDER'` |
| Reconciliation history timeline | `getReconciliationHistory()` results |

### 9.4 Alert Generation

When reconciliation detects significant variances, the system may generate compliance alerts:

| Alert Type | Trigger | Severity |
|-----------|---------|----------|
| `RECONCILIATION_VARIANCE` | Under-allocation exceeds threshold | `WARNING` or `ERROR` depending on magnitude |

---

## 10. Error Handling

### 10.1 Validation Errors

| Error Condition | Error Message | HTTP Status |
|-----------------|---------------|-------------|
| Period not found | `Period not found` | 404 |
| Period is archived | `Cannot reconcile an archived period` | 400 |
| Tax calculation failure | Warning logged; entry skipped in allocation calculation | N/A (graceful degradation) |

### 10.2 Tax Calculation Failures

If a tax calculator fails for a specific entry (e.g., due to an amount outside the supported range), the allocation service logs a warning and skips that entry:

```typescript
catch (err) {
  console.warn(
    `[AllocationService] PAYGW calculation failed for entry ${entry.id}: ${err.message}`
  );
}
```

This ensures that a single problematic entry does not prevent reconciliation of the entire period. The skipped entry will result in a lower expected amount, which may cause an over-allocation status rather than blocking locking.

### 10.3 Missing Designated Tax Accounts

If a designated tax account for a specific tax type does not exist (e.g., no account with `PAYGW` in its code), the reconciliation engine simply omits that tax type from the recommendations. No error is thrown. This allows organisations that only handle certain tax types to reconcile without configuring accounts for all types.

---

## 11. Determinism Properties

The reconciliation engine inherits determinism from its component services:

| Component | Determinism Source | Reference |
|-----------|-------------------|-----------|
| Tax calculations | Pure functions with immutable tax tables | INT-DP-001, Lemma 4 |
| Balance computation | Integer arithmetic on ordered immutable entries | INT-DP-001, Theorem 3 |
| Variance arithmetic | Integer subtraction and division | INT-DP-001, Lemma 2 |
| Canonical JSON (for audit hashing) | Lexicographic key sorting | INT-DP-001, Lemma 1 |

**Property:** For a given period state (set of entries, account configuration, tax plugin), `reconcilePeriod()` always produces the same `variances`, `canLock`, and `status` values. The only non-deterministic field is `reconciledAt`, which records the wall-clock time of the reconciliation and does not participate in any hash computation.

---

## 12. Authoritative References

| Reference | Path |
|-----------|------|
| Reconciliation service | `apps/api-gateway/src/services/reconciliationService.ts` |
| Allocation service | `apps/api-gateway/src/services/allocationService.ts` |
| Ledger service | `apps/api-gateway/src/services/ledgerService.ts` |
| Tax calculation service | `apps/api-gateway/src/services/taxCalculationService.ts` |
| Audit log service | `apps/api-gateway/src/services/auditLogService.ts` |
| Period service | `apps/api-gateway/src/services/periodService.ts` |
| Prisma schema | `infra/prisma/schema.prisma` |
| Determinism proof | `docs/integrity/determinism-proof.md` (INT-DP-001) |
| Ledger design | `docs/integrity/ledger-design.md` (INT-LD-001) |

---

## 13. Revision History

| Version | Date | Author | Change |
|---------|------|--------|--------|
| 1.10.0 | 2026-02-13 | Engineering | Initial publication |
