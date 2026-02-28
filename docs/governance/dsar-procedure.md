# Data Subject Access Request (DSAR) Procedure

> **Last verified:** 24 February 2026 | **Codebase:** v1.43.0 | **Status:** New document

**Document ID:** DSAR-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Privacy Officer
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document defines the procedure for receiving, assessing, and responding to Data Subject Access Requests (DSARs) made under the Privacy Act 1988 (Cth), specifically Australian Privacy Principles 12 (Access to Personal Information) and 13 (Correction of Personal Information).

This procedure also covers deletion and erasure requests, which are handled in accordance with ClearCompliance's data retention obligations and the Notifiable Data Breaches (NDB) scheme.

---

## 2. Scope

### 2.1 Request Types

This procedure applies to the following categories of individual requests:

| Request Type | Legal Basis | Description |
|-------------|-------------|-------------|
| **Access** | APP 12 | Request by an individual to access personal information held about them |
| **Correction** | APP 13 | Request to correct personal information that is inaccurate, out of date, incomplete, irrelevant, or misleading |
| **Deletion / Erasure** | APP 11.2 | Request to delete personal information that is no longer needed for the purpose for which it was collected |
| **Data Portability** | Best practice | Request to receive personal information in a structured, machine-readable format |

### 2.2 Applicability

This procedure applies to requests from:

- End users of the ClearCompliance platform (employees, administrators)
- Employees of Customer organisations whose payroll or financial data is processed
- Contractors whose payment data is processed
- Any individual whose personal information is held within the ClearCompliance platform

### 2.3 Out of Scope

This procedure does not cover:

- Requests from organisations (business entities do not have privacy rights under the Privacy Act)
- Freedom of Information (FOI) requests directed at government entities
- Law enforcement or regulatory data requests (handled under the Data Breach Response Plan, DBRP-001)
- Subpoenas or court orders (referred to legal counsel)

---

## 3. Request Channels

Individuals may submit DSARs through the following channels:

| Channel | Contact Details | Response Acknowledgement |
|---------|----------------|--------------------------|
| **Email** | [INPUT REQUIRED: privacy contact email, e.g., privacy@clearcompliance.com.au] | Automated acknowledgement within 1 business day |
| **In-app request** | Settings > Privacy > Request My Data (future feature) | Automated acknowledgement immediately |
| **Written correspondence** | [INPUT REQUIRED: ClearCompliance registered postal address] | Written acknowledgement within 2 business days |

All requests, regardless of channel, are logged in the DSAR Register (Section 10).

---

## 4. Identity Verification

### 4.1 Requirement

Before processing any DSAR, ClearCompliance must verify the identity of the requesting individual to prevent unauthorised disclosure of personal information.

### 4.2 Verification Methods

| Requester Type | Verification Method |
|---------------|---------------------|
| **Authenticated platform user** | Verified via active JWT session; must submit from the email associated with their account |
| **Non-platform individual** (e.g., employee whose payroll data is processed) | Government-issued photo ID (redacted except name and photo) + confirmation of the Customer organisation name |
| **Authorised representative** (e.g., legal representative, guardian) | Written authorisation from the individual + representative's photo ID |

### 4.3 Verification Procedure

1. Upon receipt of a DSAR, verify the requester's identity using the appropriate method above.
2. If identity cannot be verified, request additional information within 2 business days.
3. The 30-day response period does not commence until identity is verified.
4. If identity is not verified within 14 days of the additional information request, the DSAR may be closed as unverified, with written notification to the requester.

### 4.4 Multi-Tenant Safeguard

ClearCompliance operates a multi-tenant architecture with tenant isolation across 32 database models. When processing DSARs:

- **Only data belonging to the requesting individual's organisation** may be retrieved.
- Cross-tenant queries are prevented by the Prisma tenant isolation middleware (organisationId scoping).
- The DSAR handler must confirm the requester's organisationId before executing any data retrieval.
- If an individual has data across multiple Customer organisations (e.g., an employee who moved between organisations), each organisation's data must be handled separately, with the respective Customer's consent.

