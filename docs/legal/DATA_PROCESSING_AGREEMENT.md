# Data Processing Agreement

> **Last verified:** 24 February 2026 | **Codebase:** v1.37.0 | **Status:** New document

**Document ID:** DPA-001
**Version:** 1.0
**Classification:** Confidential
**Owner:** Privacy Officer / Legal Counsel
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Parties

This Data Processing Agreement ("DPA") is entered into between:

**Data Controller ("Customer"):**
The entity identified in the applicable ClearCompliance Service Agreement or Order Form.

**Data Processor ("ClearCompliance"):**
ClearCompliance Pty Ltd
ABN: [INPUT REQUIRED: ClearCompliance ABN]
Registered Address: [INPUT REQUIRED: ClearCompliance registered business address]

This DPA forms part of, and is subject to, the ClearCompliance Terms of Use (TOU-001) and any applicable Service Agreement between the parties.

---

## 2. Definitions

| Term | Meaning |
|------|---------|
| **APPs** | Australian Privacy Principles under the Privacy Act 1988 (Cth) |
| **Data Breach** | An eligible data breach as defined in Part IIIC of the Privacy Act 1988 |
| **Data Subject** | An identified or reasonably identifiable individual whose Personal Data is processed |
| **OAIC** | Office of the Australian Information Commissioner |
| **Personal Data** | Personal information as defined in s6 of the Privacy Act 1988 (Cth) |
| **Processing** | Any operation performed on Personal Data, including collection, use, storage, disclosure, and destruction |
| **Sub-processor** | A third party engaged by ClearCompliance to process Personal Data on behalf of the Customer |
| **Platform** | The ClearCompliance Australian PAYGW and GST Management System (APGMS), including web application, API, desktop application, and mobile application |

---

## 3. Subject Matter and Duration

### 3.1 Subject Matter

This DPA governs the processing of Personal Data by ClearCompliance on behalf of the Customer in connection with the provision of the ClearCompliance APGMS platform and related services.

### 3.2 Duration

This DPA shall remain in effect for the duration of the Service Agreement between the parties. Obligations relating to confidentiality and data return or deletion survive termination.

### 3.3 Governing Law

This DPA is governed by the laws of [INPUT REQUIRED: Australian state, e.g., New South Wales] and the Privacy Act 1988 (Cth). For Customers subject to the European Union General Data Protection Regulation (GDPR), the supplementary provisions in Section 16 apply.

---

## 4. Nature and Purpose of Processing

ClearCompliance processes Personal Data solely for the following purposes:

1. **Tax compliance calculations** — Computing PAYGW withholding, GST obligations, superannuation guarantee, FBT, PAYG Instalments, Fuel Tax Credits, Wine Equalisation Tax, and Luxury Car Tax using ATO-published rates and schedules
2. **BAS preparation** — Aggregating financial data to pre-populate Business Activity Statement fields for Customer review
3. **Evidence generation** — Creating cryptographically signed evidence packs for regulatory audit and compliance verification
4. **Period management** — Managing compliance periods, reconciliation, and period locking workflows
5. **Data ingestion** — Importing payroll, financial, and banking data from Customer-authorised third-party connectors (accounting software, payroll systems, bank feeds)
6. **AI-assisted compliance** — Anomaly detection, forecasting, and compliance chatbot features (only when enabled by Customer)
7. **Audit trail** — Recording user actions and system events for security and compliance auditability
8. **Payment facilitation** — Processing outbound payments to the ATO via PayTo, BPAY, NPP, or EFT (when enabled by Customer)

ClearCompliance shall not process Personal Data for any purpose other than those described above, unless instructed by the Customer in writing or required by applicable law.

---

## 5. Types of Personal Data

The following categories of Personal Data are processed under this DPA:

