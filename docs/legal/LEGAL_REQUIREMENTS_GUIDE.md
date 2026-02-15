# ClearCompliance -- Legal Requirements Guide

**Document ID:** LRG-001
**Version:** 1.0
**Classification:** Internal -- Legal Review Required
**Owner:** Legal Counsel / Compliance Lead
**Effective Date:** 2026-02-15
**Next Review:** 2026-08-15

---

## 1. Purpose & Scope

### 1.1 Purpose

This document provides a comprehensive map of the Australian legal and regulatory requirements applicable to ClearCompliance Pty Ltd, cross-referenced against existing documentation within the repository. It serves three functions:

1. **Legal requirements catalogue** -- Identifies every material Australian statute, regulation, and industry framework that governs the development, marketing, operation, and sale of the ClearCompliance platform.
2. **Document traceability** -- Maps each requirement to the existing document(s) that address it, identifying gaps, partial coverage, and placeholders that must be resolved before commercial launch or capital raising.
3. **Placeholder audit** -- Inventories every unresolved `[NEED]`, `[INSERT]`, `TODO`, and similar placeholder across the documentation suite, categorised by urgency.

### 1.2 Scope

This guide covers:

- Tax Agent Services Act 2009 (Cth) ("TASA")
- Corporations Act 2001 (Cth), including Part 6D.3A (Crowd-Sourced Funding)
- Privacy Act 1988 (Cth) and Australian Privacy Principles
- Competition and Consumer Act 2010 (Cth), Schedule 2 (Australian Consumer Law)
- ATO Digital Service Provider (DSP) conditions and Operational Security Framework
- ASIC requirements for crowd-sourced funding offers
- Patents Act 1990 (Cth) (IP protection)
- Taxation Administration Act 1953 (Cth) (record-keeping obligations)

### 1.3 Audience

Directors, legal counsel, the compliance lead, and any securities lawyer engaged for the CSF campaign.

### 1.4 Relationship to Other Documents

| Document | ID | Role |
|----------|-----|------|
| Terms of Use | TOU-001 | Customer-facing limitation of liability and disclaimer |
| Privacy Policy | PP-001 | External privacy notice |
| Privacy Impact Assessment | PIA-001 | Internal APP compliance analysis |
| DSP OSF Mapping Matrix | DSP-001 | ATO DSP self-assessment |
| CSF Offer Document | -- | Corporations Act Part 6D.3A offer document |
| Information Security Policy | ISP-001 | Security governance framework |
| Risk Management Framework | RMF-001 | Risk register and treatment plans |
| Patent Specification | -- | IP protection filing draft |

---

## 2. Tax Agent Services Act 2009 (TASA)

### 2.1 Statutory Framework

The Tax Agent Services Act 2009 (Cth) regulates who may provide "tax agent services" in Australia. The Tax Practitioners Board (TPB) administers registration of tax agents (s50-5) and BAS agents (s50-10).

**Key provisions:**

| Section | Requirement | Relevance |
|---------|-------------|-----------|
| s50-5 | Tax agent registration required to provide tax agent services for a fee | ClearCompliance must not cross the line into providing "tax agent services" |
| s50-10 | BAS agent registration required to provide BAS services for a fee | BAS preparation assistance vs. BAS agent services distinction is critical |
| s90-1 | Prohibition on unregistered entities providing tax agent/BAS agent services | Penalty: up to 250 penalty units ($82,500 for individuals, $412,500 for bodies corporate as at 2025-26) |
| s90-5 | Prohibition on advertising tax agent/BAS agent services without registration | Marketing materials must not imply ClearCompliance is a registered agent |

### 2.2 ClearCompliance's Position

ClearCompliance is a **software tool**, not a tax agent or BAS agent. The platform:

- Performs **calculations** using ATO-published rates and schedules
- Assists with **record keeping** and data organisation
- Prepares BAS data for **review by the business owner or their registered agent**
- Does **not** lodge BAS on behalf of clients (lodgment is via ATO portal, myGov, or registered agent)
- Does **not** provide tax advice, opinions, or recommendations

This positions ClearCompliance as a tool analogous to a calculator or spreadsheet, not as a provider of "tax agent services" under TASA.

### 2.3 Required Disclaimers

The following disclaimers are legally required or strongly advisable:

| Disclaimer | Where Required | Existing Coverage |
|-----------|----------------|-------------------|
| "Not a registered tax agent" | Terms of Use, marketing, in-app | TOU-001 Section 3 (implemented) |
| "Not tax advice" | Terms of Use, marketing, evidence packs | TOU-001 Section 3 (implemented) |
| "Verify calculations independently" | Terms of Use, BAS preparation screens | TOU-001 Section 4.2 (implemented) |
| "Consult a registered agent" | Terms of Use, marketing | TOU-001 Section 4.5 (implemented) |
| "Software does not lodge BAS" | Marketing, FAQ | Birchal FAQ (partially covered) |

