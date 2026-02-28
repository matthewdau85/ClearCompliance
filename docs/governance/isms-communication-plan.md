# ISMS Communication Plan

> **Last verified:** 25 February 2026 | **Codebase:** v1.43.0 | **Status:** New document

**Document ID:** ICP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO / Security Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-25
**Next Review:** 2026-08-25

---

## 1. Purpose

This document defines the communication requirements for the ClearCompliance Information Security Management System (ISMS), as required by ISO/IEC 27001:2022 Clause 7.4. It determines what, when, to whom, by whom, and how ISMS-related communications are managed.

This document supports compliance with:

- **ISO 27001:2022 Clause 7.4** — Communication
- **SOC 2 CC2.2** — Internal communication of information security policies and changes
- **SOC 2 CC2.3** — External communication of information security matters
- **ATO DSP OSF Domain D1** — Governance communication requirements

---

## 2. Scope

This plan covers all internal and external communications related to:

- Information security policies, procedures, and controls
- ISMS performance, metrics, and objectives
- Security incidents and breaches
- Risk assessment results and treatment plans
- Audit findings and corrective actions
- Regulatory and legal requirements
- Changes to the ISMS scope, context, or controls
- Security awareness and training

---

## 3. Internal Communications

### 3.1 Routine Internal Communications

| What | When | From | To | How | Reference |
|------|------|------|----|-----|-----------|
| ISMS policy updates | Within 5 business days of approval | CISO | All personnel | Email notification + updated policy in document repository | ISP-001 |
| Security metrics dashboard | Monthly | Engineering Lead | CISO, CTO, CEO | Automated metrics report or dashboard link | SMR-001 |
| Management review minutes | Within 5 business days of meeting | CISO | All attendees | Email with attached minutes | MRR-001 |
| Internal audit findings | Within 10 business days of audit completion | Internal Auditor / CISO | Audit area owner, CEO | Formal audit report distribution | IAP-001 |
| Risk assessment updates | Quarterly or after significant change | CISO | Risk owners, CEO | Updated risk register distribution | RMF-001 |
| NCR status report | Quarterly (at management review) | CISO | Management review attendees | NCR register summary in management review pack | NCA-001 |
| Information security objectives progress | Quarterly | CISO | CEO, CTO | Progress report against targets | ISO-001 |
| New starter security induction | Within 2 weeks of start date | CISO / HR | New personnel | Induction training programme + policy acknowledgement | SAT-001, CMX-001 |
| Security awareness reminders | Monthly | CISO | All personnel | Email or team channel message | SAT-001 |
| Phishing simulation results | After each campaign | CISO | All personnel (aggregate) + individuals (specific) | Aggregate report to all; individual coaching as needed | SAT-001 |
| Change advisory notifications | Before significant changes | Change owner | CISO, affected stakeholders | Change request form + review meeting | CHG-001 |

### 3.2 Event-Driven Internal Communications

| What | When | From | To | How | Reference |
|------|------|------|----|-----|-----------|
| Security incident notification | Immediately upon detection | First responder | CISO, incident response team | Phone/messaging (urgent) + formal notification | IRP-001 |
| Incident status updates | During active incident: every 2 hours minimum | Incident commander | CEO, CTO, affected teams | Designated incident channel | IRP-001 |
| Post-incident review | Within 5 business days of incident closure | CISO | All affected parties | PIR report distribution + lessons-learned meeting | IRP-001 |
| Critical vulnerability discovered | Within 4 hours of discovery | Engineering Lead / CISO | CTO, affected system owners | Direct communication + ticket creation | VMP-001 |
| Regulatory change notification | Within 10 business days of becoming aware | CISO | CEO, CTO, Privacy Officer | Briefing document with impact assessment | Annual review |
| Data breach (internal notification) | Immediately upon confirmation | CISO | CEO, Privacy Officer, Legal Counsel | Direct communication (phone + formal written) | DBRP-001 |
| Third-party security issue | Within 24 hours of notification | CISO | CEO, CTO, affected service owners | Email with risk assessment | VMP-001 |
| ISMS scope change proposal | Before implementation | CISO | CEO, CTO, management review | Formal proposal document for approval | ISMS-001 |