| Category | Data Elements | Sensitivity |
|----------|---------------|-------------|
| **Identity Data** | Full name, email address, user role | Medium |
| **Organisation Data** | Business name, ABN, registered address | Low |
| **Tax Identifiers** | Tax File Numbers (TFN) — transient processing only, never stored (see TFN-001) | High |
| **Payroll Data** | Gross wages, tax withheld, superannuation amounts, pay period dates, employment type | High |
| **Financial Data** | Ledger entries, account balances, transaction amounts, allocations | High |
| **Banking Data** | Bank account BSB, account number, account name (for trust accounts and PayTo) | High |
| **Employer/Employee Relationships** | Employer entity, employee associations, contractor status | Medium |
| **Authentication Data** | Password hashes (bcrypt), JWT tokens, refresh tokens (SHA-256 hashed) | High |
| **Connector Credentials** | OAuth2 tokens, API keys for third-party integrations (AES-256-GCM encrypted) | High |
| **Audit Data** | User actions, timestamps, IP addresses, request metadata | Medium |

---

## 6. Categories of Data Subjects

Personal Data processed under this DPA relates to the following categories of individuals:

- **Business owners and directors** — Individuals who operate or direct Customer organisations
- **Employees** — Individuals employed by Customer organisations whose payroll data is processed
- **Contractors** — Independent contractors whose payment data is processed
- **BAS agents and tax agents** — Registered agents who access the Platform on behalf of Customer organisations
- **Platform end users** — Individuals authorised by the Customer to access the Platform
- **Regulators** — Authorised representatives of the ATO or other regulatory bodies who access the Platform via time-limited, read-only tokens

---

## 7. Obligations of the Processor

### 7.1 Lawful Processing

ClearCompliance shall:

(a) Process Personal Data only on the documented instructions of the Customer, unless required to do so by Australian law, in which case ClearCompliance shall inform the Customer of that legal requirement before processing (unless the law prohibits such notification).

(b) Not process Personal Data for its own purposes, including marketing, profiling, or sale to third parties.

(c) Ensure that persons authorised to process Personal Data have committed to confidentiality obligations or are under an appropriate statutory obligation of confidentiality.

### 7.2 Security Measures

ClearCompliance shall implement and maintain the technical and organisational measures described in Schedule B of this DPA, including but not limited to:

- AES-256-GCM encryption for sensitive data at rest (connector credentials, banking details)
- TLS 1.2+ encryption for all data in transit
- Multi-tenant isolation with organisationId-scoped queries across 32 database models
- Role-based access control (RBAC) with least-privilege enforcement
- JWT-based authentication with 15-minute access token expiry
- Bcrypt password hashing with appropriate work factor
- Immutable audit log and ledger entries (enforced via Prisma middleware)
- Soft-delete mechanisms preventing permanent data loss

These measures are documented in the Information Security Policy (ISP-001) and assessed in the Privacy Impact Assessment (PIA-001).

### 7.3 Sub-processor Management

(a) The Customer provides general authorisation for ClearCompliance to engage sub-processors listed in Schedule C and the Sub-processor List (SPL-001).

(b) ClearCompliance shall provide the Customer with at least 30 days' advance written notice before engaging any new sub-processor, including the sub-processor's identity, location, and scope of processing.

(c) The Customer may object to a new sub-processor within 14 days of receiving notice. If the Customer objects on reasonable grounds, ClearCompliance shall either not engage the sub-processor for the Customer's data or offer the Customer the right to terminate without penalty.

(d) ClearCompliance shall impose data protection obligations on sub-processors that are no less protective than those set out in this DPA.

(e) ClearCompliance remains fully liable to the Customer for the performance of each sub-processor's obligations.

### 7.4 Assistance with Data Subject Rights

ClearCompliance shall, taking into account the nature of the processing, assist the Customer by appropriate technical and organisational measures to fulfil the Customer's obligations to respond to Data Subject requests exercising their rights under the Privacy Act 1988, including:

- **Access requests** (APP 12) — Providing the Customer with the ability to export all Personal Data held for a specific Data Subject within the Customer's tenant
- **Correction requests** (APP 13) — Supporting correction of user account data; ledger corrections via reversal entries (immutable ledger design)
- **Deletion requests** — Executing deletion in accordance with Section 12 of this DPA, subject to mandatory retention obligations

ClearCompliance shall respond to Customer requests for assistance within 5 business days. Procedures for Data Subject Access Requests are documented in the DSAR Procedure (DSAR-001).

### 7.5 Data Breach Notification

(a) ClearCompliance shall notify the Customer without undue delay, and in any event within 72 hours, after becoming aware of a Personal Data breach affecting the Customer's data.

