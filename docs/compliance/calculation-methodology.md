# Tax Calculation Methodology

| Field | Value |
|-------|-------|
| **Document ID** | COMP-CM-001 |
| **Version** | 1.20.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal -- Regulator-Shareable |
| **Owner** | ClearCompliance Engineering |

---

## 1. Purpose

This document provides a comprehensive specification of each tax calculator implemented in the ClearCompliance platform. For each calculator, this document describes the algorithm, configuration parameters, input/output contracts, rounding rules, and worked examples with actual numbers. All calculations are verified against ATO-published rates and methods.

All calculators reside in `packages/shared/src/tax/` and share the following properties:

- **Pure functions:** No side effects, no I/O, no database access.
- **Deterministic:** Identical inputs produce identical outputs across all runs.
- **Integer cents:** All monetary values are represented as integer cents to avoid floating-point errors.
- **Validation:** Negative inputs are rejected with typed errors; zero inputs return zero results.

---

## 2. PAYGW Calculator

### 2.1 Overview

| Property | Value |
|----------|-------|
| **Source** | `packages/shared/src/tax/paygwCalculator.ts` |
| **Test Suite** | `packages/shared/src/tax/paygwCalculator.test.ts` |
| **ATO Authority** | NAT 1004 -- Tax table for calculating withholding amounts |
| **Legislation** | Income Tax Assessment Act 1997, Division 12 |

### 2.2 Algorithm (8 Steps)

The PAYGW calculator implements the ATO's official coefficient method from NAT 1004 Schedule 1.

**Step 1 -- Convert gross to weekly equivalent:**

| Pay Period | Conversion Formula |
|------------|-------------------|
| WEEKLY | `weeklyDollars = grossCents / 100` |
| FORTNIGHTLY | `weeklyDollars = grossCents / 100 / 2` |
| MONTHLY | `weeklyDollars = grossCents / 100 * 3 / 13` |

**Step 2 -- Prepare x value:**

```
x = floor(weeklyDollars) + 0.99
```

The ATO rule is: "ignore cents, add $0.99". This effectively rounds down to the nearest dollar and adds 99 cents.

**Step 3 -- Select coefficient table:**

| Employee Status | Scale | Table ID Pattern |
|----------------|-------|------------------|
| Claims tax-free threshold | Scale 2 | `SCALE2_*` |
| Does not claim tax-free threshold | Scale 1 | `SCALE1_*` |

The table is selected by finding the first `CoefficientTable` whose `tableId` contains the scale identifier.

**Step 4 -- Find applicable coefficient range:**

The coefficient tables contain entries ordered by `maxWeeklyDollars` ascending. The applicable coefficient is the first entry where `x < maxWeeklyDollars` (or `maxWeeklyDollars` is `null` for the unbounded top bracket).

Each coefficient provides values `a` and `b` for the formula.

**Step 5 -- Apply formula:**

```
y = a * x - b
```

Where `y` is the weekly tax in dollars. The result is clamped to `max(0, y)` to prevent negative tax.

**Step 6 -- Add STSL component (if applicable):**

If the employee has a HELP debt (`hasHelpDebt`) or SFSS debt (`hasSfssDebt`):

| Method | Condition | Formula |
|--------|-----------|---------|
| Marginal coefficient (2025-26+) | `stslCoefficientTables` present in plugin | `stsl = max(0, a_stsl * x - b_stsl)` |
| Legacy flat rate | No coefficient tables | `stsl = rate * x` |

The STSL rates use separate tables for tax-free threshold (TFT) and no-TFT employees.

**Step 7 -- Sum components:**

```
weeklyTotal = weeklyBaseTax + weeklyStsl
```

**Step 8 -- Convert to pay period and round:**

| Pay Period | Reverse Conversion |
|------------|-------------------|
| WEEKLY | `periodTax = weeklyTotal` |
| FORTNIGHTLY | `periodTax = weeklyTotal * 2` |
| MONTHLY | `periodTax = weeklyTotal * 13 / 3` |

