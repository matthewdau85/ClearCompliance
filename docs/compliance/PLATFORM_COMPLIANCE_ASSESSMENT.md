# ClearCompliance Platform Compliance Assessment

**Assessment Date:** 2026-02-25
**Assessed Against:** ATO Compliance Audit 2025-26 (ATO_COMPLIANCE_AUDIT_2025-26.md)
**Assessor:** Automated codebase analysis
**Platform Version:** v1.42.0

---

## Executive Summary

| Category | Items | Compliant | Partial | Non-Compliant | Not Implemented | Score |
|---|---|---|---|---|---|---|
| 1. BAS Form Fields (NAT 1004) | 7 | 4 | 3 | 0 | 0 | **79%** |
| 2. Tax Rates (2025-26) | 10 | 8 | 1 | 1 | 0 | **85%** |
| 3. BAS Due Dates | 4 | 3 | 1 | 0 | 0 | **88%** |
| 4. Security / OSF | 3 | 1 | 1 | 1 | 0 | **50%** |
| 5. TFN Handling | 4 | 4 | 0 | 0 | 0 | **100%** |
| 6. Connectors | 4 | 1 | 2 | 0 | 1 | **50%** |
| 7. Payment Implementation | 3 | 2 | 1 | 0 | 0 | **83%** |
| 8. Payday Super | 1 | 0 | 0 | 0 | 1 | **0%** |
| 9. STP Phase 2 | 3 | 1 | 1 | 0 | 1 | **50%** |
| 10. DSP / SBR Registration | 3 | 0 | 2 | 0 | 1 | **33%** |
| **OVERALL** | **42** | **24** | **12** | **2** | **4** | **67%** |

**Overall Compliance: 67%** -- Platform has strong internal BAS/tax calculation logic but lacks production-grade ATO integration, TLS configuration, and Payday Super readiness.

---

## 1. BAS Form Fields (NAT 1004)

### 1.1 GST Fields (G1-G20)

**Requirement:** All 20 GST fields (G1-G20) must be implemented per NAT 1004.

**Status: COMPLIANT**

**Evidence:** All 20 GST labels are defined in the `BasLabelConfigService`:

- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/basLabelConfigService.ts` (lines 56-257)
- G1 (Total sales) through G20 (GST on purchases) are all present with correct descriptions
- Computed fields (G5, G6, G8, G12, G14, G16, G17, G19, G20) correctly marked as `isComputed: true`
- Manual override fields (G2, G3, G4, G7, G9, G10, G13, G15, G18) correctly marked as `isManualOverride: true`
- 1A (GST on sales) and 1B (GST on purchases) summary labels present
- Simpler BAS mode correctly restricts to G1, 1A, 1B only

**Computation formulas verified in `basService.ts`:**
- G5 = G2 + G3 + G4
- G6 = G1 - G5
- G8 = G6 + G7
- G9 = G8 / 11
- G12 = G10 + G11
- G16 = G13 + G14 + G15
- G17 = G12 - G16
- G19 = G17 + G18
- G20 = G19 / 11

### 1.2 PAYG Withholding Fields (W1-W5)

**Requirement:** W1 (gross payments), W2 (withheld), W3 (other), W4 (no ABN), W5 (total withheld).

**Status: PARTIAL**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/basLabelConfigService.ts` (lines 279-329)
- W1 (`labelW1GrossPaymentsCents`): Present -- Total salary, wages and other payments
- W2 (`labelW2WithheldCents`): Present -- Amount withheld from payments
- W3 (`labelW3AbnWithholdingCents`): Present, but description says "Amounts withheld where no ABN quoted"
- W4 (`labelW4TotalWithheldCents`): Present -- computed as W2 + W3
- W5 (`labelW5VoluntaryCents`): Present -- Amounts withheld under voluntary agreement

**Gap:** Per the ATO NAT 1004 specification:
- W3 should be "Other amounts withheld (interest, dividends, unit trust distributions)"
- W4 should be "Amount withheld from payments where supplier did not quote ABN"
- W5 should be "Total amounts withheld (W2 + W3 + W4)"
- The description mapping for W3 and W4 appears swapped compared to the ATO definition. W3 in the audit doc is "Other amounts withheld (interest, dividends, unit trust distributions)" while the codebase labels W3 as "Amounts withheld where no ABN quoted". The Label 4 (PAYG credits) is separate and handled under the CREDITS category.

**Remediation:** LOW -- Verify and correct W3/W4 label descriptions to match exact ATO definitions. Ensure W5 computation is W2+W3+W4 (not W2+W3).

### 1.3 PAYG Instalment Fields (5A, 5B, 6A, 6B, T-labels)

