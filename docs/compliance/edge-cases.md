# Edge Cases and Boundary Conditions

| Field | Value |
|-------|-------|
| **Document ID** | COMP-EC-001 |
| **Version** | 1.33.0 |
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

| # | Edge Case | Expected Behaviour | Location | Test |
|---|-----------|-------------------|----------|------|
| P-01 | Zero gross | Returns all-zero result | `calculate()` L157 | COVERED |
| P-02 | Negative gross | Throws `PaygwCalculationError` | `calculate()` L153 | COVERED |
| P-03 | Very high income (top bracket) | Uses highest coefficient | `findCoefficient()` | COVERED |
| P-04 | Weekly equivalent rounding | `floor(weeklyDollars) + 0.99` | `toWeeklyX()` L262 | COVERED |
| P-05 | Monthly conversion | `grossDollars * 3 / 13` | `toWeeklyX()` L255 | COVERED |
| P-06 | 50-cent rounding rule | `Math.round()` rounds 0.5 up | `calculate()` L211 | COVERED |
| P-07 | TFT vs no threshold | Scale 2 zero-rate; Scale 1 from $0 | `getTable()` L270 | COVERED |
| P-08 | STSL marginal vs flat | Prefers coefficient tables | `calculate()` L187 | COVERED |
| P-09 | STSL below threshold | Returns no STSL repayment | `findStslRate()` | COVERED |
| P-10 | HELP = SFSS same result | Both trigger same STSL lookup | `calculate()` L186 | COVERED |
| P-11 | Tax exceeds gross | `min(taxCents, grossCents)` cap | `calculate()` L215 | COVERED |
| P-12 | Exact coefficient boundary | Enters next bracket at $361 | `findCoefficient()` | COVERED |
| P-13 | Very small amount ($1) | Calculated normally, capped | Safety cap L215 | COVERED |
| P-14 | Fortnightly conversion | `/2` weekly, `*2` back | `toWeeklyX()` | COVERED |
| P-15 | Negative b coefficient | `ax - (-b) = ax + b` | `findCoefficient()` | COVERED |
| P-16 | Scale 1 > Scale 2 always | No TFT = higher tax | Structural | COVERED |

**PAYGW edge case details:**

- **P-01:** Returns `{ taxCents: 0, netCents: 0, effectiveRate: 0, coefficientIndex: -1 }`. Test: "should handle zero gross".
- **P-02:** Throws `PaygwCalculationError('Gross amount cannot be negative')`. Test: "should throw for negative gross".
- **P-03:** Uses highest coefficient (a=0.47, b=650.6154 for Scale 2); last entry has `maxWeeklyDollars: null`. Test: "should handle very high income (top coefficient)".
- **P-04:** `floor(weeklyDollars) + 0.99` -- ignores cents per ATO NAT 1004. Test: "should round weekly equivalent down before adding 0.99".
- **P-05:** `grossDollars * 3 / 13` -- ATO prescribed conversion factor. Test: "should convert monthly gross to weekly equivalent".
- **P-06:** `Math.round()` rounds 0.5 up (JavaScript behaviour matches ATO rule). Test: "should round 50 cents up (ATO rule)".
- **P-07:** Scale 2 (TFT claimed) has zero-rate bracket; Scale 1 taxes from first dollar. Test: "should calculate Scale 1 (no tax-free threshold) from first dollar".
- **P-08:** Prefers `stslCoefficientTables` (2025-26+); falls back to `stslRatesTft`/`stslRatesNoTft`. Test: "should add STSL for HELP debt above threshold (Scale 2)".
- **P-09:** Returns no `studyLoanRepaymentCents` when x < minimum STSL threshold ($1,046 TFT). Test: "should not add STSL below threshold (Scale 2, $1046)".
- **P-10:** Both flags trigger the same STSL rate lookup. Test: "should treat SFSS same as HELP (unified since 2019)".
- **P-11:** `finalTaxCents = min(taxCents, grossCents)` prevents negative net. Test: "should cap tax at gross amount".
- **P-12:** Enters second coefficient bracket (a=0.16, b=57.8462); formula yields ~$0. Test: "should handle exact coefficient boundary".
- **P-13:** Tax calculated normally but capped at gross (100 cents input). Test: "should cap tax at gross amount".
- **P-14:** `/2` for weekly, `*2` back to fortnightly. Test: "should convert fortnightly gross to weekly equivalent".
- **P-15:** Formula `y = ax - b` where b is negative, so `ax - (-b) = ax + b`. Test: "should handle negative b value (Scale 1, $371-$515 range)".
- **P-16:** No tax-free threshold means higher tax at same income. Structural property. Test: "should produce higher tax under Scale 1 than Scale 2".

