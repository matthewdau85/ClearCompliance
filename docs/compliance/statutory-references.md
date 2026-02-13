# Statutory References

| Field | Value |
|-------|-------|
| **Document ID** | COMP-SR-001 |
| **Version** | 1.10.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal -- Regulator-Shareable |
| **Owner** | ClearCompliance Engineering |

---

## 1. Purpose

This document maps every tax calculation, compliance rule, and data-handling requirement in the ClearCompliance platform to its authorising legislation, regulation, or ATO instrument. Each entry identifies the specific statutory provision, the implementation file where the rule is enforced, and the effective dates for the currently configured parameters.

---

## 2. Primary Legislation

### 2.1 Income Tax

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| PAYGW withholding obligation | Income Tax Assessment Act 1997 (ITAA 1997) | Division 12, Subdivisions 12-B (employees), 12-C (voluntary agreements) | `paygwCalculator.ts` | Ongoing |
| PAYGW coefficient tables | Tax Agent Services (Withholding Schedules) Instrument | NAT 1004, Schedule 1 (Regular payments) | `packages/plugins/` coefficient table data | Updated annually (current: 2025-26; unchanged from 2024-25) |
| PAYGW rounding rule | ATO NAT 1004 | "Round result to the nearest dollar; round 50 cents upwards" | `paygwCalculator.ts`, Step 8: `Math.round(periodTaxDollars)` | Ongoing |
| PAYGW weekly equivalent conversion | ATO NAT 1004 | "Ignore cents in the result" (monthly: x3/13, fortnightly: /2) | `paygwCalculator.ts`, `toWeeklyX()` method | Ongoing |
| PAYGW x-value preparation | ATO NAT 1004 | "Add 99 cents to the weekly earnings" | `paygwCalculator.ts`: `floor(weeklyDollars) + 0.99` | Ongoing |
| PAYGW Scale 1 (no TFT) | ITAA 1997 | s12-35 (no tax-free threshold claimed) | `paygwCalculator.ts`, `getTable(false)` selects `SCALE1` | Ongoing |
| PAYGW Scale 2 (with TFT) | ITAA 1997 | s12-35 (tax-free threshold claimed) | `paygwCalculator.ts`, `getTable(true)` selects `SCALE2` | Ongoing |
| Tax-free threshold | ITAA 1997 | s63-10 ($18,200 annual) | Embedded in Scale 2 coefficient table (zero-rate bracket) | 2012-13 onwards |
| PAYG Instalments | ITAA 1997 | Division 45 (Subdivisions 45-A through 45-K) | `paygiCalculator.ts` | Ongoing |
| PAYGI rate method | ITAA 1997 | s45-112 (instalment rate) | `paygiCalculator.ts`, `calculateByRate()` | Ongoing |
| PAYGI amount method | ITAA 1997 | s45-110 (instalment amount) | `paygiCalculator.ts`, `calculateByAmount()` | Ongoing |
| PAYGI GDP uplift factor | ITAA 1997 | s45-405 (GDP-adjusted notional tax) | `paygiCalculator.ts`, `getGdpFactor()` | Adjusted annually by ATO |
| PAYGI varied rate | ITAA 1997 | s45-205 (variation of instalment rate) | `paygiCalculator.ts`, `isVariedRate` bypasses GDP uplift | Ongoing |

### 2.2 STSL (Study and Training Support Loans)

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| HELP repayment obligation | Higher Education Support Act 2003 (HESA) | Part 4-1 (Repayment of loans) | `paygwCalculator.ts`, STSL component | Ongoing |
| HELP repayment thresholds | HESA | s154-20 (minimum repayment income) | Plugin: `helpRepaymentBrackets` | Updated annually |
| SFSS treated same as HELP | Social Security Act 1991 / HESA amendments | Unified STSL from 2019 | `paygwCalculator.ts`: same rates for `hasHelpDebt` and `hasSfssDebt` | 2019-20 onwards |
| STSL marginal coefficients | ATO NAT 1004, Schedule 8 | 2025-26+ coefficient method | `paygwCalculator.ts`: `stslCoefficientTables` branch | 2025-26 onwards |
| STSL flat rate (legacy) | ATO NAT 1004, Schedule 8 | Component rate method | `paygwCalculator.ts`: `stslRatesTft` / `stslRatesNoTft` | Pre-2025-26 |