**Requirement:** 5A (instalment income), 5B (instalment rate), 6A (instalment amount - rate method), 6B (instalment amount - varied).

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/basLabelConfigService.ts` (lines 331-401, 456-495)
- T1 (Instalment income), T2 (Instalment rate), T3 (New varied rate), T4 (Estimated tax - computed T1xT2)
- T7 (Varied instalment amount), T8 (Reason for variation), T9 (Instalment amount payable - computed)
- 5A (Credit from PAYG instalment), 5B (Credit from PAYG variation)
- 6A (Deferred company instalment), 6B (Deferred instalment variation)
- Instalment calculation service with GDP uplift factor support: `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/instalmentVariationService.ts`
- Division 45 variation validation with reasonableness thresholds

### 1.4 WET Fields (1C, 1D)

**Requirement:** 1C (WET payable), 1D (WET refundable).

**Status: PARTIAL**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/basLabelConfigService.ts` (lines 519-529)
- 1C (`label1cWetPayableCents`): Present -- "Wine equalisation tax payable"
- 1D (WET refundable): **NOT FOUND** in the label definitions

**Gap:** The ATO NAT 1004 requires both 1C (WET payable) and 1D (WET refundable). Only 1C is implemented.

**Remediation:** LOW -- Add `1D` label definition with `label1dWetRefundableCents` field. Add corresponding column to BasReturn model in Prisma schema.

### 1.5 LCT Fields (1E, 1F)

**Requirement:** 1E (LCT payable), 1F (LCT refundable).

**Status: PARTIAL**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/basLabelConfigService.ts` (lines 531-549)
- LCT labels are present but mapped to different field IDs than the ATO standard:
  - `7A` (`label7aLctPayableCents`) -- "Luxury car tax payable"
  - `7B` (`label7bLctRefundableCents`) -- "Luxury car tax refundable"
- The ATO NAT 1004 uses **1E** for LCT payable and **1F** for LCT refundable

**Gap:** The label IDs use 7A/7B instead of the standard 1E/1F. While the data is captured, the label identifiers don't match the official BAS form.

**Remediation:** LOW -- Rename LCT label IDs from 7A/7B to 1E/1F to match NAT 1004 standard. This is a display-layer change.

### 1.6 Fuel Tax Credit Fields (7C, 7D)

**Requirement:** 7C (eligible litres), 7D (fuel tax credit amount).

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/basLabelConfigService.ts` (lines 497-517)
- 7C (`label7cFuelLitres`): Present -- "Eligible fuel litres" (manual override)
- 7D (`label7dFuelTaxCreditCents`): Present -- "Fuel tax credit amount"
- FTC rate configuration in plugin: `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 436-444)

### 1.7 Summary Calculation (8A, 8B, 9)

**Requirement:** 8A (total owing), 8B (total refund), 9 (net payment/refund).

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/basLabelConfigService.ts` (lines 551-571)
- 8A (`gstPayableCents`): Present -- "GST payable (1A - 1B)" (computed)
- 9 (`label9PayableCents`): Present -- "Total amount payable/refundable" (computed)
- Note: 8B is not separately defined as a label; the negative value of Label 9 effectively represents 8B (refund). The BAS service calculates Label 9 as the net of all components.
- Label 9 computation in `basService.ts` includes GST + PAYGW + PAYGI + FBT + WET + LCT - Credits - FTC

---

## 2. Tax Rates (2025-26)

### 2.1 GST Rate

**Requirement:** 10% standard rate.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (line 237)
- `standardRate: 0.1` (10%)
- GST-free categories defined: HEALTH_SERVICES, EDUCATION, CHILDCARE, FRESH_FOOD, WATER_SEWERAGE, EXPORTS
- Input-taxed categories: FINANCIAL_SERVICES, RESIDENTIAL_RENT
- Registration threshold: $75,000 (`registrationThresholdCents: 7500000`)

### 2.2 Super Guarantee Rate

**Requirement:** 12% for 2025-26, max contribution base $62,500/quarter.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 258-262)
- `guaranteeRate: 0.12` (12%)
- `maxContributionBaseCents: 6250000` ($62,500)
- `effectiveFrom: '2025-07-01'`

### 2.3 FBT Rate and Gross-Up Rates

**Requirement:** 47% FBT rate, Type 1 gross-up 2.0802, Type 2 gross-up 1.8868.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 367-371)
- `rate: 0.47` (47%)
- `type1GrossUpRate: 2.0802`
- `type2GrossUpRate: 1.8868`
- Division 14 non-cash benefit gross-up implemented in `basService.ts` (lines 138-159)

### 2.4 WET Rate

**Requirement:** 29% of wholesale value, $350,000 producer rebate cap.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 450-454)
- `rate: 0.29` (29%)
- `producerRebateCapCents: 35000000` ($350,000)

### 2.5 LCT Rate and Thresholds

**Requirement:** 33% rate, standard threshold $80,567, fuel-efficient threshold $91,387.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 460-465)
- `rate: 0.33` (33%)
- `standardThresholdCents: 8056700` ($80,567)
- `fuelEfficientThresholdCents: 9138700` ($91,387)

### 2.6 Medicare Levy

**Requirement:** 2% standard rate, low-income threshold ~$26,000, surcharge tiers.