---

## 4. External Communications

### 4.1 Routine External Communications

| What | When | From | To | How | Reference |
|------|------|------|----|-----|-----------|
| Privacy policy publication | On change (and at least annually reviewed) | Privacy Officer / CISO | Customers, public | Website publication | PP-001 |
| Sub-processor list updates | Within 30 days of sub-processor change | Privacy Officer | Customers (on request) | Updated sub-processor list on website or via notification | SPL-001 |
| SOC 2 report availability | Upon report issuance | CISO | Customers, prospects (under NDA) | Secure document sharing | SOC2-001 |
| Security documentation requests | On request | CISO | Customers, prospects | Security questionnaire response / documentation pack | — |
| Regulatory compliance status | On request or per contractual obligation | CISO | ATO, regulators | Formal correspondence | DSP-001 |
| DSPANZ SSAM status | Annually | CISO | DSPANZ / ATO | SSAM self-assessment submission | SSAM-001 |

### 4.2 Event-Driven External Communications

| What | When | From | To | How | Priority |
|------|------|------|----|-----|----------|
| Notifiable Data Breach (NDB) | Within 30 days of becoming aware (or as soon as practicable) | Privacy Officer / CISO | OAIC | Online NDB form at oaic.gov.au | **Critical** |
| NDB notification to affected individuals | As soon as practicable after OAIC notification | Privacy Officer | Affected individuals | Email (primary) + alternative channels | **Critical** |
| ATO security incident notification | Within 24 hours for incidents affecting ATO data or systems | CISO | ATO DSP liaison | ATO notification channel (per DSP agreement) | **Critical** |
| Cyber Security Act reportable incident | Within 72 hours of becoming aware | CISO | Relevant authority (per Act requirements) | Formal notification (per prescribed method) | **Critical** |
| Customer data breach notification | Within 48 hours of confirmed customer data impact | CISO | Affected customer organisations | Email to designated security contact + phone | **High** |
| Vulnerability disclosure response | Within 90 days of responsible disclosure | CISO | Security researcher | Encrypted email to security@clearcompliance.com.au | **Medium** |
| Insurance claim notification | As soon as practicable after qualifying event | CEO / CISO | Cyber insurance provider | Per policy notification requirements | **High** |

---

## 5. Communication Channels

### 5.1 Approved Channels

| Channel | Classification | Use Case | Encryption |
|---------|---------------|----------|------------|
| Email (corporate) | Up to Confidential | Routine communications, policy distribution, reports | TLS in transit |
| Encrypted email (PGP/S-MIME) | Up to Highly Confidential | Breach notifications, sensitive incident details | End-to-end |
| Video conferencing | Up to Confidential | Management reviews, incident response, training | Platform encryption |
| Team messaging platform | Up to Internal | Day-to-day security discussions, awareness reminders | Platform encryption |
| Phone (direct) | Up to Confidential | Urgent incident escalation, breach notification | Carrier encryption |
| Document repository (Git) | Up to Internal | Policy and procedure publication | Access-controlled |
| Customer portal / website | Public | Privacy policy, security certifications, sub-processor list | TLS |
| OAIC online portal | Highly Confidential | NDB notifications | TLS + authentication |

### 5.2 Prohibited Channels

The following channels must NOT be used for ISMS-sensitive communications:

- Personal email accounts
- Unencrypted messaging platforms for Confidential+ content
- Social media (for any security-related communications)
- Public forums or mailing lists (for incident details)

---

## 6. Communication Templates

### 6.1 Security Incident — Internal Notification

**Subject:** [SECURITY INCIDENT] — [Severity] — [Brief Description]

**Body:**
- **Incident ID:** [INC-YYYY-NNN]
- **Detected:** [Date/Time AEST]
- **Severity:** [Critical / High / Medium / Low]
- **Summary:** [2-3 sentence description]
- **Current Status:** [Investigating / Contained / Resolved]
- **Immediate Actions Taken:** [List]
- **Next Update:** [Time]
- **Incident Commander:** [Name]

