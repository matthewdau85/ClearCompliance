# Full Legislative & Regulatory Compliance Audit

**Subject:** ClearCompliance / APGMS v1.36.0
**Date:** 24 February 2026
**Classification:** Internal — formal compliance audit
**Auditor Perspective:** Combined Tax Law Specialist, Regulatory Compliance Architect, Software Auditor, Digital Service Provider Certification Assessor

---

## PHASE 1 — LAW IDENTIFICATION

Every applicable Australian law, regulation, instrument, ruling category, or regulatory framework relevant to this platform.

### 1.1 Tax Legislation

| Law / Regulation | Applies? | Why | Platform Component Affected | Risk if Non-Compliant |
|---|---|---|---|---|
| **Income Tax Assessment Act 1936 (Cth)** | YES | PAYGW withholding schedules, Division 6 | Tax calculators, PAYGW coefficients, plugin system | Incorrect withholding → employer penalties (s222AOB) up to $5,500/statement |
| **Income Tax Assessment Act 1997 (Cth)** | YES | Income categories, deduction rules, franking credits, Medicare Levy | FTC calculator, Medicare Levy calculator, PAYGI calculator | Incorrect tax assessments, ATO amendment risk |
| **Taxation Administration Act 1953 (Cth)** | YES | Schedule 1 (PAYG system), record-keeping (s262A), BAS lodgment (Div 388), penalties (Div 284-286) | Ledger, audit log, BAS service, evidence packs, retention policy | Failure to retain records: 20 penalty units ($6,260). Incorrect BAS: 75% penalty on shortfall |
| **A New Tax System (Goods and Services Tax) Act 1999** | YES | GST liability calculation, input tax credits, BAS reporting (1A, 1B labels) | GST calculator, BAS field mapping, ledger entry types | Incorrect GST assessment, director penalty notice (DPN) under Div 269 TAA |
| **Superannuation Guarantee (Administration) Act 1992** | YES | SG obligation calculation (12% for 2025-26), quarterly deadlines | Super calculator, obligation tracking | SG Charge (interest + penalty) under s31, director personal liability |
| **Fringe Benefits Tax Assessment Act 1986** | YES | FBT calculation (47% rate), Type 1/2 gross-up | FBT calculator, plugin config | FBT shortfall penalty (Div 284 TAA), up to 75% of shortfall |
| **Fuel Tax Act 2006** | YES | Fuel tax credit per-litre rates, eligible use categories | FTC calculator, plugin config | Overclaimed credits → repayment + penalty |
| **A New Tax System (Wine Equalisation Tax) Act 1999** | YES | WET 29% rate, producer rebate cap ($350K) | WET calculator, BAS field 1C | Incorrect WET → BAS amendment, interest charges |
| **A New Tax System (Luxury Car Tax) Act 1999** | YES | LCT 33% rate, standard/efficient thresholds | LCT calculator, BAS fields 7A/7B | Incorrect LCT → BAS shortfall |
| **Medicare Levy Act 1986** | YES | 2% standard levy, shade-in thresholds, surcharge | Medicare Levy calculator | Incorrect levy calculation → assessment amendment |
| **Pay-roll Tax Act (various state)** | REMOVED | Previously included, removed v1.34.0 as state-level tax | N/A (correctly excluded) | N/A |

### 1.2 ATO Administrative Frameworks

| Law / Regulation | Applies? | Why | Platform Component Affected | Risk if Non-Compliant |
|---|---|---|---|---|
| **ATO DSP Operational Security Framework** | YES | Mandatory for any software submitting data to ATO | DSP registration pathway, all security controls | Cannot integrate with ATO systems; cannot electronically lodge BAS |
| **Standard Business Reporting (SBR2)** | YES (future) | ATO's mandated XML format for electronic BAS/STP lodgment | BAS service (currently no SBR2 export) | Cannot electronically lodge BAS — users must manually enter in myGov |
| **Single Touch Payroll Phase 2 (STP2)** | YES (future) | Mandatory for employers from 1 July 2021; mandatory for closely-held from 1 July 2024 | Not yet implemented (types declared, no routes) | Cannot submit payroll events to ATO; limits platform utility |
| **NAT 1004 (Schedule 1 — PAYGW)** | YES | ATO-published withholding coefficient tables | PAYGW calculator, au-2025 plugin | Incorrect withholding if coefficients outdated |
| **NAT 3539 (Schedule 8 — STSL)** | YES | Study and Training Support Loans repayment schedule | PAYGW calculator STSL component | Incorrect STSL withholding |
| **ATO Taxation Ruling TR 93/11** | YES | Rounding of PAYGW amounts | PAYGW calculator rounding logic | Minor calculation discrepancies |
| **ATO Practice Statement PS LA 2011/12** | YES | Record-keeping obligations for electronic records | Ledger, audit log, evidence packs | Records may not be accepted as valid |
| **Taxpayer Alert TA 2020/2** | MONITOR | Digital platform economy reporting | Connector data flows | Potential reporting obligations if aggregating platform income |

### 1.3 Privacy Law

| Law / Regulation | Applies? | Why | Platform Component Affected | Risk if Non-Compliant |
|---|---|---|---|---|
| **Privacy Act 1988 (Cth)** | YES | Handles personal information (employee payroll, financial data, ABNs) | All data storage, processing, disclosure, AI features | Civil penalty up to $50M (s13G), OAIC investigation |
| **APP 1 (Openness)** | YES | Must have privacy policy | Privacy Policy (PP-001) | OAIC determination |
| **APP 3 (Collection)** | YES | Must only collect necessary information | Data collection scope | OAIC investigation, over-collection finding |
| **APP 6 (Use/Disclosure)** | YES | Must only use data for disclosed purposes | AI features (Anthropic API), connector data sync | Unauthorized disclosure finding |
| **APP 8 (Cross-border disclosure)** | YES | AI features send data to Anthropic (US-based) | Compliance chatbot, NL search, smart categorization | Unauthorized cross-border disclosure |
| **APP 9 (Government identifiers)** | YES | TFN/ABN handling | Tax calculators (TFN used in PAYGW calculation) | Misuse of government identifier — serious finding |
| **APP 11 (Security)** | YES | Must protect personal information with appropriate measures | Encryption, RBAC, tenant isolation, audit logs | Security breach → mandatory notification |
| **APP 12 (Access)** | YES | Individuals have right to access their personal information | Data export capability | Access request non-compliance |
| **APP 13 (Correction)** | YES | Right to correct inaccurate information | Immutable ledger (corrections via reversal) | Correction request non-compliance |
| **Notifiable Data Breaches scheme (Part IIIC)** | YES | Must notify OAIC and affected individuals within 30 days of eligible breach | Incident response, breach notification procedures | Civil penalty per s13G (up to $50M) |
| **Privacy (Tax File Number) Rule 2015** | YES | Specific rules for TFN collection, storage, use, disclosure, destruction | PAYGW calculations (TFN used as input) | Specific TFN misuse penalties under Div 355 TAA |

