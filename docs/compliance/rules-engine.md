# Compliance Rules Engine

| Field | Value |
|-------|-------|
| **Document ID** | COMP-RE-001 |
| **Version** | 1.20.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal -- Regulator-Shareable |
| **Owner** | ClearCompliance Engineering |

---

## 1. Purpose

This document specifies the deterministic rules that govern tax calculation dispatch, BAS field mapping, reconciliation, period lifecycle management, and allocation within the ClearCompliance platform. Every rule described herein maps directly to implemented code, with cross-references to source files, statutory authorities, and test suites.

---

## 2. Tax Calculation Dispatch

### 2.1 TaxFacade Architecture

**Source:** `packages/shared/src/tax/TaxFacade.ts`

The `TaxFacade` class provides a unified entry point for all Australian tax calculations. It instantiates and delegates to individual calculator instances based on the provided configuration.

| Calculator | Method | Required | Source File |
|------------|--------|----------|-------------|
| PAYGW | `calculatePaygw(input)` | Yes | `paygwCalculator.ts` |
| GST | `calculateGst(input)` | Yes | `gstCalculator.ts` |
| Superannuation | `calculateSuper(input)` | Yes | `superCalculator.ts` |
| FBT | `calculateFbt(input)` | Optional | `fbtCalculator.ts` |
| Medicare Levy | `calculateMedicareLevy(input)` | Optional | `medicareLevyCalculator.ts` |
| PAYG Instalments | `calculatePaygi(input)` | Optional | `paygiCalculator.ts` |

**Dispatch Rules:**

1. All calculators are **pure functions** -- no side effects, no I/O, no database access.
2. **Deterministic guarantee:** Identical inputs always produce identical outputs across all runs and all environments.
3. Calling an unconfigured optional calculator throws `Error('... calculator not configured')`.
4. The facade delegates to individual calculator `.calculate()` methods without transformation.

### 2.2 Calculator Purity Contract

Every calculator class in `packages/shared/src/tax/` adheres to the following invariants:

- **No external state:** Calculator output depends exclusively on constructor config and method input.
- **No I/O:** No network calls, no file access, no database queries.
- **No randomness:** No `Math.random()`, no `Date.now()` in calculation paths.
- **Integer arithmetic:** All monetary values are in integer cents to avoid floating-point drift.
- **Rounding:** All rounding occurs at the final step of each calculation, using `Math.round()`.

### 2.3 Interaction Rules Between Tax Types

```
+------------------------------------------------------------------+
|                    ATO Tax Interaction Rules                       |
+------------------------------------------------------------------+
| PAYGW coefficients INCLUDE Medicare Levy                          |
|   -> Do NOT add Medicare Levy on top of PAYGW withholding         |
|                                                                    |
| Super (SG) is calculated on OTE BEFORE PAYGW deduction            |
|   -> Gross pay, not net pay                                       |
|                                                                    |
| GST is calculated on goods/services, SEPARATE from income tax     |
|   -> Never interacts with PAYGW                                   |
|                                                                    |
| FBT is calculated on grossed-up fringe benefit values             |
|   -> Separate from income tax                                     |
|                                                                    |
| PAYG Instalments are quarterly prepayments on business income     |
|   -> Separate from PAYGW (employment income withholding)          |
+------------------------------------------------------------------+
```

---

## 3. BAS Field Mapping Engine

### 3.1 Overview

**Source:** `apps/api-gateway/src/services/basService.ts`

The BAS (Business Activity Statement) engine aggregates ledger entries from a LOCKED period and maps them to official ATO BAS field codes. The mapping is performed during the `prepareBas()` operation.

### 3.2 Field Mapping Rules

