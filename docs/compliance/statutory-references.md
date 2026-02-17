# Statutory References

| Field | Value |
|-------|-------|
| **Document ID** | COMP-SR-001 |
| **Version** | 1.33.0 |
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
| PAYGW withholding | ITAA 1997 | Div 12, Subdiv 12-B/12-C | `paygwCalculator.ts` | Ongoing |
| PAYGW coefficients | Withholding Schedules Instrument | NAT 1004, Schedule 1 | `plugins/` coefficient data | Annual |
| PAYGW rounding | ATO NAT 1004 | Round to nearest dollar (50c up) | `paygwCalculator.ts` Step 8 | Ongoing |
| PAYGW weekly conversion | ATO NAT 1004 | Ignore cents (monthly: x3/13) | `paygwCalculator.ts` `toWeeklyX()` | Ongoing |
| PAYGW x-value prep | ATO NAT 1004 | Add 99 cents to weekly earnings | `paygwCalculator.ts` | Ongoing |
| PAYGW Scale 1 (no TFT) | ITAA 1997 | s12-35 (no TFT claimed) | `paygwCalculator.ts` `SCALE1` | Ongoing |
| PAYGW Scale 2 (with TFT) | ITAA 1997 | s12-35 (TFT claimed) | `paygwCalculator.ts` `SCALE2` | Ongoing |
| Tax-free threshold | ITAA 1997 | s63-10 ($18,200 annual) | Scale 2 coefficient table (zero bracket) | 2012-13 |
| PAYG Instalments | ITAA 1997 | Division 45 (Subdivisions 45-A through 45-K) | `paygiCalculator.ts` | Ongoing |
| PAYGI rate method | ITAA 1997 | s45-112 (instalment rate) | `paygiCalculator.ts`, `calculateByRate()` | Ongoing |
| PAYGI amount method | ITAA 1997 | s45-110 (instalment amount) | `paygiCalculator.ts`, `calculateByAmount()` | Ongoing |
| PAYGI GDP uplift factor | ITAA 1997 | s45-405 (GDP-adjusted notional tax) | `paygiCalculator.ts`, `getGdpFactor()` | Adjusted annually by ATO |
| PAYGI varied rate | ITAA 1997 | s45-205 (variation of instalment rate) | `paygiCalculator.ts`, `isVariedRate` bypasses GDP uplift | Ongoing |

### 2.2 STSL (Study and Training Support Loans)

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| HELP repayment | HESA 2003 | Part 4-1 (Repayment) | `paygwCalculator.ts` STSL component | Ongoing |
| HELP thresholds | HESA | s154-20 (min repayment income) | Plugin: `helpRepaymentBrackets` | Annual |
| SFSS = HELP | SSA 1991 / HESA amend. | Unified STSL from 2019 | `paygwCalculator.ts` same rates | 2019-20 |
| STSL marginal coeff. | ATO NAT 1004 Sched 8 | 2025-26+ coefficient method | `paygwCalculator.ts` coeff branch | 2025-26 |
| STSL flat rate (legacy) | ATO NAT 1004 Sched 8 | Component rate method | `paygwCalculator.ts` flat rates | Pre-2025-26 |

### 2.3 Goods and Services Tax

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| GST imposition | GST Act 1999 | s7-1 (imposition of GST) | `gstCalculator.ts` | 1 Jul 2000 |
| GST rate (10%) | GST Act | s9-70 (GST on taxable supplies) | `gstCalculator.ts` `standardRate` | 1 Jul 2000 |
| Taxable supply definition | GST Act | s9-5 (taxable supplies) | `gstCalculator.ts`, non-exempt categories | Ongoing |
| GST-free supplies | GST Act | Division 38 (GST-free supplies) | `gstCalculator.ts`, `config.exemptions` array | Ongoing |
| GST-free health | GST Act | Subdivision 38-B (Health) | Exemption category: `HEALTH_SERVICES` | Ongoing |
| GST-free education | GST Act | Subdivision 38-C (Education) | Exemption category: `EDUCATION` | Ongoing |
| GST-free food | GST Act | Schedule 1 (Food that is not GST-free) | Exemption category: `FRESH_FOOD` | Ongoing |
| GST-free financial supplies | GST Act | Division 40 (Input-taxed supplies) | Exemption category: `FINANCIAL_SERVICES` | Ongoing |
| GST-free exports | GST Act | Subdivision 38-E (Exports) | Exemption category: `EXPORTS` | Ongoing |
| GST calculation | GST Act | s9-70: 1/11th (inclusive) | `gstCalculator.ts` exclusive/inclusive | Ongoing |
| GST BAS reporting | TAA 1953 | Division 31 (Reporting GST) | `basService.ts` fields 1A, 1B | Ongoing |

### 2.4 Superannuation Guarantee

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| SG obligation | SGAA 1992 | s19 (SG charge) | `superCalculator.ts` | 1 Jul 1992 |
| SG rate (11.5%) | SGAA | s19(2), Treasury Laws Amend 2023 | au-2024: `guaranteeRate = 0.115` | 1 Jul 2024 |
| SG rate (12%) | SGAA | s19(2), legislated trajectory | au-2025: `guaranteeRate = 0.12` | 1 Jul 2025 |
| SG charge % | SGAA | s23 (charge percentage) | `superCalculator.ts` config | Ongoing |
| Max contrib base (24-25) | SG Regs 2018 | reg 7 (max contribution base) | au-2024: `maxCents = 6507000` | Q1 24-25 |
| Max contrib base (25-26) | SG Regs 2018 | reg 7 (max contribution base) | au-2025: `maxCents = 6250000` | Q1 25-26 |
| OTE definition | SGAA | s6(1) (ordinary time earnings) | Input: `oteCents` represents OTE before PAYGW | Ongoing |
| SG quarterly calculation | SGAA | Part 3, s19 (quarterly basis) | `superCalculator.ts`, `payPeriod: 'QUARTERLY'` | Ongoing |