### 1.4 Financial Services Law

| Law / Regulation | Applies? | Why | Platform Component Affected | Risk if Non-Compliant |
|---|---|---|---|---|
| **Corporations Act 2001 (Cth) — Ch 7 (Financial Services)** | CONDITIONAL | AFSL required if platform provides "financial product advice" (s766B) | AI chatbot, compliance alerts, BAS forecasting | Operating without AFSL: criminal offence (s911A), up to 5 years imprisonment |
| **Corporations Act 2001 — Part 6D.3A (CSF)** | YES (if raising capital) | Crowd-sourced funding regime | CSF documentation (currently draft) | Invalid capital raise; investor remedies |
| **Australian Consumer Law (Schedule 2, CCA 2010)** | YES | Consumer guarantees, unfair contract terms, misleading conduct | Terms of Use, marketing materials, in-app copy | ACCC enforcement, pecuniary penalties |
| **Competition and Consumer Act 2010 — s18** | YES | Prohibition on misleading or deceptive conduct | "ATO-certified" language, product claims | ACCC action, consumer remedies |

### 1.5 Payment System Law

| Law / Regulation | Applies? | Why | Platform Component Affected | Risk if Non-Compliant |
|---|---|---|---|---|
| **Payment Systems (Regulation) Act 1998** | CONDITIONAL | Payment routing via PayTo/BPAY/NPP | Outbound payment service, ATO payment routing | RBA designation and regulation |
| **ePayments Code (ASIC)** | CONDITIONAL | If initiating consumer-facing electronic payments | PayTo mandate management | Consumer protection gaps |
| **National Consumer Credit Protection Act 2009** | UNLIKELY | Trust account pre-funding could be construed as credit facility | Trust sub-ledger, fund holds | Credit provider registration requirement |

### 1.6 AML/CTF Obligations

| Law / Regulation | Applies? | Why | Platform Component Affected | Risk if Non-Compliant |
|---|---|---|---|---|
| **Anti-Money Laundering and Counter-Terrorism Financing Act 2006** | CONDITIONAL | If platform provides "designated services" (s6) — financial services, payment initiation | Payment routing, trust accounts | AUSTRAC investigation, civil penalties up to $22.2M per breach |
| **AML/CTF Rules 2007** | CONDITIONAL | Customer due diligence, ongoing monitoring, reporting | User onboarding, payment processing | Failure to report → criminal offence |
| **Financial Transaction Reports Act 1988** | CONDITIONAL | Cash transaction reporting (>$10K), suspicious matter reports | Trust account funding | Failure to report threshold transaction |

### 1.7 Data Retention & Evidence

| Law / Regulation | Applies? | Why | Platform Component Affected | Risk if Non-Compliant |
|---|---|---|---|---|
| **Taxation Administration Act 1953 — s262A** | YES | 5-year record retention for tax records | Ledger, audit log, evidence packs, retention policy | Penalty: 20 penalty units ($6,260) |
| **Evidence Act 1995 (Cth)** | YES | Electronic records must be admissible as evidence | Evidence packs, audit trail, hash-chaining | Evidence inadmissible in disputes |
| **Electronic Transactions Act 1999 (Cth)** | YES | Electronic records satisfy written record requirements | All electronic records | Records not legally valid |
| **Telecommunications (Interception and Access) Act 1979** | MONITOR | If platform stores communications metadata | AI chat messages, audit logs | Metadata handling obligations |

### 1.8 Cybersecurity Obligations

| Law / Regulation | Applies? | Why | Platform Component Affected | Risk if Non-Compliant |
|---|---|---|---|---|
| **Security of Critical Infrastructure Act 2018 (SOCI)** | UNLIKELY (currently) | Applies to "critical infrastructure assets" including certain data storage/processing | All infrastructure | Unlikely to apply at current scale; monitor if client base includes CI entities |
| **Cyber Security Act 2024** | YES | New mandatory cyber incident reporting; ransomware payment notification | Incident response, security monitoring | Failure to report: civil penalties |
| **ACSC Essential Eight** | RECOMMENDED | Australian Signals Directorate baseline mitigation strategies | All security controls | No direct penalty; expected by enterprise customers |
| **ISO/IEC 27001:2022** | RECOMMENDED | International ISMS standard; expected by regulated customers | Governance framework | Loss of enterprise customers; DSP credibility gap |

### 1.9 State-Level Obligations

| Law / Regulation | Applies? | Why | Platform Component Affected | Risk if Non-Compliant |
|---|---|---|---|---|
| **Trust account legislation (various states)** | CONDITIONAL | If designated tax accounts are classified as trust accounts under state law | Trust account management | State regulatory action |
| **Electronic Transactions Acts (state mirroring)** | YES | State equivalents of federal ETA | Electronic records | State-level invalidity |

### 1.10 Professional Services Law

| Law / Regulation | Applies? | Why | Platform Component Affected | Risk if Non-Compliant |
|---|---|---|---|---|
| **Tax Agent Services Act 2009 (Cth)** | YES | Platform must not provide "tax agent services" without registration | BAS preparation, compliance alerts, AI chatbot | Criminal offence: up to $52,500 fine and/or 2 years imprisonment (s50-5) |
| **Tax Agent Services Regulations 2022** | YES | Specific requirements for BAS agents | BAS workflow | Registration requirement breach |
| **Tax Practitioners Board (TPB) guidelines** | YES | TPB Code of Professional Conduct | Platform positioning, disclaimers | TPB investigation and sanctions |

**Total Laws Identified: 42+**

---

## PHASE 2 — GAP ANALYSIS

### 2.1 Tax Compliance