### 2.4 Existing Document Coverage

| Document | Sections Addressing TASA | Status |
|----------|--------------------------|--------|
| `docs/legal/TERMS_OF_USE.md` (TOU-001) | Section 3 ("Not Tax Advice"), Section 4 (User Responsibilities) | **Comprehensive** -- well-drafted disclaimers |
| `docs/csf/campaign/BIRCHAL_CAMPAIGN_COPY.md` | FAQ: "What does ClearCompliance do?" | Partial -- does not explicitly disclaim tax agent status |
| `docs/marketing/PRICING_AND_PRODUCT.md` | FAQ: "Is ClearCompliance approved by the ATO?" | Partial -- mentions DSP but not TASA |

### 2.5 Gaps and Risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| Marketing copy could imply ClearCompliance "does your BAS" | High | Review all marketing for TASA-compliant language before publication |
| ATO DSP registration could be mistaken for tax agent registration | Medium | Add explicit disclaimer: "DSP registration is not tax agent registration" |
| ClearLearn courses could be construed as providing tax advice | Medium | Add course disclaimer: "For educational purposes only, not tax advice" |
| BAS lodgment feature could cross into BAS agent territory | High | Ensure lodgment is user-initiated, not automated; disclaim agent status |

---

## 3. Corporations Act 2001

### 3.1 AFSL Considerations

The Corporations Act 2001 (Cth) Chapter 7 regulates financial services and products. ClearCompliance must consider whether any of its features constitute "financial product advice" requiring an Australian Financial Services Licence (AFSL).

**Analysis:**

| Feature | AFSL Risk | Assessment |
|---------|-----------|------------|
| Tax calculations (PAYGW, GST, Super) | Low | Calculations based on published ATO rates are computational, not advisory |
| BAS preparation | Low | Data organisation and calculation, not advice on tax strategy |
| Compliance alerts | Medium | Alerts that recommend actions (e.g., "Pay X by date Y") could approach advice |
| AI compliance chatbot | Medium | Natural language responses about tax obligations could be construed as advice |
| BAS forecasting | Medium | Predictions about future BAS amounts are informational, but context matters |

**Mitigation:** The Terms of Use (TOU-001 Section 3) expressly disclaim financial product advice. All AI-generated responses should include a disclaimer footer.

### 3.2 CSF Requirements (Part 6D.3A)

Part 6D.3A of the Corporations Act governs crowd-sourced funding. Key requirements for ClearCompliance's planned raise:

| Requirement | Statutory Basis | Status |
|-------------|----------------|--------|
| Company must be a proprietary company (unlisted) | s738A | Assumed compliant (Pty Ltd) |
| Maximum raise: $5 million per 12-month period | s738H | Not yet determined -- raise amount TBD |
| Maximum per investor: $10,000 per offer (retail) | s738ZC | Documented in CSF Offer Document |
| CSF offer document required | s738G | DRAFT exists: `docs/csf/CSF_OFFER_DOCUMENT.md` |
| Must use a licensed CSF intermediary | s738C | Birchal identified as target platform |
| 5 business day cooling-off period | s738ZF | Documented in CSF Offer Document Section 7.2 |
| Risk warning in prescribed form | s738ZG | Documented in Birchal Campaign Copy Section 5 |
| Annual reporting to CSF shareholders | s738ZI | Acknowledged in CSF Offer Document Section 7.2 |
| Communications facility | s738ZJ | To be provided by CSF intermediary (Birchal) |

### 3.3 Existing CSF Document Coverage

| Document | Path | Status | Placeholder Count |
|----------|------|--------|-------------------|
| CSF Offer Document | `docs/csf/CSF_OFFER_DOCUMENT.md` | DRAFT | **73 [NEED] placeholders** |
| Birchal Campaign Copy | `docs/csf/campaign/BIRCHAL_CAMPAIGN_COPY.md` | DRAFT | **13 [NEED] placeholders** |
| Corporate Structure | `docs/csf/data-room/CORPORATE_STRUCTURE.md` | TEMPLATE | **18 [NEED] placeholders** |
| Cap Table | `docs/csf/data-room/CAP_TABLE_TEMPLATE.md` | TEMPLATE | **22 [NEED] placeholders** |
| Use of Funds | `docs/csf/data-room/USE_OF_FUNDS_TEMPLATE.md` | TEMPLATE | **32 [NEED] placeholders** |
| Risk Register (Investor) | `docs/csf/data-room/RISK_REGISTER_TEMPLATE.md` | DRAFT | **8 [NEED] placeholders** |
| Governance Summary | `docs/csf/data-room/GOVERNANCE_SUMMARY_TEMPLATE.md` | DRAFT | **14 [NEED] placeholders** |
| Monthly Update Template | `docs/csf/investor-comms/MONTHLY_UPDATE_TEMPLATE.md` | TEMPLATE | **18 [NEED] placeholders** |
| Quarterly Update Template | `docs/csf/investor-comms/QUARTERLY_UPDATE_TEMPLATE.md` | TEMPLATE | **36 [NEED] placeholders** |
| Bad News Update Template | `docs/csf/investor-comms/BAD_NEWS_UPDATE_TEMPLATE.md` | TEMPLATE | **3 [NEED] placeholders** |