### PAYGW Determinism Verification

| # | Test | Iterations | Status |
|---|------|-----------|--------|
| P-D1 | Same inputs produce identical results | 3 | COVERED |
| P-D2 | Consistent results across 100 iterations | 100 | COVERED |

---

## 3. GST Edge Cases

**Source:** `packages/shared/src/tax/gstCalculator.ts`
**Test Suite:** `packages/shared/src/tax/gstCalculator.test.ts`

| # | Edge Case | Expected Behaviour | Location | Test |
|---|-----------|-------------------|----------|------|
| G-01 | Zero amount | Returns all-zero result | `calculate()` L85 | COVERED |
| G-02 | Negative amount | Throws `GstCalculationError` | `calculate()` L80 | COVERED |
| G-03 | Exempt category | Returns `gstAmountCents: 0, isExempt: true` | `calculate()` L97 | COVERED (8 tests) |
| G-04 | Unknown category | Non-exempt; standard 10% applied | `config.exemptions` | COVERED |
| G-05 | No category specified | Standard GST applied | Category skipped | COVERED |
| G-06 | Inclusive divide-by-11 | `round(amount * (0.10/1.10))` | `calculate()` L114 | COVERED |
| G-07 | Very small (1 cent) | GST rounds to zero | `calculate()` L127 | COVERED |
| G-08 | 5 cents (rounding boundary) | `round(0.5) = 1` | `calculate()` L127 | COVERED |
| G-09 | Reversibility round-trip | Original amount recovered | Excl then incl calc | COVERED (5 tests) |
| G-10 | Mixed supplies | NOT supported | Architectural | NOT COVERED |

### GST Determinism Verification

| # | Test | Iterations | Status |
|---|------|-----------|--------|
| G-D1 | Same inputs produce identical results | 3 | COVERED |
| G-D2 | Consistent results across 100 iterations | 100 | COVERED |

---

## 4. Medicare Levy Edge Cases

**Source:** `packages/shared/src/tax/medicareLevyCalculator.ts`
**Test Suite:** `packages/shared/src/tax/medicareLevyCalculator.test.ts`

| # | Edge Case | Expected Behaviour | Location | Test |
|---|-----------|-------------------|----------|------|
| M-01 | Zero income | Returns all-zero result | `calculate()` L97 | COVERED |
| M-02 | Negative income | Throws `MedicareLevyCalculationError` | `calculate()` L93 | COVERED |
| M-03 | Exact low threshold ($27,222) | Returns `levyCents = 0` | `calculate()` L123 | COVERED |
| M-04 | 1 cent above low threshold | Shade-in applies, rounds to 0 | `calculate()` L126 | COVERED |
| M-05 | Shade-in zone ($30,000) | `levy = (excess) * 0.10` | `calculate()` L128 | COVERED |
| M-06 | Exact upper threshold ($34,027) | Shade-in still applies (`<=`) | `calculate()` L126 | COVERED |
| M-07 | 1 cent above upper ($34,027.01) | Full 2% rate applies | `calculate()` L131 | COVERED |
| M-08 | Half-rate threshold halving | Low/upper thresholds halved | `calculate()` L111 | COVERED |
| M-09 | Below half threshold | Returns 0 levy | Halved comparison | COVERED |
| M-10 | Surcharge below $93,001 | No surcharge | `findSurchargeRate()` | COVERED |
| M-11 | Surcharge Tier 1 ($93,001) | 1% surcharge applies | `findSurchargeRate()` | COVERED |
| M-12 | Surcharge Tier 2 ($120,000) | 1.25% surcharge | Higher tier overrides | COVERED |
| M-13 | Surcharge Tier 3 ($200,000) | 1.5% surcharge | Highest applicable | COVERED |
| M-14 | PHI prevents surcharge | `surchargeRate = 0` with PHI | `calculate()` L139 | COVERED |
| M-15 | Exempt category | Returns all zeros | `calculate()` L97 | COVERED |
| M-16 | Half-rate no surcharge | Surcharge only for `'full'` | `calculate()` L139 | COVERED |
| M-17 | 1-cent income | Below threshold, returns 0 | Threshold comparison | COVERED |
| M-18 | Very large ($1 billion) | Full 2% + Tier 3 (1.5%) | No upper limit | COVERED |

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