| Requirement | Status | Evidence | Risk Level | Priority |
|---|---|---|---|---|
| PAYGW coefficient accuracy (NAT 1004) | **COMPLIANT** | au-2025 plugin Scale 1 (7 brackets) & Scale 2 (9 brackets) match ATO-published tables; 439 plugin tests pass | Low | — |
| GST rate correctness (10%) | **COMPLIANT** | gstCalculator.ts implements standard 10% + 6 exemption categories; tested | Low | — |
| Super guarantee rate (12% for 2025-26) | **COMPLIANT** | superCalculator.ts with $62,500 quarterly cap; tested | Low | — |
| FBT rate (47%) and gross-up | **COMPLIANT** | fbtCalculator.ts Type 1 (2.0802) & Type 2 (1.8868); tested | Low | — |
| PAYGI with GDP uplift (4%) | **COMPLIANT** | paygiCalculator.ts rate/amount methods; tested | Low | — |
| Medicare Levy (2% + surcharge) | **COMPLIANT** | medicareLevyCalculator.ts shade-in + 3 surcharge tiers; tested | Low | — |
| FTC per-litre rates | **COMPLIANT** | ftcCalculator.ts 4 fuel types × 2 use types; tested | Low | — |
| WET (29% + $350K rebate) | **COMPLIANT** | wetCalculator.ts producer rebate capping; tested | Low | — |
| LCT (33% + thresholds) | **COMPLIANT** | lctCalculator.ts $80,567/$91,387 standard/efficient; tested | Low | — |
| BAS field mapping (all labels) | **COMPLIANT** | basService.ts maps all W/G/T/F/5/6/7 labels with source entry IDs | Low | — |
| BAS manual overrides (14 fields) | **COMPLIANT** | PATCH /bas/:id/adjustments with derived recalculation | Low | — |
| SBR2 XML export for ATO lodgment | **NON-COMPLIANT** | No SBR2 XML generation exists | **Critical** | P1 |
| STP Phase 2 submission | **NON-COMPLIANT** | Type declarations only (packages/connectors/src/ato/index.ts); no routes or services | **High** | P2 |
| ATO conformance test pack verification | **UNVERIFIED** | Calculations tested internally but NOT verified against official ATO test packs | **High** | P1 |
| Obligation tracking for all 9 tax types | **PARTIAL** | Only PAYGW_MONTHLY/QUARTERLY, GST_MONTHLY/QUARTERLY, BAS_ANNUAL in enum; missing FBT, PAYGI, SUPER, WET, LCT | **Medium** | P2 |
| Medicare Levy in plugin manifest | **PARTIAL** | Calculator exists but 'MEDICARE' not in taxTypes array of au-2025 plugin manifest | **Low** | P3 |
| Tax rate change monitoring | **COMPLIANT** | atoMonitorService.ts monitors ATO URLs for changes | Low | — |
| Record retention (s262A — 5 years) | **COMPLIANT** | 7-year retention exceeds 5-year statutory minimum | Low | — |
| Rounding per ATO TR 93/11 | **UNVERIFIED** | Rounding implemented but not independently verified against ATO examples | **Medium** | P2 |

### 2.2 Privacy Compliance

| Requirement | Status | Evidence | Risk Level | Priority |
|---|---|---|---|---|
| Privacy Policy (APP 1) | **COMPLIANT** | PP-001 published; requires ABN placeholder completion | Low | P3 |
| Collection limitation (APP 3) | **COMPLIANT** | Only tax-necessary data collected | Low | — |
| Notice of collection (APP 5) | **COMPLIANT** | Privacy Policy describes purposes | Low | — |
| Use/disclosure (APP 6) | **COMPLIANT** | No marketing/profiling use | Low | — |
| Cross-border disclosure (APP 8) | **PARTIAL** | AI features send data to Anthropic (US) without explicit user consent or anonymization | **High** | P1 |
| Government identifiers — TFN (APP 9) | **PARTIAL** | TFN used in calculation but no documented TFN handling policy per Privacy (TFN) Rule 2015 | **High** | P1 |
| Security of personal information (APP 11) | **COMPLIANT** | AES-256-GCM encryption, RBAC, tenant isolation on 32 models, hash-chained audit | Low | — |
| Access to personal information (APP 12) | **PARTIAL** | Users can view data via API but no formal "data export" endpoint for access requests | **Medium** | P2 |
| Correction (APP 13) | **COMPLIANT** | Corrections via reversal entries maintain immutability | Low | — |
| Notifiable Data Breaches (Part IIIC) | **PARTIAL** | Incident model exists; no formal breach assessment procedure documented with OAIC notification workflow | **High** | P1 |
| Privacy Impact Assessment sign-off | **NON-COMPLIANT** | PIA-001 exists but all signature lines blank; checklist unchecked | **High** | P1 |

### 2.3 Financial Services Compliance

| Requirement | Status | Evidence | Risk Level | Priority |
|---|---|---|---|---|
| AFSL determination | **UNKNOWN** | No formal legal opinion on whether platform triggers s766B | **Critical** | P0 |
| BAS agent vs software tool distinction | **UNKNOWN** | Positioned as tool; no formal legal opinion | **High** | P1 |
| AML/CTF risk assessment | **NON-COMPLIANT** | No AML/CTF assessment, no transaction monitoring, no sanctions screening | **Critical** | P0 |
| Banking Act 1959 assessment (trust accounts) | **UNKNOWN** | Trust account management feature; no legal opinion on ADI requirements | **Critical** | P0 |
| Terms of Use with liability limitation | **PARTIAL** | TOU-001 referenced but contains placeholder fields | **High** | P1 |
| Consumer guarantee preservation (ACL) | **COMPLIANT** | ToU Section 7.2 preserves consumer guarantees | Low | — |
| Misleading conduct (ACL s18) | **PARTIAL** | "ATO-certified" language used in docs without actual ATO certification | **High** | P1 |

### 2.4 Security & Operational Compliance