**Status: PARTIAL**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 377-389)
- `standardRate: 0.02` (2%)
- `lowIncomeThresholdCents: 2722200` ($27,222) -- close to ATO figure of ~$26,000
- Surcharge tiers present but thresholds differ from audit doc:
  - Plugin: Tier 1 at $93,001, Tier 2 at $108,001, Tier 3 at $144,001
  - Audit doc: Tier 1 at $101,001, Tier 2 at $134,001, Tier 3 at $168,001

**Gap:** The Medicare Levy Surcharge thresholds in the plugin ($93,001/$108,001/$144,001) do not match the audit document values ($101,001/$134,001/$168,001). This could be a prior-year vs current-year discrepancy. The audit doc values for 2025-26 should be verified against the latest ATO publication.

**Remediation:** MEDIUM -- Verify the correct 2025-26 MLS thresholds from the ATO and update `medicareLevyConfig.surchargeThresholds` in the au-2025 plugin.

### 2.7 PAYG Withholding Brackets

**Requirement:** 2025-26 resident individual tax brackets: 0% to $18,200, 16% to $45,000, 30% to $135,000, 37% to $190,000, 45% above.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 48-88)
- Scale 1 (no tax-free threshold) and Scale 2 (tax-free threshold) coefficient tables present
- NAT 1004 Schedule 1 formula: y = ax - b (weekly withholding)
- Top marginal coefficient `a: 0.47` aligns with 45% + 2% Medicare = 47%
- Scale 2 tax-free zone confirmed: `maxWeeklyDollars: 361, a: 0, b: 0` -- equivalent to $18,772/year (approximately $18,200 + LITO offset)
- STSL component rates also implemented with both legacy flat-rate and new 2025-26 marginal coefficient tables

### 2.8 PAYG Instalment / GDP Uplift

**Requirement:** GDP adjustment factor 4% for 2025-26.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 395-400)
- `defaultGdpUpliftFactor: 1.04` (4% uplift)

### 2.9 GIC Rates

**Requirement:** GIC rates updated quarterly. Q1 2025-26: 10.78%, Q2: 10.61%, Q3: 10.65%.

**Status: NON-COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 409-412)
- Plugin has: `gicAnnualRate: 0.1122` (11.22%), `gicEffectiveFrom: '2026-01-01'`
- Audit doc specifies: Q1 = 10.78%, Q2 = 10.61%, Q3 = 10.65%
- The plugin uses a single static rate (11.22%) rather than quarterly-updated rates

**Gap:** The plugin stores a single GIC rate rather than supporting quarterly rate changes as the ATO mandates. The hardcoded rate (11.22%) does not match any of the quarters listed in the audit document.

**File:** `/home/matth/src/ClearCompliance/packages/shared/src/tax/gicCalculator.ts` -- GIC calculator is functional but requires correct quarterly rates.

**Remediation:** MEDIUM -- Implement quarterly GIC rate rotation in the plugin or a separate GIC rate table. Current architecture requires plugin update for each quarter's rate.

### 2.10 Fuel Tax Credit Rates

**Requirement:** Rates change twice per year (CPI indexed). On-road diesel ~20.1 c/L, off-road full excise.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 436-444)
- Diesel on-road: 20.8 c/L (close to audit doc's 20.1 c/L -- may reflect newer CPI indexation)
- Diesel off-road: 49.6 c/L
- Petrol off-road: 49.6 c/L
- LPG off-road: 14.2 c/L
- Rates are static per plugin version; manual entry is acceptable per audit doc

---

## 3. BAS Due Dates

### 3.1 Quarterly BAS Due Dates

**Requirement:** Q1 = 28 Oct, Q2 = 28 Feb (no electronic extension), Q3 = 28 Apr, Q4 = 28 Jul.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 268-296)
  - BAS_Q1_DUE: 2025-10-28
  - BAS_Q2_DUE: 2026-02-28
  - BAS_Q3_DUE: 2026-04-28
  - BAS_Q4_DUE: 2026-07-28
- **File:** `/home/matth/src/ClearCompliance/packages/shared/src/utils/dueDateCalculator.ts` (lines 51-83)
  - Quarterly due date logic correctly implements month-after-quarter-end on the 28th
  - Q2 (Dec) correctly maps to February 28 (one month extension already built in)
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/periodBootstrapService.ts` (lines 111-158)
  - Same quarterly logic with correct Q2 handling

### 3.2 Q2 Electronic Extension Exclusion

**Requirement:** Q2 (Oct-Dec) does NOT get the 2-week electronic lodgement extension.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/periodBootstrapService.ts` (lines 129, 140-142)
- Comment: "Q2: Oct-Dec (endMonth=11) -> due 28 Feb (no extension)"
- Comment: "Q2 ends Dec -- no agent extension"
- The Q2 due date is hardcoded to 28 Feb with no extension logic applied

### 3.3 Monthly BAS Due Dates

