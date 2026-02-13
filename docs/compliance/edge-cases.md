# Edge Cases and Boundary Conditions

| Field | Value |
|-------|-------|
| **Document ID** | COMP-EC-001 |
| **Version** | 1.10.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal -- Regulator-Shareable |
| **Owner** | ClearCompliance Engineering |

---

## 1. Purpose

This document catalogues all known edge cases and boundary conditions for the ClearCompliance tax calculation and compliance engines. Each edge case is documented with the expected behaviour, the code that handles it, and the test that verifies it. This document serves as a boundary-condition register for auditors, QA, and developers.

**Legend for Test Coverage Status:**

| Status | Meaning |
|--------|---------|
| COVERED | Dedicated test case exists and passes |
| IMPLICIT | Covered by a broader test but no dedicated case |
| NOT COVERED | No test exists (known gap) |

---

## 2. PAYGW Edge Cases

**Source:** `packages/shared/src/tax/paygwCalculator.ts`
**Test Suite:** `packages/shared/src/tax/paygwCalculator.test.ts`

| # | Edge Case | Expected Behaviour | Code Location | Test Coverage |
|---|-----------|-------------------|---------------|---------------|
| P-01 | Zero gross | Returns `{ taxCents: 0, netCents: 0, effectiveRate: 0, coefficientIndex: -1 }` | `calculate()`, lines 157-167 | COVERED -- "should handle zero gross" |
| P-02 | Negative gross | Throws `PaygwCalculationError('Gross amount cannot be negative')` | `calculate()`, lines 153-155 | COVERED -- "should throw for negative gross" |
| P-03 | Very high income (top bracket) | Uses highest coefficient (a=0.47, b=650.6154 for Scale 2); last entry has `maxWeeklyDollars: null` | `findCoefficient()`, fallback to last entry | COVERED -- "should handle very high income (top coefficient)" |
| P-04 | Weekly equivalent rounding | `floor(weeklyDollars) + 0.99` -- ignores cents per ATO NAT 1004 | `toWeeklyX()`, line 262 | COVERED -- "should round weekly equivalent down before adding 0.99" |
| P-05 | Monthly pay period conversion | `grossDollars * 3 / 13` -- ATO prescribed conversion factor | `toWeeklyX()`, line 255 | COVERED -- "should convert monthly gross to weekly equivalent" |
| P-06 | 50-cent rounding rule | `Math.round()` rounds 0.5 up (JavaScript behaviour matches ATO rule) | `calculate()`, line 211 | COVERED -- "should round 50 cents up (ATO rule)" |
| P-07 | Tax-free threshold vs no threshold | Scale 2 (TFT claimed) has zero-rate bracket; Scale 1 taxes from first dollar | `getTable()`, line 270 | COVERED -- "should calculate Scale 1 (no tax-free threshold) from first dollar" |
| P-08 | STSL marginal vs flat rate | Prefers `stslCoefficientTables` (2025-26+); falls back to `stslRatesTft`/`stslRatesNoTft` | `calculate()`, lines 187-202 | COVERED -- "should add STSL for HELP debt above threshold (Scale 2)" |
| P-09 | STSL below threshold | Returns no `studyLoanRepaymentCents` when x < minimum STSL threshold ($1,046 TFT) | `findStslRate()` returns 0 | COVERED -- "should not add STSL below threshold (Scale 2, $1046)" |
| P-10 | HELP and SFSS produce same result | Both flags trigger the same STSL rate lookup | `calculate()`, line 186: `input.hasHelpDebt \|\| input.hasSfssDebt` | COVERED -- "should treat SFSS same as HELP (unified since 2019)" |
| P-11 | Tax exceeds gross (safety cap) | `finalTaxCents = min(taxCents, grossCents)` prevents negative net | `calculate()`, line 215 | COVERED -- "should cap tax at gross amount" |
| P-12 | Exact coefficient boundary ($361 Scale 2) | Enters second coefficient bracket (a=0.16, b=57.8462); formula yields ~$0 | `findCoefficient()` returns first entry where `x < maxWeeklyDollars` | COVERED -- "should handle exact coefficient boundary" |
| P-13 | Very small amount ($1) | Tax calculated normally but capped at gross | Safety cap at line 215 | COVERED -- "should cap tax at gross amount" (100 cents input) |
| P-14 | Fortnightly conversion | `/2` for weekly, `*2` back to fortnightly | `toWeeklyX()`, `toPeriodDollars()` | COVERED -- "should convert fortnightly gross to weekly equivalent" |
| P-15 | Negative b coefficient (Scale 1) | Formula `y = ax - b` where b is negative, so `ax - (-b) = ax + b` | `findCoefficient()` returns coefficient with negative b | COVERED -- "should handle negative b value (Scale 1, $371-$515 range)" |
| P-16 | Scale 1 always > Scale 2 | No tax-free threshold means higher tax at same income | Structural property of coefficient tables | COVERED -- "should produce higher tax under Scale 1 than Scale 2" |

