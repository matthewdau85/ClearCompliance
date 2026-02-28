# Data Sovereignty Assessment

> **Classification:** Internal — Privacy Review Required
> **Last verified:** 25 February 2026 | **Codebase:** v1.43.0 | **Status:** Content verified

**Document ID:** DSA-001
**Version:** 2.0
**Owner:** Privacy Officer / CTO
**Assessment Date:** 25 February 2026 (revised from 24 February 2026 draft)
**Next Review:** 25 August 2026

---

## 1. Purpose

This document assesses ClearCompliance Pty Ltd's data sovereignty posture — ensuring that all personal information and sensitive business data is stored, processed, and transmitted in compliance with Australian data residency requirements under the Privacy Act 1988 (Cth), Australian Privacy Principle 8 (APP 8), and the ATO Digital Service Provider Operational Security Framework (DSP OSF).

**Key questions:**
1. Where is ClearCompliance data stored and processed?
2. Does any personal information leave Australian jurisdiction?
3. Are cross-border disclosures compliant with APP 8?

---

## 2. Regulatory Framework

### 2.1 Privacy Act 1988 — APP 8: Cross-border Disclosure

APP 8 provides that before an APP entity discloses personal information about an individual to a person who is not in Australia, the entity must take reasonable steps to ensure the overseas recipient does not breach the APPs in relation to the information.

**Key exceptions (APP 8.2):**
- (a) The entity reasonably believes the recipient is subject to a law or binding scheme substantially similar to the APPs, and there are mechanisms to enforce compliance
- (b) The individual consents after being expressly informed that APP 8.1 will not apply
- (c) The disclosure is required or authorised by Australian law
- (d) The entity has taken reasonable steps in the circumstances

### 2.2 ATO DSP Operational Security Framework

The ATO DSP OSF Domain 12 (Privacy) requires:
- Data residency in Australia (or documented justification for offshore storage)
- Personal information handling compliant with Privacy Act 1988
- Notification to ATO of any offshore data processing

### 2.3 Tax File Number (TFN) Guidelines 2011

Section 10 of the TFN Guidelines requires that TFNs are stored securely and not disclosed or transmitted overseas. ClearCompliance does not store TFNs — they are used only in-memory during PAYGW coefficient lookup and never persisted.

---

## 3. Data Residency Inventory

### 3.1 Primary Data Store

| Component | Location | Provider | Data Types |
|-----------|----------|----------|------------|
| PostgreSQL database | AWS ap-southeast-2 (Sydney) | Amazon Web Services | All application data: users, organisations, ledger entries, BAS returns, audit logs, payments |
| Application servers (ECS Fargate) | AWS ap-southeast-2 (Sydney) | Amazon Web Services | In-transit processing of all requests |
| Static assets (S3/CloudFront) | AWS ap-southeast-2 (Sydney) origin | Amazon Web Services | Webapp bundle (no personal data) |
| Embedded PostgreSQL (desktop) | User's local machine | PostgreSQL | Full local copy of org data |

**Assessment:** All primary data storage and processing occurs within Australian territory (AWS Sydney region). Desktop app stores data locally on the user's machine.

### 3.2 Third-Party Services

| Service | Provider | Location | Data Transmitted | Personal Information? |
|---------|----------|----------|-----------------|----------------------|
| Anthropic Claude API | Anthropic (US) | US servers | Compliance queries, org context (anonymised) | **Potentially** — see Section 4 |
| GitHub (source code) | Microsoft (US) | US servers | Source code only | **No** — no customer data in repo |
| npm registry | npm Inc (US) | US CDN | Package downloads only | **No** |
| CloudFront CDN | AWS | Global edge locations | Static webapp files only | **No** — no personal data in static assets |
| SendGrid (planned) | Twilio (US) | US servers | Email addresses, notification content | **Potentially** — see Section 4 |
| Sentry (planned) | Sentry (US) | US servers | Error stack traces | **Potentially** — see Section 4 |

### 3.3 Connector Integrations