| BAS Field | ATO Label | Source Entry Type | Aggregation | Formula |
|-----------|-----------|-------------------|-------------|---------|
| W1 | Total salary and wages | `PAYROLL_GROSS` | `SUM(ABS(amountCents))` | Direct |
| W2 | Amount withheld from payments shown at W1 | `PAYGW_WITHHELD` | `SUM(amountCents)` | Direct |
| W4 | Total amounts withheld | (derived) | -- | `W4 = W2` |
| 1A | GST on sales | `GST_COLLECTED` | `SUM(amountCents)` | Direct |
| 1B | GST on purchases | `GST_PAID` | `SUM(ABS(amountCents))` | Direct |
| GST Payable | Net GST position | (derived) | -- | `1A - 1B` |
| Label 9 | Total amount payable to ATO | (derived) | -- | `GST Payable + W4` |

### 3.3 Traceability

Each BAS field in the `fieldMapping` JSON object carries either:

- **`sourceEntryIds`** -- an array of ledger entry UUIDs that contributed to the field's value, providing a full audit trail back to individual transactions; or
- **`formula`** -- a string expression documenting the derivation (e.g., `"label1A - label1B"` for `gstPayable`).

### 3.4 BAS Preparation Decision Tree

```
                        prepareBas(orgId, periodId, userId)
                                     |
                              +------v------+
                              | Period       |
                              | exists?      |
                              +------+------+
                                 No  |  Yes
                                 |   |
                          Error: |   v
                       "not found"  +--------+
                                    | Status |
                                    | LOCKED?|
                                    +---+----+
                                   No   |  Yes
                                   |    |
                        Error:     |    v
                     "only LOCKED" |   Fetch all LedgerEntries
                                   |   for (orgId, periodId)
                                        |
                                        v
                                   Filter by entryType:
                                   PAYROLL_GROSS -> W1
                                   PAYGW_WITHHELD -> W2
                                   GST_COLLECTED -> 1A
                                   GST_PAID -> 1B
                                        |
                                        v
                                   Calculate derived fields:
                                   W4 = W2
                                   GST Payable = 1A - 1B
                                   Label 9 = GST Payable + W4
                                        |
                                        v
                                   Create BasReturn record
                                   (status: DRAFT)
                                        |
                                        v
                                   Emit AuditLog event
                                        |
                                        v
                                   Return BasReturn
```

### 3.5 BAS Lifecycle State Machine

```
    DRAFT ----lodge----> LODGED ----pay----> PAID
      |                    |                   |
      |                    +---confirmATO------+
      |                    |   (records ref#,  |
      |                    |    creates payment |
      |                    |    entries if not  |
      |                    |    already paid)   |
      |                    |                   |
      v                    v                   v
  [re-prepare]    [only LODGED/PAID     [terminal with
   creates new     can confirmATO]      paymentEntryIds]
   DRAFT record]
```

### 3.6 Auto-Payment Rules

When `autoPayOnLodge` is `true` (or overridden at lodge time):

1. The system creates `BAS_PAYMENT` ledger entries on designated tax accounts.
2. PAYGW payment: negative entry on the account whose code contains `PAYGW`, amount = `-W2`.
3. GST payment: negative entry on the account whose code contains `GST`, amount = `-(1A - 1B)`.
4. Zero-amount fields are skipped (no payment entry created).
5. Each payment entry carries an idempotency key: `sha256("bas_payment_{type}_{basReturnId}_{amount}")`.
6. All payment entry IDs are stored on the `BasReturn.paymentEntryIds` field.

### 3.7 Statutory Cross-References

| Rule | ATO Reference |
|------|---------------|
| W1/W2 reporting | Taxation Administration Act 1953, Division 16 |
| W4 = total PAYGW | ATO BAS instructions, W4 field |
| 1A/1B GST reporting | Taxation Administration Act 1953, Division 31 |
| Label 9 total payable | ATO BAS form instructions |

---

## 4. Reconciliation Rules

### 4.1 Overview

**Source:** `apps/api-gateway/src/services/reconciliationService.ts`

The reconciliation engine compares expected tax obligations (computed by the allocation service) against actual balances held in designated tax accounts.

### 4.2 Variance Calculation

For each tax type (PAYGW, GST, SUPER):

```
varianceCents = actualBalance - expectedAmount
variancePercent = varianceCents / expectedAmount   (when expectedAmount > 0)
                = 1                                (when expectedAmount = 0 and actualBalance != 0)
                = 0                                (when both are 0)
```

