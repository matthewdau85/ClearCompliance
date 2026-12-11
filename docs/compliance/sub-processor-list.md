> [!WARNING]
> **HISTORICAL PROVIDER INVENTORY — REVALIDATION REQUIRED.**
>
> Last verified 24 February 2026. Provider entries include contracts marked “To be executed”, some services described as planned, and region assertions that have not been revalidated against current live infrastructure and contracts. Do not submit this list as a current provider/subprocessor register or as proof of Australian data residency. Confirm each provider actually engaged, the data it receives, primary/backup/support regions, subprocessors, contract status and deletion terms.
>
> Current fillable register: docs/dsp/11-SUPPLY-CHAIN-HOSTING-AND-DATA-LOCATION-REGISTER.md.
>
> ---
>
# Sub-processor List

> **Last verified:** 30 November 2026 | **Codebase:** v1.43.0 | **Status:** Updated — Bedrock change is draft-only until the item-4 PR merges; the 30-day customer notice for the sub-processor change is still required before it takes effect (see §8).

**Document ID:** SPL-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Privacy Officer / Engineering Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document maintains a transparent register of all third-party sub-processors engaged by ClearCompliance Pty Ltd to process personal data on behalf of Customers. It fulfils the obligations set out in:

- **Data Processing Agreement** (DPA-001), Section 7.3 and Schedule C
- **Privacy Act 1988** (Cth), Australian Privacy Principles 6 and 8
- **Vendor Management Policy** (VMP-001)
- **Supplier Security Assessment Framework** (supplier-security-assessments.md)

Customers are entitled to review this list at any time. ClearCompliance publishes updates to this document when sub-processors are added or removed, and provides 30 days' advance notice to Customers before engaging a new sub-processor.

---

## 2. Definitions

| Term | Meaning |
|------|---------|
| **Sub-processor** | A third-party entity engaged by ClearCompliance to process personal data on behalf of a Customer in connection with the provision of the ClearCompliance APGMS platform |
| **Processing** | Any operation performed on personal data, including collection, storage, use, transmission, and deletion |
| **DPA Status** | Whether ClearCompliance has executed a Data Processing Agreement (or equivalent data protection terms) with the sub-processor |
| **Data Residency** | The geographic location where the sub-processor stores or processes the relevant data |

---

## 3. Current Sub-processors

### 3.1 Infrastructure and Platform

| Sub-processor | Purpose | Data Processed | Data Residency | Security Certification | DPA Status | Risk Tier |
|---------------|---------|----------------|----------------|----------------------|------------|-----------|
| **Amazon Web Services (AWS)** | Cloud infrastructure — compute (ECS Fargate), database (RDS PostgreSQL), storage (S3), networking, key management | All application data including user accounts, financial data, audit logs, encrypted credentials | ap-southeast-2 (Sydney, Australia) | ISO 27001, SOC 2 Type II, IRAP, PCI DSS | AWS Data Processing Addendum in effect | Critical |

### 3.2 AI and Analytics

| Sub-processor | Purpose | Data Processed | Data Residency | Security Certification | DPA Status | Risk Tier |
|---------------|---------|----------------|----------------|----------------------|------------|-----------|
| **Amazon Bedrock (AWS)** | AI compliance features — natural language search, transaction categorisation, compliance chatbot (Claude via Bedrock) | Identified business financial summaries, queries and chat messages (no TFN — refused before any network call; no employee records) | ap-southeast-2 (Sydney, Australia) — `au` inference profile (Sydney/Melbourne routing) | ISO 27001, SOC 2 Type II, IRAP | AWS Data Processing Addendum in effect | Medium |

**Note on Amazon Bedrock:** AI features are optional and must be explicitly enabled by the Customer via organisation settings (`AI_ENABLED=true` plus organisation AI-processing consent). When AI features are disabled (no Bedrock configuration), no data is transmitted to Bedrock. All AI features degrade gracefully to rule-based fallbacks. The previous first-party Anthropic (US) AI path was removed in full — there is no US fallback and no legacy-US exception. See DPA-001 Section 8.3.

### 3.3 Planned Sub-processors (Not Yet Engaged)

The following sub-processors are anticipated for future integration. They are listed here for transparency but are **not currently processing Customer data**. ClearCompliance will provide 30 days' advance notice before engaging any of these sub-processors.