### PAYGW Determinism Verification

| # | Test | Iterations | Status |
|---|------|-----------|--------|
| P-D1 | Same inputs produce identical results | 3 | COVERED |
| P-D2 | Consistent results across 100 iterations | 100 | COVERED |

---

## 3. GST Edge Cases

**Source:** `packages/shared/src/tax/gstCalculator.ts`
**Test Suite:** `packages/shared/src/tax/gstCalculator.test.ts`

| # | Edge Case | Expected Behaviour | Code Location | Test Coverage |
|---|-----------|-------------------|---------------|---------------|
| G-01 | Zero amount | Returns all-zero result (no exception) | `calculate()`, lines 85-94 | COVERED -- "should handle zero amount" |
| G-02 | Negative amount | Throws `GstCalculationError('Amount cannot be negative')` | `calculate()`, lines 80-82 | COVERED -- "should throw for negative amount" |
| G-03 | Exempt category | Returns `gstAmountCents: 0, isExempt: true`; inclusive and exclusive amounts are equal | `calculate()`, lines 97-106 | COVERED -- 8 exemption tests |
| G-04 | Unknown category | Treated as non-exempt; standard 10% GST applied | `config.exemptions.includes()` returns false | COVERED -- "should not exempt unknown categories" |
| G-05 | No category specified | Standard GST applied (category is optional) | Category check skipped when undefined | COVERED -- "should apply GST when no category specified" |
| G-06 | GST-inclusive divide-by-11 rounding | `round(amount * (0.10 / 1.10))` -- may round up or down | `calculate()`, line 114 | COVERED -- "should calculate GST on $110 inclusive" |
| G-07 | Very small amount (1 cent exclusive) | `round(1 * 0.10) = 0` -- GST rounds to zero | `calculate()`, line 127 | COVERED -- "should handle small amounts" |
| G-08 | 5 cents exclusive (rounding boundary) | `round(5 * 0.10) = round(0.5) = 1` -- rounds up at half-cent | `calculate()`, line 127 | COVERED -- "should handle amounts that round" |
| G-09 | Reversibility (exclusive -> inclusive -> exclusive) | Original exclusive amount recovered after round-trip | `calculateFromExclusive()` then `calculateFromInclusive()` | COVERED -- "should be reversible" (5 test amounts) |
| G-10 | Mixed supplies | NOT currently supported; each supply must be calculated individually | Architectural limitation | NOT COVERED (known limitation) |

### GST Determinism Verification

| # | Test | Iterations | Status |
|---|------|-----------|--------|
| G-D1 | Same inputs produce identical results | 3 | COVERED |
| G-D2 | Consistent results across 100 iterations | 100 | COVERED |

---

## 4. Medicare Levy Edge Cases

**Source:** `packages/shared/src/tax/medicareLevyCalculator.ts`
**Test Suite:** `packages/shared/src/tax/medicareLevyCalculator.test.ts`