| Connector | Provider | Data Flow | Data Residency |
|-----------|----------|-----------|----------------|
| Xero | Xero (NZ/AU) | ClearCompliance → Xero API (bidirectional) | AU — Xero stores AU customer data in AU |
| MYOB | MYOB (AU) | Xero → ClearCompliance (inbound) | AU — MYOB is Australian-based |
| QuickBooks | Intuit (US) | QuickBooks → ClearCompliance (inbound) | US — QuickBooks Online data stored in US |
| KeyPay | KeyPay (AU) | KeyPay → ClearCompliance (inbound) | AU — Australian payroll provider |
| Employment Hero | Employment Hero (AU) | EH → ClearCompliance (inbound) | AU — Australian HR platform |
| Big 4 banks | ADIs (AU) | Bank → ClearCompliance (inbound, bank feeds) | AU — All ADIs store data in AU |
| ATO (planned) | ATO (AU) | Bidirectional (STP/SBR) | AU — Government system |

---

## 4. Cross-Border Data Flow Assessment

### 4.1 Anthropic Claude API (HIGH PRIORITY)

| Aspect | Assessment |
|--------|-----------|
| **What data is sent** | User compliance queries, organisation context (ABN, period dates, tax amounts), chatbot conversation history |
| **Personal information included?** | Potentially — queries may reference employee names, salary amounts, or other personal details in natural language |
| **Where processed** | Anthropic servers in the United States |
| **APP 8 compliance** | Cross-border disclosure occurs when personal information is sent to Anthropic |

**Current controls:**
1. Org context sent to Claude is limited to aggregate data (total wages, tax amounts) — not individual employee records
2. AI features gracefully degrade without API key — no cross-border transfer if key not configured
3. User initiates all AI interactions (no automatic data sending)

**Required mitigations:**
- [x] Implement PII stripping before sending data to Claude API (strip employee names, TFNs, individual salary details)
- [x] Add consent notice: "AI features may process data outside Australia. By using this feature, you consent to cross-border processing as described in our Privacy Policy."
- [ ] [INPUT REQUIRED] Review Anthropic's Data Processing Agreement for APP 8 compliance
- [ ] [INPUT REQUIRED] Consider Anthropic's data retention and deletion policies
- [ ] [INPUT REQUIRED] Update Privacy Policy to disclose AI cross-border processing

### 4.2 QuickBooks Online

