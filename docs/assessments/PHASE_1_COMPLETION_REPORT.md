# Phase 1 Completion Report — P0 Code Correctness

| Field | Value |
|-------|-------|
| Document ID | PCR-001 |
| Phase | 1 of 7 |
| UGRP Reference | UGRP-001 |
| Status | COMPLETED |
| Date Completed | 2026-02-24 |
| Commit | `e7932d3` |
| Tests Before | 2,202 |
| Tests After | 2,215 |
| Failures | 0 |

---

## Scope

Phase 1 addressed 18 P0 (highest priority) items identified across multiple assessments — covering BAS calculation correctness, PAYGW/Super tax logic, and payment double-pay prevention.

## Triage Results

After thorough codebase exploration, **14 of 18 items were already correctly implemented**. The original findings were based on incorrect assumptions about the code's behavior or duplicated findings that had been resolved in earlier sprints.

| Category | Total Items | Already Correct | Fixed |
|----------|------------|-----------------|-------|
| 1.1 BAS Calculation | 8 | 7 | 1 |
| 1.2 PAYGW/Super | 5 | 4 | 1 |
| 1.3 Payment Prevention | 5 | 3 | 2 (1.3c=1.3e dup) |
| **Total** | **18** | **14** | **4** |

## Fixes Applied

### Fix 1: T/F Field Manual Overrides (item 1.1e)

**Problem:** T1, T2, T7, T8, F2, F3, F4 fields were hardcoded to 0 with TODO comments. Users had no way to input PAYG instalment or FBT variation amounts that affect Label 9.

**Solution:**
- Added 7 fields to `BasOverridesSchema` (shared contracts)
- Extended `BasOverrides` interface in `basService.ts`
- `prepareBas()`: T4 = T1 × T2 / 10000, T9 = T7 (varied) or T4 (calculated) or ledger, effectiveFBT = F3 or F1
- `updateBasAdjustments()`: Full T/F recalculation on manual adjustments
- Webapp: Added PAYG Instalment and FBT Instalment fieldsets to Manual Adjustments form
- BASFieldMapping: Added hybrid schema for T9 (formula + sourceEntryIds)

**Files modified:** `basService.ts`, `bas.ts` (requests), `bas.ts` (responses), `BasPage.tsx`, `client.ts`, `demoClient.ts`

### Fix 2: claimsTaxFreeThreshold Default (item 1.2c)

**Problem:** Both `taxCalculationService.ts` and `allocationService.ts` defaulted `claimsTaxFreeThreshold` to `true`, causing under-withholding for employees who haven't submitted a TFN declaration.

**Solution:** Changed default from `true` to `false` (Scale 1 = higher withholding, the safe default per ATO guidelines).

**Files modified:** `taxCalculationService.ts`, `allocationService.ts`

### Fix 3: confirmAtoLodgment Race Condition (item 1.3b)

**Problem:** `confirmAtoLodgment()` used `findFirst` then conditionally created payment entries. Two concurrent calls could both read `status='LODGED'` and both create payment entries (double-booking).

**Solution:** Replaced with atomic CAS (Compare-and-Swap) using `updateMany({where: {id, status: 'LODGED', atoReferenceNumber: null}})`. Only one concurrent caller succeeds (count=1); the other sees count=0 and handles gracefully.

**Files modified:** `basService.ts`

## Tests Added

| Test File | New Tests | Description |
|-----------|-----------|-------------|
| `basService.test.ts` | 7 | T/F overrides in prepareBas (3), confirmAtoLodgment atomic CAS (4) |
| `basService.overrides.test.ts` | 3 | T1/T2→T4/T9 recalculation, F3 variation in Label 9, T8/F4 reason codes |
| `taxCalculationService.test.ts` | 2 | Explicit threshold test, default false verification |
| **Total** | **13** | |

## Items Already Correct (No Action Required)

| # | Item | Evidence |
|---|------|----------|
| 1.1a | G14 formula | Manual override field, not derived. Correct. |
| 1.1b | G17 formula | G17 = G12 - G16. Correct per ATO. |
| 1.1c | G20/G19 | G20 = ROUND(G19/11). basService.ts:162. |
| 1.1d | Label 9/W5 | W5 in Label 9 at basService.ts:193. |
| 1.1f | G5 <= G1 | Validation at basService.ts:143-145. |
| 1.1g | BAS adjustment recalc | updateBasAdjustments() fully recalculates. |
| 1.1h | Plugin ID | BAS uses ledger aggregation; plugin has dynamic fallback. |
| 1.2a | Super quarterly | Uses payPeriod with pro-rating in superCalculator.ts. |
| 1.2b | Pay period | Correctly derived in allocationService.ts:191. |
| 1.2d | PAYGW currentAllocated | Filters by isDesignatedTaxAccount. |
| 1.2e | FBT/PAYGI circular | Uses ATO-notified ledger amounts, no circular dependency. |
| 1.3a | Payment idempotency | SHA-256 hash + UNIQUE constraint on OutboundPayment. |
| 1.3d | REJECTED status | Exists with rejectBas() method. |
| 1.3e | BAS unique constraint | Partial unique index in migration 20260221000000. |

## Verification

- `tsc -b packages/shared` — compiles cleanly
- `tsc --noEmit -p apps/api-gateway` — compiles cleanly
- `pnpm test` — 2,215 tests pass, 0 failures, 126 files (1 skipped)
- All 13 new tests pass
- No regressions in any existing test suite

## Next Phase

Phase 2: Legal & Regulatory Assessments — document gap closure for privacy policy, terms of service, incident response plan, and other compliance documentation.