| # | Edge Case | Expected Behaviour | Code Location | Test Coverage |
|---|-----------|-------------------|---------------|---------------|
| M-01 | Zero income | Returns all-zero result | `calculate()`, line 97 | COVERED -- "should return zero for zero income" |
| M-02 | Negative income | Throws `MedicareLevyCalculationError('Annual income cannot be negative')` | `calculate()`, lines 93-95 | COVERED -- "should throw for negative income" |
| M-03 | Exact low-income threshold ($27,222) | Returns `levyCents = 0` (at threshold, not above) | `calculate()`, line 123: `income <= lowThreshold` | COVERED -- "should return zero levy at exact low-income threshold" |
| M-04 | One cent above low threshold ($27,222.01) | Shade-in applies: `levy = round(1 * 0.10) = 0` (rounds to zero at 1 cent excess) | `calculate()`, lines 126-130 | COVERED -- "should return 0 levy at exact low threshold, non-zero 1 cent above" |
| M-05 | Shade-in zone ($30,000) | `levy = (3000000 - 2722200) * 0.10 = 27780` cents | `calculate()`, lines 128-129 | COVERED -- "should apply shade-in for income between thresholds" |
| M-06 | Exact upper threshold ($34,027) | Shade-in still applies (uses `<=` comparison) | `calculate()`, line 126: `income <= upperThreshold` | COVERED -- "should transition from shade-in to full rate at upper threshold" |
| M-07 | One cent above upper threshold ($34,027.01) | Full 2% rate applies | `calculate()`, lines 131-133 | COVERED -- "should transition from shade-in to full rate at upper threshold" |
| M-08 | Half-rate threshold halving | Low threshold halved: `round(2722200 / 2) = 1361100`; upper halved: `round(3402700 / 2) = 1701350` | `calculate()`, lines 111-118 | COVERED -- "should use halved thresholds for half-rate at exact boundaries" |
| M-09 | Half-rate below half threshold | Returns 0 levy | Halved threshold comparison | COVERED -- "should return zero below half low-income threshold" |
| M-10 | Surcharge Tier 1 boundary (below $93,001) | No surcharge | `findSurchargeRate()` returns 0 | COVERED -- "should NOT apply surcharge below Tier 1 threshold" |
| M-11 | Surcharge Tier 1 exact boundary ($93,001) | 1% surcharge applies | `findSurchargeRate()`: `9500000 >= 9300100` | COVERED -- "should apply surcharge at exact tier boundaries" |
| M-12 | Surcharge Tier 2 ($120,000) | 1.25% surcharge | Higher tier overrides lower | COVERED -- "should apply Tier 2 surcharge (1.25%) without PHI" |
| M-13 | Surcharge Tier 3 ($200,000) | 1.5% surcharge | Highest applicable rate | COVERED -- "should apply Tier 3 surcharge (1.5%) without PHI" |
| M-14 | PHI flag prevents surcharge | `surchargeRate = 0` when `hasPrivateHealthInsurance = true` | `calculate()`, line 139: guard condition | COVERED -- "should NOT apply surcharge with PHI" |
| M-15 | Exempt category ignores everything | Returns all zeros regardless of income | `calculate()`, line 97: `category === 'exempt'` | COVERED -- "should return zero levy for exempt category regardless of income" |
| M-16 | Half-rate never gets surcharge | Surcharge only applies to `category === 'full'` | `calculate()`, line 139 | COVERED -- "should NOT apply surcharge for half-rate category" |
| M-17 | 1-cent income | Below low-income threshold, returns 0 | Standard threshold comparison | COVERED -- "should handle 1 cent income correctly" |
| M-18 | Very large income ($1 billion) | Full 2% + Tier 3 surcharge (1.5%) | No upper limit in code | COVERED -- "should handle very large income" |

### Medicare Levy Determinism Verification

| # | Test | Iterations | Status |
|---|------|-----------|--------|
| M-D1 | Same inputs produce identical results | 2 | COVERED |
| M-D2 | All categories deterministic | 5 per category | COVERED |
| M-D3 | Shade-in boundary deterministic | 10 | COVERED |

---

## 5. Superannuation Edge Cases

**Source:** `packages/shared/src/tax/superCalculator.ts`
**Test Suite:** `packages/shared/src/tax/superCalculator.test.ts`

