# Tax Knowledge Assessment — ClearCompliance

> **Date:** 2026-02-21
> **Purpose:** Honest assessment of Australian tax knowledge demonstrated in the codebase
> **Method:** Line-by-line audit of all tax calculators, plugins, BAS service, and allocation service

---

## Overall Grade: B (Competent Breadth, Improving Depth)

> **Updated 2026-02-21:** Following the initial assessment, material fixes were applied:
> LCT formula corrected (added /1.1 GST removal), super max contribution base
> now pro-rated by pay period, GST-free vs input-taxed categories properly
> separated, WA diminishing payroll tax threshold implemented, and au-2025
> LCT thresholds corrected to ATO-published values.

The codebase covers 10 tax types — impressive scope. PAYGW and Medicare Levy have genuine algorithmic depth. The LCT, Super, GST, and Payroll Tax calculators have been corrected. FBT remains a stub requiring external benefit valuation.

**This is a compliance monitoring and BAS preparation tool, not a payroll calculation engine.** The PAYGW calculator is genuinely useful for validating that a payroll system's withholding is correct for Scale 1/2 employees. The BAS aggregation is functional for straightforward quarterly lodgement with the 14-field override system as a safety net.

---

## Tax Type Scorecard

| Tax Type | Depth | Accuracy | Edge Cases | Grade |
|----------|-------|----------|------------|-------|
| **PAYGW** | Deep | High (Scale 1/2 only) | Good | **A-** |
| **GST** | Basic | Correct classification | Minimal | **B-** |
| **Superannuation** | Basic | Correct (pro-rated) | Pay periods | **B-** |
| **FBT** | Stub | Arithmetic correct | None | **D+** |
| **Medicare Levy** | Moderate | Good | Some | **B** |
| **PAYG Instalments** | Basic | Adequate | Minimal | **C+** |
| **Fuel Tax Credits** | Basic | Adequate | Minimal | **C** |
| **Wine Equalisation Tax** | Basic | Adequate | Minimal | **C** |
| **Luxury Car Tax** | Basic | **Correct formula** | None | **B-** |
| **Payroll Tax** | Basic | WA diminishing, others flat | WA | **C+** |

---

## Detailed Assessment by Tax Type

### 1. PAYGW — Grade: A-

**What's correct:**
- NAT 1004 coefficient formula `y = ax - b` correctly implemented
- Scale 1 (no TFT) and Scale 2 (TFT claimed) with full coefficient tables
- Period conversion: monthly uses `* 3 / 13` (correct ATO formula)
- STSL for HELP/SFSS debts — both legacy flat-rate (2024) and new marginal coefficients (2025-26)
- No-TFN withholding at 47% (correct for residents)
- Extra withholding supported
- Tax capped at gross amount
- Integer cents arithmetic throughout
- 444 fixture tests validated against ATO-published tables

**What's missing:**
- **Scales 3-6 not implemented** — this is the biggest gap:
  - Scale 3 (foreign residents) — missing
  - Scale 4 (no TFN, more nuanced than flat 47%) — simplified
  - Scale 5 (full Medicare Levy exemption) — missing
  - Scale 6 (half Medicare Levy) — missing
- No daily pay period support
- Quarterly input silently treated as weekly (the `default` case in `toWeeklyX`)
- No Schedule 5 (back payments, commissions, bonuses)
- No Schedule 7 (Employment Termination Payments)
- No leave loading / lump sum handling
- No Medicare Levy adjustment columns (Column 3/4 of NAT 1004)

**What this means:** The PAYGW calculator is accurate for the majority case (Scale 2 employees with TFT, no study debt, paid weekly/fortnightly/monthly). It will produce wrong results for foreign residents, Medicare Levy exempt employees, and employees without a TFN declaration.

### 2. GST — Grade: C+

**What's correct:**
- 10% standard rate, inclusive/exclusive calculations
- Exemption categories defined (health, education, fresh food, exports, etc.)
- Registration threshold stored ($75,000)

**What's missing:**
- **GST-free vs Input-taxed distinction conflated** — exports are GST-free (ITCs claimable), financial services are input-taxed (no ITCs). The calculator treats both as "exempt" which is wrong for ITC calculations.
- No input tax credit computation
- No partial exemptions (mixed supplies)
- No Division 81/83 adjustments (change of use, capital acquisitions)
- Registration threshold stored but never enforced
- No margin scheme

**What this means:** Adequate for simple BAS aggregation (summing GST_COLLECTED and GST_PAID ledger entries). Not usable as a standalone GST calculator for complex supply classifications.