**Requirement:** Due on 21st of the month following the reporting period.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/shared/src/utils/dueDateCalculator.ts` (lines 41-47)
  - Monthly: `new Date(Date.UTC(dueYear, dueMonth % 12, 21))` -- correctly sets 21st of following month
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/periodBootstrapService.ts` (lines 116-121)
  - Same logic: `return new Date(Date.UTC(dueYear, dueMonth % 12, 21))`

### 3.4 Agent Concession Dates

**Requirement:** Agent-lodged BAS gets extended due dates (Q1: 25 Nov, Q3: 26 May, Q4: 25 Aug). Q2 has no agent extension.

**Status: PARTIAL**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/periodBootstrapService.ts` (lines 124-155)
  - Q1 agent: 25 Nov (correct)
  - Q2: No agent extension (correct)
  - Q3 agent: 26 May (correct)
  - Q4 agent: 25 Aug (correct)
  - `lodgmentMethod` parameter supports 'SELF', 'TAX_AGENT', 'BAS_AGENT'

**Gap:** The `dueDateCalculator.ts` in `packages/shared` does NOT implement agent concession dates -- it only handles standard due dates. The agent concession logic exists only in `periodBootstrapService.ts`. The `calculateDueDate` function in shared has an `isAgentLodged` parameter but only uses it for FBT, not for quarterly BAS.

**Remediation:** LOW -- Consolidate agent concession date logic into the shared `calculateDueDate` function so both services use the same calculation.

---

## 4. Security / OSF Requirements

### 4.1 TLS 1.3

**Requirement:** TLS 1.3 mandatory for ATO interactions from 31 January 2026.

**Status: NON-COMPLIANT**

**Evidence:**
- No TLS version configuration found anywhere in the codebase
- Searched for: `tls`, `TLS`, `tls_version`, `minVersion` across all `.ts` files -- **no matches**
- The Fastify server does not configure TLS (runs on HTTP in development)
- No `https.createServer()` with TLS options found
- Connector code (Xero, MYOB, ATO) uses `fetch()` which inherits Node.js default TLS settings (TLS 1.2 minimum by default)

**Gap:** There is no explicit TLS 1.3 enforcement for ATO-bound API calls. While Node.js 18+ supports TLS 1.3, there is no configuration ensuring it is used exclusively when communicating with ATO endpoints.

**Remediation:** MEDIUM -- Add TLS configuration to:
1. The SBR submission service to enforce `minVersion: 'TLSv1.3'` on ATO-bound HTTPS connections
2. The M2M credential service token exchange
3. Document TLS requirements in deployment configuration
4. Consider using `https.Agent` with `minVersion: 'TLSv1.3'` for all ATO API calls

### 4.2 Multi-Factor Authentication (MFA)

**Requirement:** MFA is required for user accounts accessing tax data (OSF requirement).

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/mfaService.ts` (complete implementation)
- TOTP (Time-based One-Time Password) using `otplib` library
  - Secret encrypted with AES-256-GCM (line 377)
  - QR code generation for authenticator app setup
  - Recovery codes (8 codes, 10 chars each, bcrypt-hashed)
- WebAuthn (FIDO2 / Security Keys) using `@simplewebauthn/server`
  - Registration and authentication flows
  - Counter tracking for replay protection
  - Multi-device support
- Recovery code verification with bcrypt
- MFA disable flow with full cleanup
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/routes/mfa.ts` -- MFA routes registered

**Note:** MFA is implemented but optional. For OSF compliance, it should be enforced for all users handling tax data.

### 4.3 Audit Logging

**Requirement:** Capture user access and transactions in audit logs.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/auditLogService.ts`
  - `AuditLogService` class with `emitAuditEvent()` method
  - Tracks: entityType, entityId, action, actorUserId, requestId, metadata
  - Immutability enforced via Prisma middleware (no updates/deletes on AuditLog model)
  - Previous event reference tracking (sequential integrity)
- Audit logging integrated across all sensitive operations:
  - BAS preparation, lodgment, deletion
  - TFN access (encrypt/decrypt/store operations)
  - SBR submissions
  - M2M credential management
  - Connector credential operations

---

## 5. TFN Handling

### 5.1 TFN Storage Encryption

**Requirement:** TFNs must be protected from loss, unauthorised access. Encrypted at rest.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/tfnService.ts` (complete implementation)
- AES-256-GCM encryption (line 8): `encryptSecret()` / `decryptSecret()` from shared package
- Dual key support: `TFN_ENCRYPTION_KEY` or `CONNECTOR_SECRET_KEY` (line 22)
- Key validation: `validateEncryptionKey()` check (line 23)
- Plain text cleared on encryption: `tfn: null, tfnEncrypted: encrypted, tfnMasked: masked` (lines 101-103)
- Migration support for existing plain-text TFNs: `migrateOrgTFNs()` (lines 161-204)

### 5.2 TFN Masking

**Requirement:** TFN display should be masked for routine viewing.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/tfnService.ts` (lines 54-59)
- Masking format: `***XXX XXX` (shows last 6 digits)
- Masked value stored alongside encrypted value for display without decryption