---

## 5. Response Timeframes

| Milestone | Timeframe | Requirement |
|-----------|-----------|-------------|
| **Acknowledge receipt** | 2 business days | Confirm receipt and provide reference number |
| **Identity verification** | 5 business days | Complete verification or request further information |
| **Scope assessment** | 5 business days after verification | Determine what data is held and identify any exemptions |
| **Fulfil request** | 30 calendar days from receipt | Statutory requirement under APP 12.4 |
| **Extension (if needed)** | Additional 30 days with written notice | Only where the request is complex or voluminous |

If ClearCompliance refuses a request (in whole or in part), written reasons must be provided within the 30-day period, along with information about the individual's right to complain to the OAIC.

---

## 6. Procedure Flowchart

```
 [1] RECEIVE REQUEST
      |
      v
 [2] LOG IN DSAR REGISTER
      |-- Assign reference number (DSAR-YYYY-NNN)
      |-- Record channel, date received, requester details
      |
      v
 [3] ACKNOWLEDGE RECEIPT (within 2 business days)
      |-- Send acknowledgement with reference number
      |-- Advise expected timeframe
      |
      v
 [4] VERIFY IDENTITY (within 5 business days)
      |-- Apply verification method per Section 4.2
      |-- If unverified: request additional information
      |-- If still unverified after 14 days: close and notify
      |
      v
 [5] ASSESS SCOPE
      |-- Determine request type (access / correction / deletion / portability)
      |-- Identify systems and databases holding relevant data
      |-- Confirm requester's organisationId for tenant-scoped retrieval
      |-- Identify any exemptions (Section 7)
      |
      v
 [6] GATHER DATA
      |-- Execute tenant-scoped queries against PostgreSQL database
      |-- Retrieve: user account data, audit log entries, payroll data,
      |   financial records, connector activity, AI chat history
      |-- Compile data into structured format (JSON or PDF)
      |
      v
 [7] REVIEW FOR EXEMPTIONS
      |-- Assess whether any exemptions apply (Section 7)
      |-- Redact third-party personal information
      |-- Redact legally privileged information
      |-- Document redaction decisions
      |
      v
 [8] PREPARE RESPONSE
      |-- For access requests: compile data package
      |-- For correction requests: prepare correction confirmation
      |-- For deletion requests: prepare deletion confirmation or refusal
      |-- Review response for completeness and accuracy
      |
      v
 [9] APPROVE AND SEND RESPONSE
      |-- Privacy Officer approves response
      |-- Send to requester via secure channel
      |-- If refusing (whole or part): include written reasons + OAIC complaint info
      |
      v
[10] CLOSE AND RECORD
      |-- Update DSAR Register with outcome, date closed
      |-- Retain DSAR records for 2 years
      |-- Include in annual DSAR reporting
```

---

## 7. Exemptions

### 7.1 Grounds for Refusal

ClearCompliance may refuse a DSAR (in whole or in part) under the following circumstances, as permitted by the Privacy Act 1988:

| Exemption | Legal Basis | Example |
|-----------|-------------|---------|
| **Commercially sensitive** | APP 12.3(b) | Proprietary algorithms, trade secrets embedded in calculation logs |
| **Legally privileged** | APP 12.3(d) | Legal advice or communications with ClearCompliance's solicitors |
| **Third-party data** | APP 12.3(b) | Access request would unreasonably impact the privacy of another individual |
| **Threat to health or safety** | APP 12.3(c) | Disclosure would pose a serious threat to the life, health, or safety of any individual |
| **Law enforcement** | APP 12.3(g) | Disclosure would prejudice enforcement activities of an enforcement body |
| **Frivolous or vexatious** | APP 12.3(a) | Request is unreasonable or repetitive without a genuine purpose |
| **Statutory retention** | Taxation Administration Act 1953 | Deletion refused for records within mandatory 7-year retention period |

### 7.2 Partial Refusal