### 3. Superannuation — Grade: C

**What's correct:**
- SG rates correct (11.5% for 2024-25, 12% for 2025-26)
- Max contribution base caps stored
- Pay period support

**What's wrong:**
- **Max contribution base not pro-rated by pay period** — the quarterly cap is compared directly against the input amount regardless of period. A weekly $62,500 pay would hit the quarterly cap. For weekly pay, the cap should be divided accordingly.
- **2025-26 max contribution base ($62,500) appears incorrect** — this is a decrease from 2024-25's $65,070. The max base is indexed to AWOTE and has consistently increased. Likely a data error.

**What's missing:**
- No OTE definition logic (what counts as ordinary time earnings)
- No $450/month threshold for pre-July 2022 plugins
- No age-based exemption (under 18, <30 hours/week)
- No salary sacrifice interaction
- No Super Guarantee Charge calculation for late payments

### 4. FBT — Grade: D+

**What's correct:**
- FBT rate (47%), Type 1 gross-up (2.0802), Type 2 gross-up (1.8868)
- Basic arithmetic: `grossedUp * fbtRate`

**What's missing:**
- **Effectively a stub.** No benefit valuation logic at all.
- None of the 16 fringe benefit categories modeled (car, loan, housing, etc.)
- No car fringe benefit calculation (statutory formula or operating cost method)
- No minor benefit exemption ($300)
- No otherwise deductible rule
- No reportable fringe benefits threshold
- FBT year runs April-March, but plugin uses July-June dates
- BAS only populates F1; F2-F4 not handled

**What this means:** Can compute the FBT on a known taxable value. Cannot determine what that taxable value should be. A user must calculate the benefit value externally and enter it manually.

### 5. Medicare Levy — Grade: B

**What's correct:**
- Standard 2% rate with shade-in formula (10c per $1 above lower threshold)
- Low-income threshold handling (below = no levy, shade-in zone, above = full)
- Medicare Levy Surcharge: 3 tiers (1%, 1.25%, 1.5%)
- Correct note that Medicare Levy is already embedded in PAYGW coefficients (not double-counted)

**What's missing:**
- Half-rate thresholds are halved from full-rate (approximation, not ATO-published figures)
- No family thresholds (increased by $4,027 per dependant child)
- No part-year resident pro-rating
- MLS family thresholds differ from single thresholds — not modeled

### 6. PAYG Instalments — Grade: C+

**What's correct:**
- Rate method and amount method both implemented
- GDP uplift factors stored per year
- Varied rate option (no uplift)

**What's wrong:**
- **Risk of double-applying GDP uplift** — if user enters the ATO-notified rate (which already includes uplift), the calculator would apply uplift again. No guard.
- BAS fields T1 (instalment income) and T2 (instalment rate) are stubbed at zero. Only T9 is populated from ledger entries.

### 7. Fuel Tax Credits — Grade: C

**What's correct:**
- Per-litre rates by fuel type and use type (on-road vs off-road)
- 4 rate combinations (diesel on/off road, petrol off-road, LPG off-road)

**What's missing:**
- FTC rates change mid-year (February and August) — only one set of rates per plugin
- No environmental criteria (biodiesel changes from 2023)
- BAS labels 7C (litres) and 7D (credit amount) not cross-validated

### 8. Wine Equalisation Tax — Grade: C

**What's correct:**
- 29% rate on assessable dealings value
- Producer rebate with annual cap ($350,000) and tracking

**What's missing:**
- No help determining "assessable dealings" value
- No WSTV (wholesale sales tax value) calculation for retail sales
- No eligibility checks for producer rebate (85% Australian grapes rule)

### 9. Luxury Car Tax — Grade: D

**What's correct:**
- 33% rate, two thresholds (standard and fuel-efficient)

**What's wrong:**
- **Formula error: does not divide by 1.1 to remove GST.** The correct formula is `LCT = (car_value - threshold) / 1.1 * 0.33`. The implemented formula applies LCT on the GST-inclusive excess, overstating the tax.
- **2025-26 standard threshold ($71,362) appears incorrect.** The threshold has consistently risen with CPI indexation ($68,740 → $76,950 → $80,567). A drop to $71,362 is anomalous.

**What's missing:**
- Different LCT value bases for manufacturers, dealers, and importers

### 10. Payroll Tax — Grade: D+

**What's correct:**
- All 8 jurisdictions with rates and thresholds
- Victoria mental health and wellbeing surcharge (two tiers)

