# Privacy Impact Assessment -- External Review Engagement Brief

> **Classification:** Confidential

**Document ID:** PIA-EB-001
**Version:** 1.0
**Date:** 28 February 2026
**Prepared by:** ClearCompliance Pty Ltd
**Status:** Ready for Distribution to Reviewer

---

## 1. Purpose

ClearCompliance has completed a comprehensive Privacy Impact Assessment (PIA-001) and APP compliance checklist for the APGMS platform. The technical controls underpinning the PIA have been implemented and verified by the engineering team. However, the PIA requires external review and sign-off by a qualified Australian privacy lawyer before it can be treated as a finalised compliance artefact.

This brief seeks engagement of an external privacy law specialist to:

1. Review the existing PIA against the Privacy Act 1988 (Cth) and Australian Privacy Principles (APPs 1-13)
2. Validate the APP compliance mapping and identify any gaps
3. Provide a signed review letter confirming the adequacy of the PIA
4. Recommend any amendments or additional controls required

---

## 2. Current Status

### 2.1 Existing Documents

| Document | ID | Location | Status |
|----------|----|----------|--------|
| Privacy Impact Assessment | PIA-001 | `docs/compliance/privacy-impact-assessment.md` | Technical Review Complete -- Awaiting Human Sign-off |
| PIA Signoff Checklist | N/A | `docs/compliance/pia-signoff-checklist.md` | All APPs mapped; signatures pending |
| Privacy Policy | PP-001 | `docs/governance/privacy-policy.md` | Drafted; requires legal review |
| Data Handling Policy | N/A | `docs/compliance/DATA_HANDLING_POLICY.md` | Drafted |
| TFN Handling Policy | TFN-001 | `docs/compliance/TFN_HANDLING_POLICY.md` | Completed |
| Data Retention Policy | DRP-001 | `docs/governance/data-retention-policy.md` | Drafted |
| Breach Notification Procedure | BNP-001 | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` | Completed |
| Data Sovereignty Assessment | N/A | `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` | Completed |
| Sub-Processor List | N/A | `docs/compliance/sub-processor-list.md` | Completed |

### 2.2 Sign-off Status

The PIA signoff checklist requires three signatures:

| Role | Required Signatory | Current Status |
|------|-------------------|----------------|
| Data Protection Officer / Privacy Officer | Founder/CEO (no formal DPO appointed) | Pending -- awaiting external legal review before signing |
| CTO / Technical Lead | Founder (sole developer) | Pending -- awaiting external legal review before signing |
| Legal Counsel | External privacy lawyer | **Not yet engaged** -- this brief seeks to engage this role |

### 2.3 APP Compliance Summary (from PIA Signoff Checklist)

| APP | Principle | Self-Assessment | Notes |
|-----|-----------|----------------|-------|
| 1 | Open and transparent management | Compliant | Privacy policy drafted (PP-001); PIA published |
| 2 | Anonymity and pseudonymity | Compliant | N/A -- tax compliance requires identity verification |
| 3 | Collection of solicited personal information | Compliant | Only data necessary for tax compliance collected |
| 4 | Dealing with unsolicited personal information | Compliant | No unsolicited data collection; all data via user-initiated connectors |
| 5 | Notification of collection | Compliant | Signup form discloses data usage |
| 6 | Use or disclosure | Compliant | Data used only for stated compliance purposes |
| 7 | Direct marketing | Compliant | No direct marketing from collected personal information |
| 8 | Cross-border disclosure | **Partial** | **Primary data in ap-southeast-2; AI features (Claude API) may process data in US** |
| 9 | Government identifiers | Compliant | ABN stored for tax compliance; TFN never stored (in-memory only) |
| 10 | Quality of personal information | Compliant | Input validation (Zod schemas) on all PII fields |
| 11 | Security of personal information | Compliant | AES-256-GCM encryption, TLS, RBAC, tenant isolation |
| 12 | Access to personal information | Compliant | Users can view and export their data |
| 13 | Correction of personal information | Compliant | Users can update profile; ledger corrections via reversal entries |

---

## 3. Scope of External Review

### 3.1 Primary Review Tasks

| Task | Description | Priority |
|------|-------------|----------|
| **PIA adequacy review** | Review PIA-001 against OAIC PIA Guide (2020) methodology to confirm it meets accepted standards for a privacy impact assessment | High |
| **APP 1-13 compliance validation** | Independently assess each APP mapping in the signoff checklist; confirm or challenge the self-assessment ratings | High |
| **Privacy policy review** | Review PP-001 for completeness, accuracy, and compliance with APP 1 transparency requirements | High |
| **Notifiable Data Breach readiness** | Review BNP-001 against Part IIIC of the Privacy Act (NDB Scheme) requirements | Medium |
| **TFN handling compliance** | Review TFN-001 against the Privacy (Tax File Number) Rule 2015 and ATO TFN Guidelines 2011 | Medium |
| **Data retention compliance** | Review DRP-001 against APP 11.2 (destruction/de-identification when no longer needed) and ATO 7-year retention requirements | Medium |
| **Recommendation report** | Provide a written report with findings and recommendations | High |

### 3.2 Key Areas Requiring External Validation

The following areas have been identified in internal reviews as presenting the highest privacy risk or regulatory complexity. The external reviewer should give these particular attention.

#### 3.2.1 APP 8 -- Cross-Border Disclosure (Anthropic AI in USA)

**Issue:** The platform's AI features (compliance chatbot, BAS forecasting, anomaly detection, NL search, smart categorisation) use the Anthropic Claude API. Anthropic, Inc. is a US-based company. When AI features are invoked, user queries and relevant context data (which may include organisation-specific compliance information) are transmitted to Anthropic's API servers.

| Aspect | Current State |
|--------|--------------|
| Data transmitted | User query text; organisation compliance context (tax amounts, period data, ledger summaries) |
| Data NOT transmitted | Passwords, refresh tokens, connector credentials, raw payroll records, TFNs |
| Recipient | Anthropic, Inc. (San Francisco, CA, USA) |
| Contractual protections | Anthropic's API Terms of Service; no custom DPA in place |
| User consent | No explicit consent notice for cross-border AI data transfer currently implemented |
| Fallback | All AI features have rule-based fallback when ANTHROPIC_API_KEY is not configured; no data leaves Australia in fallback mode |

**Questions for reviewer:**
1. Does transmission of compliance context data to Anthropic's US-based API constitute "disclosure" to an "overseas recipient" under APP 8.1?
2. If so, has ClearCompliance taken "reasonable steps" to ensure Anthropic handles the data in accordance with the APPs (APP 8.1)?
3. Is Anthropic's standard API Terms of Service sufficient, or is a bespoke Data Processing Agreement required?
4. Does the availability of a non-AI fallback mode (no cross-border transfer) affect the APP 8 analysis?
5. What form of user consent notice is required before invoking AI features that transmit data cross-border?

#### 3.2.2 TFN Handling

**Issue:** The platform processes Tax File Numbers for PAYGW coefficient lookup. TFNs are handled in-memory only and are never persisted to the database. The TFN Handling Policy (TFN-001) documents this approach.

| Aspect | Current State |
|--------|--------------|
| TFN collection | Received via payroll connector integration (Xero, MYOB, STP) |
| TFN storage | **Never stored** -- in-memory only for coefficient lookup; garbage collected after request |
| TFN transmission | Received from connector; used in-process; not retransmitted or logged |
| TFN in audit logs | Excluded -- audit log middleware strips TFN fields before recording |
| TFN in evidence packs | Excluded -- evidence pack generation excludes TFN data |

**Questions for reviewer:**
1. Does in-memory-only TFN processing comply with the Privacy (Tax File Number) Rule 2015?
2. Is the current approach (receive from connector, use in-process, never persist) adequate, or should additional controls be implemented (e.g., encryption of in-memory values)?
3. Does the TFN Handling Policy (TFN-001) meet the requirements for a "TFN recipients register" under the TFN Rule?

#### 3.2.3 Employee PII via STP

**Issue:** The platform ingests payroll data via STP (Single Touch Payroll) connectors, which may include employee names, gross wages, tax withheld, and super contributions. This is employee PII that ClearCompliance processes on behalf of the employer (the organisation using the platform).

| Aspect | Current State |
|--------|--------------|
| Data collected | Employee names, gross wages, tax withheld, super contributions, pay periods |
| Purpose | Aggregate PAYGW and SG calculations for the employer |
| Access control | Tenant-isolated; only the employing organisation can access their employee data |
| Retention | Period + 7 years (aligned with ATO record-keeping requirements) |
| Individual access | Employees cannot directly access the platform; employer provides access to payroll data |

**Questions for reviewer:**
1. Is ClearCompliance a data processor (acting on behalf of the employer) or a data controller for employee PII ingested via STP?
2. Does ClearCompliance require a Data Processing Agreement with each employer organisation?
3. Are the current access controls and retention periods adequate for employee PII?
4. If an employee makes an access request (APP 12), should ClearCompliance respond directly or redirect to the employer?

#### 3.2.4 PayTo Financial Data

**Issue:** The platform manages PayTo payment mandates and records payment transactions to the ATO. This includes BSB/account numbers, payment amounts, and ATO payment references.

| Aspect | Current State |
|--------|--------------|
| Data collected | Trust account BSB, account number (masked in UI), account name; PayTo mandate details; payment amounts and ATO references |
| Storage | BSB and account numbers stored in PostgreSQL (encrypted at rest via database-level encryption); account numbers masked in API responses and UI |
| Access control | PAYTO_MANAGE (OWNER, ADMIN) and PAYTO_READ (all roles) RBAC permissions |
| Sensitivity | High -- financial account identifiers |

**Questions for reviewer:**
1. Is database-level encryption adequate for BSB/account numbers, or should application-level encryption (AES-256-GCM, as used for connector credentials) be applied?
2. Are the current masking and access control measures sufficient for APP 11 (security)?
3. Is there a notification obligation under APP 5 specific to collection of financial account identifiers?

#### 3.2.5 Data Retention (7-Year Period)

**Issue:** The platform retains financial and compliance data for 7 years, aligned with ATO record-keeping requirements (TAA 1953 s262A). After 7 years, data should be destroyed or de-identified per APP 11.2.

| Aspect | Current State |
|--------|--------------|
| Retention period | Period + 7 years |
| Automated destruction | Not yet implemented -- recommended in PIA-001 Section 6 |
| Soft delete | Implemented for accounts, obligations, alerts, incidents (Prisma middleware) |
| Hard delete | Not implemented for financial data |

**Questions for reviewer:**
1. Does the 7-year retention period align with both ATO requirements and APP 11.2?
2. Is the absence of automated destruction a compliance gap, or is manual destruction on request sufficient?
3. For soft-deleted records, does the continued presence of the record in the database (with `deletedAt` timestamp) satisfy APP 11.2?

---

## 4. Engagement Structure

### 4.1 Standalone Engagement

This PIA review can be engaged as a standalone privacy law engagement.

| Aspect | Detail |
|--------|--------|
| Expertise required | Australian privacy law; Privacy Act 1988; APPs; NDB scheme; TFN Rule 2015; OAIC guidance |
| Firm type | Privacy law specialist or general commercial firm with dedicated privacy practice |
| Duration | 1-2 weeks |
| Budget | $3,000 -- $5,000 |

### 4.2 Combined with Legal Retainer (Recommended)

The PIA review can be combined with the broader legal engagement (ELB-001) for cost efficiency. If the Firm 1 (financial services regulation) engaged for Opinions A1-A3 also has privacy law capability, the PIA review can be added to that retainer.

| Approach | Advantages | Disadvantages |
|----------|-----------|---------------|
| Standalone | Specialist focus; faster turnaround; can engage a privacy-specialist boutique firm | Additional vendor management; no context from other legal opinions |
| Combined with Firm 1 | Cost synergy; firm already understands the platform; single point of contact | Financial services firm may not have deep privacy specialisation |
| Combined with Firm 2 (tax) | Some tax firms have privacy capability; natural fit for TFN handling review | Tax firm may not have financial data privacy depth |

### 4.3 Suggested Firms

**If standalone or combined:**

| Firm | Privacy Practice | Notes |
|------|-----------------|-------|
| Salinger Privacy | Privacy specialist boutique | Australia's leading privacy law boutique; OAIC-experienced; PIA methodology expertise |
| Maddocks | Technology + Privacy | Strong privacy practice; government and enterprise clients; OAIC liaison experience |
| MinterEllison | Cyber & Privacy | Large national firm; dedicated privacy and data protection team; NDB scheme expertise |
| Baker McKenzie | Information Technology + Privacy | International firm with strong Australian privacy practice; cross-border data flow expertise (relevant to APP 8) |
| Hall & Wilcox | Privacy + Technology | Mid-tier; practical approach; financial services and technology client base |

---

## 5. Materials to Provide to Reviewer

| Document | ID | Purpose |
|----------|----|---------|
| Privacy Impact Assessment | PIA-001 | Primary document for review |
| PIA Signoff Checklist | N/A | APP compliance self-assessment for validation |
| Privacy Policy | PP-001 | APP 1 transparency review |
| TFN Handling Policy | TFN-001 | TFN Rule compliance review |
| Data Handling Policy | N/A | Data lifecycle context |
| Data Retention Policy | DRP-001 | APP 11.2 compliance review |
| Breach Notification Procedure | BNP-001 | NDB scheme readiness review |
| Data Sovereignty Assessment | N/A | Cross-border data flow documentation |
| Sub-Processor List | N/A | Third-party data handling context |
| Data Processing Agreement (template) | N/A | `docs/legal/DATA_PROCESSING_AGREEMENT.md` |
| Platform architecture overview | N/A | Data flow and storage context |
| AI feature documentation | N/A | Cross-border AI data transmission context |

---

## 6. Budget

| Component | Estimated Range |
|-----------|----------------|
| PIA review and APP compliance validation | $2,000 -- $3,500 |
| Privacy Policy review | $500 -- $1,000 |
| TFN handling compliance review | $500 -- $750 |
| Signed review letter and recommendations | Included |
| **Total (standalone)** | **$3,000 -- $5,000** |
| **Total (if combined with legal retainer)** | **$2,000 -- $3,500** (reduced due to existing platform familiarity) |

---

## 7. Timeline

| Phase | Duration | Activities |
|-------|----------|-----------|
| **Engagement and briefing** | 2--3 days | Engagement letter signed; materials provided; briefing call |
| **Review** | 1--2 weeks | Reviewer assesses PIA, signoff checklist, privacy policy, and supporting documents against Privacy Act and APPs |
| **Draft findings** | 3--5 days | Reviewer provides draft findings and recommendations |
| **ClearCompliance review** | 2--3 days | Review draft for factual accuracy of platform descriptions |
| **Final report and sign-off** | 3 days | Reviewer issues final report and signed review letter |

**Target completion:** Within 3 weeks of engagement commencement.

---

## 8. Expected Deliverables

### 8.1 Signed PIA Review Letter

A formal letter on firm letterhead confirming:

| Element | Content |
|---------|---------|
| Scope | The documents reviewed and the scope of the assessment |
| Methodology | The legal framework applied (Privacy Act 1988, APPs, TFN Rule 2015, OAIC PIA Guide) |
| Overall finding | Whether the PIA meets accepted standards and adequately addresses the platform's privacy risks |
| APP compliance | Confirmation or qualification of each APP self-assessment rating |
| Qualifications | Any conditions or limitations on the finding |
| Signatory | Named privacy lawyer with admission details |

This letter will be used as the "Legal Counsel" signature on the PIA Signoff Checklist, enabling the DPO/Privacy Officer and CTO to also sign.

### 8.2 Recommendations Report

| Section | Content |
|---------|---------|
| **Findings** | Each finding with: APP reference, severity (Critical / Major / Minor / Advisory), description, recommendation |
| **APP 8 cross-border guidance** | Specific guidance on Anthropic AI cross-border disclosure obligations, including consent notice wording and DPA requirements |
| **TFN handling assessment** | Confirmation or recommendations on TFN in-memory-only processing approach |
| **Gap remediation** | Prioritised list of any changes required to the PIA, privacy policy, or technical controls |
| **Ongoing obligations** | Guidance on PIA review cadence, NDB readiness, and any proactive OAIC notification recommended |

### 8.3 APP Compliance Certification

A statement confirming ClearCompliance's compliance status against each of the 13 APPs, suitable for:
- Inclusion in ClearCompliance's compliance documentation
- Provision to enterprise clients during due diligence
- Provision to investors during fundraising

---

## 9. Related Documents

| Document | ID | Location |
|----------|----|----------|
| External Legal Engagement Brief | ELB-001 | `docs/legal/EXTERNAL_LEGAL_ENGAGEMENT_BRIEF.md` |
| Privacy Impact Assessment | PIA-001 | `docs/compliance/privacy-impact-assessment.md` |
| PIA Signoff Checklist | N/A | `docs/compliance/pia-signoff-checklist.md` |
| Privacy Policy | PP-001 | `docs/governance/privacy-policy.md` |
| TFN Handling Policy | TFN-001 | `docs/compliance/TFN_HANDLING_POLICY.md` |
| Data Handling Policy | N/A | `docs/compliance/DATA_HANDLING_POLICY.md` |
| Data Retention Policy | DRP-001 | `docs/governance/data-retention-policy.md` |
| Breach Notification Procedure | BNP-001 | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| Data Sovereignty Assessment | N/A | `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` |
| Sub-Processor List | N/A | `docs/compliance/sub-processor-list.md` |
| Data Processing Agreement | N/A | `docs/legal/DATA_PROCESSING_AGREEMENT.md` |
| Legislative Compliance Audit | N/A | `docs/compliance/LEGISLATIVE_COMPLIANCE_AUDIT_2026-02-24.md` |
| Persona Cross-Reference Plan (A7) | N/A | `docs/assessments/PERSONA_CROSS_REFERENCE_AND_IMPROVEMENT_PLAN.md` |

---

## 10. Contact

| Role | Contact |
|------|---------|
| Founder / CEO | [To be completed] |
| Preferred communication | Email (initial); video call for briefing |
| Platform demonstration | Available on request |

---

## 11. Confidentiality

This brief and all materials provided to the reviewer are confidential. The PIA, privacy policy, and supporting documents contain details of ClearCompliance's data handling practices and security controls that are not publicly available. The reviewer will be required to sign a mutual NDA before receiving engagement materials.

The signed PIA review letter and APP compliance certification may be shared with third parties (enterprise clients, investors, regulators) at ClearCompliance's discretion, and the reviewer should draft these documents with that intended use in mind.

---

*Privacy Impact Assessment -- External Review Engagement Brief v1.0 -- ClearCompliance Pty Ltd*
*Document ID: PIA-EB-001*