Final rounding: `Math.round(periodTaxDollars)` -- this implements the ATO's "round to nearest dollar, 50 cents rounds up" rule. The result is converted to cents (`taxDollars * 100`).

**Safety cap:** Tax can never exceed gross: `finalTaxCents = min(taxCents, grossCents)`.

### 2.3 Key Properties

- Medicare Levy is **included** in the NAT 1004 coefficients. It is NOT added separately.
- HELP and SFSS use the same STSL thresholds (unified since 2019).
- Scale 1 (no tax-free threshold) applies tax from the first dollar.
- Scale 2 (with tax-free threshold) has a $0 tax bracket up to ~$361/week.

### 2.4 Worked Examples

#### Example 1: $1,000/week, Scale 2, no HELP debt

```
Input:  grossCents = 100000, payPeriod = WEEKLY, claimsTaxFreeThreshold = true

Step 1: weeklyDollars = 100000 / 100 = $1,000
Step 2: x = floor(1000) + 0.99 = 1000.99
Step 3: Scale 2 table selected (SCALE2_2024)
Step 4: 865 <= 1000.99 < 1282 -> a = 0.3227, b = 180.0385
Step 5: y = 0.3227 * 1000.99 - 180.0385 = 322.8894... - 180.0385 = 142.8509...
Step 6: No HELP debt -> weeklyStsl = 0
Step 7: weeklyTotal = 142.8509
Step 8: periodTax = 142.8509 (WEEKLY, no conversion)
        round(142.8509) = $143 -> 14300 cents

Output: taxCents = 14300, netCents = 85700, effectiveRate = 0.143
```

#### Example 2: $2,000 fortnightly, Scale 2, no HELP debt

```
Input:  grossCents = 200000, payPeriod = FORTNIGHTLY, claimsTaxFreeThreshold = true

Step 1: weeklyDollars = 200000 / 100 / 2 = $1,000
Step 2: x = floor(1000) + 0.99 = 1000.99
Step 3: Scale 2 table selected
Step 4: a = 0.3227, b = 180.0385
Step 5: y = 0.3227 * 1000.99 - 180.0385 = 142.8509...
Step 6: No HELP debt
Step 7: weeklyTotal = 142.8509
Step 8: periodTax = 142.8509 * 2 = 285.7018...
        round(285.7018) = $286 -> 28600 cents

Output: taxCents = 28600, netCents = 171400
```

#### Example 3: $1,500/week, Scale 2, with HELP debt (legacy flat rate)

```
Input:  grossCents = 150000, payPeriod = WEEKLY, claimsTaxFreeThreshold = true, hasHelpDebt = true

Step 1: weeklyDollars = 150000 / 100 = $1,500
Step 2: x = floor(1500) + 0.99 = 1500.99
Step 3: Scale 2 table selected
Step 4: 865 <= 1500.99 < 1282 -> Wait, 1500.99 >= 1282.
        1282 <= 1500.99 < 2596 -> a = 0.32, b = 176.5769
Step 5: y = 0.32 * 1500.99 - 176.5769 = 480.3168 - 176.5769 = 303.7399
Step 6: STSL TFT rates: 1208 <= 1500.99 < 1525 -> rate = 0.035
        weeklyStsl = 0.035 * 1500.99 = 52.5347
Step 7: weeklyTotal = 303.7399 + 52.5347 = 356.2746
Step 8: round(356.2746) = $356 -> 35600 cents

Output: taxCents = 35600, studyLoanRepaymentCents = 5300 (round(52.5347) * 100)
```

---

## 3. GST Calculator

### 3.1 Overview

| Property | Value |
|----------|-------|
| **Source** | `packages/shared/src/tax/gstCalculator.ts` |
| **Test Suite** | `packages/shared/src/tax/gstCalculator.test.ts` |
| **ATO Authority** | ATO GST calculation guide |
| **Legislation** | A New Tax System (Goods and Services Tax) Act 1999, Division 9 |