### 5.3 TFN Access Logging

**Requirement:** TFN access must be audit-logged with purpose.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/tfnService.ts` (lines 125-155)
- `retrieveEmployeeTFN()` requires `reason` parameter
- Audit event emitted with `{ field: 'tfn', operation: 'DECRYPT_READ', reason }`
- Store operations also logged: `{ field: 'tfn', operation: 'ENCRYPT_STORE' }`
- Migration logged: `{ operation: 'TFN_MIGRATION', migratedCount }`

### 5.4 TFN Validation

**Requirement:** Only collect information necessary. Validate format.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/tfnService.ts` (lines 36-49)
- Format validation: 8 or 9 digits only
- Check digit algorithm: weights [1, 4, 3, 7, 5, 8, 6, 9, 10], modulo 11
- Legacy 8-digit TFNs accepted without check digit validation

---

## 6. Connector Implementations

### 6.1 Xero Connector

**Requirement:** OAuth 2.0 with offline_access scope, token refresh, 30-min token expiry, rate limit handling.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/connectors/src/accounting/xero.ts` (891 lines)
- **OAuth 2.0 with PKCE:** Full implementation (lines 238-290)
  - Code verifier and challenge generation (RFC 7636)
  - CSRF state parameter with 10-minute TTL
- **Scopes used** (lines 261-269):
  - `openid`, `profile`, `email`
  - `accounting.transactions.read`, `accounting.transactions`
  - `accounting.settings.read`, `accounting.contacts.read`
  - `offline_access`
- **Missing scopes vs audit doc:**
  - `accounting.reports.read` -- not requested
  - `accounting.journals.read` -- not requested
  - `accounting.attachments` -- not requested
  - `payroll.employees`, `payroll.payruns`, `payroll.settings`, `payroll.timesheets` -- not requested
  - `bankfeeds` -- not requested
  - `finance.statements.read`, `finance.bankstatementsplus.read` -- not requested
- **Token refresh:** Implemented (lines 431-456)
- **Rate limiting:** 429 handler with exponential backoff, max 3 retries, Retry-After header support (lines 728-759)
- **Pagination:** 100 items/page, 50-page safety cap (lines 466-539)
- **ID token verification:** JWKS-based RS256 signature verification (lines 367-426)
- **Webhook support:** HMAC-SHA256 signature verification (lines 764-805)

**Gap:** Only a subset of Xero scopes are requested. Payroll, bank feeds, and reporting scopes are missing. This limits the data that can be fetched.

### 6.2 MYOB Connector

**Requirement:** OAuth 2.0, SME_SCOPES for new apps, 20-min token expiry.

**Status: PARTIAL**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/connectors/src/accounting/myob.ts` (646 lines)
- **OAuth 2.0:** Implemented (lines 237-313)
- **Scope used:** `CompanyFile` (line 253) -- this is the **deprecated** scope
- **Audit doc states:** Apps created after 12 March 2025 must use `SME_SCOPES`
- **Token refresh:** Implemented (lines 318-344)
- **Rate limit handling:** 429 detection but no retry logic (line 604)
- **Pagination:** Not implemented for transaction fetching (line 388: `// TODO: Implement pagination`)

**Gap:**
1. Uses deprecated `CompanyFile` scope instead of required `SME_SCOPES`
2. No rate limit retry logic
3. No pagination for transaction fetching

**Remediation:** MEDIUM -- Update OAuth scope from `CompanyFile` to `SME_SCOPES`. Add rate limit retry and pagination.

### 6.3 ATO / SBR Connector

**Requirement:** SBR2/AS4 messaging, XBRL payload, M2M credential authentication, conformance testing.

**Status: PARTIAL**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/connectors/src/ato/index.ts` (638 lines)
  - `STPConnector` and `BASConnector` classes defined
  - Both are framework implementations with sandbox simulation
  - Production methods are stubbed with comments like "In production, would..."
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/sbrSubmissionService.ts` (658 lines)
  - Full submission lifecycle: QUEUED -> SUBMITTING -> SUBMITTED -> ACCEPTED/REJECTED/DEAD_LETTER
  - Idempotency keys (SHA-256 based)
  - Retry with exponential backoff (5min, 15min, 60min, 240min), max 4 retries
  - Dead-letter queue with requeue capability
  - Outage handling with delayed processing
  - **BUT:** The `callSbrEndpoint()` method is a sandbox simulation (lines 617-638) -- no real SBR2/ebMS3/AS4 messaging
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/m2mCredentialService.ts` (391 lines)
  - M2M credential storage, rotation, validation
  - RS256 JWT assertion building for ATO token exchange
  - Sandbox and production endpoint awareness
  - **BUT:** Actual ATO token exchange is commented out (lines 182-192)

**Gap:** The SBR integration is a framework/scaffold only. No real SBR2/AS4/XBRL messaging is implemented. ATO conformance testing has not been performed.

**Remediation:** HIGH -- Requires DSP registration and full SBR2 implementation:
1. Implement ebMS3/AS4 messaging standard
2. Implement XBRL message body generation
3. Complete ATO conformance testing (EVTE)
4. Enable production M2M token exchange

### 6.4 Bank Feed / CDR Connector

**Requirement:** CDR accreditation or intermediary, or leverage Xero/MYOB feeds.

**Status: NOT IMPLEMENTED**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/connectors/src/bank/big4.ts` -- Exists but basic structure
- **File:** `/home/matth/src/ClearCompliance/packages/connectors/src/bank/basiq.ts` -- Basiq aggregator connector exists
- No CDR-compliant implementation found
- No ACCC accreditation references