| # | Edge Case | Expected Behaviour | Code Location | Test Coverage |
|---|-----------|-------------------|---------------|---------------|
| S-01 | Zero OTE | Returns `superAmountCents: 0, wasCapped: false` | `calculate()`, lines 80-86 | COVERED -- "should handle zero OTE" |
| S-02 | Negative OTE | Throws `SuperCalculationError('OTE cannot be negative')` | `calculate()`, lines 75-77 | COVERED -- "should throw for negative OTE" |
| S-03 | OTE exactly at max contribution base ($62,090) | `wasCapped = false` (not strictly greater than cap) | `calculate()`, line 93: `oteCents > maxContributionBaseCents` | COVERED -- "should not cap OTE exactly at max base" |
| S-04 | OTE one cent over max base ($62,090.01) | `wasCapped = true, cappedOteCents = 6209000` | `calculate()`, lines 93-96 | COVERED -- "should cap OTE one cent over max base" |
| S-05 | Very high OTE ($500,000) | Same result as exactly-at-cap; cap applies to OTE not super amount | `calculate()`, line 89 | COVERED -- "should calculate correct super for capped amounts" |
| S-06 | Very small OTE (1 cent) | `round(1 * 0.115) = round(0.115) = 0` | `calculate()`, line 99 | COVERED -- "should handle very small OTE" |
| S-07 | OTE where 11.5% = half-cent | `round()` resolves half-cent deterministically | `Math.round()` | COVERED -- "should round correctly at half cent boundaries" |
| S-08 | Cap applies to OTE not super | Super = `round(min(OTE, cap) * rate)` -- cap is on the input, not output | Structural property | IMPLICIT -- verified by comparing capped vs uncapped results |

### Superannuation Determinism Verification

| # | Test | Iterations | Status |
|---|------|-----------|--------|
| S-D1 | Same inputs produce identical results | 3 | COVERED |
| S-D2 | Consistent results across 100 iterations | 100 | COVERED |

---

## 6. FBT Edge Cases

**Source:** `packages/shared/src/tax/fbtCalculator.ts`
**Test Suite:** `packages/shared/src/tax/fbtCalculator.test.ts`

| # | Edge Case | Expected Behaviour | Code Location | Test Coverage |
|---|-----------|-------------------|---------------|---------------|
| F-01 | Zero taxable value | Returns all zeros (grossUp=0, fbt=0, effectiveRate=0) | `calculate()`, lines 89-98 | COVERED -- "should return zeros for zero amount" |
| F-02 | Negative taxable value | Throws `FbtCalculationError('Taxable value cannot be negative')` | `calculate()`, lines 85-87 | COVERED -- "should throw for negative amount" |
| F-03 | Effective rate exceeds 47% | Type 1: ~97.77%, Type 2: ~88.68% due to gross-up | Structural: `grossUpRate * fbtRate > fbtRate` | COVERED -- "should calculate correct effective rate for Type 1" |
| F-04 | Type 1 always > Type 2 | Type 1 gross-up (2.0802) > Type 2 (1.8868) -> higher FBT | Structural property of rates | COVERED -- "should produce higher FBT for Type 1 than Type 2" |
| F-05 | Small value rounding ($3.33 benefit) | Two-step rounding: `round(333 * 2.0802) = 693`, then `round(693 * 0.47) = 326` | `calculate()`, lines 103-104 | COVERED -- "should round fractional cents correctly" |
| F-06 | Very large benefit ($1,000,000) | Normal calculation with large numbers | No overflow risk in JS (safe integer range) | COVERED -- "should handle very large amounts" |

### FBT Determinism Verification

| # | Test | Iterations | Status |
|---|------|-----------|--------|
| F-D1 | Same inputs produce identical results | 50 | COVERED |

---

## 7. PAYG Instalments Edge Cases

**Source:** `packages/shared/src/tax/paygiCalculator.ts`
**Test Suite:** `packages/shared/src/tax/paygiCalculator.test.ts`