### 3.2 Configuration

| Parameter | Value | Description |
|-----------|-------|-------------|
| `standardRate` | 0.10 | 10% GST rate |
| `exemptions` | Array of category strings | Categories exempt from GST |

### 3.3 Algorithm

**Mode 1 -- GST-exclusive (amount does NOT include GST):**

```
gstAmountCents = round(amountCents * rate)
gstInclusiveAmountCents = amountCents + gstAmountCents
```

**Mode 2 -- GST-inclusive (amount already includes GST):**

```
gstAmountCents = round(amountCents * (rate / (1 + rate)))
gstExclusiveAmountCents = amountCents - gstAmountCents
```

For the standard 10% rate, the inclusive formula simplifies to `amount / 11`.

**Exemption check:** If the `category` matches a configured exemption, GST is zero regardless of mode.

### 3.4 Exempt Categories (2024-25)

| Category Code | Description | Legislative Basis |
|---------------|-------------|-------------------|
| `HEALTH_SERVICES` | Medical and health services | GST Act, Division 38 |
| `EDUCATION` | Education courses | GST Act, Division 38 |
| `CHILDCARE` | Child care services | GST Act, Division 38 |
| `FINANCIAL_SERVICES` | Financial supplies | GST Act, Division 40 |
| `RESIDENTIAL_RENT` | Residential premises rent | GST Act, Subdivision 40-B |
| `FRESH_FOOD` | Basic food (unprocessed) | GST Act, Schedule 1 |
| `WATER_SEWERAGE` | Water and sewerage | GST Act, Division 38 |
| `EXPORTS` | GST-free exports | GST Act, Division 38, Subdivision 38-E |

### 3.5 Worked Examples

#### Example 1: $100 GST-exclusive

```
Input:  amountCents = 10000, isGstInclusive = false

gstAmountCents = round(10000 * 0.10) = 1000
gstInclusiveAmountCents = 10000 + 1000 = 11000

Output: gstAmountCents = 1000 ($10.00), gstExclusiveAmountCents = 10000, gstInclusiveAmountCents = 11000
```

#### Example 2: $110 GST-inclusive

```
Input:  amountCents = 11000, isGstInclusive = true

gstAmountCents = round(11000 * (0.10 / 1.10)) = round(11000 * 0.0909...) = round(1000) = 1000
gstExclusiveAmountCents = 11000 - 1000 = 10000

Output: gstAmountCents = 1000 ($10.00), gstExclusiveAmountCents = 10000, gstInclusiveAmountCents = 11000
```

#### Example 3: Health service (exempt)

```
Input:  amountCents = 10000, isGstInclusive = false, category = "HEALTH_SERVICES"

Category "HEALTH_SERVICES" is in exemptions list.

Output: gstAmountCents = 0, isExempt = true, gstExclusiveAmountCents = 10000, gstInclusiveAmountCents = 10000
```

### 3.6 Reversibility Property

The GST calculator is reversible for clean multiples:

```
exclusive = calculateFromExclusive(amount)
reversed = calculateFromInclusive(exclusive.gstInclusiveAmountCents)
assert reversed.gstExclusiveAmountCents == amount
```

This property is verified in the test suite for amounts: $10, $50, $100, $250, $1000.

---

## 4. Superannuation Guarantee Calculator

### 4.1 Overview

| Property | Value |
|----------|-------|
| **Source** | `packages/shared/src/tax/superCalculator.ts` |
| **Test Suite** | `packages/shared/src/tax/superCalculator.test.ts` |
| **ATO Authority** | ATO Super Guarantee charge percentage table |
| **Legislation** | Superannuation Guarantee (Administration) Act 1992, Part 3 |

### 4.2 Configuration

| Parameter | Value (2024-25) | Description |
|-----------|-----------------|-------------|
| `guaranteeRate` | 0.115 | 11.5% SG rate |
| `maxContributionBaseCents` | 6,209,000 | $62,090 per quarter maximum contribution base |