### 4.3 Variance Status Classification

| Condition | Status |
|-----------|--------|
| `varianceCents < 0` | `UNDER` |
| `varianceCents > 0` | `OVER` |
| `varianceCents = 0` | `MATCHED` |

### 4.4 Lock Eligibility Rules

| Rule | Description | Default |
|------|-------------|---------|
| Under-allocation threshold | Under-allocation exceeding `varianceThresholdPercent` blocks locking | 1% (0.01) |
| Over-allocation | Over-allocation is acceptable by default | `allowOverAllocation: true` |
| Multiple tax types | ALL tax types must pass; a single under-allocated type blocks the period | -- |

### 4.5 Lock Eligibility Decision Tree

```
                    canLockPeriod(orgId, periodId)
                              |
                    reconcilePeriod(orgId, periodId)
                              |
                    For each tax type:
                              |
                    +-------- v --------+
                    | varianceCents < 0 |
                    | (UNDER)?          |
                    +---+----------+----+
                        |          |
                       Yes         No
                        |          |
                +-------v---+     +-----v-------+
                | |underPct| |   | OVER and     |
                | > 1%?     |   | !allowOver?  |
                +----+------+   +------+-------+
                  Yes | No          Yes | No
                   |    |            |    |
                   v    v            v    v
               canLock  canLock  canLock  canLock
               = false  (pass)  = false  (pass)
```

### 4.6 Reconciliation Result Structure

The `ReconciliationResult` contains:

- `status`: `BALANCED` or `UNBALANCED`
- `canLock`: boolean
- `lockBlockReason`: human-readable string listing under-allocated tax types and shortfall amounts
- `variances[]`: per-tax-type breakdown with `taxType`, `accountId`, `expectedCents`, `actualCents`, `varianceCents`, `variancePercent`, `status`
- `totalExpectedCents`, `totalActualCents`, `totalVarianceCents`
- `thresholdPercent`: the configured threshold used

---

## 5. Period Lifecycle Rules

### 5.1 Overview

**Source:** `apps/api-gateway/src/services/periodService.ts`

Periods are the fundamental time boundaries for tax compliance. Each period has a status that governs what operations are permitted.

### 5.2 State Machine

```
    +-------+           +--------+           +----------+
    | OPEN  |--lock---->| LOCKED |--archive->| ARCHIVED |
    +-------+           +--------+           +----------+
                         |      ^
                         |      |
                         +------+
                         reopen
                     (OWNER role required)
```

### 5.3 Valid Transitions

| From | To | Operation | Preconditions |
|------|----|-----------|---------------|
| OPEN | LOCKED | `lockPeriod()` | Reconciliation check passes |
| LOCKED | OPEN | `reopenPeriod()` | OWNER role; reason required |
| LOCKED | ARCHIVED | (archive) | -- |
| OPEN | OPEN | -- | **Rejected:** `PeriodTransitionError` (400) |
| OPEN | ARCHIVED | -- | **Rejected:** must lock first |
| LOCKED | LOCKED | -- | **Rejected:** `PeriodTransitionError` (400) |
| ARCHIVED | OPEN | -- | **Rejected:** terminal state |
| ARCHIVED | LOCKED | -- | **Rejected:** terminal state |
| ARCHIVED | ARCHIVED | -- | **Rejected:** no transitions from ARCHIVED |

### 5.4 Optimistic Concurrency Control

Every period carries a `version` integer, incremented on each state transition.

| Scenario | Behavior |
|----------|----------|
| `expectedVersion` matches DB `version` | Transition proceeds, version incremented |
| `expectedVersion` does not match DB `version` | `VersionConflictError` thrown (HTTP 409) |
| `expectedVersion` not provided | Version check skipped (backward compatibility) |

**Race condition protection:**

1. User A reads period (version 3, status OPEN).
2. User B locks the period (version becomes 4, status LOCKED).
3. User A attempts to lock with `expectedVersion: 3`.
4. System reads period, finds version 4 -- throws `VersionConflictError`.
5. No write is performed; User A must refresh and retry.

### 5.5 Snapshot Creation