(b) The notification shall include, to the extent available:
- A description of the nature of the breach
- The categories and approximate number of Data Subjects affected
- The categories and approximate volume of Personal Data records affected
- The likely consequences of the breach
- The measures taken or proposed to address the breach

(c) ClearCompliance shall cooperate with the Customer and take reasonable steps to assist in the investigation, mitigation, and remediation of each breach.

(d) ClearCompliance's data breach response procedures are documented in the Data Breach Response Plan (DBRP-001) and the Breach Notification Procedure.

### 7.6 Data Protection Impact Assessments

ClearCompliance shall, taking into account the nature of processing and the information available, provide reasonable assistance to the Customer in conducting data protection impact assessments and prior consultations with the OAIC, where required under applicable law.

---

## 8. Cross-Border Transfers

### 8.1 Data Residency

All Personal Data processed by ClearCompliance is stored and processed within Australia, specifically in the AWS Asia Pacific (Sydney) region (ap-southeast-2).

### 8.2 Transfer Restrictions

ClearCompliance shall not transfer Personal Data outside Australia without the prior written consent of the Customer. In the event that a transfer is necessary (for example, to a sub-processor located outside Australia), ClearCompliance shall:

(a) Ensure the recipient is subject to a law or binding scheme that provides comparable privacy protections to the APPs (APP 8).

(b) Take reasonable steps to ensure the recipient does not breach the APPs in relation to the transferred data.

(c) Provide the Customer with details of the transfer, including the destination country and applicable safeguards.

### 8.3 AI Processing

When the Customer enables AI-assisted compliance features (anomaly detection, forecasting, compliance chatbot), queries may be transmitted to Anthropic's Claude API. ClearCompliance ensures that:

- No TFN data is included in AI queries (per TFN-001)
- AI queries are anonymised to the extent practicable
- Anthropic's data processing terms prohibit retention or use of Customer data for training
- The Customer may disable AI features at any time via organisation settings

---

## 9. Audit Rights

### 9.1 Right to Audit

The Customer has the right to audit ClearCompliance's compliance with this DPA, subject to the following conditions:

(a) The Customer shall provide at least 30 days' written notice of an audit request.

(b) Audits shall be conducted during normal business hours and shall not unreasonably disrupt ClearCompliance's operations.

(c) Audits shall be limited to once per calendar year, unless a data breach has occurred or a regulatory authority requires additional audits.

(d) The Customer may use a qualified, independent third-party auditor, subject to ClearCompliance's approval (not to be unreasonably withheld) and the auditor's execution of a confidentiality agreement.

### 9.2 Audit Facilitation

ClearCompliance shall make available to the Customer all information reasonably necessary to demonstrate compliance with this DPA, including:

- Security audit reports and penetration test summaries
- SOC 2 Type II reports (when available)
- ISO 27001 certification status (per iso27001-gap-assessment.md)
- Sub-processor agreements and assessments
- Data breach incident records (redacted for other customers)

### 9.3 Regulatory Audits

If a regulatory authority (including the OAIC or ATO) requires an audit of ClearCompliance's processing activities, ClearCompliance shall cooperate fully with the audit and notify the Customer promptly (unless prohibited by law).

---

## 10. Confidentiality

### 10.1 Obligations

ClearCompliance shall:

(a) Treat all Personal Data received from the Customer as confidential.

(b) Not disclose Personal Data to any third party except as permitted under this DPA or as required by law.

(c) Ensure that all personnel who access Personal Data are bound by confidentiality obligations and have received appropriate training on data protection requirements.

### 10.2 Exceptions

The confidentiality obligations in this section do not apply to information that:

(a) Is or becomes publicly available through no fault of ClearCompliance.

(b) Was lawfully in ClearCompliance's possession before disclosure by the Customer.

(c) Is independently developed by ClearCompliance without reference to the Customer's Personal Data.

(d) Is required to be disclosed by law, court order, or regulatory authority, provided ClearCompliance gives the Customer prompt written notice (where legally permitted).

---

## 11. Liability and Indemnification

### 11.1 Processor Liability

ClearCompliance shall be liable for damage caused by processing that does not comply with the obligations of this DPA or the Customer's lawful instructions. ClearCompliance shall be exempt from liability if it demonstrates that it is not in any way responsible for the event giving rise to the damage.

### 11.2 Indemnification