| # | Edge Case | Expected Behaviour | Location | Test |
|---|-----------|-------------------|----------|------|
| S-01 | Zero OTE | Returns 0, `wasCapped: false` | `calculate()` L80 | COVERED |
| S-02 | Negative OTE | Throws `SuperCalculationError` | `calculate()` L75 | COVERED |
| S-03 | OTE at max base ($62,090) | `wasCapped = false` (not > cap) | `calculate()` L93 | COVERED |
| S-04 | OTE 1 cent over max | `wasCapped = true`, cap applied | `calculate()` L93 | COVERED |
| S-05 | Very high OTE ($500k) | Same as at-cap result | `calculate()` L89 | COVERED |
| S-06 | Very small OTE (1 cent) | `round(0.115) = 0` | `calculate()` L99 | COVERED |
| S-07 | Half-cent at 11.5% | `round()` resolves deterministically | `Math.round()` | COVERED |
| S-08 | Cap on OTE not super | `round(min(OTE, cap) * rate)` | Structural | IMPLICIT |

### Superannuation Determinism Verification

| # | Test | Iterations | Status |
|---|------|-----------|--------|
| S-D1 | Same inputs produce identical results | 3 | COVERED |
| S-D2 | Consistent results across 100 iterations | 100 | COVERED |

---

## 6. FBT Edge Cases

**Source:** `packages/shared/src/tax/fbtCalculator.ts`
**Test Suite:** `packages/shared/src/tax/fbtCalculator.test.ts`

| # | Edge Case | Expected Behaviour | Location | Test |
|---|-----------|-------------------|----------|------|
| F-01 | Zero taxable value | Returns all zeros | `calculate()` L89 | COVERED |
| F-02 | Negative value | Throws `FbtCalculationError` | `calculate()` L85 | COVERED |
| F-03 | Effective rate > 47% | Type 1 ~97.77%, Type 2 ~88.68% | Structural | COVERED |
| F-04 | Type 1 always > Type 2 | Gross-up 2.0802 > 1.8868 | Rate property | COVERED |
| F-05 | Small value rounding | Two-step round at $3.33 | `calculate()` L103 | COVERED |
| F-06 | Very large ($1M) | Normal calc, no overflow | Safe integer range | COVERED |

### FBT Determinism Verification

| # | Test | Iterations | Status |
|---|------|-----------|--------|
| F-D1 | Same inputs produce identical results | 50 | COVERED |

---

## 7. PAYG Instalments Edge Cases

**Source:** `packages/shared/src/tax/paygiCalculator.ts`
**Test Suite:** `packages/shared/src/tax/paygiCalculator.test.ts`

| # | Edge Case | Expected Behaviour | Location | Test |
|---|-----------|-------------------|----------|------|
| I-01 | Negative income | Throws `PaygiCalculationError` | `calculate()` L91 | COVERED |
| I-02 | Zero income, rate method | Returns 0 instalment | `calculateByRate()` L114 | COVERED |
| I-03 | Zero rate | Returns 0 instalment | `calculateByRate()` L126 | COVERED |
| I-04 | Missing rate | Throws error (rate required) | `calculateByRate()` L106 | COVERED |
| I-05 | Negative rate | Throws error (must be 0-1) | `calculateByRate()` L110 | COVERED |
| I-06 | Rate > 1 | Throws error (must be 0-1) | `calculateByRate()` L110 | COVERED |
| I-07 | Varied rate no GDP uplift | `gdpFactor = 1` when varied | `calculateByRate()` L125 | COVERED |
| I-08 | Custom GDP uplift | Overrides default factor | `getGdpFactor()` L164 | COVERED |
| I-09 | Missing amount | Throws error (amount required) | `calculateByAmount()` L144 | COVERED |
| I-10 | Negative amount | Throws error (non-negative) | `calculateByAmount()` L148 | COVERED |
| I-11 | Zero fixed amount | Returns 0 (allowed) | `calculateByAmount()` L152 | COVERED |
| I-12 | Normal vs varied diff | Normal has GDP uplift, varied not | Structural | COVERED |