---

## 4. Privacy Act 1988

### 4.1 Applicability

ClearCompliance handles personal information (payroll data, employee details, financial records) and is therefore subject to the Privacy Act 1988 (Cth) and the 13 Australian Privacy Principles (APPs) in Schedule 1.

The threshold for APP coverage is annual turnover exceeding $3 million, or handling health information, or providing services to the Commonwealth. ClearCompliance should assume coverage applies due to the nature of the data handled (payroll/tax data) and the intent to operate commercially.

### 4.2 APP Compliance Matrix

| APP | Requirement | Existing Coverage | Document | Status |
|-----|-------------|-------------------|----------|--------|
| APP 1 | Open and transparent management of personal information | Privacy Policy published; collection notice | PP-001 | **Compliant** |
| APP 2 | Anonymity and pseudonymity | Not applicable -- tax compliance requires identified individuals | PP-001 | **N/A** |
| APP 3 | Collection of solicited personal information | Data minimisation documented; only tax-necessary data collected | PP-001 s6.3, PIA-001 s5 | **Compliant** |
| APP 4 | Dealing with unsolicited personal information | Not applicable -- all data is solicited via connectors or user input | -- | **N/A** |
| APP 5 | Notification of collection | Privacy Policy describes collection purposes | PP-001 s3, s4 | **Compliant** |
| APP 6 | Use or disclosure | Purposes documented; no marketing/profiling use | PP-001 s4 | **Compliant** |
| APP 7 | Direct marketing | No direct marketing using personal information | PP-001 s4 | **Compliant** |
| APP 8 | Cross-border disclosure | All data stored in Australian jurisdiction (AWS ap-southeast-2) | PP-001 s5, PIA-001 s5 | **Compliant** |
| APP 9 | Adoption, use, or disclosure of government-related identifiers | TFN and ABN handling requires care; ClearCompliance stores ABN but TFN routing is calculation-only | PP-001 | **Partial** -- TFN handling policy not explicitly documented |
| APP 10 | Quality of personal information | Data imported from source systems; verification is user responsibility | TOU-001 s4.1 | **Compliant** |
| APP 11 | Security of personal information | Comprehensive security controls: encryption, RBAC, tenant isolation | ISP-001, CDS-001 | **Compliant** |
| APP 12 | Access to personal information | Users can access their org data via API; data export process documented | PP-001 s8.1, DRP-001 s7 | **Compliant** |
| APP 13 | Correction of personal information | Correction via reversal entries (ledger immutability preserved) | PP-001 s8.2 | **Compliant** |

### 4.3 Notifiable Data Breaches (NDB) Scheme

Part IIIC of the Privacy Act requires notification to the OAIC and affected individuals when an eligible data breach occurs that is likely to result in serious harm.

| Requirement | Existing Coverage | Document |
|-------------|-------------------|----------|
| Breach assessment process | Documented in IR plan and Privacy Policy | PP-001 s9, IR Runbook |
| OAIC notification process | Documented | PP-001 s9 |
| Individual notification | Documented | PP-001 s9 |
| Communication templates | Regulator notification templates in IR runbook | `docs/governance/incident-response.md` |

**Status:** NDB compliance is documented. No actual breach notifications have been required to date (pre-production).

### 4.4 Cross-Border Data Transfer

| Requirement | Status |
|-------------|--------|
| Data stored in Australia | All data in AWS ap-southeast-2 (Sydney) |
| Sub-processors in Australia | AWS Sydney region; no overseas sub-processors identified |
| AI features (Anthropic API) | Claude API calls may transit overseas servers -- requires assessment |

**Gap:** The AI compliance chatbot and other Claude API features send data to Anthropic's API. If this includes personal information (e.g., queries containing payroll amounts), cross-border disclosure under APP 8 must be assessed. Mitigation: anonymise/strip PII before sending to external APIs.

### 4.5 Existing Document Coverage

| Document | Path | Coverage |
|----------|------|----------|
| Privacy Policy | `docs/governance/privacy-policy.md` | Comprehensive APP mapping |
| Privacy Impact Assessment | `docs/compliance/privacy-impact-assessment.md` | Risk assessment with APP mapping |
| Data Retention & Destruction | `docs/governance/data-retention-policy.md` | Retention schedules per TAA 1953 |
| Customer Data Segregation | `docs/compliance/customer-data-segregation.md` | Multi-tenant isolation architecture |
| Incident Response | `docs/governance/incident-response.md` | Breach detection and notification |

### 4.6 Outstanding Placeholders

- **PP-001 Section 1:** ABN placeholder -- `(ABN [to be inserted])` -- must be completed before publication.

---

## 5. Australian Consumer Law