| # | Edge Case | Expected Behaviour | Code Location | Test Coverage |
|---|-----------|-------------------|---------------|---------------|
| I-01 | Negative income | Throws `PaygiCalculationError('Instalment income cannot be negative')` | `calculate()`, lines 91-93 | COVERED -- "should throw for negative income" |
| I-02 | Zero income, rate method | Returns `instalmentAmountCents: 0` | `calculateByRate()`, lines 114-123 | COVERED -- "should return zero instalment for zero income" |
| I-03 | Zero rate | Returns `instalmentAmountCents: 0` (0 * anything = 0) | `calculateByRate()`, line 126 | COVERED -- "should return zero instalment for zero rate" |
| I-04 | Missing rate (rate method) | Throws `PaygiCalculationError('Instalment rate is required for rate method')` | `calculateByRate()`, lines 106-108 | COVERED -- "should throw for missing rate" |
| I-05 | Negative rate | Throws `PaygiCalculationError('Instalment rate must be between 0 and 1')` | `calculateByRate()`, lines 110-112 | COVERED -- "should throw for negative rate" |
| I-06 | Rate > 1 | Throws `PaygiCalculationError('Instalment rate must be between 0 and 1')` | `calculateByRate()`, lines 110-112 | COVERED -- "should throw for rate greater than 1" |
| I-07 | Varied rate bypasses GDP uplift | `gdpFactor = 1` when `isVariedRate = true`; `gdpUpliftFactor` field is `undefined` | `calculateByRate()`, line 125 | COVERED -- "should NOT apply GDP uplift for varied rate" |
| I-08 | Custom GDP uplift | Overrides `defaultGdpUpliftFactor` from config | `getGdpFactor()`, line 164 | COVERED -- "should apply custom GDP uplift factor" |
| I-09 | Missing amount (amount method) | Throws `PaygiCalculationError('Instalment amount is required for amount method')` | `calculateByAmount()`, lines 144-146 | COVERED -- "should throw for missing amount" |
| I-10 | Negative amount (amount method) | Throws `PaygiCalculationError('Instalment amount cannot be negative')` | `calculateByAmount()`, lines 148-150 | COVERED -- "should throw for negative amount" |
| I-11 | Zero fixed amount | Returns `instalmentAmountCents: 0` (allowed) | `calculateByAmount()`, line 152 | COVERED -- "should return zero amount when specified" |
| I-12 | Normal vs varied rate difference | Normal includes GDP uplift; varied does not; difference = `income * rate * (gdpFactor - 1)` | Structural comparison | COVERED -- "should differ from non-varied by GDP factor" |

### PAYG Instalments Determinism Verification

| # | Test | Iterations | Status |
|---|------|-----------|--------|
| I-D1 | Rate method deterministic | 2 | COVERED |
| I-D2 | Amount method deterministic | 2 | COVERED |

---

## 8. Period Lifecycle Edge Cases

**Source:** `apps/api-gateway/src/services/periodService.ts`
**Test Suite:** `apps/api-gateway/src/services/periodService.test.ts`

| # | Edge Case | Expected Behaviour | Code Location | Test Coverage |
|---|-----------|-------------------|---------------|---------------|
| L-01 | Lock already-locked period | Throws `PeriodTransitionError('Invalid period transition: LOCKED -> LOCKED')` (400) | `assertValidTransition()`, line 47 | COVERED -- "should reject LOCKED -> LOCKED (no-op)" |
| L-02 | Reopen archived period | Throws `PeriodTransitionError('Invalid period transition: ARCHIVED -> OPEN')` (400) | `assertValidTransition()`, line 47 | COVERED -- "should reject ARCHIVED -> OPEN (irreversible)" |
| L-03 | Archive from OPEN | Throws `PeriodTransitionError('Invalid period transition: OPEN -> ARCHIVED')` (400) | `assertValidTransition()`, line 47 | COVERED -- "should reject OPEN -> ARCHIVED (must lock first)" |
| L-04 | ARCHIVED is terminal | No valid transitions from ARCHIVED (empty set) | `VALID_TRANSITIONS.get('ARCHIVED')` returns empty Set | COVERED -- "ARCHIVED -> OPEN" and "ARCHIVED -> LOCKED" both rejected |
| L-05 | Version mismatch on lock | Throws `VersionConflictError` (409) when `expectedVersion != period.version` | `lockPeriod()`, lines 120-122 | COVERED -- "should reject when expectedVersion does not match (race condition)" |
| L-06 | Version mismatch on reopen | Throws `VersionConflictError` (409) | `reopenPeriod()`, lines 153-155 | COVERED -- "should reject when expectedVersion does not match (race condition)" |
| L-07 | Concurrent lock race | User A's stale version is rejected; period already locked by User B | `lockPeriod()`: transition check catches `LOCKED -> LOCKED` | COVERED -- "should reject lock when period was concurrently locked" |
| L-08 | Version drift without status change | Version incremented by another operation while status remains OPEN | `lockPeriod()`: version mismatch detected before transition | COVERED -- "should reject lock when version drifted but status still OPEN" |
| L-09 | No expectedVersion provided | Version check is skipped (backward compatibility) | `lockPeriod()`, line 120: `expectedVersion !== undefined` | COVERED -- "should skip version check when expectedVersion not provided" |
| L-10 | Period not found | Throws `Error('Period not found')` | `lockPeriod()`, line 116; `reopenPeriod()`, line 150 | COVERED -- both operations |
| L-11 | Snapshot requires OPEN status | `createPeriodSnapshot()` throws if period is not OPEN | `createPeriodSnapshot()`, line 77 | COVERED -- "should throw if period is not OPEN" |
| L-12 | Lock increments version | `version: period.version + 1` in update data | `lockPeriod()`, line 133 | COVERED -- "should increment version in update data" |
| L-13 | VersionConflictError has 409 status | `err.statusCode === 409`, `err.name === 'VersionConflictError'` | `VersionConflictError` class, line 53 | COVERED -- "VersionConflictError should have 409 statusCode" |
| L-14 | PeriodTransitionError has 400 status | `err.statusCode === 400`, `err.name === 'PeriodTransitionError'` | `PeriodTransitionError` class, line 34 | COVERED -- "PeriodTransitionError should have 400 statusCode" |