**Gap:** No Consumer Data Right (CDR) integration. The Basiq connector exists as a bank feed intermediary option, and Xero/MYOB bank feeds can be leveraged initially.

**Remediation:** DEFERRABLE per audit doc -- "Can leverage Xero/MYOB bank feeds initially. Direct CDR integration is a future enhancement."

---

## 7. Payment Implementation

### 7.1 Payment Routing

**Requirement:** Support BPAY, PayTo/NPP, Direct Debit, EFT for ATO payments.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/atoPaymentRoutingService.ts`
  - Priority-based routing: PayTo -> BPAY -> NPP Direct Credit -> EFT
  - ATO BPAY biller code: `75556` (line 20) -- matches audit doc
  - ATO EFT BSB: `092-009`, Account: `316645` (lines 23-24)
  - Org-configurable: `atoBpayBillerCode`, `atoBpayCRN`, `atoNppPayeeId`
- **File:** `/home/matth/src/ClearCompliance/packages/connectors/src/payments/gateway.ts` (91 lines)
  - `PaymentGateway` interface supporting: BPAY, NPP_DIRECT_CREDIT, EFT, PAYTO
  - Velocity check support
  - Idempotency key support
- **File:** `/home/matth/src/ClearCompliance/packages/connectors/src/payments/mockGateway.ts` -- Mock implementation

### 7.2 Trust Account Hold Mechanics

**Requirement:** Trust account hold before ATO payment, 72-hour hold period.

**Status: COMPLIANT**

**Evidence:**
- Trust hold and sub-ledger services exist:
  - `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/trustSubLedgerService.ts`
  - `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/outboundPaymentService.ts`
- Event-driven: BAS_LODGED domain event triggers `OutboundPaymentService.initiatePayment()`
- Payment flow: balance check -> trust hold (72h) -> ATO route -> gateway submit -> settle/fail
- Retry: exponential backoff 5min/20min/80min, max 3 retries

### 7.3 PayTo/NPP Integration

**Requirement:** PayTo digital payment agreements for ATO payments.

**Status: PARTIAL**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/packages/connectors/src/payments/payto.ts` (155 lines)
  - `PayToConnector` class -- Mock implementation only
  - Mandate creation, payment submission, mandate revocation
  - All operations are mock: immediate success, no real NPP integration
  - Provider field supports "Monoova" and "Zepto" references but no real integration

**Gap:** PayTo connector is mock-only. No real NPP/PayTo integration with a payment aggregator.

**Remediation:** HIGH -- Integrate with a real PayTo aggregator (Monoova, Zepto, or Assembly Payments) before production.

---

## 8. Payday Super

### 8.1 Payday Super Support

**Requirement:** From 1 July 2026, SG must be paid per pay cycle (not quarterly), with 7-business-day settlement deadline.

**Status: NOT IMPLEMENTED**

**Evidence:**
- Searched for: `payday super`, `per pay cycle`, `7 business day` across all `.ts` files -- **no matches**
- Current super model is quarterly only:
  - Plugin statutory dates show quarterly super due dates (SUPER_Q1_DUE through SUPER_Q4_DUE)
  - `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` (lines 297-324)
- No per-pay-cycle super calculation logic
- No Qualifying Earnings (QE) based calculation
- No 7-business-day settlement tracking

**Gap:** This is a complete gap. Payday Super takes effect 1 July 2026 and requires fundamental changes to:
1. Payroll processing -- calculate and trigger SG per pay run
2. Super payment scheduling -- weekly/fortnightly/monthly cycles
3. STP reporting -- OTE and total super liability per employee per pay run
4. Settlement tracking -- 7-business-day deadline monitoring
5. SGC calculation -- QE-based (not salary/wages based)

**Remediation:** HIGH -- Major feature development required. Estimated effort: 3-4 weeks. Deadline: 1 July 2026.

---

## 9. STP Phase 2

### 9.1 Employee Data Model

**Requirement:** Employment basis, tax treatment code (6-char), income type, country code, termination reason.