### 5.1 Applicability

Schedule 2 of the Competition and Consumer Act 2010 (Cth) ("Australian Consumer Law" or "ACL") applies to ClearCompliance as a supplier of software services to Australian consumers and businesses.

### 5.2 Consumer Guarantees

The ACL provides consumer guarantees that cannot be excluded by contract for services supplied to consumers (individuals or small businesses purchasing for personal or domestic use, or up to $100,000).

| Guarantee | Section | Relevance | Existing Coverage |
|-----------|---------|-----------|-------------------|
| Services supplied with due care and skill | s60 | Tax calculations must be performed competently | TOU-001 s7.2 preserves consumer guarantees |
| Services fit for a particular purpose | s61 | Platform must be reasonably fit for tax compliance | TOU-001 s7.2 preserves consumer guarantees |
| Services supplied within a reasonable time | s62 | Platform must be available for BAS lodgment deadlines | Not explicitly addressed |

### 5.3 ACL Compliance in Terms of Use

The Terms of Use (TOU-001 Section 7.2) correctly preserves consumer guarantees:

> "Nothing in these terms excludes, restricts, or modifies any consumer guarantee under the Australian Consumer Law (Schedule 2 of the Competition and Consumer Act 2010) that cannot be excluded, restricted, or modified by agreement."

This is legally required and correctly implemented.

### 5.4 Unfair Contract Terms

From 9 November 2023, unfair contract terms in standard form consumer and small business contracts are void and attract civil penalties (up to $50 million for bodies corporate).

**Risk areas in TOU-001:**

| Clause | Risk | Assessment |
|--------|------|------------|
| s7.1 No liability for incorrect calculations | Medium | May be challenged as unfair if ClearCompliance is at fault; the "to the maximum extent permitted by law" qualifier provides protection |
| s7.3 Liability capped at 12 months' fees | Low | Standard SaaS practice; likely enforceable |
| s8 Broad indemnification | Medium | Indemnification for "your use of the Software" is broad; may need narrowing for consumer contracts |
| s11 Unilateral amendment | Medium | "Continued use = acceptance" is common but potentially unfair; consider requiring affirmative consent for material changes |

### 5.5 Misleading or Deceptive Conduct

Section 18 of the ACL prohibits misleading or deceptive conduct in trade or commerce. Key areas for ClearCompliance:

| Risk Area | Consideration |
|-----------|---------------|
| Marketing claims about accuracy | Must not overstate calculation accuracy; "ATO-certified" language requires verification of what "certified" means |
| Compliance claims | "Regulator-grade evidence packs" must be defensible; packs are cryptographically signed but not ATO-endorsed |
| DSP registration implications | Must not imply current DSP registration if not yet obtained |
| AI feature claims | "Smart categorisation" and "anomaly detection" must be honest about limitations and fallback behaviour |

---

## 6. ATO Digital Service Provider (DSP) Conditions

### 6.1 Registration Requirements

ATO DSP registration is required for any software that directly interacts with ATO systems (STP reporting, BAS lodgment via Standard Business Reporting). Registration involves:

| Requirement | Description | Status |
|-------------|-------------|--------|
| Application to ATO | Formal application with supporting documentation | Not yet submitted |
| Operational Security Framework (OSF) self-assessment | 12-domain security assessment | DSP-001 completed: 7/12 Compliant, 5/12 Partially Compliant |
| Ongoing compliance | Annual OSF reassessment and conformance reporting | Documented in DSP-001 |
| Software integration testing | Testing against ATO test environments | Not yet commenced |
| Conformance statement | Annual attestation of continued compliance | Procedure documented |

### 6.2 OSF Domain Status

From DSP-001 (`docs/compliance/dsp-osf-mapping.md`):

| Domain | Status | Gap |
|--------|--------|-----|
| D1: Governance | Compliant | None |
| D2: Personnel Security | Partially Compliant | PSP not finalised |
| D3: Information Security | Compliant | None |
| D4: Physical Security | Partially Compliant | Cloud shared responsibility statement not formalised |
| D5: Communications Security | Compliant | None |
| D6: Access Control | Compliant | None |
| D7: System Development | Compliant | None |
| D8: Supplier Management | Partially Compliant | VMP not finalised |
| D9: Incident Management | Compliant | None |
| D10: Business Continuity | Partially Compliant | DR/BCP lacks formal RTO/RPO targets |
| D11: Compliance | Partially Compliant | ISO/SOC2 mappings not finalised |
| D12: Privacy | Compliant | None |

### 6.3 Remediation Timeline (from DSP-001)

| Gap | Target Stage | Owner |
|-----|-------------|-------|
| Vendor Management Policy finalisation | Stage 2 | Procurement / Legal |
| DR/BCP with formal RTO/RPO | Stage 2 | Operations Lead |
| ISO 27001 Statement of Applicability | Stage 2 | Compliance Lead |
| SOC 2 TSC Mapping | Stage 2 | Compliance Lead |
| Personnel Security Policy | Stage 3 | HR / Security |
| Physical Security Statement | Stage 3 | Operations Lead |