---

## 9. BAS Edge Cases

**Source:** `apps/api-gateway/src/services/basService.ts`
**Test Suite:** `apps/api-gateway/src/services/basService.test.ts`

| # | Edge Case | Expected Behaviour | Code Location | Test Coverage |
|---|-----------|-------------------|---------------|---------------|
| B-01 | No entries in period | All BAS fields are 0; `totalPayableCents = 0` | `prepareBas()`: empty filter arrays -> sum = 0 | COVERED -- "should handle period with no entries (zero BAS)" |
| B-02 | Negative GST payable (refund) | `gstPayableCents < 0` when `1B > 1A`; `totalPayableCents` reduced accordingly | `prepareBas()`, line 77: `label1ACents - label1BCents` | IMPLICIT -- formula allows negative, no dedicated test |
| B-03 | W2 is zero (no PAYGW) | PAYGW payment entry skipped during auto-pay | `createPaymentEntries()`, line 289: `if (w2 > 0)` | COVERED -- "should skip PAYGW payment when W2 is zero" |
| B-04 | GST payable is zero | GST payment entry skipped during auto-pay | `createPaymentEntries()`, line 335: `if (gstPayable > 0)` | COVERED -- "should skip GST payment when gstPayable is zero" |
| B-05 | Missing designated tax accounts | No payment entries created if no account with matching code found | `taxAccounts.find()` returns undefined -> skip | IMPLICIT -- structural behaviour |
| B-06 | Period not LOCKED | Throws `Error('BAS can only be prepared from a LOCKED period')` | `prepareBas()`, lines 55-57 | COVERED -- "should require LOCKED period" |
| B-07 | Period not found | Throws `Error('Period not found')` | `prepareBas()`, lines 51-53 | COVERED -- "should throw error for non-existent period" |
| B-08 | BAS return not found | Throws `Error('BAS return not found')` | `lodgeAndPay()`, lines 178-180 | COVERED -- "should throw error for non-existent BAS return" |
| B-09 | Lodge non-DRAFT return | Throws `Error('Only DRAFT BAS returns can be lodged')` | `lodgeAndPay()`, lines 182-184 | COVERED -- "should require DRAFT status" |
| B-10 | autoPayOnLodge = false | Status changes to LODGED only; no payment entries created | `lodgeAndPay()`, line 216: `if (shouldAutoPay)` | COVERED -- "should set status to LODGED only when autoPayOnLodge is false" |
| B-11 | autoPayOverride at lodge time | Overrides the prepare-time `autoPayOnLodge` setting | `lodgeAndPay()`, line 186: `autoPayOverride ?? basReturn.autoPayOnLodge` | COVERED -- "should override autoPayOnLodge when parameter is provided" |
| B-12 | Re-preparation creates new DRAFT | Calling `prepareBas()` twice creates two separate records | `basReturn.create()` with no unique constraint | COVERED -- "should allow duplicate preparation for same period" |
| B-13 | Payment entries have BAS reference | Description includes `"Ref: BAS-{id}"` for traceability | `createPaymentEntries()`, line 286 | COVERED -- "should include BAS reference in payment descriptions" |
| B-14 | Payment entries are negative | `amountCents = -w2AmountWithheldCents` (withdrawal from tax account) | `createPaymentEntries()`, lines 302, 349 | COVERED -- "should create correct negative amounts matching BAS fields" |
| B-15 | Payment entry IDs stored on BasReturn | `paymentEntryIds` array saved on PAID status update | `lodgeAndPay()`, line 231 | COVERED -- "should store payment entry IDs on BasReturn" |