### 2.3 Goods and Services Tax

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| GST imposition | A New Tax System (Goods and Services Tax) Act 1999 (GST Act) | s7-1 (imposition of GST) | `gstCalculator.ts` | 1 July 2000 |
| GST rate (10%) | GST Act | s9-70 (amount of GST on taxable supplies) | `gstCalculator.ts`, `config.standardRate = 0.10` | 1 July 2000 |
| Taxable supply definition | GST Act | s9-5 (taxable supplies) | `gstCalculator.ts`, non-exempt categories | Ongoing |
| GST-free supplies | GST Act | Division 38 (GST-free supplies) | `gstCalculator.ts`, `config.exemptions` array | Ongoing |
| GST-free health | GST Act | Subdivision 38-B (Health) | Exemption category: `HEALTH_SERVICES` | Ongoing |
| GST-free education | GST Act | Subdivision 38-C (Education) | Exemption category: `EDUCATION` | Ongoing |
| GST-free food | GST Act | Schedule 1 (Food that is not GST-free) | Exemption category: `FRESH_FOOD` | Ongoing |
| GST-free financial supplies | GST Act | Division 40 (Input-taxed supplies) | Exemption category: `FINANCIAL_SERVICES` | Ongoing |
| GST-free exports | GST Act | Subdivision 38-E (Exports) | Exemption category: `EXPORTS` | Ongoing |
| GST calculation (exclusive) | GST Act | s9-70: "1/11th of the price" (inclusive) | `gstCalculator.ts`: `amount * rate` (exclusive), `amount * rate/(1+rate)` (inclusive) | Ongoing |
| GST BAS reporting | Taxation Administration Act 1953 (TAA 1953) | Division 31 (Reporting GST) | `basService.ts`, fields 1A and 1B | Ongoing |

### 2.4 Superannuation Guarantee

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| SG obligation | Superannuation Guarantee (Administration) Act 1992 (SGAA) | s19 (superannuation guarantee charge) | `superCalculator.ts` | 1 July 1992 |
| SG rate (11.5%) | SGAA | s19(2), as amended by Treasury Laws Amendment (2023 Measures No. 1) | au-2024 plugin: `config.guaranteeRate = 0.115` | 1 July 2024 |
| SG rate (12%) | SGAA | s19(2), legislated trajectory | au-2025 plugin: `config.guaranteeRate = 0.12` | 1 July 2025 |
| SG charge percentage | SGAA | s23 (charge percentage) | `superCalculator.ts`, `config.guaranteeRate` | Ongoing |
| Maximum contribution base (2024-25) | SG Regulations 2018 | reg 7 (maximum contribution base) | au-2024 plugin: `maxContributionBaseCents = 6507000` | Q1 2024-25 |
| Maximum contribution base (2025-26) | SG Regulations 2018 | reg 7 (maximum contribution base) | au-2025 plugin: `maxContributionBaseCents = 6250000` | Q1 2025-26 |
| OTE definition | SGAA | s6(1) (ordinary time earnings) | Input: `oteCents` represents OTE before PAYGW | Ongoing |
| SG quarterly calculation | SGAA | Part 3, s19 (quarterly basis) | `superCalculator.ts`, `payPeriod: 'QUARTERLY'` | Ongoing |

### 2.5 Fringe Benefits Tax

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| FBT imposition | Fringe Benefits Tax Assessment Act 1986 (FBTAA) | s66 (liability to pay FBT) | `fbtCalculator.ts` | 1 April 1986 |
| FBT rate (47%) | FBTAA | s6(1) definition of "FBT rate" | `fbtCalculator.ts`, `config.rate = 0.47` | 1 April 2017 |
| Type 1 gross-up rate (2.0802) | FBTAA | s136 (type 1 aggregate fringe benefits amount) | `fbtCalculator.ts`, `config.type1GrossUpRate = 2.0802` | 1 April 2017 |
| Type 2 gross-up rate (1.8868) | FBTAA | s137 (type 2 aggregate fringe benefits amount) | `fbtCalculator.ts`, `config.type2GrossUpRate = 1.8868` | 1 April 2017 |
| FBT calculation formula | FBTAA | s135C (FBT payable) | `fbtCalculator.ts`: `fbt = round(round(taxableValue * grossUpRate) * fbtRate)` | Ongoing |
| Gross-up type selection | FBTAA | s136 (entitled to input tax credit) vs s137 (not entitled) | `fbtCalculator.ts`: `grossUpType: 1 | 2` input | Ongoing |