### 6.4 Existing Document Coverage

| Document | Path | Coverage |
|----------|------|----------|
| DSP OSF Mapping Matrix | `docs/compliance/dsp-osf-mapping.md` | Primary self-assessment artefact |
| Information Security Policy | `docs/governance/information-security-policy.md` | D1, D3 governance |
| Secure SDLC Policy | `docs/governance/secure-sdlc-policy.md` | D7 development security |
| Incident Response Runbook | `docs/governance/incident-response.md` | D9 incident management |
| Privacy Policy | `docs/governance/privacy-policy.md` | D12 privacy |
| DR/BCP | `docs/governance/disaster-recovery-bcp.md` | D10 business continuity |
| Vendor Management Policy | `docs/governance/vendor-management-policy.md` | D8 supplier management |
| Personnel Security Policy | `docs/governance/personnel-security-policy.md` | D2 personnel security |
| Physical Security Statement | `docs/governance/physical-security-statement.md` | D4 physical security |
| Key Rotation Runbook | `docs/runbooks/key-rotation.md` | D3 cryptographic management |

---

## 7. ASIC CSF Requirements

### 7.1 Part 6D.3A Requirements

ASIC administers the crowd-sourced funding regime. The requirements below apply to ClearCompliance's planned CSF raise:

| Requirement | Statutory Basis | Existing Coverage | Status |
|-------------|----------------|-------------------|--------|
| CSF offer document | s738G | `docs/csf/CSF_OFFER_DOCUMENT.md` | DRAFT -- 73 placeholders |
| Risk warning in prescribed form | s738ZG, Reg 6D.3A.06 | Birchal Campaign Copy Section 5 | Compliant text drafted |
| Use of licensed intermediary | s738C | Birchal identified; not yet engaged | **Gap** |
| Communication facility monitoring | s738ZJ | Acknowledged; intermediary provides | Pending intermediary engagement |
| 5 business day cooling-off | s738ZF | Documented in offer document | Compliant text drafted |
| Annual reporting to CSF shareholders | s738ZI | Acknowledged in offer document | Procedure not yet documented |
| $5M cap per 12 months | s738H | Not yet determined | Pending |
| $10,000 per investor (retail) | s738ZC | Documented | Compliant text drafted |
| Company must be unlisted proprietary | s738A | ClearCompliance Pty Ltd | Assumed compliant |
| Directors' liability for offer document | s738K | Not yet addressed | **Gap** -- directors must sign off |
| Audited or reviewed financial statements | s738L | Not yet prepared | **Gap** |
| Ongoing disclosure obligations | s738ZM | Not yet documented | **Gap** |

### 7.2 Data Room Requirements

CSF intermediaries (e.g., Birchal) require a data room with the following documents. Current status:

| Required Document | Existing Document | Status |
|-------------------|-------------------|--------|
| Constitution | Not in repo | **Gap** -- must be obtained from company records |
| Financial statements (audited or reviewed) | Not in repo | **Gap** -- must be prepared by accountant |
| Share register / Cap table | `docs/csf/data-room/CAP_TABLE_TEMPLATE.md` | Template with 22 placeholders |
| Corporate structure diagram | `docs/csf/data-room/CORPORATE_STRUCTURE.md` | Template with 18 placeholders |
| Use of funds schedule | `docs/csf/data-room/USE_OF_FUNDS_TEMPLATE.md` | Template with 32 placeholders |
| Risk register | `docs/csf/data-room/RISK_REGISTER_TEMPLATE.md` | Draft with 8 placeholders |
| Governance summary | `docs/csf/data-room/GOVERNANCE_SUMMARY_TEMPLATE.md` | Draft with 14 placeholders |
| IP register / patent filings | `docs/patent/PATENT_SPECIFICATION.md` | Draft specification (not filed) |
| Investor communication templates | `docs/csf/investor-comms/*.md` | Templates drafted |

---

## 8. Placeholder Audit

### 8.1 Methodology

All files under `docs/` were searched for the following patterns: `[NEED`, `[INSERT`, `[TODO`, `TODO:`, `[to be inserted]`, `[TBD]`, `[TBC]`, and `placeholder` (case-insensitive where contextually relevant). Results are categorised by urgency.

### 8.2 Critical -- Must Be Resolved Before CSF Campaign or Commercial Launch

These placeholders are in documents that must be completed before any capital raise or commercial operation.