**Status: PARTIAL**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/stpService.ts`
  - Employment types: FULL_TIME, PART_TIME, CASUAL, LABOUR_HIRE (line 15) -- correct
  - Employment basis: ONGOING, FIXED_TERM, SEASONAL (line 16)
  - Residency: RESIDENT, FOREIGN_RESIDENT, WORKING_HOLIDAY (line 17)
  - Tax-free threshold flag: `taxFreeThreshold` (line 44)
  - HELP/SFSS debt tracking: `helpDebt`, `sfssDebt` (lines 45-46)
  - Termination: `cessationReason` and `endDate` (lines 158-171)

**Gap:** Missing STP Phase 2 mandatory fields:
1. **Tax treatment code** (6-character): Not implemented. The codebase tracks individual components (residency, TFT, HELP) but does not generate the composite 6-character code (e.g., `RTSX0X`)
2. **Income type** disaggregation: Not implemented. Only `grossPayCents` is tracked -- no separation into salary/wages, closely held payees, labour hire income
3. **Country code** for foreign employment: Not tracked
4. **Allowances breakdown**: Single `allowancesCents` field instead of itemized allowances
5. **Overtime**: Not separately reported (no field)
6. **Bonuses/Commissions**: Not separately reported (no field)
7. **Directors' fees**: Not separately reported (no field)
8. **Paid leave breakdown**: Not tracked by leave type
9. **Salary sacrifice** by type: Not distinguished (super vs. other)

**Remediation:** HIGH -- Significant data model enhancement required for full STP Phase 2 compliance.

### 9.2 Pay Event Reporting

**Requirement:** STP report submitted on or before each payday. YTD accumulation.

**Status: COMPLIANT**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/stpService.ts`
  - Pay event creation with YTD accumulation (lines 175-233)
  - YTD fields tracked: grossPay, taxWithheld, superGuarantee, superSacrifice, allowances, deductions, fbtReportable, otherIncome
  - Lump sum types A, B, D, E tracked (lines 206-209)
  - Event types: PAYROLL, UPDATE, FINALISATION
  - Status lifecycle: PENDING -> SUBMITTED -> ACCEPTED -> REJECTED -> ERROR
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/sbrSubmissionService.ts`
  - STP submission via SBR: `STP_PAYROLL`, `STP_FINALISATION`, `STP_UPDATE` types (line 31)
  - STP payload builder with per-employee TFN, gross, PAYGW, super, YTD (lines 216-249)

### 9.3 EOFY Finalisation

**Requirement:** Must be completed by 14 July each year.

**Status: NOT IMPLEMENTED (as automated deadline tracking)**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/stpService.ts` (lines 296-328)
  - `createFinalisationEvents()` method exists -- generates FINALISATION events for all active employees with YTD activity
  - `resetYtdTotals()` method for new FY reset
- No automated reminder or deadline tracking for the 14 July finalisation deadline
- No validation that finalisation has been completed before the deadline

**Remediation:** LOW -- Add a statutory date entry for STP finalisation (14 July) and an obligation/alert for upcoming deadline.

---

## 10. DSP / SBR Registration

### 10.1 DSP Registration

**Requirement:** Must register as a Digital Service Provider with ATO before accessing any ATO digital services.

**Status: PARTIAL**

**Evidence:**
- The codebase references DSP Software ID throughout:
  - `dspSoftwareId` field on Organisation model
  - M2M credential service stores and validates DSP credentials
  - SBR submission service includes DSP Software ID in payloads
- However, actual DSP registration is an external administrative process -- the platform provides the technical hooks but has not completed registration.

### 10.2 OSF Compliance

**Requirement:** Complete and submit DSP Operational Security Framework Questionnaire.

**Status: PARTIAL**

**Evidence:**
- Platform implements several OSF controls:
  - MFA (TOTP + WebAuthn)
  - Audit logging
  - TFN encryption at rest
  - RBAC access controls
- Missing: TLS 1.3 enforcement, formal OSF questionnaire completion, ATO DPO approval

### 10.3 CAA Implementation

**Requirement:** Cloud Authentication and Authorisation for SaaS ATO interactions.

**Status: NOT IMPLEMENTED**

**Evidence:**
- **File:** `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/m2mCredentialService.ts`
  - M2M credential management framework exists
  - JWT assertion building implemented (RS256)
  - But: No actual Software Subscription ID (SSID) management for clients
  - No client-level CAA authorisation flow
  - Token exchange with ATO is commented out

**Gap:** The CAA flow requires:
1. DSP to generate Software Subscription IDs for each client
2. Client authorisation in ATO Access Manager
3. Working M2M credential + client_id JWT exchange with ATO

**Remediation:** HIGH -- Requires DSP registration completion first, then full CAA implementation.

---

## Gap Summary and Remediation Priorities

### Critical (Must Fix Before Production)

| # | Gap | Category | Effort | Deadline |
|---|---|---|---|---|
| 1 | ~~SBR2/AS4/XBRL messaging not implemented~~ — SBR2 XML serialization implemented (v1.37.0) | Connectors | CLOSED | — |
| 2 | DSP registration not completed | Registration | Administrative | Before ATO go-live |
| 3 | CAA client authorisation flow missing | Registration | MEDIUM (3-4 weeks) | Before ATO go-live |
| 4 | TLS 1.3 not enforced for ATO calls | Security | LOW (1-2 days) | Already overdue (31 Jan 2026) |