On `lockPeriod()`, a `PeriodSnapshot` is created containing:

- A canonical JSON manifest of the period state.
- A SHA-256 `rootHash` of the canonical manifest.
- This provides a tamper-evident record of the period state at the time of locking.

---

## 6. Allocation Rules

### 6.1 Overview

**Source:** `apps/api-gateway/src/services/allocationService.ts`

The allocation service calculates expected tax obligations from source transactions and manages the distribution of funds to designated tax accounts.

### 6.2 Tax-Type Allocation Strategies

| Tax Type | Source Entries | Calculation Method | Entry Type Created |
|----------|---------------|--------------------|--------------------|
| PAYGW | `PAYROLL_GROSS` | `TaxCalculationService.calculate({taxType: 'PAYGW'})` on each gross pay entry | `PAYGW_WITHHELD` |
| GST | `GST_COLLECTED` | Direct sum (entries already represent GST amounts) | `GST_COLLECTED` |
| SUPER | `PAYROLL_GROSS` | `TaxCalculationService.calculate({taxType: 'SUPER'})` on each gross pay entry | `SUPER_CONTRIBUTED` |

### 6.3 Allocation Recommendation Calculation

For each tax type:

```
recommendedAllocationCents = max(0, expectedAmountCents - currentAllocatedCents)
```

- Recommendations are only generated when source entries exist and a matching designated tax account is found.
- The account matching rule: account code contains the tax type string (e.g., `PAYGW`, `GST`, `SUPER`).

### 6.4 Designated Tax Account Rules

| Rule | Description |
|------|-------------|
| Positive amounts (deposits) | Always allowed on designated tax accounts |
| Negative amounts (withdrawals) | **Only** allowed for `BAS_PAYMENT` entry type |
| Non-BAS withdrawals | Rejected: `"Only BAS payments can withdraw from designated tax accounts"` |
| Non-designated accounts | No withdrawal restrictions |

### 6.5 Allocation Execution Preconditions

| Check | Error |
|-------|-------|
| Period not found | `"Period not found"` |
| Period status = LOCKED | `"Cannot allocate to locked period"` |
| Target account not designated | `"Account {id} is not a designated tax account"` |
| Amount <= 0 | `"Allocation amount must be positive"` |

### 6.6 Idempotency

Each allocation creates a deterministic idempotency key:

```
sha256("allocation_{periodId}_{taxType}_{targetAccountId}_{amountCents}")
```

This prevents duplicate allocations from creating duplicate ledger entries.

---

## 7. Cross-Cutting Rules

### 7.1 Audit Trail

Every state-changing operation in the rules engine emits an `AuditLog` event containing:

- `organisationId` (tenant scope)
- `entityType` (e.g., `BasReturn`, `Allocation`, `Reconciliation`)
- `entityId`
- `action` (`CREATE`, `UPDATE`)
- `actorUserId`
- `requestId` (correlation)
- `metadata` (operation-specific context)
- `changes` (old/new values for updates)

AuditLog records are **immutable** -- the Prisma immutability middleware blocks all `update` and `delete` operations on the `AuditLog` model.

### 7.2 Tenant Isolation

All rules engine operations are scoped to a single organisation via:

1. AsyncLocalStorage tenant context (set by auth middleware).
2. Prisma middleware auto-injecting `organisationId` on all queries.
3. Explicit `organisationId` parameters on all service methods.

See **COMP-SR-001** (Statutory References) for legislative requirements underpinning data segregation.

### 7.3 Immutability

The following models are protected by the Prisma immutability middleware:

| Model | Operations Blocked | Rationale |
|-------|--------------------|-----------|
| `LedgerEntry` | `update`, `delete` | Accounting integrity; TAA 1953 s262A |
| `AuditLog` | `update`, `delete` | Audit trail integrity; TAA 1953 s262A |

---

## 8. Related Documents

| Document ID | Title |
|-------------|-------|
| COMP-CM-001 | Tax Calculation Methodology |
| COMP-SR-001 | Statutory References |
| COMP-EC-001 | Edge Cases and Boundary Conditions |