Where an exemption applies to only part of the requested data, ClearCompliance shall provide access to the non-exempt portions and clearly explain which data has been withheld and why.

### 7.3 Documentation

All exemption decisions must be:

- Documented in the DSAR Register with the specific legal basis cited
- Reviewed by the Privacy Officer before the response is sent
- Communicated to the requester in writing, with the right to complain to the OAIC

---

## 8. Correction Process

### 8.1 Receiving Correction Requests

When an individual requests correction of their personal information under APP 13:

1. **Verify the claim** — Assess whether the information is inaccurate, out of date, incomplete, irrelevant, or misleading.
2. **Determine scope** — Identify all instances of the information across ClearCompliance systems (user account, audit logs, evidence packs).

### 8.2 Executing Corrections

| Data Type | Correction Method | Notes |
|-----------|------------------|-------|
| **User account data** (name, email) | Direct update in database | Audit log records the change |
| **Organisation data** (business name, ABN) | Direct update; requires Customer admin authorisation | May affect tax calculations |
| **Payroll / financial data** | Correction via reversal entry + new entry | Ledger entries are immutable; corrections follow double-entry principles |
| **Audit log entries** | Cannot be corrected (immutable by design) | A correction annotation may be appended |
| **Evidence packs** | Cannot be modified (cryptographically signed) | A corrected evidence pack may be generated for the affected period |

### 8.3 Notification of Third Parties

If ClearCompliance has disclosed the corrected information to a third party (e.g., via a connector integration or ATO reporting), ClearCompliance shall take reasonable steps to notify the third party of the correction, unless it is impracticable or unlawful to do so.

### 8.4 Refusal to Correct

If ClearCompliance refuses a correction request, it shall:

(a) Provide written reasons within 30 days.
(b) Offer to attach a statement from the individual noting the claimed correction to the relevant record.
(c) Advise the individual of their right to complain to the OAIC.

---

## 9. Deletion / Erasure Process

### 9.1 Receiving Deletion Requests

When an individual requests deletion of their personal information:

1. **Verify the request** — Confirm the requester's identity and the specific data to be deleted.
2. **Check retention obligations** — Determine whether any statutory retention period applies.

### 9.2 Retention Assessment

| Data Category | Minimum Retention | Legal Basis | Deletable on Request? |
|---------------|------------------|-------------|----------------------|
| User account data | Active account lifetime | Service Agreement | Yes, upon account closure |
| Payroll and financial data | Period close + 7 years | Taxation Administration Act 1953, s382-5 | No, until retention expires |
| Audit log entries | 7 years | ATO DSP OSF requirements | No, until retention expires |
| Evidence packs | Period close + 7 years | Statutory record-keeping | No, until retention expires |
| AI chat history | 90 days | Operational | Yes |
| Connector credentials | Active connection lifetime | Service Agreement | Yes, upon disconnection |

### 9.3 Executing Deletion

Where deletion is permitted:

1. Execute soft-delete in the primary database (set deletedAt timestamp).
2. Remove data from any caches or temporary storage.
3. Confirm deletion will propagate to backup systems within the backup rotation cycle (maximum 90 days).
4. Provide written confirmation to the requester.

### 9.4 Refusal to Delete

Where deletion is refused due to a statutory retention obligation:

1. Explain the specific retention requirement and its legal basis.
2. Advise the requester when the data will become eligible for deletion.
3. Offer to restrict processing of the data to the minimum required for the retention purpose.
4. Advise the individual of their right to complain to the OAIC.

---

## 10. DSAR Register

All DSARs must be logged in the DSAR Register. The register shall contain:

| Field | Description |
|-------|-------------|
| **Reference** | Unique identifier: DSAR-YYYY-NNN (e.g., DSAR-2026-001) |
| **Date received** | Date the request was received |
| **Channel** | Email, in-app, or written correspondence |
| **Requester name** | Name of the individual (or their representative) |
| **Requester type** | Platform user, employee of Customer, contractor, other |
| **Organisation** | Customer organisation (if applicable) |
| **Request type** | Access, correction, deletion, portability |
| **Identity verified** | Yes/No + method used |
| **Date acknowledged** | Date the acknowledgement was sent |
| **Exemptions applied** | Any exemptions invoked (with legal basis) |
| **Date fulfilled** | Date the response was sent |
| **Outcome** | Fulfilled, partially fulfilled, refused |
| **Handler** | Staff member responsible |
| **Notes** | Any additional context or escalation details |

