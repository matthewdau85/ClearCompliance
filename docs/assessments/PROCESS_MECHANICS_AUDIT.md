# APGMS Process Mechanics Audit

> Deep technical audit of all business logic, tax formulas, and process mechanics
> for real-world accuracy and production readiness.
>
> **Date**: 2026-02-16
> **Scope**: 10 service files, Prisma schema, 45 findings

---

## Summary

| Category | Count | Description |
|----------|-------|-------------|
| INCORRECT | 11 | Wrong business logic producing wrong results |
| UNREALISTIC | 8 | Works technically but doesn't match real-world practice |
| FRAGILE | 12 | Would break under real-world conditions |
| MISSING | 11 | Required for real-world usage but not implemented |
| SUBOPTIMAL | 3 | Works but has significantly better alternatives |

---

## 1. BAS Preparation & Lodgement (`basService.ts`)

### Finding 1 — INCORRECT: G14 formula adds rather than excludes

**Current**: `g14 = g12 + g13` (total purchases PLUS input-taxed = always > total)
**Correct per ATO NAT 4600**: G14 is "purchases with no GST in the price" — a manual override input, not G12+G13.

**Impact**: G16 becomes inflated, G17 goes negative, GST credits are completely wrong.

### Finding 2 — INCORRECT: G17 formula produces negative values

**Current**: `g17 = g12 - g16` where G16 = G14 + G15 = (G12+G13) + G15
**Result**: G17 = G12 - (G12+G13+G15) = -(G13+G15) — always negative or zero.
**Correct per ATO**: G17 = (G10 + G11) - (G13 + G14 + G15) — total purchases minus all exclusions.

### Finding 3 — INCORRECT: G20 is aliased as G19, not G19 ÷ 11

**Current**: `g20 = g19` (GST on purchases = total purchases after adjustments)
**Correct per ATO**: G20 = G19 ÷ 11 (extract the GST component from GST-inclusive purchases).
**Impact**: GST credits overstated by 11×.

### Finding 4 — INCORRECT: Label 9 omits W5 voluntary withholding

**Current**: `totalPayable = gstPayable + W4 + T9 + F1 + 1C + 7A - credits`
**Correct**: Should include `+ W5`. Voluntary withholding (W5) is still payable to the ATO.

### Finding 5 — MISSING: No validation that G5 ≤ G1

G5 = G2 + G3 + G4 must be ≤ G1 (non-taxable sales cannot exceed total sales). No bounds check exists. If override values exceed G1, G6 goes negative → invalid 1A → incorrect BAS.

### Finding 6 — MISSING: Multiple DRAFT BAS per period allowed

No unique constraint on `(organisationId, periodId)` for BasReturn. A user can prepare multiple draft BAS returns for the same locked period. Real ATO practice: one BAS per period.

### Finding 7 — UNREALISTIC: LODGED → PAID atomically in one call

Real ATO process: lodging (submission) and payment are separate events. Payment is due by the due date (28 days after period end typically). PayTo settlement is T+0/T+1, not instant. Status should not be PAID until settlement confirmed.

### Finding 8 — UNREALISTIC: confirmAtoLodgment creates payment entries

ATO reference number is issued at lodgment, not at payment. Creating payment entries on reference confirmation conflates lodgment with payment.

### Finding 9 — MISSING: No REJECTED status handling

Schema defines REJECTED as a valid status but no code path sets it. Real BAS lodgments can be rejected by the ATO (duplicate ABN, invalid period, rule violations).

### Finding 10 — MISSING: T1/T2/T7/T8/F2/F3/F4 fields never populated

Schema stores these PAYG instalment and FBT fields but `prepareBas` never calculates them. Only T9 and F1 are populated.

---

## 2. Tax Calculation Service (`taxCalculationService.ts`)

### Finding 11 — INCORRECT: Super always uses QUARTERLY period

**Current**: `payPeriod: 'QUARTERLY'` hardcoded (line 274).
**Impact**: Max contribution base cap ($62,270/quarter for 2024-25) is applied to every input as if it's quarterly OTE. If monthly gross pay is passed, the cap is applied at the wrong scale — under-capping high earners on monthly payroll.

### Finding 12 — INCORRECT: Pay period conflated with compliance period

**Current** (allocationService.ts line 165): `payPeriod: period.periodType === 'MONTHLY' ? 'MONTHLY' : 'WEEKLY'`
**Impact**: A quarterly compliance period uses WEEKLY PAYGW coefficients. A $50,000 quarterly PAYROLL_GROSS entry gets taxed as if it were a single week's pay — massive over-withholding.

### Finding 13 — UNREALISTIC: claimsTaxFreeThreshold = true for all employees