### PAYG Instalments Determinism Verification

| # | Test | Iterations | Status |
|---|------|-----------|--------|
| I-D1 | Rate method deterministic | 2 | COVERED |
| I-D2 | Amount method deterministic | 2 | COVERED |

---

## 8. Period Lifecycle Edge Cases

**Source:** `apps/api-gateway/src/services/periodService.ts`
**Test Suite:** `apps/api-gateway/src/services/periodService.test.ts`

| # | Edge Case | Expected Behaviour | Location | Test |
|---|-----------|-------------------|----------|------|
| L-01 | Lock already-locked | Throws `PeriodTransitionError` (400) | `assertValidTransition()` | COVERED |
| L-02 | Reopen archived | Throws `PeriodTransitionError` (400) | `assertValidTransition()` | COVERED |
| L-03 | Archive from OPEN | Throws error (must lock first) | `assertValidTransition()` | COVERED |
| L-04 | ARCHIVED is terminal | No valid transitions | `VALID_TRANSITIONS` | COVERED |
| L-05 | Version mismatch lock | Throws `VersionConflictError` (409) | `lockPeriod()` L120 | COVERED |
| L-06 | Version mismatch reopen | Throws `VersionConflictError` (409) | `reopenPeriod()` L153 | COVERED |
| L-07 | Concurrent lock race | Stale version rejected | `lockPeriod()` | COVERED |
| L-08 | Version drift, same status | Version mismatch detected | `lockPeriod()` | COVERED |
| L-09 | No expectedVersion | Version check skipped | `lockPeriod()` L120 | COVERED |
| L-10 | Period not found | Throws `Error('Period not found')` | lock/reopen | COVERED |
| L-11 | Snapshot needs OPEN | Throws if not OPEN | `createPeriodSnapshot()` | COVERED |
| L-12 | Lock increments version | `version + 1` in update | `lockPeriod()` L133 | COVERED |
| L-13 | VersionConflictError = 409 | `statusCode === 409` | Error class L53 | COVERED |
| L-14 | PeriodTransitionError = 400 | `statusCode === 400` | Error class L34 | COVERED |

---

## 9. BAS Edge Cases

**Source:** `apps/api-gateway/src/services/basService.ts`
**Test Suite:** `apps/api-gateway/src/services/basService.test.ts`

| # | Edge Case | Expected Behaviour | Location | Test |
|---|-----------|-------------------|----------|------|
| B-01 | No entries in period | All fields 0, total = 0 | `prepareBas()` | COVERED |
| B-02 | Negative GST (refund) | `gstPayable < 0` when 1B > 1A | `prepareBas()` L77 | IMPLICIT |
| B-03 | W2 is zero | PAYGW payment skipped | `createPaymentEntries()` L289 | COVERED |
| B-04 | GST payable is zero | GST payment skipped | `createPaymentEntries()` L335 | COVERED |
| B-05 | Missing tax accounts | No payment entries created | `taxAccounts.find()` | IMPLICIT |
| B-06 | Period not LOCKED | Throws (must be LOCKED) | `prepareBas()` L55 | COVERED |
| B-07 | Period not found | Throws `Error` | `prepareBas()` L51 | COVERED |
| B-08 | BAS return not found | Throws `Error` | `lodgeAndPay()` L178 | COVERED |
| B-09 | Lodge non-DRAFT | Throws (DRAFT required) | `lodgeAndPay()` L182 | COVERED |
| B-10 | autoPayOnLodge = false | LODGED only, no payments | `lodgeAndPay()` L216 | COVERED |
| B-11 | autoPayOverride | Overrides prepare-time setting | `lodgeAndPay()` L186 | COVERED |
| B-12 | Re-preparation | Creates new separate DRAFT | `basReturn.create()` | COVERED |
| B-13 | Payment has BAS ref | Description includes BAS ID | `createPaymentEntries()` L286 | COVERED |
| B-14 | Payments are negative | Withdrawal from tax account | `createPaymentEntries()` L302 | COVERED |
| B-15 | Payment IDs stored | Array saved on PAID update | `lodgeAndPay()` L231 | COVERED |

---

## 10. Tenant Isolation Edge Cases

**Source:** `apps/api-gateway/src/middleware/tenantIsolation.ts`

