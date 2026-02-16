# ATO Rates, Rules, and Thresholds — Verification Document

This document lists every ATO rate, threshold, cap, date, and rule hardcoded in ClearCompliance's tax plugins. Use this to verify against official ATO publications.

**Source files**: `packages/plugins/src/au-2024/index.ts` and `packages/plugins/src/au-2025/index.ts`

---

## 1. PAYGW Withholding (NAT 1004 Schedule 1)

**Formula**: `y = ax - b` (weekly withholding in dollars)

**Algorithm**:
1. Convert gross pay to weekly equivalent dollars
2. Prepare `x = floor(weeklyDollars) + 0.99`
3. Look up coefficients `(a, b)` for earnings range
4. Calculate: `y = ax - b`
5. Add STSL component if applicable
6. Convert back to pay period, round to nearest dollar (50c rounds up)

**Period conversion**: Weekly (direct), Fortnightly (/2), Monthly (*3/13)

### Scale 1 — No Tax-Free Threshold Claimed

Unchanged across 2024-25 and 2025-26.

| Weekly Earnings (< $) | Coefficient a | Coefficient b |
|------------------------|---------------|---------------|
| $150 | 0.16 | 0.16 |
| $371 | 0.2117 | 7.755 |
| $515 | 0.189 | -0.6702 |
| $932 | 0.3227 | 68.2367 |
| $2,246 | 0.32 | 65.7202 |
| $3,303 | 0.39 | 222.951 |
| No limit | 0.47 | 487.2587 |

**ATO Source**: NAT 1004 Schedule 1, Coefficients for weekly withholding

### Scale 2 — Tax-Free Threshold Claimed

Unchanged across 2024-25 and 2025-26.

| Weekly Earnings (< $) | Coefficient a | Coefficient b |
|------------------------|---------------|---------------|
| $361 | 0 | 0 |
| $500 | 0.16 | 57.8462 |
| $625 | 0.26 | 107.8462 |
| $721 | 0.18 | 57.8462 |
| $865 | 0.189 | 64.3365 |
| $1,282 | 0.3227 | 180.0385 |
| $2,596 | 0.32 | 176.5769 |
| $3,653 | 0.39 | 358.3077 |
| No limit | 0.47 | 650.6154 |

**ATO Source**: NAT 1004 Schedule 1, Coefficients for weekly withholding

---

## 2. STSL Component Rates (Schedule 8)

**Formula (2024-25)**: `stsl = rate x weekly_earnings` (flat-rate)
**Formula (2025-26)**: `stsl = ax - b` (marginal, from 1 September 2025)

### 2024-25 & 2025-26 Legacy Flat Rates — Tax-Free Threshold Claimed

| Weekly Earnings (< $) | Rate |
|------------------------|------|
| $1,046 | 0% |
| $1,208 | 1% |
| $1,281 | 2% |
| $1,358 | 2.5% |
| $1,439 | 3% |
| $1,525 | 3.5% |
| $1,616 | 4% |
| $1,714 | 4.5% |
| $1,817 | 5% |
| $1,926 | 5.5% |
| $2,042 | 6% |
| $2,164 | 6.5% |
| $2,294 | 7% |
| $2,432 | 7.5% |
| $2,578 | 8% |
| $2,732 | 8.5% |
| $2,896 | 9% |
| $3,070 | 9.5% |
| No limit | 10% |

**ATO Source**: Schedule 8, 2024-25

### 2024-25 & 2025-26 Legacy Flat Rates — No Tax-Free Threshold

| Weekly Earnings (< $) | Rate |
|------------------------|------|
| $696 | 0% |
| $858 | 1% |
| $931 | 2% |
| $1,008 | 2.5% |
| $1,089 | 3% |
| $1,175 | 3.5% |
| $1,267 | 4% |
| $1,364 | 4.5% |
| $1,467 | 5% |
| $1,576 | 5.5% |
| $1,692 | 6% |
| $1,814 | 6.5% |
| $1,944 | 7% |
| $2,082 | 7.5% |
| $2,228 | 8% |
| $2,382 | 8.5% |
| $2,546 | 9% |
| $2,720 | 9.5% |
| No limit | 10% |

### 2025-26 Marginal Coefficient Tables (NEW from 1 Sep 2025)

**Tax-Free Threshold Claimed** (`stsl = ax - b`):

| Weekly Earnings (< $) | Coefficient a | Coefficient b |
|------------------------|---------------|---------------|
| $1,046 | 0 | 0 |
| $1,710 | 0.04 | 41.84 |
| $2,578 | 0.06 | 76.02 |
| No limit | 0.08 | 127.58 |

**No Tax-Free Threshold** (`stsl = ax - b`):

| Weekly Earnings (< $) | Coefficient a | Coefficient b |
|------------------------|---------------|---------------|
| $696 | 0 | 0 |
| $1,360 | 0.04 | 27.84 |
| $2,228 | 0.06 | 55.04 |
| No limit | 0.08 | 99.6 |