### 4.3 Algorithm

```
1. If oteCents < 0: throw SuperCalculationError
2. If oteCents = 0: return { superAmountCents: 0, wasCapped: false }
3. applicableOte = min(oteCents, maxContributionBaseCents)
4. wasCapped = (oteCents > maxContributionBaseCents)
5. superAmountCents = round(applicableOte * guaranteeRate)
6. Return result
```

Key rules:
- The cap applies to OTE (Ordinary Time Earnings), NOT to the resulting super amount.
- Calculation is quarterly only (no weekly/fortnightly conversion).
- Super is calculated on OTE **before** PAYGW deduction (gross, not net).

### 4.4 Worked Examples

#### Example 1: $50,000 quarterly OTE (below cap)

```
Input:  oteCents = 5000000, payPeriod = QUARTERLY

applicableOte = min(5000000, 6209000) = 5000000
wasCapped = false
superAmountCents = round(5000000 * 0.115) = round(575000) = 575000

Output: superAmountCents = 575000 ($5,750), wasCapped = false
```

#### Example 2: $100,000 quarterly OTE (above cap)

```
Input:  oteCents = 10000000, payPeriod = QUARTERLY

applicableOte = min(10000000, 6209000) = 6209000
wasCapped = true
superAmountCents = round(6209000 * 0.115) = round(714035) = 714035

Output: superAmountCents = 714035 ($7,140.35), wasCapped = true, cappedOteCents = 6209000
```

#### Example 3: Exactly at max contribution base

```
Input:  oteCents = 6209000, payPeriod = QUARTERLY

applicableOte = min(6209000, 6209000) = 6209000
wasCapped = false (not strictly greater than)
superAmountCents = round(6209000 * 0.115) = 714035

Output: superAmountCents = 714035, wasCapped = false, cappedOteCents = undefined
```

### 4.5 SG Rate History

| Financial Year | SG Rate |
|----------------|---------|
| 2021-22 | 10.0% |
| 2022-23 | 10.5% |
| 2023-24 | 11.0% |
| 2024-25 | 11.5% |
| 2025-26 | 12.0% (legislated) |

---

## 5. FBT Calculator

### 5.1 Overview

| Property | Value |
|----------|-------|
| **Source** | `packages/shared/src/tax/fbtCalculator.ts` |
| **Test Suite** | `packages/shared/src/tax/fbtCalculator.test.ts` |
| **ATO Authority** | ATO Fringe benefits tax rates and thresholds |
| **Legislation** | Fringe Benefits Tax Assessment Act 1986 |

### 5.2 Configuration

| Parameter | Value (2024-25) | Source |
|-----------|-----------------|--------|
| `rate` | 0.47 (47%) | FBTAA 1986, s6(1) |
| `type1GrossUpRate` | 2.0802 | FBTAA 1986, s136 |
| `type2GrossUpRate` | 1.8868 | FBTAA 1986, s137 |

### 5.3 Algorithm

```
1. If taxableValueCents < 0: throw FbtCalculationError
2. If taxableValueCents = 0: return all zeros
3. grossUpRate = (grossUpType == 1) ? type1GrossUpRate : type2GrossUpRate
4. grossedUpValueCents = round(taxableValueCents * grossUpRate)
5. fbtAmountCents = round(grossedUpValueCents * rate)
6. effectiveRate = fbtAmountCents / taxableValueCents
7. Return result
```

### 5.4 Gross-Up Type Selection

| Type | Condition | Gross-Up Rate | Rationale |
|------|-----------|---------------|-----------|
| Type 1 | Employer entitled to GST input tax credits on the benefit | 2.0802 | Higher gross-up because GST credits reduce cost |
| Type 2 | Employer NOT entitled to GST input tax credits | 1.8868 | Lower gross-up |

### 5.5 Worked Examples

#### Example 1: $10,000 benefit, Type 1