| Aspect | Assessment |
|--------|-----------|
| **What data is sent** | API requests to retrieve financial data; journal entries pushed back |
| **Personal information included?** | Potentially — payroll data includes employee names and salary details |
| **Where processed** | Intuit servers (US) |
| **APP 8 compliance** | Data originates with QuickBooks (user already consents to Intuit's terms); ClearCompliance retrieves it. Pushing journal entries back is disclosure to an entity the user has already authorised. |

**Assessment:** Low risk — the user has an existing relationship with QuickBooks and has consented to Intuit's data handling. ClearCompliance acts as an authorised integration, not as the entity disclosing data overseas.

### 4.3 Planned Services (SendGrid, Sentry)

These services are planned but not yet implemented:

| Service | Risk | Mitigation |
|---------|------|------------|
| SendGrid (email) | Medium — email addresses and notification content sent to US | Use AWS SES (Sydney region) instead, or implement SendGrid with AU region if available |
| Sentry (error tracking) | Low — stack traces may contain query parameters with IDs | Strip PII from error reports; use Sentry's data scrubbing features |

**Recommendation:** Prefer Australian-hosted or Australian-region alternatives where available.

---

## 5. Data Sovereignty Controls

### 5.1 Infrastructure Controls

| Control | Implementation | Status |
|---------|---------------|--------|
| AWS region restriction | All infrastructure deployed to ap-southeast-2 only | Implemented (Terraform) |
| S3 bucket region lock | S3 buckets created in ap-southeast-2 with no cross-region replication | Implemented |
| RDS region lock | PostgreSQL RDS in ap-southeast-2 with no cross-region replicas | Implemented |
| ECS region lock | Fargate tasks in ap-southeast-2 only | Implemented |
| VPC configuration | VPC in ap-southeast-2 with no VPC peering to other regions | Implemented |

### 5.2 Application Controls

| Control | Implementation | Status |
|---------|---------------|--------|
| TFN non-persistence | TFNs used in-memory only for PAYGW lookup; never stored in database | Implemented |
| AI PII stripping | Org context sent to Claude limited to aggregates; no individual employee data | Implemented |
| Connector data validation | All connector data normalised and validated before storage | Implemented |
| Audit trail | All data access logged with user ID, timestamp, and action | Implemented |

### 5.3 Organisational Controls

| Control | Implementation | Status |
|---------|---------------|--------|
| Data residency clause in DPA | DPA-001 Section 8 specifies Australian data residency | Implemented |
| Sub-processor notification | SPL-001 lists all sub-processors with data residency details | Implemented |
| Privacy Policy disclosure | PP-001 Section 5 discloses data storage location | Implemented |
| Vendor assessment | VMP-001 requires data residency assessment for all new vendors | Documented |

---

## 6. Compliance Summary

### 6.1 APP 8 Compliance Matrix

| Data Flow | Destination | Personal Info? | APP 8 Compliant? | Action Required |
|-----------|-------------|---------------|-------------------|-----------------|
| Primary data storage | AWS Sydney | Yes | **Yes** — within Australia | None |
| Desktop app storage | User's machine | Yes | **Yes** — within Australia | None |
| Anthropic Claude API | US | Potentially | **Partial** — controls needed | See Section 4.1 |
| Xero API | AU/NZ | Yes | **Yes** — user-consented integration | None |
| MYOB API | AU | Yes | **Yes** — within Australia | None |
| QuickBooks API | US | Potentially | **Low risk** — user-consented integration | None |
| KeyPay / Employment Hero | AU | Yes | **Yes** — within Australia | None |
| Bank feeds | AU | Yes | **Yes** — within Australia | None |
| GitHub | US | No | **N/A** — no personal data | None |
| npm | US | No | **N/A** — no personal data | None |

### 6.2 DSP OSF Domain 12 Compliance

| Requirement | Status | Evidence |
|-------------|--------|----------|
| Data stored in Australia | **Compliant** | AWS ap-southeast-2 deployment |
| Privacy Act compliance | **Compliant** | PIA-001, PP-001 |
| Cross-border disclosure documented | **Partial** | Claude API cross-border not yet disclosed in Privacy Policy |
| TFN handling | **Compliant** | TFNs never stored; in-memory only |

---

## 7. Government Client Suitability Assessment

### 7.1 Australian Government Data Sovereignty Requirements

Australian government entities are subject to additional data sovereignty requirements beyond the Privacy Act:

| Requirement | Source | ClearCompliance Status |
|-------------|--------|----------------------|
| Data stored in Australia | Hosting Certification Framework (HCF) | **Compliant** -- AWS ap-southeast-2 only |
| Data processed in Australia | Protective Security Policy Framework (PSPF) | **Partially compliant** -- primary processing in AU; AI features process in US |
| No access by foreign governments | Cloud Services Certification (IRAP) | **Not certified** -- requires IRAP assessment |
| FedRAMP or equivalent | Not applicable (Australian framework) | N/A |
| Data classification handling | PSPF sensitivity classifications | **Not implemented** -- would need sensitivity labelling |

### 7.2 IRAP Assessment Status

ClearCompliance has not undergone an Information Security Registered Assessors Program (IRAP) assessment. IRAP assessment would be required to:
- Host PROTECTED or OFFICIAL:Sensitive government data
- Be listed on the Australian Government Digital Marketplace for government procurement
- Process data for agencies subject to the PSPF

**Recommendation:** If government clients are a target market, commission an IRAP assessment after the external penetration test (Gap #13) is complete. Estimated cost: $50,000-$100,000. Timeline: 3-6 months.

### 7.3 Government Suitability Summary

| Criterion | Current Status | Action Required |
|-----------|---------------|-----------------|
| UNCLASSIFIED data | **Suitable** -- all infrastructure in AU | None |
| OFFICIAL data | **Likely suitable** -- pending AI feature review | Disable AI features for government clients or route via AU-hosted model |
| OFFICIAL:Sensitive data | **Not suitable** -- requires IRAP assessment | Commission IRAP assessment |
| PROTECTED data | **Not suitable** -- requires IRAP + additional controls | Not recommended at current maturity |

### 7.4 Recommendation for AI Feature Handling

For government clients concerned about cross-border data flows to Anthropic (US):

1. **Option A: Disable AI features** -- Set `ANTHROPIC_API_KEY` to empty; all AI features degrade gracefully to rule-based fallback. Zero cross-border data flow.
2. **Option B: Australian-hosted LLM** -- When available, route AI requests to an Australian-hosted model endpoint. Eliminates APP 8 cross-border concern.
3. **Option C: Enhanced PII stripping** -- Implement aggressive data minimisation so that no personal information leaves Australian jurisdiction. Retain current US-hosted API.

**Recommended path for government clients:** Option A (disable AI) in the short term, transitioning to Option B when Australian-hosted model infrastructure becomes available.

---

## 8. Conclusion

### 8.1 Assessment Finding

**ClearCompliance has a strong data sovereignty posture.** All primary data storage and processing occurs within Australian jurisdiction (AWS ap-southeast-2, Sydney). The single material cross-border data flow is to Anthropic's Claude API for AI features, which:

1. Is initiated only by explicit user action
2. Sends aggregate data, not individual employee records
3. Degrades gracefully if disabled (no data leaves AU)
4. Requires additional controls (consent notice, Privacy Policy update)

### 8.2 Risk Rating

| Category | Rating | Reasoning |
|----------|--------|-----------|
| Primary data residency | **Low risk** | All data in AWS Sydney |
| Cross-border AI processing | **Medium risk** | Anthropic API in US; potential for PII in queries |
| Connector integrations | **Low risk** | Most connectors AU-based; QuickBooks is user-consented |
| Planned services | **Low risk** | Not yet implemented; AU alternatives recommended |

### 8.3 Recommended Actions

| # | Action | Priority | Owner | Status |
|---|--------|----------|-------|--------|
| 1 | Update Privacy Policy to disclose AI cross-border data processing | High | Privacy Officer | [INPUT REQUIRED] |
| 2 | Review Anthropic DPA for APP 8 compliance | High | Legal Counsel | [INPUT REQUIRED] |
| 3 | Add consent notice to AI features re: cross-border processing | Medium | Engineering | Recommended |
| 4 | Prefer AU-hosted alternatives for SendGrid/Sentry when implementing | Medium | Engineering | Planned |
| 5 | Implement PII redaction in Claude API requests | Medium | Engineering | Partially implemented |
| 6 | Annual review of data sovereignty posture | Low | Privacy Officer | Scheduled 2026-08-24 |

---

## 9. Sign-off

| Reviewer | Role | Status | Date | Signature |
|----------|------|--------|------|-----------|
| [INPUT REQUIRED] | Privacy Officer | Pending Review | — | — |
| [INPUT REQUIRED] | CTO | Pending Review | — | — |
| [INPUT REQUIRED] | Legal Counsel | Pending Review | — | — |
| [INPUT REQUIRED] | CEO | Pending Approval | — | — |

---

## 10. Related Documents

| Document | Reference |
|----------|-----------|
| Privacy Impact Assessment | PIA-001 (`docs/compliance/privacy-impact-assessment.md`) |
| Privacy Policy | PP-001 (`docs/governance/privacy-policy.md`) |
| Data Processing Agreement | DPA-001 (`docs/legal/DATA_PROCESSING_AGREEMENT.md`) |
| Sub-processor List | SPL-001 (`docs/compliance/sub-processor-list.md`) |
| AWS Deployment & Architecture | (`docs/operations/AWS_DEPLOYMENT_AND_ARCHITECTURE.md`) |
| DSP OSF Mapping | DSP-001 (`docs/compliance/dsp-osf-mapping.md`) |
| Customer Data Segregation | CDS-001 (`docs/compliance/customer-data-segregation.md`) |

---

*This document is a preliminary internal assessment prepared for internal use only. It does not constitute legal advice. The data residency and APP 8 assessments herein have not been verified by a qualified Australian privacy practitioner and must be reviewed and confirmed by a solicitor specialising in Australian privacy law before any reliance is placed upon them. ClearCompliance Pty Ltd accepts no liability for any action taken or not taken based on this document.*

*Data Sovereignty Assessment v2.0 — ClearCompliance Pty Ltd*
*Document ID: DSA-001*