**ATO Source**: Schedule 8, 2025-26 (from 1 September 2025)

---

## 3. HELP/SFSS Repayment Thresholds

Rate applies to ENTIRE repayment income (not marginal). Unchanged across 2024-25 and 2025-26.

| Annual Income (>= $) | Repayment Rate |
|-----------------------|----------------|
| $54,435 | 1% |
| $62,851 | 2% |
| $66,621 | 2.5% |
| $70,619 | 3% |
| $74,856 | 3.5% |
| $79,347 | 4% |
| $84,108 | 4.5% |
| $89,155 | 5% |
| $94,504 | 5.5% |
| $100,175 | 6% |
| $106,186 | 6.5% |
| $112,557 | 7% |
| $119,310 | 7.5% |
| $126,468 | 8% |
| $134,057 | 8.5% |
| $142,101 | 9% |
| $150,627 | 9.5% |
| $159,664+ | 10% |

**ATO Source**: Study and Training Support Loans rates and repayment thresholds

---

## 4. GST (Goods and Services Tax)

| Parameter | Value | Legislation |
|-----------|-------|-------------|
| Standard rate | 10% | A New Tax System (GST) Act 1999 |
| Reduced rates | None (unlike EU VAT) | |
| Registration threshold | $75,000 annual turnover | |

### GST-Free Categories

- Health services
- Education
- Childcare
- Financial services
- Residential rent
- Fresh food
- Water and sewerage
- Exports

**ATO Source**: A New Tax System (Goods and Services Tax) Act 1999

---

## 5. Superannuation Guarantee

| Parameter | 2024-25 | 2025-26 |
|-----------|---------|---------|
| SG Rate | 11.5% | **12%** |
| Max contribution base (quarterly) | $65,070 | $62,500 |
| Effective from | 1 Jul 2024 | 1 Jul 2025 |

**Legislation**: Superannuation Guarantee (Administration) Act 1992

---

## 6. Fringe Benefits Tax (FBT)

Unchanged across 2024-25 and 2025-26.

| Parameter | Value |
|-----------|-------|
| FBT rate | 47% |
| Type 1 gross-up rate | 2.0802 |
| Type 2 gross-up rate | 1.8868 |
| FBT year | 1 April to 31 March |

**Type 1**: Employer entitled to GST input tax credit
**Type 2**: Employer NOT entitled to GST input tax credit

**FBT rate**: Applies since 1 April 2017 (aligned with top marginal rate + Medicare levy)

---

## 7. Medicare Levy (2025-26 only)

| Parameter | Value |
|-----------|-------|
| Standard rate | 2% |
| Half rate | 1% |
| Low-income threshold | $27,222 |
| Upper shade-in threshold | $34,027 |
| Shade-in rate | 10c per $1 above low-income threshold |

### Medicare Levy Surcharge (no private health insurance)

| Annual Income (>= $) | Surcharge Rate |
|-----------------------|----------------|
| $93,001 | 1.0% (Tier 1) |
| $108,001 | 1.25% (Tier 2) |
| $144,001 | 1.5% (Tier 3) |

**Legislation**: Health Insurance Act 1973

---

## 8. PAYG Instalments (2025-26 only)

| Parameter | Value |
|-----------|-------|
| GDP uplift factor | 4% (1.04) |
| Voluntary entry threshold | $4,000 annual instalment income |
| Exit threshold | $2,000 annual instalment income |

**Legislation**: ITAA 1997 Division 45

---

## 9. Fuel Tax Credits (2025-26 only)

| Fuel Type | Use Type | Rate (cents/litre) |
|-----------|----------|-------------------|
| Diesel | On-road | 20.8c |
| Diesel | Off-road | 49.6c |
| Petrol | Off-road | 49.6c |
| LPG | Off-road | 14.2c |

Effective from: 1 July 2025

---

## 10. Wine Equalisation Tax (WET) (2025-26 only)

| Parameter | Value |
|-----------|-------|
| WET rate | 29% |
| Producer rebate cap | $350,000 |

Effective from: 1 July 2025

---

## 11. Luxury Car Tax (LCT) (2025-26 only)

| Parameter | Value |
|-----------|-------|
| LCT rate | 33% |
| Standard threshold | $71,362 |
| Fuel-efficient threshold | $89,399 |

Effective from: 1 July 2025

---

## 12. Payroll Tax — All States and Territories (2025-26 only)

| Jurisdiction | Rate | Annual Threshold | Notes |
|-------------|------|-----------------|-------|
| **NSW** | 5.45% | $1,200,000 | |
| **VIC** | 4.85% | $900,000 | Mental health surcharge applies |
| **QLD** | 4.75% | $1,300,000 | |
| **WA** | 5.5% | $1,000,000 | |
| **SA** | 4.95% | $1,500,000 | |
| **TAS** | 4.0% | $1,250,000 | |
| **ACT** | 6.85% | $2,000,000 | |
| **NT** | 5.5% | $1,500,000 | |

### Victoria Mental Health and Wellbeing Surcharge