```
Input:  taxableValueCents = 1000000, grossUpType = 1

grossedUpValueCents = round(1000000 * 2.0802) = 2080200
fbtAmountCents = round(2080200 * 0.47) = 977694
effectiveRate = 977694 / 1000000 = 0.977694

Output: grossedUpValueCents = 2080200, fbtAmountCents = 977694 ($9,776.94)
```

#### Example 2: $10,000 benefit, Type 2

```
Input:  taxableValueCents = 1000000, grossUpType = 2

grossedUpValueCents = round(1000000 * 1.8868) = 1886800
fbtAmountCents = round(1886800 * 0.47) = 886796
effectiveRate = 886796 / 1000000 = 0.886796

Output: grossedUpValueCents = 1886800, fbtAmountCents = 886796 ($8,867.96)
```

#### Example 3: $1 benefit, Type 1 (small value rounding)

```
Input:  taxableValueCents = 100, grossUpType = 1

grossedUpValueCents = round(100 * 2.0802) = round(208.02) = 208
fbtAmountCents = round(208 * 0.47) = round(97.76) = 98
effectiveRate = 98 / 100 = 0.98

Output: grossedUpValueCents = 208, fbtAmountCents = 98 ($0.98)
```

### 5.6 Effective Rate Analysis

Due to the gross-up mechanism, the effective FBT rate (FBT as a proportion of taxable value) **exceeds** the nominal 47% rate:

| Type | Effective Rate | Formula |
|------|---------------|---------|
| Type 1 | ~97.77% | `2.0802 * 0.47 = 0.977694` |
| Type 2 | ~88.68% | `1.8868 * 0.47 = 0.886796` |

This is by design: the gross-up increases the base before the 47% rate is applied.

---

## 6. Medicare Levy Calculator

### 6.1 Overview

| Property | Value |
|----------|-------|
| **Source** | `packages/shared/src/tax/medicareLevyCalculator.ts` |
| **Test Suite** | `packages/shared/src/tax/medicareLevyCalculator.test.ts` |
| **ATO Authority** | ATO Medicare levy calculation |
| **Legislation** | Medicare Levy Act 1986; A New Tax System (Medicare Levy Surcharge) Act 1999 |

**CRITICAL:** The Medicare Levy is already **included** in PAYGW NAT 1004 coefficients. This calculator is for **standalone/annual return purposes only** and must NOT be added on top of PAYGW withholding.

### 6.2 Configuration (2025-26)

| Parameter | Value | Description |
|-----------|-------|-------------|
| `standardRate` | 0.02 | 2% full rate |
| `halfRate` | 0.01 | 1% half rate |
| `lowIncomeThresholdCents` | 2,722,200 | $27,222 low-income threshold |
| `upperShadeInThresholdCents` | 3,402,700 | $34,027 upper shade-in threshold |
| `shadeInRate` | 0.10 | 10 cents per dollar above lower threshold |
| `surchargeThresholds[0]` | 9,300,100 cents / 0.01 | Tier 1: 1% above $93,001 |
| `surchargeThresholds[1]` | 10,800,100 cents / 0.0125 | Tier 2: 1.25% above $108,001 |
| `surchargeThresholds[2]` | 14,400,100 cents / 0.015 | Tier 3: 1.5% above $144,001 |

### 6.3 Algorithm

```
1. If annualIncomeCents < 0: throw MedicareLevyCalculationError
2. If annualIncomeCents = 0 OR category = 'exempt': return all zeros
3. Determine rate and thresholds:
   - category 'full': rate = 0.02, thresholds as configured
   - category 'half': rate = 0.01, thresholds = configured / 2
4. Calculate base levy:
   - If income <= lowThreshold: levy = 0
   - If lowThreshold < income <= upperThreshold: levy = round((income - lowThreshold) * 0.10)  [shade-in]
   - If income > upperThreshold: levy = round(income * rate)
5. Calculate surcharge (full category only, no PHI):
   - Find highest applicable tier where income >= minAnnualCents
   - surcharge = round(income * surchargeRate)
6. total = levy + surcharge
7. Return result
```