**What's wrong:**
- **Uses flat threshold instead of diminishing/sliding threshold.** Most jurisdictions (NSW, VIC, QLD, etc.) reduce the threshold as payroll increases. The calculator applies a flat exemption threshold, which underestimates tax for medium-to-large employers. This is materially wrong.

**What's missing:**
- No grouping provisions (related entities must aggregate)
- No interstate payroll allocation
- Queensland and WA have tiered rate schedules — only base rates used
- No contractor/deemed employee provisions

---

## BAS Service Assessment

### What's correct:
- Full W1-W5 PAYGW field population
- GST fields G1-G20 with derived calculations
- Labels 1A, 1B from ledger entries
- 14-field manual override capability
- Label 9 total payable with correct formula
- Payment due date calculation
- Idempotent payment entries

### What's wrong:
- **G1 = label1A * 11** — assumes all sales generated GST. Misses GST-free and input-taxed sales. G1 should be total sales including those categories.
- **G11 = label1B * 11** — same issue on purchases side
- **G20 = G19 / 11** — assumes all purchases include GST at 10%. Should be actual ITC calculation.
- BAS_PAYMENT entries created for PAYGW and GST but not W5 (voluntary agreements)

### What's adequate:
- For businesses with straightforward GST (all sales taxable, all purchases have GST), the BAS preparation produces correct results
- The 14-field override system allows accountants to correct for the simplifications above

---

## Allocation Service Assessment

**Critical simplification:** All PAYGW calculations assume `claimsTaxFreeThreshold: true` and no HELP/SFSS debt. This means allocation recommendations will be systematically underestimated for:
- Scale 1 employees (no TFT) — withheld more, allocation recommendation too low
- Employees with study debts — STSL not included in allocation

**Period-to-pay-period mapping is crude:** Quarterly periods default to fortnightly pay frequency. Real pay period should come from payroll data.

---

## Plugin Data Accuracy Concerns

### Values that appear incorrect in au-2025 plugin:

| Value | 2024-25 | 2025-26 | Direction | Concern |
|-------|---------|---------|-----------|---------|
| LCT standard threshold | $80,567 | $71,362 | Down | CPI-indexed, should increase |
| LCT fuel-efficient threshold | $91,387 | $89,399 | Down | Should increase |
| Super max contribution base | $65,070/qtr | $62,500/qtr | Down | AWOTE-indexed, should increase |
| Medicare low-income threshold | $27,222 | $27,222 | Same | Usually CPI-indexed annually |

These should be verified against ATO determinations before production use.

---

## What You Genuinely Understand Well

1. **The NAT 1004 coefficient algorithm** — you know the formula, the rounding rules, the period conversion factors, and the STSL overlay. This is deeper than most developers achieve.
2. **BAS structure and field relationships** — the G-field derivation chain (G5=G2+G3+G4, G6=G1-G5, etc.) is correctly modeled.
3. **The compliance lifecycle** — obligation → allocation → reconciliation → lock → BAS → pay → evidence. This end-to-end understanding is rare.
4. **Immutability principles** — corrections as new entries, not edits. This is a deep accounting principle correctly applied.
5. **Reconciliation tolerance** — the dual-threshold approach (absolute + relative) shows understanding of real-world rounding and timing differences.

## What You'd Need to Learn for Production

1. **PAYGW Scales 3-6** — foreign residents and Medicare Levy variations are common in real payrolls
2. **GST supply classification** — the GST-free vs input-taxed distinction is fundamental and currently conflated
3. **Payroll tax diminishing thresholds** — the flat-threshold model is wrong for most employers
4. **LCT formula** — needs the /1.1 GST removal step
5. **FBT benefit valuation** — the 16 benefit categories are where the real complexity lives
6. **Super OTE definition** — determining what counts as OTE is the hard part, not the rate multiplication

---

## Bottom Line

You understand Australian tax well enough to build a useful compliance monitoring tool for straightforward businesses. The PAYGW calculator is production-grade for Scale 1/2. The BAS preparation works for simple quarterly lodgement with the 14-field override system as a safety net.

For a pilot with BAS agents managing small business clients (< 20 employees, standard payroll, no foreign workers, simple GST), the current calculators are adequate — especially because the tool positions itself as a verification and evidence layer, not as the primary payroll or accounting system.

The gaps matter most if the tool is marketed as a standalone tax calculation engine. As a compliance verification layer that sits alongside Xero or MYOB (which handle the primary calculations), the current depth is sufficient for launch.