| Annual Payroll (>= $) | Surcharge Rate |
|------------------------|----------------|
| $10,000,000 | 0.5% |
| $100,000,000 | 1.0% |

---

## 13. Penalties and Interest Charges

### 2024-25

| Parameter | Value |
|-----------|-------|
| GIC annual rate | 11.36% |
| GIC daily rate | 0.03112% (11.36% / 365) |
| GIC effective from | 1 January 2025 |
| FTL penalty unit | $313 |
| FTL max periods | 5 |
| SGC nominal interest rate | 10% |
| SGC admin fee per employee | $20 |

### 2025-26

| Parameter | Value |
|-----------|-------|
| GIC annual rate | 11.22% |
| GIC daily rate | 0.03074% (11.22% / 365) |
| GIC effective from | 1 January 2026 |
| FTL penalty unit | $330 (indexed 1 Jul 2025) |
| FTL max periods | 5 |
| SGC nominal interest rate | 10% |
| SGC admin fee per employee | $20 |

---

## 14. Statutory Due Dates

### 2024-25 Tax Year

| Obligation | Due Date |
|-----------|----------|
| Q1 BAS (Jul-Sep) | 28 October 2024 |
| Q2 BAS (Oct-Dec) | 28 February 2025 |
| Q3 BAS (Jan-Mar) | 28 April 2025 |
| Q4 BAS (Apr-Jun) | 28 July 2025 |
| Q1 Super (Jul-Sep) | 28 October 2024 |
| Q2 Super (Oct-Dec) | 28 January 2025 |
| Q3 Super (Jan-Mar) | 28 April 2025 |
| Q4 Super (Apr-Jun) | 28 July 2025 |
| PAYGW Annual Summary | 14 August 2025 |

### 2025-26 Tax Year

| Obligation | Due Date |
|-----------|----------|
| Q1 BAS (Jul-Sep) | 28 October 2025 |
| Q2 BAS (Oct-Dec) | 28 February 2026 |
| Q3 BAS (Jan-Mar) | 28 April 2026 |
| Q4 BAS (Apr-Jun) | 28 July 2026 |
| Q1 Super (Jul-Sep) | 28 October 2025 |
| Q2 Super (Oct-Dec) | 28 January 2026 |
| Q3 Super (Jan-Mar) | 28 April 2026 |
| Q4 Super (Apr-Jun) | 28 July 2026 |
| PAYGW Annual Summary | 14 August 2026 |
| Q1 PAYG Instalment | 28 October 2025 |
| Q2 PAYG Instalment | 28 February 2026 |
| Q3 PAYG Instalment | 28 April 2026 |
| Q4 PAYG Instalment | 28 July 2026 |

---

## 15. Tax Year Coverage Summary

| Tax Type | 2024-25 | 2025-26 | Key Change |
|----------|---------|---------|------------|
| PAYGW (NAT 1004) | Yes | Yes | Unchanged |
| STSL (Schedule 8) | Flat-rate | Marginal y=ax-b | New formula from Sep 2025 |
| HELP/SFSS thresholds | Yes | Yes | Unchanged ($54,435 minimum) |
| GST | 10% | 10% | Unchanged |
| Super Guarantee | 11.5% | **12%** | Rate increase |
| FBT | 47% | 47% | Unchanged |
| Medicare Levy | Not implemented | 2% + surcharge | New in 2025-26 |
| PAYG Instalments | Not implemented | 4% GDP uplift | New in 2025-26 |
| Fuel Tax Credits | Not implemented | Per-litre rates | New in 2025-26 |
| WET | Not implemented | 29% | New in 2025-26 |
| LCT | Not implemented | 33% | New in 2025-26 |
| Payroll Tax | Not implemented | All 8 jurisdictions | New in 2025-26 |
| Penalties/GIC | 11.36% | 11.22% | Rate decreased |

---

## ATO Reference Links

- **NAT 1004 (PAYGW)**: https://www.ato.gov.au/tax-rates-and-codes/payg-withholding-schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld
- **Schedule 8 (STSL)**: https://www.ato.gov.au/tax-rates-and-codes/schedule-8-calculating-help-ssl-tsl-and-sfss-components
- **HELP thresholds**: https://www.ato.gov.au/tax-rates-and-codes/study-and-training-support-loans-rates-and-repayment-thresholds
- **Super guarantee rates**: https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/super-guarantee
- **FBT rates**: https://www.ato.gov.au/tax-rates-and-codes/fringe-benefits-tax-rates-and-thresholds
- **GIC rates**: https://www.ato.gov.au/rates/general-interest-charge-(gic)-rates/
- **Failure to lodge**: https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/penalties-and-interest/failure-to-lodge-on-time-penalty
- **SGC**: https://www.ato.gov.au/businesses-and-organisations/super-for-employers/missed-and-late-super-guarantee-payments/super-guarantee-charge
- **Payment plans**: https://www.ato.gov.au/payments/payment-plans

---

*Generated from ClearCompliance plugin source code. Last updated: 2026-02-16.*