The DSAR Register shall be maintained in a secure, access-controlled system. Access is limited to the Privacy Officer, Legal Counsel, and authorised delegates.

---

## 11. Escalation Path

### 11.1 Standard Requests

Standard DSARs (access to account data, simple corrections) are handled by the Privacy Officer or authorised delegate.

### 11.2 Complex Requests

The following requests shall be escalated:

| Scenario | Escalation To | Reason |
|----------|---------------|--------|
| Request involves data across multiple Customer organisations | Privacy Officer + Legal Counsel | Cross-tenant data handling requires careful scoping |
| Exemption is being considered | Privacy Officer + Legal Counsel | Legal assessment required |
| Request involves TFN-related data | Privacy Officer + Security Lead | TFN handling is governed by TFN-001 and the Privacy (Tax File Number) Rule 2015 |
| Request from a legal representative or court | Legal Counsel | Legal review required |
| Request involves potential data breach | Privacy Officer + Security Lead | May trigger DBRP-001 |
| Requester is dissatisfied with the response | Privacy Officer + Executive Leadership | Complaint management |
| Volume of requests exceeds capacity | Executive Leadership | Resource allocation decision |

### 11.3 OAIC Complaints

If a requester lodges a complaint with the OAIC following a refused or partially fulfilled DSAR:

1. Legal Counsel is notified immediately.
2. All DSAR Register records for the relevant request are preserved.
3. ClearCompliance cooperates with any OAIC investigation or conciliation process.
4. Outcomes are recorded in the DSAR Register and included in annual reporting.

---

## 12. Annual Reporting

### 12.1 DSAR Metrics

The Privacy Officer shall compile an annual DSAR report containing:

- Total number of DSARs received, by type and channel
- Average response time (days from receipt to fulfilment)
- Number of requests fulfilled, partially fulfilled, and refused
- Number of exemptions invoked, by category
- Number of OAIC complaints received and outcomes
- Number of identity verification failures
- Trends and year-on-year comparisons

### 12.2 Reporting Period

The reporting period aligns with the financial year (1 July to 30 June). The annual report is due by 31 August each year.

### 12.3 Distribution

The annual DSAR report is provided to:

- Executive Leadership
- Legal Counsel
- Board of Directors (if applicable)
- Included as an input to the annual Privacy Impact Assessment review

---

## 13. Training

### 13.1 Staff Training

All ClearCompliance personnel who may receive or handle DSARs shall complete training on:

- Recognising a DSAR (formal and informal requests)
- Correct routing of DSARs to the Privacy Officer
- Identity verification requirements
- Confidentiality obligations when handling DSAR data
- Multi-tenant safeguards

### 13.2 Training Frequency

Training shall be provided:

- Upon onboarding of new personnel
- Annually as a refresher
- When this procedure is materially updated

---

## 14. Related Documents

| Document | ID | Relevance |
|----------|-----|-----------|
| Privacy Policy | PP-001 | External privacy notice informing individuals of their rights |
| Data Processing Agreement | DPA-001 | Processor obligations for assisting with DSARs |
| Privacy Impact Assessment | PIA-001 | Identifies data held and processing activities |
| Data Breach Response Plan | DBRP-001 | Escalation path for DSARs that reveal breaches |
| TFN Handling Policy | TFN-001 | Special handling for TFN-related requests |
| Data Retention Policy | — | Retention periods governing deletion eligibility |
| Information Security Policy | ISP-001 | Security controls protecting DSAR data |
| Terms of Use | TOU-001 | Contractual basis for data processing |

---

*End of DSAR Procedure DSAR-001*