| Requirement | Status | Evidence | Risk Level | Priority |
|---|---|---|---|---|
| Independent penetration test | **NON-COMPLIANT** | Never performed | **Critical** | P1 |
| Key Management System (KMS/HSM) | **NON-COMPLIANT** | All encryption keys in environment variables | **High** | P1 |
| Database-level immutability (RLS/triggers) | **NON-COMPLIANT** | Prisma middleware only; no PostgreSQL-level enforcement | **High** | P2 |
| Business Continuity Plan | **NON-COMPLIANT** | No documented BCP, RTO, RPO | **Critical** | P1 |
| Incident Response Plan | **PARTIAL** | SecurityAuditLog model exists; no formal IR procedure with OAIC escalation | **High** | P1 |
| Token binding (device/IP) | **NON-COMPLIANT** | JWT not bound to device or IP; stolen token = full compromise | **Medium** | P2 |
| Session inactivity timeout | **NON-COMPLIANT** | No automatic logout after inactivity period | **Medium** | P2 |
| MFA rate limiting | **NON-COMPLIANT** | No rate limiting on TOTP attempts (1M possible codes, 30s window) | **Medium** | P2 |
| Account lockout — distributed | **PARTIAL** | In-memory Map; single-instance only, not Redis-backed | **Medium** | P2 |
| Backup immutability | **NON-COMPLIANT** | Database backups can be restored over audit trail | **High** | P2 |
| RFC 3161 timestamp authority | **NON-COMPLIANT** | Self-asserted timestamps only; no independent TSA | **Medium** | P3 |
| DSP OSF assessment | **PARTIAL** | 7/12 domains compliant; 5 partially compliant | **High** | P1 |
| ISO 27001 / SOC 2 certification | **NON-COMPLIANT** | Gap assessment in progress (Issue #72); no certification | **High** | P2 |
| Supplier security assessments | **NON-COMPLIANT** | Framework documented; 0/8 critical suppliers assessed | **High** | P2 |
| Essential Eight maturity | **PARTIAL** | 6/7 strategies at ML2 target; gaps in patching SLA, desktop auto-update, backup testing | **Medium** | P2 |
| Cyber Security Act 2024 readiness | **UNVERIFIED** | New legislation; incident reporting obligations not yet mapped | **High** | P1 |

---

## PHASE 3 — IMPLEMENTATION SPECIFICATION

### 3.1 CRITICAL — AFSL Legal Opinion (P0)

**What:** Obtain formal legal opinion determining whether any platform feature triggers AFSL obligations.

**Components at risk:**
- AI compliance chatbot generating natural-language responses about tax obligations
- BAS forecasting producing predictions of future tax liabilities
- Compliance alerts stating "Pay $X by [date]"
- Anomaly detection flagging "unusual" PAYGW rates

**Implementation:**
1. Engage financial services lawyer (AFSL specialist)
2. Provide demonstration of all AI/advisory features with sample outputs
3. Request formal written opinion covering: (a) whether any feature constitutes "financial product advice" per s766B Corporations Act; (b) whether any feature constitutes "tax agent services" per s90-1 TASA
4. If AFSL required: either (a) obtain AFSL, (b) operate under authorised representative arrangement, or (c) modify features to remove advisory character
5. If no AFSL required: document the legal basis and implement ongoing monitoring

**Engineering actions (if features must be modified):**
- Add mandatory disclaimer to every AI chatbot response: "This is information only, not financial or tax advice"
- Add disclaimer to BAS forecasting: "Projection only — consult your tax professional"
- Change compliance alert language from imperative ("Pay $X") to informational ("Amount due: $X, deadline: [date]")
- Add `disclaimerShown: boolean` field to `AiChatMessage` model to prove disclaimer was displayed

**Effort:** 1-2 weeks (legal) + 1-2 days (engineering if modifications needed)

### 3.2 CRITICAL — AML/CTF Risk Assessment (P0)

**What:** Determine whether platform provides "designated services" under AML/CTF Act 2006 s6.

**Implementation:**
1. **Legal assessment:** Engage AML/CTF specialist to determine if payment routing constitutes a "designated service"
2. **If designated service applies:**
   - **Database changes:** Add `AmlCheck` model:
     ```prisma
     model AmlCheck {
       id               String   @id @default(cuid())
       organisationId   String
       checkType        String   // KYC, SANCTIONS, THRESHOLD, SUSPICIOUS
       status           String   // PENDING, PASSED, FAILED, ESCALATED
       details          Json?
       performedAt      DateTime @default(now())
       performedBy      String?  // userId or SYSTEM
     }
     ```
   - **API changes:** Add pre-payment middleware that runs AML checks before `outboundPaymentService.initiatePayment()`
   - **Validation:** Implement sanctions list screening (AUSTRAC consolidated list) before payment initiation
   - **Monitoring:** Implement threshold transaction reporting for amounts >$10,000 AUD
   - **Reporting:** Implement suspicious matter report (SMR) generation endpoint
   - **Audit:** Log all AML checks in SecurityAuditLog with `eventType: 'AML_CHECK'`
3. **If not a designated service:** Document the legal basis; implement monitoring for regulatory changes

**Effort:** 2-4 weeks (legal) + 4-6 weeks (engineering if required)

### 3.3 CRITICAL — Banking Act Assessment (P0)

**What:** Determine whether trust account management triggers Banking Act 1959 obligations.

**Implementation:**
1. **Legal assessment:** Engage banking regulation specialist
2. **Key question:** Does storing BSB/account details + managing fund allocations + initiating payments from those accounts constitute "taking deposits" or "banking business"?
3. **If ADI partnership required:**
   - Partner with an Authorised Deposit-taking Institution (ADI)
   - Implement custodial arrangement where ADI holds funds
   - Platform acts as authorized interface only
   - Add `custodianId` and `custodianAccountRef` fields to Organisation model
4. **If not required:** Document legal basis

**Effort:** 2-4 weeks (legal) + 2-4 weeks (engineering if ADI integration needed)

### 3.4 HIGH — SBR2 XML Export (P1)

**What:** Generate ATO-compliant SBR2 XML from prepared BAS data.

**Implementation:**
- **New service:** `apps/api-gateway/src/services/sbr2ExportService.ts`
  - Accept prepared BasReturn
  - Map BAS fields to SBR2 XML schema (ATO-published XSD)
  - Generate valid SBR2 XML document
  - Validate against ATO XSD before export
- **New route:** `POST /v1/bas/:id/export-sbr2` returns SBR2 XML
- **Database:** Add `sbr2Xml` text field and `sbr2GeneratedAt` timestamp to `BasReturn` model
- **Validation:** Integrate ATO SBR2 validation service (SOAP-based) for pre-submission check
- **Dependencies:** `fast-xml-parser` or `xmlbuilder2` for XML generation; ATO SBR2 XSD schemas

**Effort:** 3-6 months

### 3.5 HIGH — TFN Handling Policy (P1)

**What:** Document and implement TFN-specific safeguards per Privacy (Tax File Number) Rule 2015.

**Implementation:**
- **Policy document:** Create `docs/compliance/TFN_HANDLING_POLICY.md` specifying:
  - TFN is used as calculation input only (PAYGW coefficient lookup)
  - TFN is NOT stored in database (passed transiently via API request, used in-memory, discarded)
  - TFN is NOT logged (must be excluded from request logging)
  - TFN must be transmitted over TLS only
  - TFN must never appear in evidence packs, audit logs, or error messages
- **Engineering verification:**
  - Grep all code for TFN-related fields; confirm no persistence
  - Add request body sanitization middleware that strips TFN from logs
  - Add test: "TFN must not appear in AuditLog or SecurityAuditLog"
- **API validation:** Add Zod validator that rejects TFN if passed in fields where it shouldn't be stored

**Effort:** 1-2 days (policy) + 1-2 days (engineering verification)

### 3.6 HIGH — Cross-Border Disclosure Consent (P1)

**What:** Implement explicit consent and/or data anonymization for AI features sending data to Anthropic (US).

**Implementation:**
- **Option A (Anonymization):** Strip all PII (names, ABNs, dollar amounts) before sending to Claude API; replace with tokens; re-map on response. Modify `aiService.ts` to sanitize prompts.
- **Option B (Consent):** Add `aiConsentGrantedAt` field to `Organisation` model; require explicit consent before first AI feature use; display consent dialog in webapp
- **Recommended:** Both — anonymize data AND obtain consent
- **Database:** `ALTER TABLE "Organisation" ADD COLUMN "aiDataConsentAt" TIMESTAMPTZ;`
- **API:** Add middleware check on all `/v1/ai/*` routes requiring consent
- **UI:** Add consent modal before first AI chatbot/search/forecast use

**Effort:** 1-2 weeks

### 3.7 HIGH — Notifiable Data Breach Procedure (P1)

**What:** Implement formal NDB procedure compliant with Privacy Act Part IIIC.

**Implementation:**
- **Policy document:** Create `docs/governance/DATA_BREACH_RESPONSE_PLAN.md`:
  - Step 1: Contain breach (within 1 hour)
  - Step 2: Assess likelihood of serious harm (within 24 hours)
  - Step 3: If eligible breach → notify OAIC (within 30 days, recommend 72 hours)
  - Step 4: Notify affected individuals (simultaneously with OAIC)
  - Step 5: Remediate and review
- **Engineering:**
  - Add `Incident` status `BREACH_ASSESSED` and `OAIC_NOTIFIED`
  - Add `breachSeverity`, `oaicNotifiedAt`, `individualsNotifiedAt` fields to `Incident` model
  - Create `/v1/incidents/:id/assess-breach` endpoint for formal breach assessment
  - Add automated email template for individual notification

**Effort:** 1 week (policy) + 1 week (engineering)

### 3.8 HIGH — Independent Penetration Test (P1)

**What:** Engage CREST-accredited penetration testing firm.

**Implementation:**
- **Scope:** Full grey-box assessment covering:
  - OWASP Top 10 (web application)
  - API security (authentication bypass, IDOR, injection)
  - Multi-tenant isolation (cross-tenant data leakage)
  - Authentication and session management
  - Cryptographic implementation review
  - Infrastructure (if cloud-deployed)
- **Output:** Formal penetration test report with CVE-scored findings
- **Remediation:** Address all Critical and High findings before production
- **Follow-up:** Annual re-testing

**Effort:** 2-4 weeks + $15-30K

### 3.9 HIGH — Key Management System (P1)

**What:** Migrate encryption keys from environment variables to AWS KMS.

**Implementation:**
- **AWS KMS setup:**
  - Create KMS key for connector credential encryption
  - Create KMS key for MFA secret encryption
  - Create KMS key for evidence pack signing (or use AWS CloudHSM for Ed25519)
- **Code changes:**
  - Replace `CONNECTOR_SECRET_KEY` env var with KMS envelope encryption
  - Modify `connectorCredentialService.ts`: generate data key via KMS → encrypt credential with data key → store encrypted data key alongside
  - Modify `mfaService.ts`: same envelope encryption pattern
  - Add KMS key rotation schedule (annual automatic rotation)
- **Database:** Add `encryptedDataKey` field to `ConnectorCredential` and `MfaSecret` models
- **Fallback:** Support env var keys during migration; set deprecation warning

**Effort:** 2-3 weeks

### 3.10 HIGH — Business Continuity Plan (P1)

**What:** Document and implement BCP with RTO/RPO targets.

**Implementation:**
- **Policy document:** Create `docs/governance/BUSINESS_CONTINUITY_PLAN.md`:
  - RTO target: < 4 hours (service restoration)
  - RPO target: < 1 hour (maximum data loss)
  - Define critical services: API, database, authentication
  - Define recovery procedures for each failure scenario
  - Define communication plan for clients during outage
- **Infrastructure:**
  - Multi-AZ PostgreSQL (RDS with standby replica)
  - Automated point-in-time recovery testing (monthly)
  - Backup immutability: enable S3 Object Lock for database backups
  - Health monitoring with PagerDuty/OpsGenie alerting
- **Testing:** Quarterly BCP tabletop exercise; annual failover test

**Effort:** 2-4 weeks (documentation + infrastructure)

### 3.11 HIGH — Misleading Conduct Remediation (P1)

**What:** Remove "ATO-certified" and similar unsubstantiated claims from all documentation and marketing.

**Implementation:**
- **Search and replace** across all docs:
  - "ATO-certified" → "Designed for ATO compliance" or "Uses ATO-published NAT 1004 rates"
  - "regulator-grade" → "compliance-focused" (unless independently verified)
  - "certified" → "assessed" or "self-assessed" (where no external certification exists)
- **Files to audit:** All `docs/**/*.md`, `apps/webapp/src/**/*.tsx`, `README.md`, marketing materials
- **Legal review:** Have external counsel review all customer-facing copy

**Effort:** 1-2 days (search/replace) + legal review

### 3.12 MEDIUM — Database-Level Immutability (P2)

**What:** Add PostgreSQL triggers and/or RLS as defense-in-depth for audit log and ledger immutability.

**Implementation:**
- **Migration:** Create Prisma migration with raw SQL:
  ```sql
  -- Prevent UPDATE/DELETE on AuditLog
  CREATE OR REPLACE FUNCTION prevent_audit_log_modification()
  RETURNS TRIGGER AS $$
  BEGIN
    RAISE EXCEPTION 'AuditLog records are immutable';
  END;
  $$ LANGUAGE plpgsql;

  CREATE TRIGGER audit_log_immutable
  BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_modification();

  -- Prevent UPDATE/DELETE on LedgerEntry
  CREATE TRIGGER ledger_entry_immutable
  BEFORE UPDATE OR DELETE ON "LedgerEntry"
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_modification();
  ```
- **RLS for tenant isolation:**
  ```sql
  ALTER TABLE "LedgerEntry" ENABLE ROW LEVEL SECURITY;
  CREATE POLICY tenant_isolation ON "LedgerEntry"
    USING ("organisationId" = current_setting('app.current_org_id'));
  ```
  - Requires `SET LOCAL app.current_org_id = ?` at start of each request
- **Testing:** Verify triggers block direct SQL modification attempts

**Effort:** 1-2 weeks

### 3.13 MEDIUM — Obligation Type Extension (P2)

**What:** Extend ObligationType enum to cover all 9 tax types.

**Implementation:**
- **Schema change:** In `obligations.ts` route validation:
  ```typescript
  obligationType: z.enum([
    'PAYGW_MONTHLY', 'PAYGW_QUARTERLY', 'PAYGW_ANNUAL',
    'GST_MONTHLY', 'GST_QUARTERLY',
    'BAS_ANNUAL',
    'FBT_QUARTERLY', 'FBT_ANNUAL',
    'PAYGI_QUARTERLY',
    'SUPER_QUARTERLY',
    'WET_PERIODIC',
    'LCT_EVENT',
  ])
  ```
- **Auto-sweep update:** Modify ingest sweep service to create obligations for all tax types based on organisation's active tax types
- **Due date calculation:** Use statutory dates from plugin config (au-2025/index.ts lines 268-360)
- **UI:** Update obligations page to display new obligation types

**Effort:** 2-4 days

### 3.14 MEDIUM — Cyber Security Act 2024 Mapping (P1)

**What:** Map new Cyber Security Act 2024 obligations to existing incident response.

**Implementation:**
- **Review Act requirements:** Mandatory reporting of cyber security incidents within 72 hours to ASD
- **Update IR plan:** Add ASD notification step alongside OAIC notification
- **Add fields to Incident model:** `asdReportedAt`, `asdReferenceNumber`
- **Monitoring:** Subscribe to ASD/ACSC advisory feeds for ongoing compliance guidance

**Effort:** 1 week

---

## PHASE 4 — REGULATOR READINESS

### 4.1 ATO DSP Operational Framework

**Score: 62/100**

| Domain | Score | Justification |
|---|---|---|
| D1 Governance | 8/10 | Security policy documented; ISMS scope statement needed |
| D2 Personnel Security | 5/10 | Policy drafted, not finalized; no background check procedure |
| D3 Information Security | 8/10 | Strong encryption, data classification, handling policy |
| D4 Physical Security | 5/10 | Cloud-only; shared responsibility model not formalized |
| D5 Communications Security | 9/10 | TLS 1.2+, HSTS, comprehensive security headers |
| D6 Access Control | 8/10 | RBAC with 6 roles, 19+ capabilities; needs review cadence |
| D7 Development & Maintenance | 7/10 | CI/CD pipeline, 2,213 tests; no peer review requirement |
| D8 Supplier Management | 4/10 | Framework exists; 0/8 suppliers assessed |
| D9 Incident Management | 6/10 | SecurityAuditLog model; no formal IR procedure |
| D10 Business Continuity | 2/10 | No BCP, no RTO/RPO, no failover; single operator |
| D11 Compliance | 5/10 | Gap assessment in progress; no certification |
| D12 Audit & Monitoring | 5/10 | Hash-chained audit; no independent audit programme |

**Key blockers to DSP registration:**
- D10 (Business Continuity) is a dealbreaker — ATO will not register a DSP with no BCP
- D8 (Supplier Management) — at minimum AWS SOC 2 report must be reviewed
- D2 (Personnel Security) — policy must be finalized
- Independent security audit required before assessment

### 4.2 Enterprise Customer Procurement

**Score: 48/100**

| Criterion | Score | Justification |
|---|---|---|
| SOC 2 Type II report | 0/15 | Not commenced |
| ISO 27001 certification | 0/15 | Gap assessment only |
| Penetration test report | 0/10 | Never performed |
| Privacy Impact Assessment | 3/10 | Exists but unsigned |
| Vendor risk questionnaire readiness | 5/10 | Can answer most questions; lacks certifications |
| Insurance (PI, cyber) | 0/10 | Not documented |
| SLA commitments | 5/10 | No formal SLA document |
| Data Processing Agreement | 5/10 | Privacy policy exists; no DPA template |
| Uptime history | 5/10 | No production track record |
| Compliance certifications | 5/10 | Internal assessments only |
| Disaster recovery capability | 5/5 | AWS architecture designed but untested |
| Financial stability | 5/5 | Pre-revenue; CSF raise planned |

**Enterprise customers will require:** SOC 2 Type II (minimum), formal DPA, penetration test report, and $10M+ cyber insurance before procurement.

### 4.3 Legal Defensibility

**Score: 55/100**

| Aspect | Score | Justification |
|---|---|---|
| Terms of Use completeness | 7/15 | Exists with proper disclaimers but has placeholder fields |
| Calculation accuracy evidence | 12/15 | 2,213 tests; deterministic; ATO coefficients verified internally |
| Audit trail integrity | 10/15 | Hash-chained, immutable at app layer; no DB-level enforcement |
| Evidence pack admissibility | 8/15 | Ed25519 signed but no RFC 3161 timestamp; no independent verifier |
| Regulatory positioning | 8/15 | Positioned as tool; no formal legal opinion confirming status |
| Insurance coverage | 0/10 | No PI or cyber insurance documented |
| Data breach preparedness | 5/10 | Model exists; no formal procedure |
| Contract liability limitation | 5/5 | ToU includes limitation clause |

**Key exposure:** Without formal legal opinions on AFSL, TASA, and Banking Act status, the platform has **unlimited personal financial exposure** for the operator if a regulator determines licensing was required.

### 4.4 Audit Inspection Readiness

**Score: 68/100**

| Aspect | Score | Justification |
|---|---|---|
| Record availability | 12/15 | All records accessible via API; 7-year retention |
| Audit trail completeness | 10/15 | Hash-chained AuditLog covering major operations; some gaps in minor operations |
| Evidence pack generation | 12/15 | Ed25519 signed with SHA-256 checksums; period snapshots |
| Data integrity verification | 8/10 | Chain verification endpoint; rootHash on snapshots |
| Access control documentation | 6/10 | RBAC documented; no formal access review log |
| Change management trail | 6/10 | Git history + CI; no formal change advisory board |
| Regulator portal | 8/10 | Read-only access via time-limited RegulatorToken; well-designed |
| Calculation reproducibility | 6/10 | Deterministic calculators; but no formal calculation audit trail linking input → output → BAS field |

---

## PHASE 5 — RISK REGISTER

| # | Risk | Law Breached | Likelihood | Impact | Severity | Mitigation |
|---|---|---|---|---|---|---|
| R-01 | **Operating without AFSL** — AI/advisory features may constitute financial product advice | Corporations Act s911A | Medium | Critical (criminal offence, 5 years) | **CRITICAL** | Obtain formal legal opinion; modify features if required |
| R-02 | **AML/CTF non-compliance** — Payment routing without transaction monitoring or KYC | AML/CTF Act 2006 s81 | Medium | Critical ($22.2M penalty per contravention) | **CRITICAL** | Conduct AML/CTF risk assessment; implement if designated service |
| R-03 | **Banking Act breach** — Trust account management may constitute banking business | Banking Act 1959 s8 | Low-Medium | Critical (criminal offence) | **HIGH** | Obtain legal opinion; partner with ADI if required |
| R-04 | **Unregistered tax agent services** — BAS preparation could be construed as BAS agent service | TASA s50-5 | Low | High ($52,500 fine, 2 years) | **HIGH** | Obtain TPB legal opinion; strengthen disclaimers |
| R-05 | **Privacy breach — TFN mishandling** — No documented TFN handling policy | Privacy (TFN) Rule 2015 | Medium | High (OAIC investigation, $50M penalty) | **HIGH** | Document TFN handling policy; verify no storage |
| R-06 | **Cross-border disclosure without consent** — AI data sent to US without APP 8 compliance | Privacy Act APP 8 | High | High (OAIC determination) | **HIGH** | Implement anonymization and/or explicit consent |
| R-07 | **Misleading conduct** — "ATO-certified" claims without certification | ACL s18 | High | Medium (ACCC action, injunction) | **HIGH** | Remove unsubstantiated claims from all materials |
| R-08 | **Notifiable data breach failure** — No formal NDB procedure | Privacy Act Part IIIC | Medium | High ($50M penalty) | **HIGH** | Implement formal breach response plan |
| R-09 | **Security vulnerability exploitation** — No independent penetration test | DSP OSF, ISO 27001 | Medium | High (data breach, regulatory action) | **HIGH** | Engage CREST-accredited pen test firm |
| R-10 | **Incorrect tax calculation** — ATO conformance not independently verified | TAA Div 284-286 | Low | High (client shortfall penalties, 75%) | **MEDIUM** | Verify against ATO conformance test packs |
| R-11 | **Key compromise** — Encryption keys in environment variables, no KMS | ISO 27001 A.10.1.2 | Medium | High (all credentials exposed) | **HIGH** | Migrate to AWS KMS with envelope encryption |
| R-12 | **Service unavailability** — Single operator, no BCP, no failover | DSP OSF D10 | Medium | High (client compliance deadlines missed) | **HIGH** | Implement BCP with RTO < 4h, RPO < 1h |
| R-13 | **Audit trail tampering** — No DB-level immutability | Evidence Act 1995 | Low | High (evidence inadmissible) | **MEDIUM** | Implement PostgreSQL triggers + RLS |
| R-14 | **Supplier compromise** — 0/8 critical suppliers security-assessed | ISO 27001 A.15 | Medium | Medium (supply chain attack) | **MEDIUM** | Complete supplier security assessments |
| R-15 | **Incomplete obligation tracking** — Only PAYGW/GST tracked; FBT/Super/PAYGI missed | TAA s262A, SGA 1992 | Medium | Medium (missed client deadlines) | **MEDIUM** | Extend ObligationType enum to all 9 tax types |
| R-16 | **SBR2 non-compliance** — Cannot electronically lodge BAS | ATO DSP requirements | High | Medium (limited platform utility) | **MEDIUM** | Implement SBR2 XML export |
| R-17 | **Cyber incident non-reporting** — New Cyber Security Act 2024 obligations unmapped | Cyber Security Act 2024 | Medium | Medium (civil penalties) | **MEDIUM** | Map Act obligations to IR procedures |
| R-18 | **Backup compromise** — Audit logs can be rolled back via DB restore | TAA s262A record integrity | Low | Medium (record integrity loss) | **LOW** | Enable S3 Object Lock for backups; separate audit store |
| R-19 | **Session hijacking** — JWT not bound to device/IP | Privacy Act APP 11 | Low | Medium (account compromise) | **LOW** | Implement token binding |
| R-20 | **MFA brute force** — No rate limiting on TOTP attempts | DSP OSF D6 | Low | Low (account compromise) | **LOW** | Add rate limiting on MFA verification endpoint |

---

## PHASE 6 — PRIORITISED ROADMAP

### Phase 0 — Legal Foundations (Weeks 1-4) — BLOCKING

| # | Fix | Reason | Effort | Legal Urgency | Blocking? |
|---|---|---|---|---|---|
| 1 | Obtain AFSL legal opinion | Criminal offence risk (s911A Corporations Act) | 2 weeks (external) | **IMMEDIATE** | YES — blocks all advisory features |
| 2 | Obtain AML/CTF risk assessment | $22.2M penalty per contravention | 2 weeks (external) | **IMMEDIATE** | YES — blocks payment features |
| 3 | Obtain Banking Act opinion | Criminal offence risk (s8) | 2 weeks (external) | **IMMEDIATE** | YES — blocks trust account features |
| 4 | Obtain TASA/TPB opinion | $52,500 fine + 2 years imprisonment | 1 week (external) | **IMMEDIATE** | YES — blocks BAS features |

### Phase 1 — Critical Compliance (Weeks 2-6)

| # | Fix | Reason | Effort | Legal Urgency | Blocking? |
|---|---|---|---|---|---|
| 5 | Document TFN handling policy | Privacy (TFN) Rule 2015 breach risk | 2 days | HIGH | No |
| 6 | Implement cross-border disclosure consent | Privacy Act APP 8 breach | 1 week | HIGH | No |
| 7 | Remove "ATO-certified" claims | ACL s18 misleading conduct | 1 day | HIGH | No |
| 8 | Complete PIA sign-off | Privacy Act compliance evidence | 1 week | HIGH | No |
| 9 | Implement breach notification procedure | Privacy Act Part IIIC, $50M penalty | 2 weeks | HIGH | No |
| 10 | Complete Terms of Use (placeholders) | Unlimited personal liability without ToU | 1 day | HIGH | No |
| 11 | Map Cyber Security Act 2024 obligations | New legislation compliance | 1 week | HIGH | No |

### Phase 2 — Security Hardening (Weeks 4-10)

| # | Fix | Reason | Effort | Legal Urgency | Blocking? |
|---|---|---|---|---|---|
| 12 | Engage penetration test firm | DSP OSF requirement; ISO 27001 | 3 weeks | HIGH | Blocks DSP registration |
| 13 | Migrate to AWS KMS | Key compromise = total system compromise | 3 weeks | HIGH | No |
| 14 | Implement BCP with RTO/RPO | DSP OSF D10 dealbreaker | 3 weeks | HIGH | Blocks DSP registration |
| 15 | Implement PostgreSQL triggers for immutability | Evidence admissibility, audit integrity | 1 week | MEDIUM | No |
| 16 | Implement PostgreSQL RLS for tenant isolation | Defense-in-depth; DSP OSF requirement | 1 week | MEDIUM | No |
| 17 | Implement token binding + inactivity timeout | Session security, APP 11 | 1 week | MEDIUM | No |
| 18 | Add MFA rate limiting | Brute force prevention | 2 days | MEDIUM | No |
| 19 | Distribute account lockout to Redis | Multi-instance requirement | 2 days | MEDIUM | No |

### Phase 3 — Operational Maturity (Weeks 8-16)

| # | Fix | Reason | Effort | Legal Urgency | Blocking? |
|---|---|---|---|---|---|
| 20 | Complete DSP OSF remediation (all 12 domains) | ATO registration requirement | 4 weeks | HIGH | Blocks DSP registration |
| 21 | Extend ObligationType to all 9 tax types | Incomplete compliance tracking | 3 days | MEDIUM | No |
| 22 | Verify calculations against ATO conformance test packs | Tax calculation accuracy assurance | 2 weeks | MEDIUM | No |
| 23 | Complete supplier security assessments (8 suppliers) | ISO 27001 A.15 | 4 weeks | MEDIUM | No |
| 24 | Implement data export endpoint (APP 12) | Privacy Act access requests | 1 week | MEDIUM | No |
| 25 | Implement backup immutability (S3 Object Lock) | Record integrity | 1 week | MEDIUM | No |
| 26 | Add Medicare Levy to plugin manifest | Completeness | 15 minutes | LOW | No |

### Phase 4 — Certification & Growth (Weeks 16-40)

| # | Fix | Reason | Effort | Legal Urgency | Blocking? |
|---|---|---|---|---|---|
| 27 | Apply for ATO DSP registration | Core platform credential | 3-6 months elapsed | HIGH | Blocks SBR2 integration |
| 28 | Implement SBR2 XML export | ATO electronic lodgment | 3-6 months | MEDIUM | Blocks electronic BAS lodgment |
| 29 | Begin ISO 27001 / SOC 2 Type II certification | Enterprise customer requirement | 6-12 months + $30-60K | MEDIUM | Blocks enterprise sales |
| 30 | Implement STP Phase 2 submission | ATO mandate for employers | 3-4 months | MEDIUM (deadline: July 2026) | No |
| 31 | Implement RFC 3161 timestamp authority | Evidence pack independent verification | 2 weeks | LOW | No |
| 32 | Obtain PI and cyber insurance | Legal defensibility | 2 weeks (procurement) | MEDIUM | Blocks enterprise sales |

---

## PHASE 7 — EXECUTIVE SUMMARY

### Current Compliance Maturity Level

**LEVEL 2 of 5 — "Developing"**

| Level | Description | Status |
|---|---|---|
| Level 1 — Initial | Ad-hoc security; no governance | PASSED |
| **Level 2 — Developing** | **Controls implemented in code; policies drafted; no external validation** | **CURRENT** |
| Level 3 — Defined | ISMS established; independent audit completed; policies signed and operational | TARGET (6 months) |
| Level 4 — Managed | Certified (ISO/SOC2); DSP registered; continuous monitoring | TARGET (12 months) |
| Level 5 — Optimising | Multi-certification; proactive threat intelligence; regulatory leadership | ASPIRATION |

The platform has strong **technical foundations** (deterministic calculators, immutable ledger, hash-chained audit, Ed25519 evidence, tenant isolation, RBAC). However, it lacks the **governance, legal, and operational** maturity required for production deployment of a compliance-grade financial platform.

### Highest Legal Exposure

**1. Operating without AFSL (if determination required)** — Criminal offence, up to 5 years imprisonment, unlimited financial penalties. This is an existential risk that must be resolved via legal opinion before any commercial activity.

**2. AML/CTF non-compliance** — If payment routing constitutes a "designated service," operating without an AML programme exposes the operator to $22.2M civil penalty per contravention. AUSTRAC enforcement is aggressive and increasing.

**3. Privacy Act breach** — The Notifiable Data Breaches scheme carries penalties up to $50M. Without a formal breach response plan and PIA sign-off, the platform is non-compliant with Part IIIC.

### Time to Full Compliance

| Milestone | Timeline | Cost Estimate |
|---|---|---|
| Legal opinions (AFSL, AML, Banking, TASA) | Weeks 1-4 | $20-40K |
| Critical compliance fixes (TFN, APP 8, NDB, ToU) | Weeks 2-6 | Internal |
| Penetration test | Weeks 4-8 | $15-30K |
| Security hardening (KMS, BCP, DB triggers) | Weeks 4-10 | Internal + AWS costs |
| DSP OSF full compliance | Weeks 8-16 | Internal |
| DSP registration application | Week 16 | ATO process (3-6 months) |
| ISO 27001 or SOC 2 Type II certification | Months 6-12 | $30-60K |
| SBR2 + STP implementation | Months 4-10 | Internal |
| **Full regulatory compliance** | **~12 months** | **$65-130K external + internal engineering** |

### Whether Platform Is Safe to Launch

**NO — Not in current state.**

The platform must not accept real customer data or process real financial transactions until:

1. **Legal opinions obtained** on AFSL, AML/CTF, Banking Act, and TASA status (Phase 0)
2. **TFN handling policy documented** and verified (Phase 1)
3. **Cross-border disclosure consent implemented** for AI features (Phase 1)
4. **"ATO-certified" claims removed** from all materials (Phase 1)
5. **Breach notification procedure documented** (Phase 1)
6. **Terms of Use completed** with all placeholder fields filled (Phase 1)

After Phase 0 and Phase 1 completion (~6 weeks), the platform could cautiously enter **limited beta** with:
- Explicit beta disclaimers
- Written customer acknowledgement of pre-certification status
- Professional indemnity insurance in place
- No advisory features enabled (AI chatbot, forecasting disabled until AFSL opinion received)

After Phase 2 completion (~10 weeks), the platform could enter **controlled production** with:
- Penetration test completed and Critical/High findings remediated
- BCP documented and tested
- KMS implemented
- Database-level immutability enforced

After Phase 4 completion (~12 months), the platform achieves **full compliance** suitable for:
- Enterprise customer procurement
- ATO DSP-registered electronic lodgment
- ISO 27001 / SOC 2 certified operations
- Regulator inspection readiness

### Board-Level Summary

> ClearCompliance APGMS v1.36.0 is a technically sophisticated Australian tax compliance platform with strong architectural foundations: deterministic tax calculators verified against ATO-published coefficients, immutable hash-chained audit trails, Ed25519-signed evidence packs, multi-tenant isolation, and comprehensive RBAC. With 2,213 passing tests and 9 federal tax types implemented, the engineering quality is high.
>
> However, the platform has **zero external validations** — no independent security audit, no ATO DSP registration, no ISO/SOC certification, and critically, no legal opinions confirming its regulatory status under AFSL, AML/CTF, Banking Act, or Tax Agent Services Act. The highest-severity risks are **criminal offences** (operating without AFSL, providing unregistered tax agent services) and **massive civil penalties** (AML/CTF: $22.2M per contravention; Privacy Act: $50M).
>
> The recommended path is a 12-month compliance programme: legal foundations first (4 weeks, $20-40K), then security hardening and certification (6-12 months, $45-90K additional). Until legal opinions are obtained and critical compliance gaps closed (~6 weeks), the platform should not process real customer financial data.

---

**Document Classification:** Internal compliance audit — not legal advice
**Prepared:** 24 February 2026
**Platform Version:** v1.36.0
**Laws Identified:** 42+
**Gaps Identified:** 32
**Critical/P0 Risks:** 4
**Estimated Time to Full Compliance:** ~12 months
**Estimated External Cost:** $65-130K