| # | Edge Case | Expected Behaviour | Location | Test |
|---|-----------|-------------------|----------|------|
| T-01 | No tenant context, scoped model | Throws (context required) | Middleware L148 | IMPLICIT |
| T-02 | Mismatched orgId on read | Throws (isolation violation) | Middleware L161 | IMPLICIT |
| T-03 | Mismatched orgId on write | Throws (isolation violation) | Middleware L177 | IMPLICIT |
| T-04 | Mismatched orgId on create | Throws (isolation violation) | Middleware L197 | IMPLICIT |
| T-05 | Auth query without context | Allowed (email lookup) | Middleware L136 | IMPLICIT |
| T-06 | User create with orgId | Allowed without context | Middleware L140 | IMPLICIT |
| T-07 | READ_ONLY agent write | Throws (read-only) | Middleware L120 | IMPLICIT |
| T-08 | LIMITED on sensitive model | Throws (not permitted) | Middleware L128 | IMPLICIT |
| T-09 | LIMITED agent write | Throws (not permitted) | Middleware L125 | IMPLICIT |
| T-10 | Non-scoped model | Passes through | Middleware L108 | IMPLICIT |
| T-11 | createMany mismatch | Throws on first mismatch | Middleware L217 | IMPLICIT |

### Sensitive Models (Blocked for LIMITED Access)

```
ConnectorCredential, RegulatorToken, SecurityAuditLog
```

---

## 11. Reconciliation Edge Cases

**Source:** `apps/api-gateway/src/services/reconciliationService.ts`

| # | Edge Case | Expected Behaviour | Location | Test |
|---|-----------|-------------------|----------|------|
| R-01 | No allocations | Empty variances; `canLock = true` | `reconcilePeriod()` | IMPLICIT |
| R-02 | Zero expected, non-zero actual | 100% over-allocation | `reconcilePeriod()` L148 | IMPLICIT |
| R-03 | Zero expected, zero actual | `status = 'MATCHED'` | `reconcilePeriod()` L148 | IMPLICIT |
| R-04 | Under-alloc at 1% threshold | Lock allowed (`>` not `>=`) | `reconcilePeriod()` L185 | IMPLICIT |
| R-05 | Under-alloc at 1.01% | Lock blocked | `reconcilePeriod()` L186 | IMPLICIT |
| R-06 | Over-alloc (default) | Allowed when config permits | `reconcilePeriod()` L194 | IMPLICIT |
| R-07 | Over-alloc (strict) | Blocked when `allowOver = false` | `reconcilePeriod()` L194 | IMPLICIT |
| R-08 | Archived period | Throws (cannot reconcile) | `reconcilePeriod()` L126 | IMPLICIT |
| R-09 | Period not found | Throws `Error` | `reconcilePeriod()` L122 | IMPLICIT |

---

## 12. Allocation Edge Cases

**Source:** `apps/api-gateway/src/services/allocationService.ts`

| # | Edge Case | Expected Behaviour | Location | Test |
|---|-----------|-------------------|----------|------|
| A-01 | No designated accounts | Empty recommendations | `calculateAllocations()` | IMPLICIT |
| A-02 | No source entries | Empty recommendations | `calculateAllocations()` | IMPLICIT |
| A-03 | Allocate to locked period | Throws (cannot allocate) | `executeAllocations()` L282 | IMPLICIT |
| A-04 | Non-designated account | Throws (not designated) | `executeAllocations()` L295 | IMPLICIT |
| A-05 | Amount <= 0 | Throws (must be positive) | `executeAllocations()` L299 | IMPLICIT |
| A-06 | Non-BAS tax withdrawal | Returns `allowed: false` | `validateTaxAccount...()` L390 | IMPLICIT |
| A-07 | BAS_PAYMENT withdrawal | Returns `allowed: true` | `validateTaxAccount...()` L397 | IMPLICIT |
| A-08 | Deposit to tax account | Always allowed | `validateTaxAccount...()` L390 | IMPLICIT |
| A-09 | Non-designated withdrawal | Always allowed | `validateTaxAccount...()` L382 | IMPLICIT |
| A-10 | PAYGW calc failure | Warning logged, entry skipped | `calculateAllocations()` L159 | IMPLICIT |
| A-11 | Unknown tax type | Throws `Error` | `executeAllocations()` L316 | IMPLICIT |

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