### 2.6 Medicare Levy

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| Medicare Levy imposition | Medicare Levy Act 1986 (MLA) | s3 (imposition of levy) | `medicareLevyCalculator.ts` | 1 February 1984 |
| Standard rate (2%) | MLA | s6 (rate of levy) | `config.standardRate = 0.02` | 1 July 2014 |
| Half rate (1%) | MLA | s7 (reduction of levy -- particular category) | `config.halfRate = 0.01` | Ongoing |
| Low-income threshold | MLA | s3(1) definition of "phase-in limit" | `config.lowIncomeThresholdCents = 2722200` ($27,222) | 2025-26 |
| Shade-in rate (10c/$1) | MLA | s6 (reduction calculation) | `config.shadeInRate = 0.10` | Ongoing |
| Exempt category | MLA | s8 (exemption from levy) | `category: 'exempt'` returns zero levy | Ongoing |
| Medicare Levy in PAYGW | ATO NAT 1004 | Coefficients include ML component | `TaxFacade.ts` comment: "NOT added to PAYGW (already included)" | Ongoing |
| Medicare Levy Surcharge | A New Tax System (Medicare Levy Surcharge -- Fringe Benefits) Act 1999 | s8 (liability for surcharge) | `medicareLevyCalculator.ts`, `findSurchargeRate()` | Ongoing |
| MLS Tier 1 (1%) | ANTSMLS Act 1999 | s12 (rate of surcharge) | `surchargeThresholds[0]`: 9300100 cents / 0.01 | 2025-26 |
| MLS Tier 2 (1.25%) | ANTSMLS Act 1999 | s12 | `surchargeThresholds[1]`: 10800100 cents / 0.0125 | 2025-26 |
| MLS Tier 3 (1.5%) | ANTSMLS Act 1999 | s12 | `surchargeThresholds[2]`: 14400100 cents / 0.015 | 2025-26 |
| PHI exemption from surcharge | ANTSMLS Act 1999 | s8(5) (appropriate private health insurance) | `hasPrivateHealthInsurance` flag | Ongoing |

---

## 3. Administrative and Reporting Legislation

### 3.1 BAS and Tax Administration

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| BAS lodgement obligation | TAA 1953 | Division 388 (Activity statements) | `basService.ts`, `lodgeAndPay()` | Ongoing |
| BAS payment obligation | TAA 1953 | Division 16 (PAYGW), Division 31 (GST) | `basService.ts`, auto-payment mechanism | Ongoing |
| BAS W1 field (gross wages) | ATO BAS form | Label W1 | `basService.ts`: `PAYROLL_GROSS` entries | Ongoing |
| BAS W2 field (PAYGW withheld) | ATO BAS form | Label W2 | `basService.ts`: `PAYGW_WITHHELD` entries | Ongoing |
| BAS W4 field (total PAYGW) | ATO BAS form | Label W4 | `basService.ts`: `W4 = W2` | Ongoing |
| BAS 1A field (GST on sales) | ATO BAS form | Label 1A | `basService.ts`: `GST_COLLECTED` entries | Ongoing |
| BAS 1B field (GST on purchases) | ATO BAS form | Label 1B | `basService.ts`: `GST_PAID` entries | Ongoing |
| BAS Label 9 (total payable) | ATO BAS form | Label 9 | `basService.ts`: `gstPayable + W4` | Ongoing |
| Quarterly BAS periods | TAA 1953 | s388-55 (quarterly reporting) | Period model: `periodType: 'QUARTERLY'` | Ongoing |
| Monthly BAS option | TAA 1953 | s388-55 (monthly option) | Period model: `periodType: 'MONTHLY'` | Ongoing |

### 3.2 Record-Keeping and Audit

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| Record retention (5 years) | TAA 1953 | s262A (keeping records) | `AuditLog` immutability middleware; `LedgerEntry` immutability | Ongoing |
| Records in English | TAA 1953 | s262A(4) (records in English) | All system records stored in English | Ongoing |
| Records accessible for audit | TAA 1953 | s353-10 (power to obtain information) | `evidenceService.ts`: evidence pack generation; API endpoints | Ongoing |
| ATO access to records | TAA 1953 | s353-15 (access to premises) | Export and evidence-pack functionality | Ongoing |
| Audit trail integrity | TAA 1953 | s262A (adequate records) | Prisma immutability middleware on `AuditLog` and `LedgerEntry` | Ongoing |