**Current**: Hardcoded `true` in allocationService.ts line 166.
**Impact**: Under-withholds for non-residents, working holiday makers, and employees with multiple employers who don't claim the threshold.

### Finding 14 — MISSING: No-TFN withholding rate (47%) not handled

Employees who haven't provided a TFN must have tax withheld at the no-TFN rate (47% for residents). No mechanism exists to flag or apply this.

### Finding 15 — UNREALISTIC: FBT defaults to Type 2 gross-up

**Current**: `grossUpType: input.options?.grossUpType ?? 2` (line 306).
Type 2 applies when no GST credits are claimable. Type 1 (higher rate, ~2.0802) applies when GST credits are available. Defaulting to Type 2 understates FBT for most employers.

---

## 3. Period Lifecycle (`periods.ts`)

### Finding 16 — UNREALISTIC: Archive without BAS lodgment check

A period can be archived with a DRAFT or LODGED-but-not-paid BAS, leaving an unresolved tax obligation abandoned.

### Finding 17 — UNREALISTIC: Reopen does not invalidate DRAFT BAS

When a period is reopened and entries modified, the existing DRAFT BAS still reflects pre-reopen data. No mechanism to invalidate or re-prepare.

### Finding 18 — MISSING: No overlapping period date range validation

Unique constraint is `(organisationId, periodType, startDate)`. Two periods with overlapping date ranges (Oct 1–31 and Oct 15–Nov 15) can coexist, causing ambiguous transaction-to-period assignment.

### Finding 19 — FRAGILE: Auto-sweep runs outside lock transaction

Sweep at lines 158-164 commits allocation entries before the lock transaction at lines 179-210. If lock fails (concurrent modification), dangling allocation entries exist on an OPEN period.

---

## 4. Allocation Engine (`allocationService.ts`)

### Finding 20 — INCORRECT: PAYGW currentAllocated counts wrong entries

**Current**: Counts ALL `PAYGW_WITHHELD` entries regardless of account.
**Correct**: Should filter by `e.account.isDesignatedTaxAccount` (like GST and SUPER do). An imported `PAYGW_WITHHELD` entry on the operating account is not "allocated."

### Finding 21 — FRAGILE: Account lookup by `code.includes('PAYGW')`

Account codes are user-defined. If an org names their PAYGW account "TAX-WITHHELD", the engine silently produces no PAYGW recommendation.

### Finding 22 — INCORRECT: FBT/PAYGI allocation uses circular expected=actual logic

**Current**: `expectedFbt = sum of FBT_INSTALMENT entries`, then `currentFbtAllocated = same entries where isDesignatedTaxAccount`. The gap is always zero unless entries are split across accounts.
**Correct**: Expected should come from the FBT/PAYGI calculator, not from existing entries.

### Finding 23 — SUBOPTIMAL: getAllocationHistory full-table scan in JavaScript

Fetches ALL audit logs for an org, then filters by `metadata.periodId` in JavaScript. AuditLog.metadata is `String @db.Text` (not JSONB), preventing server-side filtering.

### Finding 24 — FRAGILE: Allocation idempotency prevents same-amount top-ups

Idempotency key = `allocation_{periodId}_{taxType}_{accountId}_{amountCents}`. If allocations are re-run with the same amount (e.g., after adding entries then recalculating to same total), the second call is silently skipped.

---

## 5. Auto-Sweep (`autoSweepService.ts`)

### Finding 25 — FRAGILE: Sweep outside lock transaction (duplicate of Finding 19)

### Finding 26 — MISSING: No double-sweep prevention on reopen→re-lock cycle

If a period was swept, reopened, had entries added, then re-locked — the new sweep calculates the full gap including the first sweep's entries. Idempotency partially prevents duplicates but only for identical amounts.

---

## 6. PayTo Payments (`paytoService.ts`)

### Finding 27 — UNREALISTIC: Agreements auto-activate immediately

Real PayTo (NPP infrastructure): mandate requires bank authorisation → payer approval → activation event. Current code always sets `status = 'ACTIVE'` with no PENDING state.

### Finding 28 — UNREALISTIC: Payments auto-settle immediately

Real NPP: SUBMITTED → processing → SETTLED (T+0 intra-bank, T+1 inter-bank). BAS is wrongly marked PAID before settlement confirmation.

### Finding 29 — MISSING: No webhook handler for PayTo status events

Production PayTo requires handling SUBMITTED/SETTLED/FAILED/REVERSED webhooks. No infrastructure exists.

### Finding 30 — MISSING: No idempotency on submitPayment

Calling `submitPayment` twice for the same `basReturnId` creates two PayToPayment records — double-paying the ATO.