### 6.2 Policy Update — All Personnel

**Subject:** Updated Information Security Policy — Action Required

**Body:**
- **Document:** [Policy name and ID]
- **Change Summary:** [What changed and why]
- **Effective Date:** [Date]
- **Action Required:** [Review and acknowledge by Date]
- **Link:** [Document location]

### 6.3 Data Breach — Affected Individual Notification

Per the Notifiable Data Breaches scheme (Part IIIC Privacy Act 1988):

- Identity and contact details of ClearCompliance
- Description of the data breach
- Kinds of information involved
- Recommendations about steps individuals should take in response
- Reference to the OAIC complaint process

---

## 7. Communication Approval Matrix

| Communication Type | Drafter | Reviewer | Approver |
|-------------------|---------|----------|----------|
| Policy updates (internal) | CISO | CTO | CEO |
| Routine metrics/reports | Engineering Lead | CISO | N/A (standard distribution) |
| Incident internal notification | Incident Commander | CISO | N/A (immediate distribution) |
| NDB notification to OAIC | Privacy Officer | Legal Counsel | CEO |
| NDB notification to individuals | Privacy Officer | Legal Counsel + CISO | CEO |
| ATO incident notification | CISO | CTO | CEO |
| Customer breach notification | CISO | Legal Counsel | CEO |
| Media / public statement | CEO | Legal Counsel | CEO |
| Vulnerability disclosure response | CISO | CTO | CISO |
| Regulatory correspondence | CISO | Legal Counsel | CEO |

---

## 8. Communication Records

All ISMS communications classified as Confidential or above shall be recorded and retained:

| Record Type | Retention Period | Storage |
|-------------|-----------------|---------|
| Management review minutes | 3 years | Document repository |
| Incident notifications (internal) | Duration of incident record + 2 years | Incident management system |
| Breach notifications (external) | 7 years | Secure document repository |
| Policy acknowledgements | Duration of employment + 2 years | HR records |
| Audit report distributions | 3 years | Document repository |
| Regulatory correspondence | 7 years | Secure document repository |

---

## 9. Key Contacts

| Role | Name | Email | Phone |
|------|------|-------|-------|
| CISO / Security Lead | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| CEO / Managing Director | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| CTO | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| Privacy Officer | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| Legal Counsel | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |

### External Contacts

| Organisation | Contact | Purpose |
|-------------|---------|---------|
| OAIC | 1300 363 992 / enquiries@oaic.gov.au | NDB notifications, privacy complaints |
| ATO DSP Support | [INPUT REQUIRED: per DSP agreement] | DSP-related incidents and notifications |
| Cyber insurance broker | [INPUT REQUIRED] | Incident-related claims |
| External legal counsel | [INPUT REQUIRED] | Legal advice on breach response |
| ACSC (ASD) | 1300 CYBER1 (1300 292 371) | Cyber incident reporting (voluntary) |

---

## 10. Review and Update

This communication plan is reviewed:

- **Semi-annually** — at minimum, aligned with ISMS review cycle
- **After any security incident** — to assess whether communication was effective
- **After regulatory changes** — that affect notification obligations
- **After organisational changes** — new roles, new communication channels

---

## 11. Relationship to Other Documents

| Document | Relationship |
|----------|-------------|
| Information Security Policy (ISP-001) | Overarching policy requiring communication of security matters |
| Incident Response Plan (IRP-001) | Incident-specific communication procedures (detailed) |
| Data Breach Response Plan (DBRP-001) | Breach notification procedures and timelines |
| Breach Notification Procedure (BNP-001) | Step-by-step notification process |
| Management Review Records (MRR-001) | Management review communication requirements |
| Security Awareness Training (SAT-001) | Training communication schedule |
| Nonconformity Procedure (NCA-001) | NCR communication and escalation |
| Privacy Policy (PP-001) | External privacy communication |

---

## 12. Review History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-25 | CISO | Initial document; communication plan established per ISO 27001 Clause 7.4 |

---

*ClearCompliance Pty Ltd — ISMS Communication Plan ICP-001 v1.0*