---

## 4. Data Protection and Privacy

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| Personal information handling | Privacy Act 1988 | Australian Privacy Principles (APPs) 1-13 | Tenant isolation; access controls; RBAC | Ongoing |
| APP 1 (open management) | Privacy Act 1988 | APP 1 | Privacy policy; data handling documentation | Ongoing |
| APP 6 (use and disclosure) | Privacy Act 1988 | APP 6 | Tenant isolation prevents cross-org data access | Ongoing |
| APP 8 (cross-border disclosure) | Privacy Act 1988 | APP 8 | Data stored in AU region (ap-southeast-2) | Ongoing |
| APP 11 (security of information) | Privacy Act 1988 | APP 11 | Encryption at rest and in transit; RBAC; JWT auth | Ongoing |
| Notifiable data breach | Privacy Act 1988 | Part IIIC (Notifiable Data Breaches scheme) | Incident response procedures; `SecurityAuditLog` model | 22 February 2018 |
| Tax File Number privacy | Tax File Number Guidelines 2011 | Guidelines 1-10 | TFN not stored in ClearCompliance (external integration only) | Ongoing |

---

## 5. Tenant Isolation Statutory Basis

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| Multi-tenant data segregation | Privacy Act 1988 | APP 6, APP 11 | `tenantIsolation.ts`: Prisma middleware, AsyncLocalStorage | Ongoing |
| Agent access controls | Tax Agent Services Act 2009 | s20-5 (code of professional conduct) | Agent access levels: `FULL`, `READ_ONLY`, `LIMITED` | Ongoing |
| Sensitive data restriction | Tax Agent Services Act 2009 | s20-5(1)(a) (act lawfully) | `SENSITIVE_MODELS` array blocks LIMITED agents from credentials/tokens | Ongoing |
| Cross-tenant write prevention | Privacy Act 1988 | APP 11 (security) | `tenantIsolation.ts`: organisationId mismatch throws error | Ongoing |
| Default-deny model | Privacy Act 1988 | APP 11 | No tenant context = query rejected for all tenant-scoped models | Ongoing |

### 5.1 Tenant-Scoped Models (21 models)

The following models require tenant context (organisationId) for all operations:

```
Period, Account, LedgerEntry, ConnectorCredential, ConnectorIntegration,
ConnectorSyncLog, ConnectorAccountMapping, RegulatorToken, AuditLog,
SecurityAuditLog, IdempotencyRecord, EvidencePack, Obligation, Alert,
Incident, User, BasReturn, LearnProgress, LearnCertificate,
AiAnomalyAlert, AiChatMessage, PayToAgreement, PayToPayment
```

---

## 6. Key Regulatory Thresholds (2025-26)

| Threshold | Value | Authority | Implementation |
|-----------|-------|-----------|----------------|
| Tax-free threshold (annual) | $18,200 | ITAA 1997, s63-10 | Embedded in Scale 2 coefficients |
| SG rate | 12% | SGAA, s19(2) | au-2025 plugin: `guaranteeRate: 0.12` |
| SG max contribution base (quarterly) | $62,500 | SGA Regulations 2018, reg 7 | au-2025 plugin: `maxContributionBaseCents: 6250000` |
| FBT rate | 47% | FBTAA, s6(1) | `fbtCalculator.ts` config |
| FBT Type 1 gross-up rate | 2.0802 | FBTAA, s136 | `fbtCalculator.ts` config |
| FBT Type 2 gross-up rate | 1.8868 | FBTAA, s137 | `fbtCalculator.ts` config |
| GST standard rate | 10% | GST Act, s9-70 | `gstCalculator.ts` config |
| Medicare Levy standard rate | 2% | MLA, s6 | `medicareLevyCalculator.ts` config |
| ML low-income threshold | $27,222 | MLA, s3(1) | `medicareLevyCalculator.ts` config |
| ML upper shade-in threshold | $34,027 | MLA, s6 | `medicareLevyCalculator.ts` config |
| ML shade-in rate | 10c per $1 | MLA, s6 | `medicareLevyCalculator.ts` config |
| MLS Tier 1 threshold | $93,001 | ANTSMLS Act 1999, s12 | `medicareLevyCalculator.ts` config |
| MLS Tier 2 threshold | $108,001 | ANTSMLS Act 1999, s12 | `medicareLevyCalculator.ts` config |
| MLS Tier 3 threshold | $144,001 | ANTSMLS Act 1999, s12 | `medicareLevyCalculator.ts` config |
| PAYGI GDP uplift factor | 4% (1.04) | ITAA 1997, s45-405 | `paygiCalculator.ts` config |
| HELP repayment threshold (min) | $54,435 | HESA, s154-20 | Plugin: `helpRepaymentBrackets` |
| Record retention period | 5 years | TAA 1953, s262A | Audit log immutability |
| Reconciliation variance threshold | 1% | Internal policy (configurable) | `reconciliationService.ts` |