| Sub-processor | Purpose | Anticipated Data | Data Residency | Security Certification | DPA Status | Risk Tier |
|---------------|---------|-----------------|----------------|----------------------|------------|-----------|
| **Xero** | Accounting software integration — transaction import, journal push | Financial transactions, chart of accounts, contact names (via OAuth2) | Australia (primary) | ISO 27001, SOC 2 Type II | To be executed | High |
| **MYOB** | Accounting software integration — transaction import | Financial transactions, chart of accounts, contact names (via API key or OAuth2) | Australia | ISO 27001, SOC 1 Type II | To be executed | High |
| **Reckon** | Accounting software integration — transaction import | Financial transactions, chart of accounts (via API key) | Australia | To be assessed | To be executed | High |
| **QuickBooks (Intuit)** | Accounting software integration — transaction import | Financial transactions, chart of accounts, contact names (via OAuth2) | Australia / United States | ISO 27001, SOC 2 Type II | To be executed | High |
| **KeyPay** | Payroll system integration — pay run data import | Payroll amounts, employee names, employment details (via API key) | Australia | To be assessed | To be executed | High |
| **Employment Hero** | Payroll system integration — pay run data import | Payroll amounts, employee names, employment details (via OAuth2) | Australia | ISO 27001 | To be executed | High |
| **Basiq** | Open Banking data aggregation — bank feed import | Bank transactions, account balances, account holder names | Australia | CDR Accredited Data Recipient, ISO 27001 | To be executed | High |
| **Monoova / Zepto** | Payment gateway — PayTo, BPAY, NPP, EFT payment processing | Payment amounts, BSB, account numbers, payment references | Australia | PCI DSS, APRA regulated | To be executed | Critical |
| **Commonwealth Bank** | Bank feed integration | Bank transactions, account balances | Australia | APRA regulated, ISO 27001 | To be executed | High |
| **Westpac** | Bank feed integration | Bank transactions, account balances | Australia | APRA regulated, ISO 27001 | To be executed | High |
| **ANZ** | Bank feed integration | Bank transactions, account balances | Australia | APRA regulated, ISO 27001 | To be executed | High |
| **NAB** | Bank feed integration | Bank transactions, account balances | Australia | APRA regulated, ISO 27001 | To be executed | High |

---

## 4. Process for Adding New Sub-processors

### 4.1 Assessment Procedure

Before engaging a new sub-processor, ClearCompliance shall complete the following steps:

| Step | Action | Responsible | Timeframe |
|------|--------|-------------|-----------|
| 1 | **Business justification** — Document the need for the sub-processor and the data to be processed | Engineering Lead | Before assessment |
| 2 | **Security assessment** — Complete the Supplier Security Assessment Questionnaire (per supplier-security-assessments.md) | Security Lead | 5-10 business days |
| 3 | **Privacy assessment** — Evaluate data types, residency, and privacy impact | Privacy Officer | 5 business days |
| 4 | **Risk scoring** — Score the sub-processor per VMP-001 Section 3.2 (minimum 70/100 for approval) | Security Lead + Privacy Officer | 2 business days |
| 5 | **DPA execution** — Execute a Data Processing Agreement or equivalent data protection terms | Legal Counsel | 10-20 business days |
| 6 | **Customer notification** — Provide 30 days' advance written notice to all Customers | Privacy Officer | 30 days before engagement |
| 7 | **Objection period** — Process any Customer objections per Section 6 | Privacy Officer | 14 days from notification |
| 8 | **Approval** — Executive Leadership approves engagement | Executive Leadership | 2 business days |
| 9 | **Update register** — Add sub-processor to this document and update Schedule C of DPA-001 | Privacy Officer | Upon engagement |

### 4.2 Assessment Criteria

All prospective sub-processors must satisfy the following minimum requirements:

| Criterion | Requirement |
|-----------|-------------|
| **Data residency** | Data must be stored in Australia unless the Customer has consented to an alternative jurisdiction |
| **Encryption** | Must support encryption at rest and in transit (TLS 1.2+) |
| **Access controls** | Must demonstrate RBAC or equivalent access management |
| **Security certification** | Tier 1 (Critical) and Tier 2 (High) must hold ISO 27001, SOC 2 Type II, or equivalent |
| **Breach notification** | Must commit to notifying ClearCompliance within 72 hours of a data breach |
| **Sub-processor disclosure** | Must disclose its own sub-processors and notify ClearCompliance of changes |
| **Data deletion** | Must commit to deleting ClearCompliance data upon termination of the engagement |

---

## 5. Process for Removing Sub-processors