ClearCompliance shall indemnify and hold harmless the Customer from and against any losses, damages, costs, and expenses (including reasonable legal fees) arising from:

(a) ClearCompliance's breach of this DPA.

(b) Any act or omission of a sub-processor engaged by ClearCompliance that results in a breach of this DPA.

(c) Any regulatory fine or penalty imposed on the Customer as a direct result of ClearCompliance's failure to comply with its obligations under this DPA.

### 11.3 Limitation

The total aggregate liability of ClearCompliance under this DPA shall not exceed [INPUT REQUIRED: liability cap amount, e.g., the fees paid by Customer in the preceding 12 months, or a specific dollar amount]. This limitation does not apply to liability that cannot be excluded under Australian Consumer Law.

### 11.4 Australian Consumer Law

Nothing in this DPA excludes, restricts, or modifies any consumer guarantee under the Australian Consumer Law (Schedule 2 of the Competition and Consumer Act 2010) that cannot be excluded, restricted, or modified by agreement.

---

## 12. Term, Termination, and Data Return

### 12.1 Term

This DPA commences on the Effective Date and continues for the duration of the Service Agreement.

### 12.2 Data Return

Upon termination of the Service Agreement, ClearCompliance shall, at the Customer's election:

(a) Return all Personal Data to the Customer in a standard, machine-readable format (JSON or CSV) within 30 days of the Customer's written request; or

(b) Delete all Personal Data within 30 days of the Customer's written request, and provide written confirmation of deletion.

### 12.3 Retention Exceptions

ClearCompliance may retain Personal Data beyond termination only where:

(a) Required by Australian law (for example, audit trail records required to be retained for 7 years under the Taxation Administration Act 1953).

(b) Required for the establishment, exercise, or defence of legal claims.

(c) Contained in routine backup systems, provided such data is deleted when the backup rotation cycle completes (maximum 90 days).

ClearCompliance shall notify the Customer of any retention required under this section and shall continue to protect retained data in accordance with this DPA.

### 12.4 Surviving Obligations

Sections 7.5 (Data Breach Notification), 10 (Confidentiality), 11 (Liability), and 12 (Data Return) shall survive termination of this DPA.

---

## 13. General Provisions

### 13.1 Amendments

This DPA may only be amended by written agreement signed by both parties.

### 13.2 Entire Agreement

This DPA, together with the Service Agreement and the Schedules attached hereto, constitutes the entire agreement between the parties with respect to the subject matter hereof.

### 13.3 Severability

If any provision of this DPA is found to be invalid or unenforceable, the remaining provisions shall continue in full force and effect.

### 13.4 Notices

All notices under this DPA shall be in writing and sent to:

**ClearCompliance:**
Email: [INPUT REQUIRED: privacy or legal contact email address]
Address: [INPUT REQUIRED: ClearCompliance registered business address]

**Customer:**
As specified in the applicable Service Agreement or Order Form.

### 13.5 Dispute Resolution

Any dispute arising under this DPA shall be resolved in accordance with the dispute resolution provisions of the Service Agreement. If no such provisions exist, the parties agree to attempt resolution through good faith negotiation before commencing legal proceedings.

---

## 14. Related Documents

| Document | ID | Relevance |
|----------|-----|-----------|
| Terms of Use | TOU-001 | Service terms and liability limitations |
| Privacy Policy | PP-001 | External privacy notice |
| Privacy Impact Assessment | PIA-001 | APP compliance analysis |
| Information Security Policy | ISP-001 | Technical and organisational measures |
| Data Breach Response Plan | DBRP-001 | Breach notification procedures |
| TFN Handling Policy | TFN-001 | Tax File Number processing controls |
| Sub-processor List | SPL-001 | Current sub-processor register |
| DSAR Procedure | DSAR-001 | Data Subject request handling |
| Vendor Management Policy | VMP-001 | Sub-processor assessment framework |

---

## 15. Signatures

**ClearCompliance Pty Ltd**

Name: [INPUT REQUIRED: authorised signatory name]
Title: [INPUT REQUIRED: authorised signatory title]
Date: _______________
Signature: _______________

**Customer**

Name: _______________
Title: _______________
Date: _______________
Signature: _______________

---

## 16. GDPR Supplementary Provisions