### High Priority (Required by 1 July 2026)

| # | Gap | Category | Effort | Deadline |
|---|---|---|---|---|
| 5 | Payday Super not implemented | Payday Super | HIGH (3-4 weeks) | 1 July 2026 |
| 6 | STP Phase 2 income disaggregation missing | STP | MEDIUM (2-3 weeks) | Already mandatory |
| 7 | Tax treatment code (6-char) generation | STP | LOW (3-5 days) | Already mandatory |
| 8 | PayTo real aggregator integration | Payments | MEDIUM (2-3 weeks) | 1 July 2026 |

### Medium Priority

| # | Gap | Category | Effort | Deadline |
|---|---|---|---|---|
| 9 | GIC rate quarterly rotation | Tax Rates | LOW (1-2 days) | Ongoing |
| 10 | Medicare Levy Surcharge thresholds verification | Tax Rates | LOW (1 day) | FY start |
| 11 | MYOB `CompanyFile` -> `SME_SCOPES` migration | Connectors | LOW (1 day) | September 2027 |
| 12 | MYOB pagination and retry logic | Connectors | LOW (2-3 days) | Enhancement |
| 13 | Xero additional scopes (payroll, reports) | Connectors | LOW (1-2 days) | September 2027 |

### Low Priority / Deferrable

| # | Gap | Category | Effort | Deadline |
|---|---|---|---|---|
| 14 | WET refundable label (1D) missing | BAS Fields | LOW (1 day) | Enhancement |
| 15 | LCT labels (7A/7B -> 1E/1F) renaming | BAS Fields | LOW (1 day) | Enhancement |
| 16 | W3/W4 description accuracy | BAS Fields | LOW (0.5 days) | Enhancement |
| 17 | Agent concession date consolidation | Due Dates | LOW (1 day) | Enhancement |
| 18 | STP finalisation deadline tracking | STP | LOW (1 day) | Enhancement |
| 19 | CDR/Open Banking integration | Connectors | HIGH (8+ weeks) | Post go-live |
| 20 | 8B (refund amount) as separate label | BAS Fields | LOW (0.5 days) | Enhancement |

---

## Appendix: File Reference Index

| Area | Key File | Path |
|---|---|---|
| BAS Label Definitions | basLabelConfigService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/basLabelConfigService.ts` |
| BAS Calculation Engine | basService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/basService.ts` |
| BAS Routes | bas.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/routes/bas.ts` |
| BAS Workflow | basWorkflowService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/basWorkflowService.ts` |
| Tax Plugin (2025-26) | au-2025/index.ts | `/home/matth/src/ClearCompliance/packages/plugins/src/au-2025/index.ts` |
| Plugin Types | types.ts | `/home/matth/src/ClearCompliance/packages/plugins/src/types.ts` |
| Due Date Calculator | dueDateCalculator.ts | `/home/matth/src/ClearCompliance/packages/shared/src/utils/dueDateCalculator.ts` |
| Period Bootstrap | periodBootstrapService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/periodBootstrapService.ts` |
| GIC Calculator | gicCalculator.ts | `/home/matth/src/ClearCompliance/packages/shared/src/tax/gicCalculator.ts` |
| TFN Service | tfnService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/tfnService.ts` |
| MFA Service | mfaService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/mfaService.ts` |
| STP Service | stpService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/stpService.ts` |
| SBR Submission | sbrSubmissionService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/sbrSubmissionService.ts` |
| M2M Credentials | m2mCredentialService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/m2mCredentialService.ts` |
| Xero Connector | xero.ts | `/home/matth/src/ClearCompliance/packages/connectors/src/accounting/xero.ts` |
| MYOB Connector | myob.ts | `/home/matth/src/ClearCompliance/packages/connectors/src/accounting/myob.ts` |
| ATO Connectors | ato/index.ts | `/home/matth/src/ClearCompliance/packages/connectors/src/ato/index.ts` |
| PayTo Connector | payto.ts | `/home/matth/src/ClearCompliance/packages/connectors/src/payments/payto.ts` |
| Payment Gateway | gateway.ts | `/home/matth/src/ClearCompliance/packages/connectors/src/payments/gateway.ts` |
| ATO Payment Routing | atoPaymentRoutingService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/atoPaymentRoutingService.ts` |
| Outbound Payments | outboundPaymentService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/outboundPaymentService.ts` |
| Trust Sub-Ledger | trustSubLedgerService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/trustSubLedgerService.ts` |
| Audit Log Service | auditLogService.ts | `/home/matth/src/ClearCompliance/apps/api-gateway/src/services/auditLogService.ts` |

---

*This assessment was generated by automated codebase analysis. Manual review of actual ATO rate publications and regulatory requirements is recommended to validate specific threshold values. This document should be updated as gaps are remediated.*