| File | Line | Placeholder | Category |
|------|------|-------------|----------|
| `docs/legal/TERMS_OF_USE.md` | 5 | `[INSERT DATE]` -- Effective date | Legal |
| `docs/legal/TERMS_OF_USE.md` | 143 | `[INSERT STATE]` -- Governing law jurisdiction | Legal |
| `docs/legal/TERMS_OF_USE.md` | 147 | `[INSERT CONTACT EMAIL]` -- Contact details | Legal |
| `docs/governance/privacy-policy.md` | 14 | `(ABN [to be inserted])` -- Company ABN | Legal |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 109 | `[NEED: Australian Company Number]` -- ACN | CSF Regulatory |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 110 | `[NEED: Australian Business Number]` -- ABN | CSF Regulatory |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 80-84 | `[NEED: Founder names, team, board]` -- 5 placeholders | CSF Regulatory |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 177-184 | `[NEED: Offer terms]` -- Price, min/max raise, dates -- 8 placeholders | CSF Regulatory |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 254 | `[NEED: Full share rights per constitution]` | CSF Regulatory |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 308-309 | `[NEED: Conflicts of interest, related party transactions]` | CSF Regulatory |
| `docs/csf/data-room/CORPORATE_STRUCTURE.md` | 4-57 | 18 `[NEED]` placeholders (all corporate details) | CSF Regulatory |
| `docs/csf/data-room/CAP_TABLE_TEMPLATE.md` | 4-58 | 22 `[NEED]` placeholders (all shareholding data) | CSF Regulatory |

### 8.3 High -- Must Be Resolved Before Production Deployment or DSP Application

| File | Line | Placeholder | Category |
|------|------|-------------|----------|
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 48-53 | `[NEED: Revenue model, pricing, customers]` -- 6 placeholders | Business |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 57-60 | `[NEED: TAM, SAM, competitive landscape]` -- 4 placeholders | Business |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 72 | `[NEED: ATO DSP registration status/timeline]` | Regulatory |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 190-209 | `[NEED: Use of funds amounts]` -- 28 placeholders | Financial |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 140-165 | `[NEED: Capital structure details]` -- 18 placeholders | Financial |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 233 | `[NEED: Key person risk description]` | Risk |
| `docs/csf/data-room/USE_OF_FUNDS_TEMPLATE.md` | 19-55 | 32 `[NEED]` placeholders (all financial amounts) | Financial |
| `docs/csf/data-room/RISK_REGISTER_TEMPLATE.md` | 36, 53, 55 | 8 `[NEED]` placeholders (key person, dilution, valuation) | Risk |
| `docs/csf/data-room/GOVERNANCE_SUMMARY_TEMPLATE.md` | 15-148 | 14 `[NEED]` placeholders (named individuals, policies) | Governance |
| `docs/csf/campaign/BIRCHAL_CAMPAIGN_COPY.md` | 37-164 | 13 `[NEED]` placeholders (campaign details, team info) | Marketing |

### 8.4 Medium -- Should Be Resolved Before External Audit

| File | Line | Placeholder | Category |
|------|------|-------------|----------|
| `docs/audit/C_NEW_CONTROLS_SPECIFICATION.md` | 75-76 | `TODO: verify ATO 2024-25` -- Medicare Levy thresholds | Technical |
| `docs/audit/C_NEW_CONTROLS_SPECIFICATION.md` | 126 | `TODO: verify current ATO rate` -- GDP uplift factor | Technical |
| `docs/audit/C_NEW_CONTROLS_SPECIFICATION.md` | 223-225 | `TODO: verify ATO 2024-25` -- ETP caps (3 items) | Technical |
| `docs/csf/investor-comms/QUARTERLY_UPDATE_TEMPLATE.md` | 61-96 | 36 `[NEED]` placeholders (financial metrics) | Template |
| `docs/csf/investor-comms/MONTHLY_UPDATE_TEMPLATE.md` | 41-82 | 18 `[NEED]` placeholders (financial metrics) | Template |
| `docs/csf/investor-comms/BAD_NEWS_UPDATE_TEMPLATE.md` | 86, 94 | 3 `[NEED]` placeholders (call link, founder name) | Template |

### 8.5 Low -- Contextual Placeholders (Expected in Templates/Specifications)

| File | Lines | Description | Category |
|------|-------|-------------|----------|
| `docs/audit/B_GAP_TRACEABILITY_MATRIX.md` | 17-21 | `placeholder fixtures` references in test planning | Technical Planning |
| `docs/audit/D_PHASED_DELIVERY_PLAN.md` | 29 | `placeholder` in test count descriptions | Technical Planning |
| `docs/audit/G_TESTING_RELEASE_GATES.md` | 44-46 | `placeholder` routing tests (foreign resident, closely held, industry) | Technical Planning |
| `docs/audit/H_PROGRAM_ASSURANCE_VERDICT.md` | 160-161 | `placeholder` coefficient references rated LOW risk | Technical Planning |
| `docs/audit/prototype-plan.md` | 288, 383 | UI `placeholder` text in code examples | UI Design |
| `docs/QA_TEST_PLAN_AND_ASSESSMENT.md` | 110, 244 | `placeholder` UI elements in test descriptions | Testing |
| `docs/governance/DECISIONS.md` | 39 | "Signature placeholder" -- historical design note | Architecture |
| `docs/CHANGELOG.md` | 21 | "placeholder text" in changelog entry | Historical |
| `docs/PRODUCTION_ROADMAP.md` | 15 | `placeholder` ABN `12345678901` in demo seed | Technical |