---

## 7. Enforcement Points in Code

The following table maps each statutory obligation to the specific code enforcement mechanism:

| Obligation | Code Enforcement | File |
|------------|-----------------|------|
| Correct PAYGW withholding | Coefficient formula: `y = ax - b` | `paygwCalculator.ts`, line 182 |
| PAYGW rounding | `Math.round(periodTaxDollars)` | `paygwCalculator.ts`, line 211 |
| Tax cannot exceed gross | `Math.min(taxCents, grossCents)` | `paygwCalculator.ts`, line 215 |
| GST 10% rate | `config.standardRate = 0.10` | Plugin config, verified in tests |
| GST exemptions | `exemptions.includes(category)` check | `gstCalculator.ts`, line 97 |
| SG max contribution base | `min(oteCents, maxContributionBaseCents)` | `superCalculator.ts`, line 93 |
| FBT gross-up before rate | Two-step: gross-up then multiply by FBT rate | `fbtCalculator.ts`, lines 103-104 |
| ML not added to PAYGW | Separate calculator; TaxFacade comment block | `TaxFacade.ts`, lines 7-13 |
| ML shade-in calculation | `excessCents * shadeInRate` | `medicareLevyCalculator.ts`, line 129 |
| ML surcharge PHI check | `!hasPrivateHealthInsurance` guard | `medicareLevyCalculator.ts`, line 139 |
| PAYGI GDP uplift | `income * rate * gdpFactor` | `paygiCalculator.ts`, lines 126-128 |
| PAYGI varied rate bypass | `isVariedRate ? 1 : gdpFactor` | `paygiCalculator.ts`, line 125 |
| BAS field mapping | Entry type filters + sum aggregation | `basService.ts`, lines 66-78 |
| BAS LOCKED period requirement | `period.status !== 'LOCKED'` check | `basService.ts`, line 55 |
| Record immutability | Prisma middleware blocks update/delete | `prisma.ts` immutability middleware |
| Tenant isolation | AsyncLocalStorage + Prisma middleware | `tenantIsolation.ts` |
| Negative input rejection | `if (input < 0) throw Error` | All calculator files, validation blocks |

---

## 8. Annual Update Checklist

The following parameters must be reviewed and updated at the start of each financial year (1 July):

| Parameter | Update Source | Configuration Location |
|-----------|-------------|----------------------|
| PAYGW coefficient tables | ATO NAT 1004 publication | Plugin coefficient data files |
| STSL component rates | ATO NAT 1004 Schedule 8 | Plugin STSL rate data files |
| HELP repayment thresholds | HESA indexation notice | Plugin `helpRepaymentBrackets` |
| SG rate | Legislated trajectory or amendment | `SuperConfig.guaranteeRate` |
| SG max contribution base | SGAA Regulations update | `SuperConfig.maxContributionBaseCents` |
| FBT rate and gross-up rates | FBTAA amendments (if changed) | `FbtConfig` |
| Medicare Levy thresholds | MLA amendments / ATO announcement | `MedicareLevyConfig` |
| MLS tier thresholds | ANTSMLS Act amendments | `MedicareLevyConfig.surchargeThresholds` |
| GDP uplift factor | ATO annual determination | `PaygiConfig.defaultGdpUpliftFactor` |
| GST exemption categories | GST Act amendments | `GstConfig.exemptions` |

---

## 9. Related Documents

| Document ID | Title |
|-------------|-------|
| COMP-RE-001 | Compliance Rules Engine |
| COMP-CM-001 | Tax Calculation Methodology |
| COMP-EC-001 | Edge Cases and Boundary Conditions |