---

## 7. Reconciliation (`reconciliationService.ts`)

### Finding 31 — FRAGILE: 1% percentage threshold for all sizes

1% of $1,000 = $10 (fine). 1% of $500,000 = $5,000 (material shortfall). Should use an absolute tolerance (e.g., ±$5 rounding) alongside percentage.

### Finding 32 — MISSING: Reconciliation result not persisted at lock time

The reconciliation is computed for the `canLock` check but `recordReconciliation` is never called from the lock route. No historical record of reconciliation state at lock time.

---

## 8. Ingest/Import Pipeline

### Finding 33 — FRAGILE: Fixed 30-day fetch window (`ingestSweepService.ts`)

**Current**: `fromDate = new Date(Date.now() - 30 * 86400000)`.
If a connector was disconnected for 45 days, the 30-day window misses 15 days. Should use `max(lastSyncAt - buffer, 30 days ago)`.

### Finding 34 — SUBOPTIMAL: runAll processes orgs sequentially

For 100 orgs × 3 integrations = sequential processing taking minutes. Should use `Promise.allSettled` with concurrency control.

### Finding 35 — FRAGILE: Keyword category detection unreliable (`transactionImportService.ts`)

**Current**: `if (category.includes('tax') || category.includes('ato'))` → `PAYGW_WITHHELD`.
"BAS tax refund from ATO" → classified as PAYGW_WITHHELD (wrong — it's a GST refund).

### Finding 36 — FRAGILE: Unclassified transactions silently become ADJUSTMENT

Default `return 'ADJUSTMENT'` for unknown categories. Every unclassified bank feed transaction enters the ledger as an adjustment, polluting reconciliation numbers.

### Finding 37 — MISSING: No backdated transaction handling

Transactions with dates in locked periods fail with "No open period for date." Common real-world case (bank fees, late settlements) needs a manual reassignment workflow.

---

## 9. Trust Account Routes (`trustAccounts.ts`)

### Finding 38 — FRAGILE: Trust balance includes all historical entries

`groupBy` has no period filter. After BAS payment, balance returns to zero. But display shows all-time balance, which is correct but can be misleading.

### Finding 39 — FRAGILE: Fund idempotency prevents duplicate same-amount top-ups

Key = `fund_trust_{orgId}_{accountId}_{periodId}_{amountCents}`. Two $10,000 top-ups in the same period are silently deduplicated.

### Finding 40 — MISSING: No OPEN period check on trust account funding

Can fund a LOCKED or ARCHIVED period's tax account, modifying the balance for an immutable period.

---

## 10. Schema Design (`schema.prisma`)

### Finding 41 — INCORRECT: BasReturn.status is String, not enum

No DB-level enforcement. A bug could set status to "PAYD" or "lodged" (wrong case).

### Finding 42 — INCORRECT: PayTo statuses are String, not enum

Same issue for PayToAgreement.status and PayToPayment.status.

### Finding 43 — INCORRECT: payToPaymentId has no @relation (dangling reference)

`payToPaymentId String?` — no foreign key constraint. Stale references possible.

### Finding 44 — MISSING: No LedgerEntry.reversedEntryId to link reversals

REVERSAL entry type exists but no field to link a reversal to the entry it reverses.

### Finding 45 — MISSING: ABN/ACN no format validation

Stored as plain strings. ABNs are 11 digits with a check-digit algorithm. Invalid ABN on a lodged BAS would be ATO-rejected.

---

## Priority Matrix

### P0 — Incorrect Results (fix immediately)
- Finding 1, 2, 3 (GST G14/G17/G20 formulas)
- Finding 4 (Label 9 missing W5)
- Finding 12 (pay period conflation)
- Finding 20 (PAYGW currentAllocated)
- Finding 22 (FBT/PAYGI circular allocation)
- Finding 30 (PayTo double-pay risk)

### P1 — Compliance Gaps (fix before production)
- Finding 9 (no REJECTED BAS status)
- Finding 6 (duplicate BAS per period)
- Finding 14 (no-TFN withholding)
- Finding 18 (overlapping periods)
- Finding 45 (ABN validation)
- Finding 41, 42 (status strings → enums)

### P2 — Production Infrastructure (fix for scale)
- Finding 27, 28, 29 (PayTo mock → production)
- Finding 34 (parallel ingest)
- Finding 23 (audit log JSONB migration)
- Finding 43 (PayTo FK constraint)
- Finding 44 (reversal entry linking)

### P3 — Operational Hardening (fix for robustness)
- Findings 5, 16, 17, 19, 21, 24, 26, 31, 32, 33, 35, 36, 37, 38, 39, 40