### 8.6 Summary

| Urgency | Placeholder Count | Files Affected |
|---------|-------------------|----------------|
| **Critical** | ~54 | 4 files |
| **High** | ~125 | 7 files |
| **Medium** | ~63 | 4 files |
| **Low** | ~14 | 8 files |
| **Total** | **~256** | **23 files** |

---

## 9. Gap Analysis Table

| # | Requirement | Statute / Framework | Existing Document | Status | Action Required |
|---|-------------|---------------------|-------------------|--------|-----------------|
| 1 | Tax agent disclaimer in Terms of Use | TASA s90-1 | `docs/legal/TERMS_OF_USE.md` s3 | **Compliant** | None -- well-drafted |
| 2 | Tax agent disclaimer in marketing | TASA s90-5 | `docs/csf/campaign/BIRCHAL_CAMPAIGN_COPY.md` | **Partial** | Add explicit "not a registered tax/BAS agent" to all marketing materials |
| 3 | TASA disclaimer in ClearLearn courses | TASA s90-1 | None | **Gap** | Add "educational only, not tax advice" disclaimer to ClearLearn course content |
| 4 | AFSL exemption / no financial advice disclaimer | Corporations Act Ch 7 | `docs/legal/TERMS_OF_USE.md` s3 | **Compliant** | None -- expressly disclaimed |
| 5 | CSF Offer Document (Part 6D.3A) | Corporations Act s738G | `docs/csf/CSF_OFFER_DOCUMENT.md` | **Gap** | Complete 73 placeholders; engage securities lawyer for review |
| 6 | CSF risk warning (prescribed form) | Corporations Act s738ZG | `docs/csf/campaign/BIRCHAL_CAMPAIGN_COPY.md` s5 | **Compliant** | Prescribed warning text is correctly drafted |
| 7 | CSF cooling-off disclosure | Corporations Act s738ZF | `docs/csf/CSF_OFFER_DOCUMENT.md` s7.2 | **Compliant** | Text is correct |
| 8 | CSF intermediary engagement | Corporations Act s738C | None | **Gap** | Engage licensed CSF intermediary (Birchal) and execute agreement |
| 9 | Financial statements for CSF | Corporations Act s738L | None | **Gap** | Prepare audited or reviewed financial statements |
| 10 | Directors' sign-off on offer document | Corporations Act s738K | None | **Gap** | Obtain formal director sign-off |
| 11 | Company constitution | Corporations Act | None in repo | **Gap** | Obtain copy of constitution; review for CSF compatibility |
| 12 | Privacy Policy -- APP 1-13 compliance | Privacy Act 1988 | `docs/governance/privacy-policy.md` | **Compliant** | ABN placeholder must be completed |
| 13 | Privacy Impact Assessment | Privacy Act 1988 | `docs/compliance/privacy-impact-assessment.md` | **Compliant** | Sign-off pending (4 reviewers) |
| 14 | Notifiable Data Breach procedures | Privacy Act 1988 Part IIIC | `docs/governance/privacy-policy.md` s9; IR Runbook | **Compliant** | None |
| 15 | Cross-border disclosure (AI API calls) | Privacy Act 1988 APP 8 | `docs/governance/privacy-policy.md` s5 | **Partial** | Assess whether Claude API calls disclose personal information cross-border; document mitigation |
| 16 | TFN handling policy | Privacy Act 1988 s8WB; Tax File Number Guidelines 2011 | None | **Gap** | Document TFN handling procedures (collection, use, storage, destruction, security) |
| 17 | Consumer guarantee preservation | ACL s60-62 | `docs/legal/TERMS_OF_USE.md` s7.2 | **Compliant** | None -- correctly preserved |
| 18 | Unfair contract terms review | ACL Part 2-3 | `docs/legal/TERMS_OF_USE.md` | **Partial** | Legal review of indemnification (s8) and unilateral amendment (s11) clauses |
| 19 | No misleading or deceptive conduct | ACL s18 | Marketing docs | **Partial** | Review all marketing claims (especially "ATO-certified", "regulator-grade") before publication |
| 20 | ATO DSP registration application | ATO DSP conditions | None submitted | **Gap** | Prepare and submit DSP application |
| 21 | DSP OSF self-assessment (12 domains) | ATO DSP OSF | `docs/compliance/dsp-osf-mapping.md` | **Partial** | Resolve 5 Partially Compliant domains |
| 22 | DSP software integration testing | ATO DSP conditions | None | **Gap** | Complete SBR/STP integration testing with ATO test environments |
| 23 | ISO 27001 Statement of Applicability | ISO/IEC 27001:2022 | `docs/compliance/iso27001-soa.md` | **Compliant** | 76% fully implemented, 92% including partial; sign-off pending |
| 24 | SOC 2 Type II criteria mapping | AICPA SOC 2 | `docs/compliance/soc2-tsc-mapping.md` | **Compliant** | 96% coverage; sign-off pending |
| 25 | ASD Essential Eight -- MFA | ASD E8 | `docs/assurance/certification-status.md` | **Gap** | MFA not implemented; planned for v1.12.0 |
| 26 | Patent filing | Patents Act 1990 | `docs/patent/PATENT_SPECIFICATION.md` | **Gap** | Specification drafted; not filed; requires attorney review |
| 27 | Terms of Use -- complete placeholders | Multiple | `docs/legal/TERMS_OF_USE.md` | **Partial** | 3 [INSERT] placeholders must be completed |
| 28 | Data retention compliance | TAA 1953 s262A | `docs/governance/data-retention-policy.md` | **Compliant** | 7-year retention documented |
| 29 | Record-keeping obligations disclosure | TAA 1953 s262A | `docs/legal/TERMS_OF_USE.md` s4.6 | **Compliant** | Users informed of their own obligations |
| 30 | Annual reporting to CSF shareholders | Corporations Act s738ZI | `docs/csf/CSF_OFFER_DOCUMENT.md` s7.2 | **Partial** | Acknowledged but procedure not documented |
| 31 | Ongoing CSF disclosure obligations | Corporations Act s738ZM | None | **Gap** | Document ongoing disclosure requirements and processes |
| 32 | Governance documents -- sign-off | All frameworks | All governance docs | **Partial** | All governance documents (ISP, RMF, PP, SDLC, DRP, VMP, AUP, PTP) have "Pending" sign-off |
| 33 | External penetration test | DSP OSF D7, ISO 27001 A.5.35 | `docs/governance/penetration-testing-process.md` | **Gap** | No external pen test conducted; target Q2 2026 |
| 34 | Vendor formal assessment | DSP OSF D8, ISO 27001 A.5.19 | `docs/governance/vendor-management-policy.md` | **Partial** | Policy documented; no formal vendor assessments completed |
| 35 | BAS lodgment TASA boundary | TASA s50-10 | None | **Gap** | Document legal analysis of whether BAS lodgment feature crosses into BAS agent territory |

