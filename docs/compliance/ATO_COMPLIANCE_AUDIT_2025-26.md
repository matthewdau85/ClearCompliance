# Internal ATO Requirements Research — ClearCompliance Platform (2025-26 FY)

**Compiled:** 2026-02-25
**Status:** Historical working paper — current accuracy and implementation not independently verified

> Do not submit or publish this document as an ATO compliance audit. Re-check each requirement against current official ATO sources and the actual deployment before relying on it. The current codebase has SBR disabled and does not lodge with the ATO.
**Financial Year:** 2025-26 (1 July 2025 - 30 June 2026)
**FBT Year:** 1 April 2025 - 31 March 2026
**Purpose:** Historical internal research into ATO requirements, rates, dates and processes. This is not an ATO audit, independent assurance, legal opinion or evidence of product compliance.

---

## Table of Contents

1. [ATO Digital Service Provider (DSP) Requirements](#1-ato-digital-service-provider-dsp-requirements)
2. [BAS Lodgement Requirements (2025-26)](#2-bas-lodgement-requirements-2025-26)
3. [Current Tax Rates (2025-26 FY)](#3-current-tax-rates-2025-26-fy)
4. [Payday Super (effective 1 July 2026)](#4-payday-super-effective-1-july-2026)
5. [STP Phase 2 Requirements](#5-stp-phase-2-requirements)
6. [ATO Payment Methods](#6-ato-payment-methods)
7. [Privacy and Data Requirements](#7-privacy-and-data-requirements)
8. [BAS Agent / Tax Agent Requirements](#8-bas-agent--tax-agent-requirements)
9. [Connector-Specific Requirements](#9-connector-specific-requirements)

---

## 1. ATO Digital Service Provider (DSP) Requirements

### 1.1 Registration Requirements

To become an ATO-registered DSP, the following are required:

| Requirement | Detail |
|---|---|
| **Registration portal** | Must register in "Online services for DSPs" (softwaredevelopers.ato.gov.au) |
| **Digital identity** | myID credential (formerly myGovID) required for the entity |
| **RAM linkage** | Must be linked in Relationship Authorisation Manager (RAM) |
| **ABN** | Valid Australian Business Number required |
| **OSF Questionnaire** | Must complete and submit DSP Operational Security Framework Questionnaire |
| **Evidence** | Must provide evidence demonstrating compliance with appropriate controls |
| **DPO approval** | Digital Partnership Office (DPO) reviews and approves; contact DPO@ato.gov.au |

**Planning note:** Confirm the applicable DSP registration and service scope with the DPO before any ATO digital-service access.

**Source:** [ATO DSP Requirements](https://softwaredevelopers.ato.gov.au/RequirementsforDSPs)

### 1.2 Operational Security Framework (OSF)

The DSP OSF protects taxation, accounting, payroll, business registry, and superannuation-related data. It uses a **risk-scaled model** to determine security controls required.

**Key controls include:**

- **Multi-factor authentication (MFA)** -- additional step using two different types of ID to verify user accounts
- **Audit logging** -- capture user access and transactions
- **Entity validation** -- confirm the registered entity using software is a legitimate entity with legitimate contact details
- **Data hosted in Australia** -- by default, limiting risk of unauthorised access due to cross-jurisdictional policies
- **TLS 1.3** -- from 31 January 2026, all software must use TLS 1.3 when interacting with ATO systems
- **ICT security controls** -- patch management, access management, incident response procedures

**Mandatory for go-live:** YES

**Annual compliance:** Self-assessment is deemed current for **2 years** from initial ATO approval. Annual review ticket raised via DSP service desk with instructions on actions to take.

**Source:** [DSP Operational Security Framework](https://softwaredevelopers.ato.gov.au/operational_framework)

### 1.3 SBR (Standard Business Reporting) Certification

For BAS lodgement via SBR:

- Activity statement services are available **only via SBR ebMS3 (SBR2) platform** in XML format
- Must implement SBR2/AS4 messaging standard
- Must implement XBRL message body for ATO services
- Must pass ATO conformance testing before production access

**SBR Interaction Services for Activity Statements:**

| Service | Description |
|---|---|
| **List** | Returns activity statement obligations for an entity (by ABN), including DINs |
| **Pre-fill** | Retrieves information known to the ATO for pre-filling a statement |
| **Pre-lodgement Validation** | Validates against ATO channel and processing rules without locking |
| **Lodgement** | Submits the activity statement to the ATO |

**Mandatory for go-live:** YES (if providing electronic BAS lodgement to ATO)

**Source:** [SBR Activity Statements](https://www.sbr.gov.au/digital-service-providers/developer-tools/australian-taxation-office-ato/activity-statements)

### 1.4 Cloud Software Authentication and Authorisation (CAA)

Cloud/SaaS products that do not use the client's M2M credential must implement CAA:

| Component | Detail |
|---|---|
| **M2M Credential** | DSP nominates a dedicated machine credential in Access Manager |
| **Software Subscription ID (SSID)** | DSP generates and issues clients with a unique Software ID |
| **Authentication flow** | Serialised M2M credential + client_id in private key JWT |
| **Token issuance** | ATO SSO/IdP issues access token based on trust of Certificate Authority |
| **Verification** | ATO verifies DSP-business authorisation exists and Software ID matches |

**Mandatory for go-live:** YES (for cloud-based ATO interactions)

**Source:** [ATO CAA](https://softwaredevelopers.ato.gov.au/Cloud_Software_Authentication_and_Authorisation)

---

## 2. BAS Lodgement Requirements (2025-26)

### 2.1 BAS Form Fields (NAT 1004)

#### GST Section -- Sales (G1-G9)

| Label | Description |
|---|---|
| **G1** | Total sales (including any GST) |
| **G2** | Export sales |
| **G3** | Other GST-free sales |
| **G4** | Input taxed sales |
| **G5** | G2 + G3 + G4 (subtotal of GST-free and input-taxed sales) |
| **G6** | Total sales subject to GST (G1 minus G5) |
| **G7** | Adjustments (if applicable) |
| **G8** | Total sales subject to GST after adjustments (G6 + G7) |
| **G9** | GST on sales (G8 divided by eleven) |

#### GST Section -- Purchases (G10-G20)

| Label | Description |
|---|---|
| **G10** | Capital purchases (including any GST) |
| **G11** | Non-capital purchases (including any GST) |
| **G12** | G10 + G11 (total purchases) |
| **G13** | Purchases for making input taxed sales |
| **G14** | Purchases without GST in the price |
| **G15** | Estimated purchases for private use or not income tax deductible |
| **G16** | G13 + G14 + G15 (subtotal of non-creditable purchases) |
| **G17** | Total purchases subject to GST (G12 minus G16) |
| **G18** | Adjustments (returns for credit and other adjustments) |
| **G19** | Total creditable acquisitions after adjustments (G17 + G18) |
| **G20** | GST on purchases (G19 divided by eleven) |

#### Summary Section

| Label | Description |
|---|---|
| **1A** | GST on sales (equals G9) |
| **1B** | GST on purchases (equals G20) |
| **1C** | Wine equalisation tax (WET) payable |
| **1D** | Wine equalisation tax (WET) refundable |
| **1E** | Luxury car tax (LCT) payable |
| **1F** | Luxury car tax (LCT) refundable |

#### PAYG Withholding Section

| Label | Description |
|---|---|
| **W1** | Total salary, wages and other payments (gross) |
| **W2** | Amount withheld from W1 payments |
| **W3** | Other amounts withheld (interest, dividends, unit trust distributions) |
| **W4** | Amount withheld from payments where supplier did not quote ABN |
| **W5** | Total amounts withheld (W2 + W3 + W4) |
| **4** | PAYG tax withheld total (copy of W5 to summary section) |

#### PAYG Instalment Section

| Label | Description |
|---|---|
| **5A** | PAYG instalment income for the period |
| **5B** | PAYG instalment rate (percentage) |
| **T1** | Instalment income (varies if using amount method) |
| **T2-T9** | Various instalment calculation fields |
| **6A** | PAYG instalment amount (from rate method: 5A x 5B) |
| **6B** | PAYG instalment amount (varied amount, if applicable) |

#### Fuel Tax Credits / Other

| Label | Description |
|---|---|
| **7** | Deferred company/fund instalment |
| **7A** | Deferred GST on imports |
| **7C** | Fuel tax credit -- eligible litres |
| **7D** | Fuel tax credit -- amount |
| **8A** | Total amount owing (GST + PAYG + WET + LCT - credits) |
| **8B** | Total refund amount (if credits exceed liabilities) |
| **9** | Payment or refund amount |

**Source:** [ATO BAS Information](https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas)

### 2.2 BAS Lodgement Due Dates -- Quarterly

| Quarter | Period | Standard Due Date | Electronic Lodgement (+2 weeks) | Agent Concession Date |
|---|---|---|---|---|
| **Q1** | Jul-Sep 2025 | 28 October 2025 | 11 November 2025 | 25 November 2025 |
| **Q2** | Oct-Dec 2025 | 28 February 2026 | **No extension** (already includes 1-month extension) | **No extension** |
| **Q3** | Jan-Mar 2026 | 28 April 2026 | 12 May 2026 | 26 May 2026 |
| **Q4** | Apr-Jun 2026 | 28 July 2026 | 11 August 2026 | 25 August 2026 |

**Key rule:** The 2-week electronic lodgement extension does NOT apply to Q2 (December quarter) because the due date already includes a one-month extension (from 28 January to 28 February).

**Weekend/public holiday rule:** If a due date falls on a weekend or public holiday, the due date moves to the next business day.

### 2.3 BAS Lodgement Due Dates -- Monthly

Monthly BAS is due on the **21st day of the month following** the reporting period.

| Reporting Month | Due Date |
|---|---|
| July 2025 | 21 August 2025 |
| August 2025 | 21 September 2025 |
| September 2025 | 21 October 2025 |
| October 2025 | 21 November 2025 |
| November 2025 | 21 December 2025 |
| December 2025 | 21 February 2026 (extended for electronic lodgers < $10M turnover) |
| January 2026 | 21 February 2026 |
| February 2026 | 21 March 2026 |
| March 2026 | 21 April 2026 |
| April 2026 | 21 May 2026 |
| May 2026 | 21 June 2026 |
| June 2026 | 21 July 2026 |

**Note:** Monthly lodgements do NOT receive agent concession extensions (except December for some eligible lodgers).

### 2.4 BAS Lodgement Due Dates -- Annual

| Scenario | Due Date |
|---|---|
| Standard annual GST return | 31 October 2026 |
| If not required to lodge income tax return by October | 28 February 2027 |

**Eligibility:** Voluntarily registered for GST with turnover under $75,000 ($150,000 for not-for-profits).

### 2.5 GST Reporting Cycle Rules

| Criteria | Cycle |
|---|---|
| GST turnover < $20 million (default) | Quarterly |
| GST turnover >= $20 million | Monthly (mandatory) |
| Voluntarily registered, turnover < $75,000 ($150K NFP) | Annual (optional) |
| Voluntary election to report monthly | Monthly |

### 2.6 GST Instalment Method Rules

| Method | Description |
|---|---|
| **Method 1 -- Instalment Amount** | ATO calculates a fixed quarterly instalment amount based on prior year GST liability. Report only label 1A with the given amount. |
| **Method 2 -- Full Calculation** | Calculate GST on all sales and purchases each quarter. Report G1-G20 fields plus 1A and 1B. |

**Eligibility for Method 1:** GST turnover < $10 million, and ATO has not directed full reporting.

**Source:** [ATO BAS Due Dates](https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/due-dates-for-lodging-and-paying-your-bas), [BAS Due Dates 2025-26](https://cleanslate.net.au/insights/blogs/bas-due-dates-2025-26/)

---

## 3. Current Tax Rates (2025-26 FY)

### 3.1 Individual Income Tax Brackets (Residents)

| Taxable Income | Tax Rate | Tax on this bracket |
|---|---|---|
| $0 - $18,200 | 0% | Nil |
| $18,201 - $45,000 | 16% | Up to $4,288 |
| $45,001 - $135,000 | 30% | Up to $27,000 |
| $135,001 - $190,000 | 37% | Up to $20,350 |
| $190,001+ | 45% | 45c per $ over $190,000 |

**Tax-free threshold:** $18,200
**Low Income Tax Offset (LITO):** Up to $700, effectively allows earning up to $22,575 before tax applies; phases out between $37,500 and $66,667.

**Source:** [ATO Tax Rates - Residents](https://www.ato.gov.au/tax-rates-and-codes/tax-rates-australian-residents)

### 3.2 PAYG Withholding -- No TFN

| Scenario | Withholding Rate |
|---|---|
| Resident, no TFN provided | 47% (ignoring cents) |
| Foreign resident, no TFN | 45% (ignoring cents) |

**Source:** [ATO Tax Tables 2025-26](https://www.ato.gov.au/tax-rates-and-codes/tax-tables-overview)

### 3.3 GST Rate

| Item | Rate |
|---|---|
| **GST rate** | **10%** |
| GST-free supplies | 0% (exported goods, most basic food, some health/education services) |
| Input-taxed supplies | No GST charged, no input tax credits claimable |

### 3.4 Super Guarantee Rate

| Period | SG Rate | Maximum Contribution Base (per quarter) |
|---|---|---|
| 2024-25 | 11.5% | $62,270 |
| **2025-26** | **12%** | **$62,500** |
| 2026-27+ | 12% (capped, no further increases legislated) | TBD |

**Payday Super note:** From 1 July 2026, SG must be paid per pay cycle (not quarterly). See Section 4.

**Source:** [ATO Super Guarantee](https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/super-guarantee)

### 3.5 FBT Rate and Thresholds

FBT year runs 1 April to 31 March.

| Item | 2025 FBT Year (ending 31 Mar 2025) | 2026 FBT Year (ending 31 Mar 2026) |
|---|---|---|
| **FBT rate** | 47% | 47% |
| **Type 1 gross-up rate** (GST credit eligible) | 2.0802 | 2.0802 |
| **Type 2 gross-up rate** (no GST credit) | 1.8868 | 1.8868 |
| **Reportable FBT threshold** | $2,000 | $2,000 |
| **Record keeping exemption** | $9,181 | $10,334 |
| **Benchmark interest rate** | 7.77% | 8.77% |
| **Car parking threshold** | $10.40 | $10.77 |

**Source:** [ATO FBT Rates and Thresholds](https://www.ato.gov.au/tax-rates-and-codes/fringe-benefits-tax-rates-and-thresholds)

### 3.6 PAYG Instalment Rates

| Item | 2025-26 |
|---|---|
| **GDP adjustment factor** | 4% |
| **Calculation methods** | Instalment amount OR instalment rate |
| **Rate** | Varies per taxpayer (notified on instalment notice from ATO) |
| **Annual PAYG instalment due date** | 21 October (for income years ending 30 June) |

**Source:** [ATO PAYG Instalments](https://softwaredevelopers.ato.gov.au/GDPupliftfactor)

### 3.7 Fuel Tax Credit Rates (2025-26)

Fuel tax credit rates change twice per year (indexed to CPI in February and August).

| Use | Rate (approx.) |
|---|---|
| Heavy vehicles on public roads | 20.1 cents/litre (after road user charge deduction) |
| Heavy vehicles off public roads | Full excise rate (varies) |
| Light vehicles for business | Full excise rate minus road user charge |
| Road user charge (liquid fuels, 2025-26) | 32.4 cents/litre |
| Road user charge (gaseous fuels, 2025-26) | 43.2 cents/kg |

**Note:** Exact rates change with each CPI indexation period. Software should pull current rates from ATO or allow manual entry.

**Source:** [ATO Fuel Tax Credits 2025-26](https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/incentives-and-concessions/fuel-schemes/fuel-tax-credits-business/rates-business/from-1-july-2025-to-30-june-2026)

### 3.8 Wine Equalisation Tax (WET)

| Item | Rate |
|---|---|
| **WET rate** | **29%** of wholesale value |
| **Producer rebate** (WET rebate) | Up to $350,000 per financial year |

**Source:** [ATO WET](https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/wine-equalisation-tax)

### 3.9 Luxury Car Tax (LCT)

| Item | 2025-26 |
|---|---|
| **LCT rate** | **33%** on amount above threshold |
| **LCT threshold -- other vehicles** | $80,567 |
| **LCT threshold -- fuel-efficient vehicles** | $91,387 |
| **Fuel-efficient definition** | 3.5 litres per 100km or less (reduced from 7L in prior years) |

**Source:** [ATO LCT Thresholds](https://www.ato.gov.au/tax-rates-and-codes/luxury-car-tax-rate-and-thresholds)

### 3.10 Medicare Levy

| Item | 2025-26 |
|---|---|
| **Medicare levy rate** | **2%** of taxable income |
| **Low-income threshold (singles)** | ~$26,000 (no levy below this; phases in at 10c per $1 above) |
| **Low-income threshold (families)** | ~$41,089 + $3,760 per dependent child |
| **Full levy applies from (singles)** | ~$32,500 |

### 3.11 Medicare Levy Surcharge (MLS)

Applies if you do NOT have qualifying private hospital cover:

| Income Tier | Singles | Families | MLS Rate |
|---|---|---|---|
| Tier 0 (no surcharge) | $0 - $101,000 | $0 - $202,000 | 0% |
| Tier 1 | $101,001 - $134,000 | $202,001 - $268,000 | 1.0% |
| Tier 2 | $134,001 - $168,000 | $268,001 - $336,000 | 1.25% |
| Tier 3 | $168,001+ | $336,001+ | 1.5% |

Family threshold increases by $1,500 per dependent child after the first.

**Source:** [ATO MLS Thresholds](https://www.ato.gov.au/individuals-and-families/medicare-and-private-health-insurance/medicare-levy-surcharge/medicare-levy-surcharge-income-thresholds-and-rates)

---

## 4. Payday Super (effective 1 July 2026)

### 4.1 What Changes

| Aspect | Current (to 30 June 2026) | New (from 1 July 2026) |
|---|---|---|
| **Payment frequency** | Quarterly (within 28 days of quarter end) | Same frequency as salary/wages (per pay cycle) |
| **Settlement deadline** | 28 days after quarter end | **7 business days** after payday |
| **Calculation basis** | Salary/wages based | Qualifying Earnings (QE) based |
| **SGC assessment** | Self-assessed by employer | **Assessed by ATO** |
| **SGC interest** | 10% annual, flat | Daily compounding at GIC rate |
| **SGC deductibility** | Not tax deductible | **Tax deductible** |
| **Penalties** | Up to 200% of SGC (remittable) | **25% or 50%** of unpaid SGC (based on history) |
| **Small business clearing house** | Available | **Closed by ATO** |

### 4.2 Legislation

- Treasury Laws Amendment (Payday Superannuation) Act 2025 -- received Royal Assent
- Superannuation Guarantee Charge Amendment Act 2025
- Treasury Laws Amendment (Payday Superannuation) Regulations 2026

### 4.3 ATO First-Year Compliance Approach

**PCG 2026/1** (finalised 28 January 2026): Employers who try to do the right thing from 1 July 2026 to 30 June 2027 and resolve issues quickly should not be the focus of ATO compliance action.

### 4.4 System Impact for ClearCompliance

| System Component | Required Change |
|---|---|
| **Payroll processing** | Must calculate and trigger SG payment per pay run, not quarterly |
| **Super payment scheduling** | Must support weekly/fortnightly/monthly payment schedules |
| **STP reporting** | Must report OTE and total super liability per employee per pay run |
| **SuperStream** | Must support revised error messaging and member verification requests |
| **SG charge calculation** | Must implement QE-based calculation (not salary/wages) |
| **Compliance monitoring** | Must track 7-business-day settlement deadline |
| **Period model** | May need sub-quarterly super tracking periods |

**Mandatory for go-live:** HIGH PRIORITY -- takes effect 1 July 2026

**Source:** [ATO Payday Super](https://www.ato.gov.au/about-ato/new-legislation/in-detail/superannuation/payday-superannuation), [ATO About Payday Super](https://www.ato.gov.au/businesses-and-organisations/super-for-employers/payday-super/about-payday-super), [Fair Work Ombudsman](https://www.fairwork.gov.au/newsroom/news/payday-super-new-rules-starting-1-july-2026)

---

## 5. STP Phase 2 Requirements

### 5.1 Mandatory Reporting Fields

STP Phase 2 is **fully in effect** since 1 January 2022 (with deferral periods now expired for all employers).

#### Employee Information

| Field | Requirement |
|---|---|
| **Employment basis** | Full-time, Part-time, Casual, Labour hire, Volunteer |
| **Tax treatment code** | 6-character code (see below) |
| **Income type** | Salary/wages, closely held payees, labour hire, etc. |
| **Country code** | For foreign employment income |
| **Reason for termination** | Mandatory when employee finishes employment |

#### Income Components (disaggregated)

| Category | Detail |
|---|---|
| **Gross payments** | Must be separately itemised into components |
| **Allowances** | ALL allowances reported separately (not just deductible) |
| **Overtime** | Separately reported |
| **Bonuses/Commissions** | Separately reported |
| **Directors' fees** | Separately reported |
| **Paid leave** | Broken into leave types |
| **Lump sum payments** | Types A, B, D, E separately reported |
| **Employment termination payments** | Separately categorised |
| **Salary sacrifice** | Reported by type (super vs. other) |

### 5.2 Tax Treatment Code (6-character)

| Position | Description | Values |
|---|---|---|
| 1 | **Tax scale category** | R=Regular, A=Actor, S=Senior/Pensioner, H=Horticulturist/Shearer, W=Working Holiday Maker, C=Closely Held, F=Foreign Resident, N=No TFN, D=Full-time/Part-time ADF member, V=Voluntary agreement |
| 2 | **Tax scale component** | T=Tax-free threshold claimed, N=No tax-free threshold, etc. |
| 3 | **STSL (Study/Training loan)** | S=Has STSL, X=No STSL |
| 4 | **Medicare Levy Surcharge** | 0=None, 1=Tier 1, 2=Tier 2, 3=Tier 3, X=Not applicable |
| 5 | **Medicare Levy Exemption** | F=Full exemption, H=Half exemption, X=Not applicable |
| 6 | **Medicare Levy Reduction** | 0-9 or X (number of dependants for low-income reduction) |

**Example:** `RTSX0X` = Regular employee, Tax-free threshold claimed, Has STSL, No MLS, No ML exemption, No ML reduction.

### 5.3 Reporting Frequency

- **Each pay event** -- STP report must be submitted on or before each payday
- **Finalisation** -- must be completed by 14 July each year (for all employees paid during the financial year)
- **Corrections** -- generally allowed within 14 days without penalty

### 5.4 STP and BAS/PAYGW Interaction

- STP reports are the primary source of PAYGW data for the ATO
- BAS label W1 (total gross payments) and W2 (amounts withheld) should reconcile with STP year-to-date totals
- The ATO uses STP data to pre-fill activity statements
- From 1 July 2026, STP will also report OTE and super liability for Payday Super monitoring

**Mandatory for go-live:** YES (STP Phase 2 is already mandatory for all employers)

**Source:** [ATO STP Phase 2](https://www.ato.gov.au/businesses-and-organisations/hiring-and-paying-your-workers/single-touch-payroll/in-detail/single-touch-payroll-phase-2-employer-reporting-guidelines/how-to-report-employment-and-tax-information-through-stp-phase-2), [STP Phase 2 Reporting Guide](https://www.scalesuite.com.au/resources/stp-phase-2-reporting-codes-finalisation-guide)

---

## 6. ATO Payment Methods

### 6.1 BPAY

| Item | Detail |
|---|---|
| **ATO Biller Code** | **75556** |
| **Reference Number** | Payment Reference Number (PRN) -- unique per entity per tax type |
| **Format** | Numeric PRN; different PRNs for different tax types (income tax vs. BAS, etc.) |
| **Processing** | Typically 1-2 business days |

### 6.2 PayTo / NPP

| Item | Detail |
|---|---|
| **NPP** | New Payments Platform -- enables real-time payments |
| **PayTo** | Digital payment agreement built on NPP |
| **ATO PayID** | Available for ATO payments via PayID lookup |
| **Effective date** | From 1 July 2026, receiving entity of NPP payment must receive and process that payment |
| **SuperStream** | NPP being integrated for Payday Super real-time super payments |

### 6.3 Direct Debit

| Item | Detail |
|---|---|
| **Setup** | Authorise ATO to deduct payments from nominated bank account |
| **Available via** | ATO online services, phone, or registered agent |
| **Timing** | Can be set up for due date or custom schedule |

### 6.4 Electronic Funds Transfer (EFT)

| Item | Detail |
|---|---|
| **BSB** | Use ATO-provided BSB for the relevant tax type |
| **Reference** | PRN (Payment Reference Number) |
| **Processing** | 2-3 business days typical |

### 6.5 Credit/Debit Card

| Item | Detail |
|---|---|
| **Accepted** | Visa, Mastercard, AMEX |
| **Portal** | Government EasyPay portal |
| **Surcharge** | From 1 January 2025, ATO stopped passing on surcharge for debit cards |

### 6.6 Payment Plans

| Item | Detail |
|---|---|
| **Eligibility** | Financial difficulty; must be able to make upfront + instalment payments |
| **Interest-free option** | Activity statement debt < $50,000 with good lodgement/payment history: 12-month interest-free plan |
| **Maximum duration** | 24 months |
| **Interest charge** | GIC applies to outstanding balance (compounds daily) |
| **Documentation for large debts** | 2 years of financial statements + 12-24 month forecasts |
| **GIC deductibility** | From 1 July 2025, GIC is **no longer tax deductible** |

### 6.7 GIC (General Interest Charge) Rates

GIC = Base interest rate (90-day bank accepted bill rate) + 7 percentage points. Updated quarterly.

| Quarter | Annual GIC Rate | Daily GIC Rate |
|---|---|---|
| Jul-Sep 2025 | 10.78% | 0.02953425% |
| Oct-Dec 2025 | 10.61% | 0.02906849% |
| Jan-Mar 2026 | 10.65% | 0.02917808% |
| Apr-Jun 2026 | TBD (announced ~2 weeks before quarter start) | TBD |

**Formula:** Daily GIC Rate = Annual GIC Rate / 365

**Source:** [ATO GIC Rates](https://www.ato.gov.au/tax-rates-and-codes/general-interest-charge-rates), [ATO Payment Methods](https://www.ato.gov.au/individuals-and-families/paying-the-ato/how-to-pay), [ATO BPAY](https://www.ato.gov.au/individuals-and-families/paying-the-ato/how-to-pay/pay-with-bpay)

---

## 7. Privacy and Data Requirements

### 7.1 Australian Privacy Principles (APPs) Relevant to Tax Data

| APP | Requirement | Relevance |
|---|---|---|
| **APP 1** | Open and transparent management of personal information | Privacy policy, data handling practices |
| **APP 3** | Collection of solicited personal information | Only collect what is necessary for tax functions |
| **APP 6** | Use or disclosure of personal information | Only for purpose collected (tax compliance) |
| **APP 8** | Cross-border disclosure | Relevant if any data processing overseas |
| **APP 11** | Security of personal information | Reasonable steps to protect from misuse, loss, unauthorised access |
| **APP 12** | Access to personal information | Individuals can request access to their data |
| **APP 13** | Correction of personal information | Must correct inaccurate data on request |

### 7.2 TFN Handling Rules (Privacy (Tax File Number) Rule 2015)

| Obligation | Requirement |
|---|---|
| **Collection notification** | Must tell individual: authorising law, purpose, that refusal is not an offence, consequences of refusal |
| **Collection method** | Must not unreasonably intrude; only collect information necessary for authorised purpose |
| **Storage** | Must protect from loss, unauthorised access, use, modification, disclosure |
| **Access control** | Limit access to staff who need TFN for duties; use audit logs; implement complex passwords |
| **Use/disclosure** | Only for tax, personal assistance, and super law administration; NOT for general ID purposes |
| **Email** | TPB Practice Note 4/2021 -- TFN must not be sent in unencrypted email |
| **Disposal** | Securely destroy or permanently de-identify when no longer legally required (shredding hard copies, sanitising electronic hardware) |
| **Breach** | Breach of TFN Rule is an interference with privacy under the Privacy Act |

### 7.3 Data Retention Requirements

| Data Type | Retention Period |
|---|---|
| **Tax records (ATO)** | 5 years from date of lodgement or due date (whichever is later) |
| **Financial records (company)** | 7 years |
| **Employment records** | 7 years |
| **Super records** | 5 years (or 25 years for some member records) |
| **After retention period** | Must securely destroy or de-identify (APP 11.2) |

### 7.4 Notifiable Data Breach (NDB) Obligations

**Who must comply:**
- Entities with annual turnover > $3 million
- TFN recipients (regardless of turnover)
- Tax agents and BAS agents

| Obligation | Requirement |
|---|---|
| **Assessment period** | 30 calendar days from when breach suspected |
| **Eligible breach criteria** | (1) Unauthorised access/disclosure/loss, (2) likely serious harm, (3) remedial action cannot prevent harm |
| **Notification** | Must notify OAIC and affected individuals |
| **TFN breaches** | Specifically called out -- data breaches involving TFNs are notifiable |

**Mandatory for go-live:** YES -- any entity handling TFNs is subject to NDB scheme regardless of turnover.

### 7.5 Cloud Hosting / Data Sovereignty

| Requirement | Detail |
|---|---|
| **ATO OSF default** | Data hosted in Australia by default |
| **Privacy Act** | APP 8 -- must ensure overseas recipients provide equivalent privacy protection |
| **ASD Essential Eight** | Recommended cybersecurity framework for Australian organisations |
| **IRAP** | Information Security Registered Assessors Program -- optional but demonstrates compliance |
| **Government data** | Must use Hosting Certification Framework-certified providers for protected government data |
| **Recommendation** | Host all tax data on Australian-located servers from go-live |

**Source:** [OAIC TFN Rule](https://www.oaic.gov.au/privacy/privacy-guidance-for-organisations-and-government-agencies/handling-personal-information/the-privacy-tax-file-number-rule-2015-and-the-protection-of-tax-file-number-information), [OAIC NDB Scheme](https://www.oaic.gov.au/privacy/notifiable-data-breaches), [TPB NDB](https://www.tpb.gov.au/notifiable-data-breaches-scheme)

---

## 8. BAS Agent / Tax Agent Requirements

### 8.1 TPB Registration

| Requirement | Detail |
|---|---|
| **Who must register** | Anyone providing BAS services for a fee or reward |
| **Registration body** | Tax Practitioners Board (TPB) |
| **Registration period** | **Annual** (changed from 3-yearly from 1 July 2024) |
| **Qualification (BAS agent)** | Certificate IV Financial Services (or higher) in bookkeeping or accounting from registered training organisation |
| **Experience** | Relevant experience requirement (details on TPB website) |
| **Entity registration** | Company/partnership providing BAS services must register as BAS agent entity |
| **Supervisory requirement** | Entity must have one or more registered individual BAS/tax agents to supervise |
| **Fit and proper person** | Must meet fit and proper person requirements |

### 8.2 Software Requirements for BAS Agents

| Requirement | Detail |
|---|---|
| **SBR-enabled software** | Must use software that complies with SBR2 standard for electronic lodgement |
| **OSF compliance** | Software must meet ATO DSP Operational Security Framework requirements |
| **PLS access** | Practitioner Lodgment Service (PLS) available as lodgement channel |
| **ATO portal** | Can also lodge via ATO online services for agents |

### 8.3 Client Authorisation

| Requirement | Detail |
|---|---|
| **Authorisation method** | Client must authorise agent in ATO's Online services for agents |
| **Linking** | Agent links client via ABN/TFN in agent portal |
| **Software ID** | For CAA: client provides Software Subscription ID (SSID) in Access Manager |
| **Duration** | Authorisation remains until revoked by client or agent |

### 8.4 Record Keeping Obligations

| Obligation | Detail |
|---|---|
| **Client records** | Must keep records of all BAS services provided |
| **Work papers** | Must retain working papers for 5 years |
| **TFN handling** | Subject to TFN Rule 2015 (see Section 7.2) |
| **Code of Professional Conduct** | Must comply with TPB Code |
| **Continuing professional education (CPE)** | Must complete required CPE hours annually |

**Mandatory for go-live:** If ClearCompliance enables BAS agent workflows, must support agent authorisation and lodgement program dates.

**Source:** [TPB BAS Agent Registration](https://www.tpb.gov.au/bas-agent-registration), [TPB Qualifications](https://www.tpb.gov.au/qualifications-and-experience-bas-agents), [ATO Agent Lodgment Program 2025-26](https://www.ato.gov.au/tax-and-super-professionals/for-tax-professionals/prepare-and-lodge/bas-agent-lodgment-program)

---

## 9. Connector-Specific Requirements

### 9.1 Xero API

#### Authentication

| Item | Detail |
|---|---|
| **Protocol** | OAuth 2.0 (OAuth 1.0a deprecated) |
| **Token expiry** | Access tokens expire after **30 minutes** |
| **Refresh tokens** | Available with `offline_access` scope |
| **Granular scopes migration** | Apps created before 2 March 2026 have until September 2027 to migrate |
| **Apps created from 2 March 2026** | Must use new granular scopes |

#### Required OAuth Scopes (Current Broad Scopes)

| Scope | Access Provided |
|---|---|
| `offline_access` | Refresh tokens for persistent access |
| `openid profile email` | User identity information |
| `accounting.transactions` | Invoices, bills, bank transactions, journals, payments |
| `accounting.contacts` | Customers, suppliers |
| `accounting.settings` | Organisation settings, chart of accounts, tax rates |
| `accounting.reports.read` | BAS report, profit & loss, balance sheet |
| `accounting.journals.read` | Manual journals (read) |
| `accounting.attachments` | File attachments on transactions |
| `payroll.employees` | Employee records (AU Payroll) |
| `payroll.payruns` | Pay runs and payslips (AU Payroll) |
| `payroll.settings` | Payroll settings (AU Payroll) |
| `payroll.timesheets` | Timesheets (AU Payroll) |
| `bankfeeds` | Bank feed connections and statements |
| `finance.statements.read` | Financial statements |
| `finance.bankstatementsplus.read` | Enhanced bank statement data |

#### API Rate Limits

| Limit Type | Value |
|---|---|
| **Per-minute limit** | 60 calls per minute per app per tenant |
| **Daily limit** | 5,000 calls per day per app per tenant |
| **Concurrent limit** | Not explicitly documented; honour 429 responses |

**Source:** [Xero OAuth2 Scopes](https://developer.xero.com/documentation/guides/oauth2/scopes/), [Xero API Limits](https://developer.xero.com/documentation/guides/oauth2/limits)

### 9.2 MYOB API

#### Authentication (Post-March 2025)

| Item | Detail |
|---|---|
| **Protocol** | OAuth 2.0 |
| **Registration** | my.MYOB portal (API Key + API Secret) |
| **Scope** | `SME_SCOPES` (required for all keys created after 12 March 2025; `CompanyFile` scope deprecated) |
| **Access token expiry** | **20 minutes** |
| **Refresh token expiry** | **1 week** |
| **Authorization URL** | `https://secure.myob.com/oauth2/account/authorize?client_id={api_key}&redirect_uri={redirect_url}&response_type=code&scope=SME_SCOPES` |
| **User requirement** | Authenticating user must be an **Administrator** of the MYOB company file |

#### Key Endpoints

| Endpoint | Purpose |
|---|---|
| `/GeneralLedger/JournalTransaction` | Journal entries for BAS data |
| `/Sale/Invoice` | Sales invoices (GST) |
| `/Purchase/Bill` | Purchase bills (GST credits) |
| `/Contact/` | Customers and suppliers |
| `/Banking/BankAccount` | Bank accounts |
| `/Payroll/` | Payroll data (employees, pay runs) |
| `/Report/` | BAS report, P&L, Balance Sheet |

**Note:** Legacy endpoint `https://api.myob.com/accountright/CurrentUser` is deprecated for keys created after 12 March 2025.

**Source:** [MYOB OAuth2 Guide (Post-March 2025)](https://apisupport.myob.com/hc/en-us/articles/13065472856719), [MYOB API Overview](https://developer.myob.com/api/myob-business-api/)

### 9.3 ATO API / SBR

#### Message Types for Activity Statements

| Message Type | Description |
|---|---|
| **List** | Retrieve list of obligations (by ABN), returns Document Identification Numbers (DINs) |
| **Pre-fill** | Retrieve ATO-known data for an activity statement |
| **Pre-lodgement Validation** | Validate data against ATO rules without committing |
| **Lodgement** | Submit the activity statement |
| **Revision** | Revise a previously lodged statement |

#### Authentication

| Method | Detail |
|---|---|
| **Machine Credential (M2M)** | AUSkey-based (legacy) or myID machine credential |
| **CAA** | Cloud Authentication and Authorisation for SaaS products |
| **Certificate Authority** | Trust based on CA, not the software itself |
| **Digital Certificate** | X.509 certificate in the M2M credential keystore |
| **TLS** | TLS 1.3 required from 31 January 2026 |

#### Platform

| Item | Detail |
|---|---|
| **Messaging** | ebMS3/AS4 standard |
| **Payload** | XBRL (SBR taxonomy) |
| **Channel** | SBR2 |
| **Testing** | Conformance/EVTE testing environment required before production |

**Source:** [SBR Activity Statements](https://www.sbr.gov.au/digital-service-providers/developer-tools/australian-taxation-office-ato/activity-statements), [ATO SBR](https://softwaredevelopers.ato.gov.au/sbr)

### 9.4 Bank Feeds -- Open Banking (CDR)

#### Consumer Data Right (CDR) Status

| Item | Detail |
|---|---|
| **Active sectors** | Banking (since July 2020), Energy |
| **Non-bank lenders** | Product data sharing from 13 July 2026; consumer data from 9 November 2026 |
| **Action initiation** | Legislated in 2024 -- permits initiating payments, opening/closing accounts on consumer behalf |
| **Authentication** | From 12 May 2025, Data Recipient Software Products must use Authorization Code Flow only |
| **Accreditation** | Must be ACCC-accredited as a data recipient to access CDR data |
| **Standards** | Must comply with CDR Data Standards (consumerdatastandardsaustralia.github.io) |

#### For ClearCompliance Bank Feed Integration

| Approach | Considerations |
|---|---|
| **Direct CDR accreditation** | Complex; requires ACCC accreditation, security assessments |
| **CDR intermediary/representative** | Easier; partner with accredited intermediary |
| **Xero/MYOB bank feeds** | Leverage existing accounting software bank feed connections |
| **Direct bank API agreements** | Bilateral agreements with individual banks |

**Mandatory for go-live:** DEFERRABLE -- can leverage Xero/MYOB bank feeds initially. Direct CDR integration is a future enhancement.

**Source:** [CDR Rollout](https://www.cdr.gov.au/rollout), [CDR Data Standards](https://consumerdatastandardsaustralia.github.io/standards/)

---

## Summary: Go-Live Priority Matrix

### MANDATORY for Go-Live

| Requirement | Section | Key Deadline |
|---|---|---|
| ATO DSP registration + OSF compliance | 1.1, 1.2 | Before any ATO API access |
| TLS version for ATO interactions | 1.2 | Re-verify current ATO requirement and deployed configuration; historical internal milestone is not proof of passing or ATO acceptance |
| SBR2 conformance (for BAS lodgement) | 1.3 | Before production BAS lodgement |
| CAA implementation (for cloud SaaS) | 1.4 | Before production ATO interactions |
| BAS form fields (NAT 1004) accuracy | 2.1 | Ongoing |
| Correct BAS due dates in system | 2.2-2.4 | Ongoing per quarter |
| Current tax rates and thresholds | 3.x | Each 1 July (annual) |
| STP Phase 2 compliance | 5.x | Already mandatory |
| TFN handling rules | 7.2 | From go-live |
| NDB scheme obligations | 7.4 | From go-live |
| Data hosted in Australia | 7.5 | From go-live |

### HIGH PRIORITY (Required by 1 July 2026)

| Requirement | Section | Key Deadline |
|---|---|---|
| Payday Super support | 4.x | 1 July 2026 |
| STP OTE + super liability reporting | 4.4, 5.4 | 1 July 2026 |
| NPP/PayTo payment processing | 6.2 | 1 July 2026 |

### DEFERRABLE (Post-Go-Live Enhancements)

| Requirement | Section | Notes |
|---|---|---|
| Xero granular scopes migration | 9.1 | By September 2027 |
| Direct CDR/Open Banking integration | 9.4 | Can leverage accounting software feeds initially |
| MYOB API connector | 9.2 | If not targeting MYOB users initially |
| Fuel tax credit rate auto-update | 3.7 | Manual entry acceptable initially |

---

## Key Dates Calendar (2025-26)

| Date | Event |
|---|---|
| 1 Jul 2025 | FY 2025-26 starts; SG rate increases to 12%; GIC no longer deductible |
| 21 Aug 2025 | July monthly BAS due |
| 21 Sep 2025 | August monthly BAS due |
| 21 Oct 2025 | September monthly BAS due; Annual PAYG instalment due |
| 28 Oct 2025 | Q1 quarterly BAS due (standard) |
| 11 Nov 2025 | Q1 quarterly BAS due (electronic lodgement extension) |
| 25 Nov 2025 | Q1 quarterly BAS due (agent concession) |
| 21 Nov 2025 | October monthly BAS due |
| 21 Dec 2025 | November monthly BAS due |
| 31 Jan 2026 | TLS 1.3 mandatory for ATO interactions |
| 21 Feb 2026 | December monthly BAS due (extended for electronic lodgers < $10M) |
| 28 Feb 2026 | Q2 quarterly BAS due (no extension) |
| 2 Mar 2026 | Xero granular scopes mandatory for new apps |
| 21 Mar 2026 | February monthly BAS due |
| 31 Mar 2026 | FBT year ends |
| 21 Apr 2026 | March monthly BAS due |
| 28 Apr 2026 | Q3 quarterly BAS due (standard) |
| 12 May 2026 | Q3 quarterly BAS due (electronic extension) |
| 21 May 2026 | April monthly BAS due |
| 26 May 2026 | Q3 quarterly BAS due (agent concession) |
| 21 Jun 2026 | May monthly BAS due |
| 30 Jun 2026 | FY 2025-26 ends |
| 1 Jul 2026 | **PAYDAY SUPER COMMENCES** -- SG per pay cycle; 7-day settlement rule |
| 13 Jul 2026 | CDR non-bank lenders: product data sharing begins |
| 14 Jul 2026 | STP finalisation due for 2025-26 FY |
| 21 Jul 2026 | June monthly BAS due |
| 28 Jul 2026 | Q4 quarterly BAS due (standard) |
| 11 Aug 2026 | Q4 quarterly BAS due (electronic extension) |
| 25 Aug 2026 | Q4 quarterly BAS due (agent concession) |
| 31 Oct 2026 | Annual GST return due |
| Sep 2027 | Xero granular scopes migration deadline (apps created before 2 Mar 2026) |

---

*This document should be reviewed and updated at the start of each financial year and whenever the ATO publishes rate changes or new compliance requirements.*