---

## 10. Tenant Isolation Edge Cases

**Source:** `apps/api-gateway/src/middleware/tenantIsolation.ts`

| # | Edge Case | Expected Behaviour | Code Location | Test Coverage |
|---|-----------|-------------------|---------------|---------------|
| T-01 | No tenant context on scoped model | Throws `Error('Tenant context required for {Model} queries')` | `tenantIsolationMiddleware()`, lines 148-153 | IMPLICIT -- integration tests |
| T-02 | Mismatched organisationId on read | Throws `Error('Tenant isolation violation on {Model}.{action}')` | `tenantIsolationMiddleware()`, lines 161-168 | IMPLICIT -- security tests |
| T-03 | Mismatched organisationId on write | Throws `Error('Tenant isolation violation on {Model}.{action}')` | `tenantIsolationMiddleware()`, lines 177-185 | IMPLICIT -- security tests |
| T-04 | Mismatched organisationId on create | Throws `Error('Tenant isolation violation on {Model}.create')` | `tenantIsolationMiddleware()`, lines 197-204 | IMPLICIT -- security tests |
| T-05 | User auth query without tenant context | Allowed if querying by email (signup/login flows) | `tenantIsolationMiddleware()`, lines 136-145 | IMPLICIT -- auth integration tests |
| T-06 | User create with organisationId | Allowed without tenant context if `data.organisationId` is set | `tenantIsolationMiddleware()`, line 140 | IMPLICIT -- signup flow |
| T-07 | Agent READ_ONLY attempting write | Throws `Error('Read-only access: write operations not permitted')` | `tenantIsolationMiddleware()`, lines 120-121 | IMPLICIT -- agent access tests |
| T-08 | Agent LIMITED accessing sensitive model | Throws `Error('Limited access: operation not permitted on sensitive data')` | `tenantIsolationMiddleware()`, lines 128-129 | IMPLICIT -- agent access tests |
| T-09 | Agent LIMITED attempting write | Throws `Error('Limited access: write operations not permitted')` | `tenantIsolationMiddleware()`, lines 125-126 | IMPLICIT -- agent access tests |
| T-10 | Non-tenant-scoped model (e.g., Organisation) | Passes through without any tenant filtering | `tenantIsolationMiddleware()`, lines 108-109 | IMPLICIT -- structural behaviour |
| T-11 | createMany with mismatched records | Throws on first record with mismatched organisationId | `tenantIsolationMiddleware()`, lines 217-224 | IMPLICIT -- edge case |

### Sensitive Models (Blocked for LIMITED Access)

```
ConnectorCredential, RegulatorToken, SecurityAuditLog
```

---

## 11. Reconciliation Edge Cases

**Source:** `apps/api-gateway/src/services/reconciliationService.ts`

| # | Edge Case | Expected Behaviour | Code Location | Test Coverage |
|---|-----------|-------------------|---------------|---------------|
| R-01 | No allocations for period | Empty `variances` array; `canLock = true` | `reconcilePeriod()`: empty recommendations loop | IMPLICIT |
| R-02 | Zero expected, non-zero actual | `variancePercent = 1` (100% over-allocation) | `reconcilePeriod()`, lines 148-151 | IMPLICIT |
| R-03 | Zero expected, zero actual | `variancePercent = 0, status = 'MATCHED'` | `reconcilePeriod()`, lines 148-151 | IMPLICIT |
| R-04 | Under-allocation exactly at 1% threshold | Lock allowed (threshold check uses `>`, not `>=`) | `reconcilePeriod()`, line 185: `underPercent > threshold` | IMPLICIT |
| R-05 | Under-allocation at 1.01% | Lock blocked; `lockBlockReason` populated | `reconcilePeriod()`, lines 186-189 | IMPLICIT |
| R-06 | Over-allocation (default config) | Allowed; does not block locking when `allowOverAllocation = true` | `reconcilePeriod()`, line 194: guard condition | IMPLICIT |
| R-07 | Over-allocation with strict config | Blocked when `allowOverAllocation = false` and `overPercent > threshold` | `reconcilePeriod()`, lines 194-200 | IMPLICIT |
| R-08 | Archived period | Throws `Error('Cannot reconcile an archived period')` | `reconcilePeriod()`, lines 126-128 | IMPLICIT |
| R-09 | Period not found | Throws `Error('Period not found')` | `reconcilePeriod()`, lines 122-124 | IMPLICIT |