For Customers established in the European Economic Area (EEA) or United Kingdom, or where the processing of Personal Data is otherwise subject to the GDPR or UK GDPR, the following supplementary provisions apply:

### 16.1 Legal Basis

References to the Privacy Act 1988 in this DPA shall be read as including corresponding obligations under the GDPR (Regulation (EU) 2016/679) or UK GDPR, as applicable.

### 16.2 Standard Contractual Clauses

Where Personal Data is transferred from the EEA or UK to Australia, the parties agree to execute the European Commission's Standard Contractual Clauses (Module Two: Controller to Processor) or the UK International Data Transfer Agreement, as applicable.

### 16.3 Data Protection Officer

ClearCompliance's point of contact for GDPR matters is:
Email: [INPUT REQUIRED: DPO or privacy contact email address]

---

## Schedule A — Processing Details

| Element | Detail |
|---------|--------|
| **Subject matter** | Tax compliance calculation, BAS preparation, evidence generation, and payment facilitation |
| **Duration** | Duration of the Service Agreement |
| **Nature of processing** | Collection, storage, computation, aggregation, retrieval, transmission, and deletion |
| **Purpose** | Provision of the ClearCompliance APGMS platform services as described in Section 4 |
| **Data categories** | As described in Section 5 |
| **Data subjects** | As described in Section 6 |
| **Data location** | AWS ap-southeast-2 (Sydney, Australia) |
| **Retention** | Active account lifetime + 7 years for statutory records; 30 days post-termination for data return |

---

## Schedule B — Technical and Organisational Measures

### B.1 Encryption

| Measure | Implementation |
|---------|----------------|
| Encryption at rest | AES-256-GCM for connector credentials and sensitive fields; PostgreSQL database encryption |
| Encryption in transit | TLS 1.2+ enforced on all API endpoints and web application |
| Key management | Environment-scoped encryption keys with rotation capability |

### B.2 Access Control

| Measure | Implementation |
|---------|----------------|
| Authentication | JWT access tokens (15-minute expiry) + SHA-256 hashed refresh tokens (7-day expiry) |
| Password storage | Bcrypt hashing with appropriate work factor |
| RBAC | Role-based access control (OWNER, ADMIN, MEMBER, REGULATOR) with per-endpoint permission checks |
| Tenant isolation | Prisma middleware injects organisationId filter on all queries across 32 models |
| API authorisation | Bearer token + tenant context validation on every request |

### B.3 Data Integrity

| Measure | Implementation |
|---------|----------------|
| Immutable records | Prisma middleware blocks update/delete on LedgerEntry and AuditLog models |
| Soft delete | Account, Obligation, Alert, and Incident models use soft-delete (deletedAt timestamp) |
| Evidence packs | Cryptographically signed with SHA-256 checksums |
| Audit trail | Complete audit log of user actions, timestamps, and request metadata |

### B.4 Availability and Resilience

| Measure | Implementation |
|---------|----------------|
| Infrastructure | AWS ECS Fargate (target deployment) with auto-scaling |
| Database | PostgreSQL with automated backups and point-in-time recovery |
| Disaster recovery | Documented in disaster-recovery-bcp.md |
| Monitoring | Health check endpoints, performance metrics, error rate monitoring |

### B.5 Incident Management

| Measure | Implementation |
|---------|----------------|
| Breach detection | Security audit logging, anomaly detection |
| Response plan | Data Breach Response Plan (DBRP-001) with defined phases |
| Notification | 72-hour notification commitment to affected Customers |
| Post-incident | Root cause analysis, remediation, and Customer communication |

---

## Schedule C — Approved Sub-processors

Refer to the Sub-processor List (SPL-001) for the current, maintained register. As at the Effective Date, the following sub-processors are approved:

| Sub-processor | Purpose | Data Processed | Location |
|---------------|---------|----------------|----------|
| Amazon Web Services (AWS) | Cloud infrastructure (ECS, RDS, S3) | All application data | ap-southeast-2 (Sydney, AU) |
| Anthropic | AI compliance features (optional) | Anonymised compliance queries (no TFN/PII where practicable) | United States (see Section 8.3) |

Changes to this list are governed by Section 7.3 of this DPA and the Sub-processor List (SPL-001).

---

*End of Data Processing Agreement DPA-001*