---

## 10. Priority Action Items

### 10.1 Immediate (Before Any Commercial Activity)

1. **Complete Terms of Use placeholders** -- Insert effective date, governing law state, and contact email in `docs/legal/TERMS_OF_USE.md`
2. **Complete Privacy Policy ABN** -- Insert company ABN in `docs/governance/privacy-policy.md`
3. **Engage legal counsel** for review of Terms of Use, Privacy Policy, and TASA position
4. **Document TFN handling policy** -- Required under Privacy Act 1988 s8WB and TFN Guidelines 2011
5. **TASA legal opinion** -- Obtain written legal opinion confirming ClearCompliance is a "tool" and does not provide tax agent/BAS agent services under TASA

### 10.2 Before CSF Campaign

6. **Complete all CSF Offer Document placeholders** (73 items) -- requires company records (ACN, ABN, share register, constitution, financials)
7. **Engage CSF intermediary** (Birchal) and execute intermediary agreement
8. **Prepare financial statements** -- audited or reviewed, as required by Corporations Act s738L
9. **Obtain directors' sign-off** on CSF Offer Document
10. **Engage securities lawyer** for review of offer document, risk disclosures, and advertising materials
11. **Complete data room documents** -- Corporate Structure, Cap Table, Use of Funds, Risk Register, Governance Summary
12. **Review all marketing copy** for TASA, ACL, and Corporations Act compliance

### 10.3 Before Production Deployment

13. **Submit ATO DSP registration application** with DSP-001 self-assessment
14. **Resolve 5 Partially Compliant DSP OSF domains** per remediation timeline
15. **Conduct external penetration test** (CREST-certified provider)
16. **Implement MFA** (ASD Essential Eight gap)
17. **Assess cross-border disclosure** for AI API features under APP 8
18. **Complete governance document sign-offs** (all documents currently show "Pending")
19. **Document BAS lodgment legal boundary** analysis under TASA

### 10.4 Ongoing

20. **Annual DSP OSF re-assessment**
21. **6-monthly governance document reviews** per ISP-001 review schedule
22. **Annual penetration testing** per PTP-001
23. **Quarterly risk register review** per RMF-001
24. **Tax table updates** when ATO publishes new rates (annually, typically July)
25. **Patent filing** -- provisional application to secure priority date, then attorney engagement

---

## 11. Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-15 | Compliance Lead | Initial legal requirements guide |

---

*This document is an internal working document. It is not legal advice. All legal conclusions herein must be reviewed and confirmed by qualified Australian legal practitioners (solicitor for general matters, securities lawyer for CSF, patent attorney for IP) before reliance.*

*Legal Requirements Guide v1.0 -- ClearCompliance Pty Ltd*
*Document ID: LRG-001*