---

## 12. Allocation Edge Cases

**Source:** `apps/api-gateway/src/services/allocationService.ts`

| # | Edge Case | Expected Behaviour | Code Location | Test Coverage |
|---|-----------|-------------------|---------------|---------------|
| A-01 | No designated tax accounts | Empty recommendations; no allocations possible | `calculateAllocations()`: `find()` returns undefined -> skip | IMPLICIT |
| A-02 | No source entries for period | Empty recommendations | `calculateAllocations()`: empty filter results | IMPLICIT |
| A-03 | Allocation to locked period | Throws `Error('Cannot allocate to locked period')` | `executeAllocations()`, lines 282-284 | IMPLICIT |
| A-04 | Allocation to non-designated account | Throws `Error('Account {id} is not a designated tax account')` | `executeAllocations()`, lines 295-296 | IMPLICIT |
| A-05 | Allocation amount <= 0 | Throws `Error('Allocation amount must be positive')` | `executeAllocations()`, lines 299-301 | IMPLICIT |
| A-06 | Non-BAS withdrawal from tax account | Returns `{ allowed: false, reason: 'Only BAS payments can withdraw...' }` | `validateTaxAccountWithdrawal()`, lines 390-393 | IMPLICIT |
| A-07 | BAS_PAYMENT withdrawal from tax account | Returns `{ allowed: true }` | `validateTaxAccountWithdrawal()`, line 397 | IMPLICIT |
| A-08 | Positive deposit to tax account | Always allowed | `validateTaxAccountWithdrawal()`, line 390: `amountCents < 0` guard | IMPLICIT |
| A-09 | Non-designated account withdrawal | Always allowed (no restrictions) | `validateTaxAccountWithdrawal()`, lines 382-385 | IMPLICIT |
| A-10 | PAYGW calculation failure | Warning logged; entry skipped; no recommendation | `calculateAllocations()`, lines 159-163 | IMPLICIT |
| A-11 | Unknown tax type in execution | Throws `Error('Unknown tax type: {type}')` | `executeAllocations()`, line 316 | IMPLICIT |

---

## 13. Summary Statistics

| Category | Total Edge Cases | COVERED | IMPLICIT | NOT COVERED |
|----------|-----------------|---------|----------|-------------|
| PAYGW | 16 | 16 | 0 | 0 |
| GST | 10 | 9 | 0 | 1 |
| Medicare Levy | 18 | 18 | 0 | 0 |
| Superannuation | 8 | 7 | 1 | 0 |
| FBT | 6 | 6 | 0 | 0 |
| PAYG Instalments | 12 | 12 | 0 | 0 |
| Period Lifecycle | 14 | 14 | 0 | 0 |
| BAS | 15 | 13 | 2 | 0 |
| Tenant Isolation | 11 | 0 | 11 | 0 |
| Reconciliation | 9 | 0 | 9 | 0 |
| Allocation | 11 | 0 | 11 | 0 |
| **TOTAL** | **130** | **95** | **34** | **1** |

### Known Gaps

| ID | Edge Case | Priority | Notes |
|----|-----------|----------|-------|
| G-10 | GST mixed supplies | Low | Architectural limitation; requires supply-level GST tracking |

---

## 14. Related Documents

| Document ID | Title |
|-------------|-------|
| COMP-RE-001 | Compliance Rules Engine |
| COMP-CM-001 | Tax Calculation Methodology |
| COMP-SR-001 | Statutory References |