### 2.5 Fringe Benefits Tax

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| FBT imposition | FBTAA 1986 | s66 (liability to pay FBT) | `fbtCalculator.ts` | 1 Apr 1986 |
| FBT rate (47%) | FBTAA | s6(1) "FBT rate" definition | `fbtCalculator.ts` `rate = 0.47` | 1 Apr 2017 |
| Type 1 gross-up (2.0802) | FBTAA | s136 (type 1 aggregate) | `fbtCalculator.ts` config | 1 Apr 2017 |
| Type 2 gross-up (1.8868) | FBTAA | s137 (type 2 aggregate) | `fbtCalculator.ts` config | 1 Apr 2017 |
| FBT calculation | FBTAA | s135C (FBT payable) | `fbtCalculator.ts` formula | Ongoing |
| Gross-up type selection | FBTAA | s136 (ITC) vs s137 (no ITC) | `fbtCalculator.ts` input | Ongoing |

### 2.6 Medicare Levy

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| Medicare Levy imposition | MLA 1986 | s3 (imposition of levy) | `medicareLevyCalculator.ts` | 1 Feb 1984 |
| Standard rate (2%) | MLA | s6 (rate of levy) | `config.standardRate = 0.02` | 1 July 2014 |
| Half rate (1%) | MLA | s7 (reduction of levy -- particular category) | `config.halfRate = 0.01` | Ongoing |
| Low-income threshold | MLA | s3(1) "phase-in limit" | `lowIncomeThresholdCents = 2722200` | 2025-26 |
| Shade-in rate (10c/$1) | MLA | s6 (reduction calculation) | `config.shadeInRate = 0.10` | Ongoing |
| Exempt category | MLA | s8 (exemption from levy) | `category: 'exempt'` returns zero levy | Ongoing |
| ML in PAYGW | ATO NAT 1004 | Coefficients include ML | `TaxFacade.ts` (already included) | Ongoing |
| ML Surcharge | ANTSMLS Act 1999 | s8 (surcharge liability) | `medicareLevyCalculator.ts` | Ongoing |
| MLS Tier 1 (1%) | ANTSMLS Act 1999 | s12 | `surchargeThresholds[0]` | 2025-26 |
| MLS Tier 2 (1.25%) | ANTSMLS Act 1999 | s12 | `surchargeThresholds[1]` | 2025-26 |
| MLS Tier 3 (1.5%) | ANTSMLS Act 1999 | s12 | `surchargeThresholds[2]` | 2025-26 |
| PHI exemption | ANTSMLS Act 1999 | s8(5) (private health ins.) | `hasPrivateHealthInsurance` flag | Ongoing |

---

## 3. Administrative and Reporting Legislation

### 3.1 BAS and Tax Administration

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| BAS lodgment obligation | TAA 1953 | Division 388 (Activity statements) | `basService.ts`, `lodgeAndPay()` | Ongoing |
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
| Record retention (5 years) | TAA 1953 | s262A (keeping records) | AuditLog + LedgerEntry immutability | Ongoing |
| Records in English | TAA 1953 | s262A(4) (English) | All records stored in English | Ongoing |
| Records for audit | TAA 1953 | s353-10 (obtain info) | `evidenceService.ts` + API endpoints | Ongoing |
| ATO access to records | TAA 1953 | s353-15 (access to premises) | Export and evidence-pack functionality | Ongoing |
| Audit trail integrity | TAA 1953 | s262A (adequate records) | Prisma immutability middleware | Ongoing |

---

## 4. Data Protection and Privacy

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| Personal info handling | Privacy Act 1988 | APPs 1-13 | Tenant isolation; RBAC | Ongoing |
| APP 1 (open management) | Privacy Act 1988 | APP 1 | Privacy policy; data handling documentation | Ongoing |
| APP 6 (use and disclosure) | Privacy Act 1988 | APP 6 | Tenant isolation prevents cross-org data access | Ongoing |
| APP 8 (cross-border disclosure) | Privacy Act 1988 | APP 8 | Data stored in AU region (ap-southeast-2) | Ongoing |
| APP 11 (security) | Privacy Act 1988 | APP 11 | Encryption at rest/transit; RBAC; JWT | Ongoing |
| Notifiable data breach | Privacy Act 1988 | Part IIIC (NDB scheme) | IR procedures; `SecurityAuditLog` | 22 Feb 2018 |
| TFN privacy | TFN Guidelines 2011 | Guidelines 1-10 | TFN not stored (external only) | Ongoing |

---

## 5. Tenant Isolation Statutory Basis

| Feature | Legislation | Section/Division | Implementation | Effective From |
|---------|------------|-------------------|----------------|----------------|
| Multi-tenant segregation | Privacy Act 1988 | APP 6, APP 11 | Prisma middleware + AsyncLocalStorage | Ongoing |
| Agent access controls | TASA 2009 | s20-5 (code of conduct) | `FULL`, `READ_ONLY`, `LIMITED` levels | Ongoing |
| Sensitive data restriction | TASA 2009 | s20-5(1)(a) (act lawfully) | `SENSITIVE_MODELS` blocks LIMITED agents | Ongoing |
| Cross-tenant prevention | Privacy Act 1988 | APP 11 (security) | orgId mismatch throws error | Ongoing |
| Default-deny model | Privacy Act 1988 | APP 11 | No context = query rejected | Ongoing |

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