### 6.4 Shade-In Mechanism

The shade-in prevents a "cliff" where taxpayers just above the low-income threshold would owe the full 2% levy on their entire income. Instead, the levy phases in at 10 cents per dollar above the threshold.

```
Shade-in zone: $27,222 < income <= $34,027

levy = (income - $27,222) * $0.10

Example at $30,000:
  levy = ($30,000 - $27,222) * $0.10 = $2,778 * $0.10 = $277.80
  (vs full 2% of $30,000 = $600.00)
```

### 6.5 Surcharge Tiers

The Medicare Levy Surcharge applies to taxpayers in the 'full' category who do NOT have private health insurance:

| Tier | Income Threshold | Surcharge Rate | Total Medicare Rate |
|------|-----------------|----------------|---------------------|
| Below Tier 1 | < $93,001 | 0% | 2% |
| Tier 1 | $93,001 -- $108,000 | 1.0% | 3.0% |
| Tier 2 | $108,001 -- $144,000 | 1.25% | 3.25% |
| Tier 3 | > $144,000 | 1.5% | 3.5% |

Surcharge does NOT apply to:
- Half-rate category taxpayers
- Exempt category taxpayers
- Taxpayers with private health insurance (`hasPrivateHealthInsurance = true`)

### 6.6 Worked Examples

#### Example 1: $80,000 income, full rate, with PHI

```
Input:  annualIncomeCents = 8000000, category = 'full', hasPrivateHealthInsurance = true

rate = 0.02, income > upperThreshold (3402700)
levyCents = round(8000000 * 0.02) = 160000
surcharge: has PHI -> surchargeRate = 0, surchargeCents = 0
totalCents = 160000

Output: levyCents = 160000 ($1,600), surchargeCents = 0, totalCents = 160000
```

#### Example 2: $30,000 income, full rate (shade-in zone)

```
Input:  annualIncomeCents = 3000000, category = 'full', hasPrivateHealthInsurance = true

rate = 0.02, lowThreshold = 2722200, upperThreshold = 3402700
2722200 < 3000000 <= 3402700 -> shade-in applies
excessCents = 3000000 - 2722200 = 277800
levyCents = round(277800 * 0.10) = 27780
surcharge: has PHI -> 0
totalCents = 27780

Output: levyCents = 27780 ($277.80), shadeInApplied = true
```

#### Example 3: $120,000 income, no PHI (Tier 2 surcharge)

```
Input:  annualIncomeCents = 12000000, category = 'full', hasPrivateHealthInsurance = false

rate = 0.02, income > upperThreshold
levyCents = round(12000000 * 0.02) = 240000
surcharge: 12000000 >= 10800100 -> Tier 2 rate = 0.0125
surchargeCents = round(12000000 * 0.0125) = 150000
totalCents = 240000 + 150000 = 390000

Output: levyCents = 240000 ($2,400), surchargeCents = 150000 ($1,500), totalCents = 390000 ($3,900)
```

---

## 7. PAYG Instalments Calculator

### 7.1 Overview

| Property | Value |
|----------|-------|
| **Source** | `packages/shared/src/tax/paygiCalculator.ts` |
| **Test Suite** | `packages/shared/src/tax/paygiCalculator.test.ts` |
| **ATO Authority** | ATO PAYG instalments guide |
| **Legislation** | Income Tax Assessment Act 1997, Division 45 |

### 7.2 Configuration

| Parameter | Value | Description |
|-----------|-------|-------------|
| `defaultGdpUpliftFactor` | 1.04 | 4% GDP uplift (adjusted annually by ATO) |
| `voluntaryEntryThresholdCents` | 400,000 | $4,000 voluntary entry threshold |
| `exitThresholdCents` | 200,000 | $2,000 exit threshold |