### 5.1 Removal Triggers

A sub-processor may be removed from the register when:

- The integration or service is decommissioned
- The sub-processor fails to meet its contractual obligations
- The sub-processor's security posture deteriorates below acceptable thresholds (score below 70/100)
- A Customer objection cannot be resolved (see Section 6)
- The sub-processor is acquired by an entity that does not meet ClearCompliance's requirements

### 5.2 Removal Procedure

| Step | Action | Responsible |
|------|--------|-------------|
| 1 | Cease transmitting data to the sub-processor | Engineering Lead |
| 2 | Request confirmation of data deletion from the sub-processor | Privacy Officer |
| 3 | Obtain written confirmation of deletion | Privacy Officer |
| 4 | Update this register (move to Change Log, Section 8) | Privacy Officer |
| 5 | Notify Customers of the removal | Privacy Officer |
| 6 | Terminate the DPA with the sub-processor | Legal Counsel |

---

## 6. Customer Objection Mechanism

### 6.1 Objection Right

In accordance with DPA-001 Section 7.3(c), Customers may object to a new sub-processor within 14 days of receiving advance notice.

### 6.2 Objection Process

1. **Submit objection** — The Customer provides a written objection to [INPUT REQUIRED: privacy contact email], stating reasonable grounds for the objection.
2. **Assess objection** — ClearCompliance reviews the objection within 5 business days, consulting with the Privacy Officer and Engineering Lead.
3. **Resolution options:**
   - ClearCompliance may address the Customer's concerns (e.g., by restricting data sent to the sub-processor, providing additional contractual safeguards).
   - ClearCompliance may agree not to use the sub-processor for the objecting Customer's data.
   - If the objection cannot be resolved, the Customer may terminate the Service Agreement without penalty, subject to a 30-day notice period.
4. **Notification** — ClearCompliance notifies the Customer of the resolution within 10 business days.

---

## 7. Annual Review

### 7.1 Review Commitment

ClearCompliance shall review this sub-processor list at least annually, or more frequently when:

- A new sub-processor is engaged or an existing one is removed
- A sub-processor's security certification status changes
- A data breach occurs involving a sub-processor
- A Customer raises a concern about a sub-processor

### 7.2 Review Activities

Each annual review shall include:

| Activity | Description |
|----------|-------------|
| **Certification verification** | Confirm all sub-processors maintain current security certifications |
| **DPA status check** | Verify all DPAs are current and have not expired |
| **Performance review** | Assess sub-processor reliability, incident history, and responsiveness |
| **Data residency confirmation** | Confirm data residency has not changed |
| **Risk re-scoring** | Re-score each sub-processor per VMP-001 assessment framework |
| **Register update** | Update this document with any changes |

### 7.3 Next Scheduled Review

The next scheduled review of this sub-processor list is **24 August 2026**.

---

## 8. Change Log

| Date | Change | Sub-processor | Authorised By |
|------|--------|---------------|---------------|
| 2026-02-24 | Initial register created | — | Executive Leadership |
| 2026-02-24 | AWS added as current sub-processor | Amazon Web Services | Executive Leadership |
| 2026-02-24 | Anthropic added as current sub-processor | Anthropic | Executive Leadership |
| 2026-11-30 | Anthropic (US) removed; Amazon Bedrock (Sydney, `au` profile) added as the AI sub-processor — **draft, effective on merge of the item-4 PR; 30-day customer notice still required before the change takes effect** | Anthropic → Amazon Bedrock | Executive Leadership (draft) |

---

## 9. Related Documents

| Document | ID | Relevance |
|----------|-----|-----------|
| Data Processing Agreement | DPA-001 | Sub-processor obligations and Schedule C |
| Privacy Policy | PP-001 | External disclosure of sub-processor usage |
| Vendor Management Policy | VMP-001 | Assessment framework for third-party vendors |
| Supplier Security Assessments | — | Security questionnaire and scoring methodology |
| Privacy Impact Assessment | PIA-001 | Privacy risk analysis including third-party processing |
| Information Security Policy | ISP-001 | Security controls required of sub-processors |
| Data Breach Response Plan | DBRP-001 | Breach notification procedures involving sub-processors |

---

## 10. Contact

For questions about this sub-processor list, or to request notification of changes:

**Privacy Officer**
Email: [INPUT REQUIRED: privacy contact email address]

**Engineering Lead**
Email: [INPUT REQUIRED: engineering contact email address]

---

*End of Sub-processor List SPL-001*