### 7.3 Calculation Methods

#### Method 1: Rate Method

```
If isVariedRate:
  instalmentAmountCents = round(instalmentIncomeCents * instalmentRate * 1.0)
Else:
  instalmentAmountCents = round(instalmentIncomeCents * instalmentRate * gdpUpliftFactor)
```

The GDP uplift factor inflates the instalment to account for expected economic growth. A varied rate (taxpayer-nominated) bypasses the GDP uplift.

#### Method 2: Amount Method

```
instalmentAmountCents = instalmentAmountCents  (fixed, no calculation)
```

The amount method uses a pre-determined fixed instalment amount with no further computation.

### 7.4 Validation Rules

| Check | Error Message |
|-------|---------------|
| `instalmentIncomeCents < 0` | `"Instalment income cannot be negative"` |
| Rate method: `instalmentRate` missing | `"Instalment rate is required for rate method"` |
| Rate method: `instalmentRate < 0 or > 1` | `"Instalment rate must be between 0 and 1"` |
| Amount method: `instalmentAmountCents` missing | `"Instalment amount is required for amount method"` |
| Amount method: `instalmentAmountCents < 0` | `"Instalment amount cannot be negative"` |

### 7.5 Worked Examples

#### Example 1: Rate method with GDP uplift

```
Input:  instalmentIncomeCents = 10000000, method = 'rate', instalmentRate = 0.08

gdpFactor = 1.04 (default, not varied)
instalmentAmountCents = round(10000000 * 0.08 * 1.04) = round(832000) = 832000

Output: instalmentAmountCents = 832000 ($8,320), gdpUpliftFactor = 1.04, isVariedRate = false
```

#### Example 2: Varied rate (no GDP uplift)

```
Input:  instalmentIncomeCents = 10000000, method = 'rate', instalmentRate = 0.08, isVariedRate = true

gdpFactor = 1.0 (varied rate bypasses uplift)
instalmentAmountCents = round(10000000 * 0.08 * 1.0) = round(800000) = 800000

Output: instalmentAmountCents = 800000 ($8,000), gdpUpliftFactor = undefined, isVariedRate = true
```

#### Example 3: Custom GDP uplift

```
Input:  instalmentIncomeCents = 10000000, method = 'rate', instalmentRate = 0.10, customGdpUpliftFactor = 1.06

gdpFactor = 1.06 (custom override)
instalmentAmountCents = round(10000000 * 0.10 * 1.06) = round(1060000) = 1060000

Output: instalmentAmountCents = 1060000 ($10,600), gdpUpliftFactor = 1.06
```

#### Example 4: Fixed amount method

```
Input:  instalmentIncomeCents = 10000000, method = 'amount', instalmentAmountCents = 250000

Output: instalmentAmountCents = 250000 ($2,500), method = 'amount', rateApplied = undefined
```

---

## 8. Rounding Rules Summary

| Calculator | Rounding Point | Method | Unit |
|------------|---------------|--------|------|
| PAYGW | Final period tax amount | `Math.round()` | Nearest dollar |
| GST | GST amount calculation | `Math.round()` | Nearest cent |
| Super | Super amount | `Math.round()` | Nearest cent |
| FBT | Grossed-up value, then FBT amount (two rounds) | `Math.round()` | Nearest cent |
| Medicare Levy | Levy amount, surcharge amount | `Math.round()` | Nearest cent |
| PAYG Instalments | Instalment amount | `Math.round()` | Nearest cent |

All rounding uses JavaScript's `Math.round()`, which implements "round half to even" for most values but "round half up" for values exactly at 0.5 (the standard IEEE 754 behavior of `Math.round` in JavaScript rounds 0.5 up).

---

## 9. Related Documents

| Document ID | Title |
|-------------|-------|
| COMP-RE-001 | Compliance Rules Engine |
| COMP-SR-001 | Statutory References |
| COMP-EC-001 | Edge Cases and Boundary Conditions |
