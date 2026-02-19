# Data Handling and Privacy Compliance

**Document ID:** DHP-001
**Version:** 1.0
**Classification:** External
**Owner:** Privacy Officer / CISO
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-17
**Next Review:** 2026-08-17

---

## 1. Purpose

This document describes how ClearCompliance Pty Ltd ("ClearCompliance") handles, stores, processes, and protects data received from external platform APIs. It is intended for API partners, data providers, and platform operators whose customers authorise ClearCompliance to access their data via published APIs.

ClearCompliance operates an Australian PAYGW and GST Management System (APGMS) that ingests financial, payroll, and tax-related data from accounting platforms, payroll systems, bank feeds, and payment gateways. This document provides transparency into the data lifecycle from ingestion through processing, storage, retention, and eventual destruction.

This policy applies to data received from all integrated platforms, including but not limited to: Xero, MYOB, QuickBooks, Reckon, Employment Hero, KeyPay, Square, Tyro, and CDR-accredited data holders (banks).

---

## 2. Data Classification

ClearCompliance classifies all data into four tiers, with handling requirements escalating by sensitivity.

### Tier 1 — Critical

| Attribute | Detail |
|-----------|--------|
| **Examples** | OAuth access/refresh tokens, API keys, AES-256-GCM encryption keys, TOTP secrets, user passwords (bcrypt hashed) |
| **Encryption** | AES-256-GCM with key versioning; passwords stored as bcrypt hashes (never reversible) |
| **Logging** | Never logged in plaintext; credential operations recorded in audit trail without secret values |
| **Access** | Restricted to OWNER and ADMIN roles via RBAC; programmatic access only through encrypted credential store |
| **Retention** | Active while integration is connected; purged on disconnect (see Section 7) |

### Tier 2 — Sensitive

| Attribute | Detail |
|-----------|--------|
| **Examples** | Financial transactions, ledger entries, tax calculations (PAYGW, GST, Super), payroll data (gross wages, tax withheld), ABNs, TFNs, BAS return data, PayTo agreements and payment records |
| **Encryption** | Encrypted at rest (AWS EBS AES-256 volume encryption); encrypted in transit (TLS 1.3) |
| **Isolation** | Multi-tenant isolation enforced by Prisma middleware on 27 database models; every query automatically scoped to the authenticated organisation |
| **Access** | Role-based access control (6 roles, 48 granular permissions); cross-tenant access returns HTTP 404 to prevent enumeration |
| **Retention** | 7 years from end of financial year (aligned with ATO record-keeping obligations under TAA 1953 s.262A) |

### Tier 3 — Internal

| Attribute | Detail |
|-----------|--------|
| **Examples** | Audit logs, system metrics, connector sync logs, security audit logs, application configuration |
| **Access** | Access-controlled via RBAC; audit logs are immutable (Prisma middleware blocks update and delete operations on AuditLog and LedgerEntry models) |
| **Integrity** | SHA-256 hash chaining on audit logs and ledger entries |
| **Retention** | Audit logs: 7 years (immutable); application access logs: 12 months; system metrics: per operational policy |

### Tier 4 — Public

| Attribute | Detail |
|-----------|--------|
| **Examples** | Marketing content, public documentation, API reference, open-source licence attributions |
| **Handling** | No access restrictions; published on company website and documentation portal |

---

## 3. Data Ingestion

### 3.1 Authorisation

All data ingestion occurs via OAuth 2.0-authorised API calls. The customer initiates the connection through the provider's standard OAuth consent screen (e.g., Xero's OAuth 2.0 authorisation code flow). ClearCompliance does not access any data without explicit customer consent granted through the provider's authorisation mechanism.

Supported authentication methods per provider:

| Provider | Auth Method |
|----------|-------------|
| Xero | OAuth 2.0 (authorisation code) |
| MYOB | OAuth 2.0 (authorisation code) |
| QuickBooks | OAuth 2.0 (authorisation code) |
| Reckon | API Key |
| Employment Hero | API Key |
| KeyPay | API Key |
| Square | OAuth 2.0 (authorisation code) |
| CDR / Open Banking | OAuth 2.0 (authorisation code, CDR-compliant) |

### 3.2 Data Normalisation

Transaction data received from external APIs is normalised to an internal `Transaction` interface before storage:

| Field | Description |
|-------|-------------|
| `externalId` | External system's unique transaction identifier |
| `date` | Transaction date |
| `amountCents` | Amount in cents (positive = credit, negative = debit) |
| `description` | Transaction description from source system |
| `category` | Category (if provided by external system) |
| `externalAccountId` | External account identifier for mapping |
| `metadata` | Additional structured metadata from external system (e.g., Xero line items) |

Source-specific fields that are not relevant to tax compliance are not stored. Only data necessary for PAYGW, GST, Superannuation, FBT, and BAS calculations is retained (data minimisation per APP 3).

### 3.3 Deduplication

Every ingested transaction is assigned a deterministic idempotency key using the format:

```
connector:{integrationId}:{externalId}
```

Before creating a ledger entry, the system checks for an existing entry with the same idempotency key within the organisation's scope. Duplicate transactions are skipped and logged. This prevents double-counting in tax calculations when connectors re-fetch overlapping date ranges.

### 3.4 Batch Processing

Transactions are processed in batches of 50 within a single database transaction. If any transaction within a batch fails validation, that individual transaction is marked as failed while the remaining transactions in the batch proceed. Batch results (imported, skipped, failed counts) are recorded in the audit trail.

### 3.5 GST Line-Item Decomposition

For providers that supply line-item detail (e.g., Xero `LineItems` with `TaxAmount` fields), ClearCompliance automatically extracts GST amounts and creates separate GST ledger entries. This decomposition ensures accurate BAS preparation by capturing the tax component of transactions that are not themselves classified as GST-specific.

Each decomposed GST entry receives its own idempotency key (`{originalKey}:gst`) to prevent duplication.

---

## 4. Data Storage

### 4.1 Database

| Attribute | Detail |
|-----------|--------|
| **Engine** | PostgreSQL 15+ |
| **Encryption at rest** | AWS EBS volume encryption (AES-256); all database volumes encrypted |
| **Encryption in transit** | TLS 1.3 enforced for all database connections |
| **Backup** | Automated daily backups with point-in-time recovery; encrypted snapshots in the same AWS region (ap-southeast-2) |

### 4.2 Multi-Tenant Isolation

ClearCompliance uses a shared-database, shared-schema multi-tenancy model with application-level isolation enforced by Prisma ORM middleware.

| Control | Detail |
|---------|--------|
| **Scoped models** | 27 database models have tenant isolation enforced via `organisationId` |
| **Query injection** | Prisma middleware automatically injects `organisationId` into every `CREATE`, `READ`, `UPDATE`, and `DELETE` operation |
| **Organisation ID source** | Derived exclusively from the authenticated session (JWT claim); never accepted from client input |
| **Cross-tenant behaviour** | Queries for resources belonging to another organisation return HTTP 404 (not 403), preventing resource enumeration |
| **Defence in depth** | Database indexes include `organisationId`; no cross-organisation foreign keys exist in the schema |

No cross-tenant data access is possible. The organisation scope is enforced at the ORM layer before any SQL is executed.

### 4.3 Connector Credential Storage

| Attribute | Detail |
|-----------|--------|
| **Algorithm** | AES-256-GCM with authenticated encryption |
| **Key management** | Encryption key stored as environment variable; key versioning supports rotation without re-encrypting all credentials simultaneously |
| **Stored fields** | OAuth tokens (access + refresh), API keys, client secrets — all encrypted before database write |
| **Plaintext exposure** | Credentials are decrypted only at the moment of API call execution; never logged, never included in error messages or API responses |

### 4.4 Desktop Application

For the ClearCompliance desktop application (Electron-based):

- Data is stored in an embedded PostgreSQL instance on the user's local machine
- No data is transmitted to cloud infrastructure unless the user explicitly configures cloud sync
- All storage protections (encryption, tenant isolation) apply identically to the embedded database
- The user retains full physical control of their data

---

## 5. Data Processing

### 5.1 Tax Calculations

All tax calculations (PAYGW withholding, GST, Superannuation Guarantee, FBT) are **deterministic and reproducible**. Given the same inputs, the system produces byte-identical outputs regardless of execution time, server instance, or invocation count. This property is formally documented and verified by golden-fixture tests (see `docs/integrity/determinism-proof.md`).

Tax calculation sources:
- PAYGW: ATO-published NAT 1004 (Schedule 1) coefficient tables
- GST: Ledger entry aggregation per BAS label
- Superannuation: SG rate applied to ordinary time earnings
- FBT: 47% rate with Type 1 (2.0802) and Type 2 (1.8868) gross-up factors

### 5.2 BAS Preparation

Business Activity Statements are prepared automatically from ledger entries, with support for:
- 14-field manual overrides (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C)
- Adjustment capability on DRAFT BAS returns
- Lodgement to the ATO only with explicit customer authorisation

### 5.3 AI Features

ClearCompliance offers optional AI-assisted features that use the Anthropic Claude API:

| Feature | Data Sent to API | Opt-In Required |
|---------|-----------------|-----------------|
| Anomaly detection | Aggregated numeric tax amounts (no PII) | Yes (requires ANTHROPIC_API_KEY configuration) |
| BAS forecasting | Historical period totals (no PII) | Yes |
| Natural language search | User query text and keyword context (no PII) | Yes |
| Compliance chatbot | Organisation-level context (no individual PII) | Yes |

**Safeguards:**
- No personally identifiable information (PII), names, TFNs, ABNs, or individual payroll records are sent to the AI API
- Only aggregated, anonymised tax amounts and compliance metadata are transmitted
- All AI features degrade gracefully to rule-based fallbacks when the API key is not configured
- AI features are entirely opt-in; no data is sent to external AI services without explicit configuration by the organisation administrator

### 5.4 Processing Location

All data processing occurs in Australian data centres:

| Component | Location |
|-----------|----------|
| Application servers | AWS ap-southeast-2 (Sydney, Australia) |
| Database | AWS ap-southeast-2 (Sydney, Australia) |
| Backups | AWS ap-southeast-2 (Sydney, Australia) |
| AI API calls | Routed to Anthropic's API (data in transit encrypted via TLS 1.3; no data stored by Anthropic per their API terms) |

---

## 6. Data Retention

| Data Class | Retention Period | Start Date | Legal Basis |
|------------|-----------------|------------|-------------|
| Financial transactions and ledger entries | 7 years | End of financial year (EOFY) of period close | TAA 1953 s.262A |
| Tax calculations and BAS returns | 7 years | EOFY of calculation | TAA 1953 s.262A |
| Evidence packs | 7 years | Period lock date | Regulatory audit support |
| Audit logs | 7 years | Log creation date | Compliance auditability; immutable (cannot be modified or deleted) |
| User accounts | Account lifetime + 90 days | Deactivation date | Reactivation grace period |
| Authentication tokens — access | 15 minutes | Token issuance | Session management |
| Authentication tokens — refresh | 7 days | Token issuance | Session management |
| Connector credentials (OAuth tokens, API keys) | Active integration lifetime | Retained while integration is connected; purged on disconnect | Integration operation |
| Soft-deleted records (Account, Obligation, Alert, Incident) | 90 days | Deletion date | Recovery grace period; then permanently purged |
| Application access logs | 12 months | Log creation date | Security monitoring |
| Database backups | 90 days (daily) / 1 year (monthly) | Backup date | Disaster recovery |

Retention schedules are enforced programmatically. Data past its retention period is securely destroyed using cryptographic erasure (for encrypted data) or database purge with VACUUM (for unencrypted records). Full procedures are documented in the Data Retention and Destruction Policy (DRP-001).

---

## 7. Data Deletion / Right to be Forgotten

### 7.1 Deletion Process

When a customer organisation requests data deletion or terminates their service:

| Step | Action | Timeline |
|------|--------|----------|
| 1 | Disconnect all active integrations | Immediate |
| 2 | Purge all connector credentials (cryptographic erasure) | Immediate |
| 3 | Soft-delete organisation records (set `deletedAt` timestamp) | Immediate |
| 4 | Revoke all active authentication and regulator tokens | Immediate |
| 5 | Permanent purge of soft-deleted records | 90 days after soft delete |
| 6 | Anonymise retained audit logs (remove PII, retain event metadata) | At permanent purge |

### 7.2 Regulatory Retention Exceptions

Tax records subject to the 7-year retention requirement under the Taxation Administration Act 1953 are retained until the retention period expires, even after a deletion request. These records are:
- Marked as retention-only (not accessible via API)
- Segregated from active data
- Permanently destroyed upon retention expiry

### 7.3 Privacy Act 1988 — APP 13 Requests

ClearCompliance responds to correction and deletion requests under Australian Privacy Principle 13 within **30 calendar days**. Due to the compliance nature of the platform, ledger entries are append-only; corrections are implemented via reversal entries to maintain audit integrity.

Requests should be directed to: **privacy@clearcompliance.com.au**

---

## 8. Data Sharing / Third Parties

### 8.1 No Data Sale or Transfer

ClearCompliance does **not** sell, share, rent, trade, or transfer customer data to any third party for commercial, marketing, analytics, or advertising purposes.

### 8.2 Limited Third-Party Interactions

| Recipient | Circumstance | Data Shared | Safeguards |
|-----------|-------------|-------------|------------|
| **Australian Taxation Office (ATO)** | BAS lodgement, STP reporting — on customer's behalf with explicit authorisation | Tax return data, obligation amounts | Customer authorisation required; all lodgements audit-logged |
| **Anthropic (Claude API)** | AI features when explicitly enabled by organisation administrator | Aggregated tax amounts only; no PII, no TFNs, no ABNs, no names | TLS 1.3 in transit; no data stored by Anthropic per API terms; opt-in only |
| **AWS (infrastructure provider)** | Cloud hosting — data at rest on encrypted volumes | Encrypted data at rest; AWS has no access to decryption keys | AWS shared responsibility model; encryption keys managed by ClearCompliance |

### 8.3 Exclusions

ClearCompliance does **not** share data with:
- Advertising or programmatic ad platforms
- Analytics or tracking services (no Google Analytics, no Mixpanel, no Segment)
- Social media platforms
- Data brokers or data aggregators
- Any entity outside Australia/New Zealand (see Section 9)

---

## 9. Data Hosting Location

| Component | Region | Provider |
|-----------|--------|----------|
| **Primary infrastructure** | AWS ap-southeast-2 (Sydney, Australia) | Amazon Web Services |
| **Database** | AWS ap-southeast-2 (Sydney, Australia) | Amazon Web Services (RDS / ECS) |
| **Backups** | AWS ap-southeast-2 (Sydney, Australia) | Amazon Web Services (encrypted snapshots) |
| **Desktop application** | User's local machine | N/A (embedded PostgreSQL) |

### 9.1 Data Sovereignty

- **No data is stored outside Australia/New Zealand**
- All database replicas, backups, and snapshots reside in the AWS Sydney region (ap-southeast-2)
- The desktop application stores data locally on the user's machine with no cloud sync unless explicitly configured
- This satisfies Australian Privacy Principle 8 (cross-border disclosure of personal information)

### 9.2 CDR Data Handling

For data received under the Consumer Data Right regime (banking data from accredited data holders):
- Data is stored and processed exclusively within Australian jurisdiction
- Access is governed by the CDR consent model (purpose-limited, time-limited)
- ClearCompliance acts as an accredited data recipient (ADR) where applicable
- CDR data is not commingled with non-CDR data beyond the minimum necessary for tax compliance calculations

---

## 10. Access Controls

### 10.1 Role-Based Access Control (RBAC)

ClearCompliance enforces granular RBAC with 6 roles and 48 distinct permissions:

| Role | Description | Data Access |
|------|-------------|-------------|
| **OWNER** | Organisation owner (locked — set at signup only) | Full read/write access to all organisation data; manages users, settings, billing, regulator tokens. Cannot be invited or assigned through the platform. |
| **ADMIN** | Organisation administrator | Operational read/write; can manage team (hierarchy-restricted). Cannot reopen/delete periods, manage settings/billing, or issue regulator tokens. |
| **MEMBER** | Standard team member | Read access to most data; can create ledger entries and run calculations |
| **AGENT** | Tax/BAS agent | Cross-client read access with scoped write capabilities (BAS preparation, lodgement) |
| **REGULATOR_READONLY** | ATO/regulator representative | Read-only access to evidence packs, audit logs, periods, and BAS data via time-limited tokens |
| **SYSTEM** | Internal system operations | All capabilities (not exposed to external authentication) |

### 10.2 Tenant Isolation

Every database query is automatically scoped to the authenticated organisation by Prisma middleware. The `organisationId` is:
- Extracted from the authenticated JWT token
- Never accepted from client-supplied headers, query parameters, or request bodies
- Injected into all 30 tenant-scoped models at the ORM layer

### 10.3 Authentication

| Mechanism | Detail |
|-----------|--------|
| **Access tokens** | JWT, 15-minute expiry, signed with server-side secret |
| **Refresh tokens** | 7-day expiry, stored as SHA-256 hash in database, single-use rotation |
| **MFA — TOTP** | Time-based one-time passwords; TOTP secrets encrypted with AES-256-GCM |
| **MFA — WebAuthn** | FIDO2/WebAuthn hardware key support |
| **Regulator tokens** | Time-limited bearer tokens (7-day or 30-day maximum); revocable; stored as SHA-256 hashes |

### 10.4 Audit Trail

Every data access and modification is recorded in an immutable, hash-chained audit log:
- Audit log entries include: entity type, entity ID, action, actor user ID, timestamp, and metadata
- Prisma middleware prevents update or delete operations on AuditLog and LedgerEntry records
- Hash chaining (SHA-256) provides tamper evidence
- Evidence packs include ED25519 digital signatures for cryptographic integrity verification

---

## 11. Compliance Framework References

ClearCompliance maintains compliance mappings to the following frameworks. Detailed control mappings are available upon request under NDA.

| Framework | Relevance | Reference Document |
|-----------|-----------|-------------------|
| **Privacy Act 1988 (Cth)** | Australian Privacy Principles (APPs) — governs collection, use, disclosure, and security of personal information | Privacy Policy (PP-001), Privacy Impact Assessment (PIA-001) |
| **Consumer Data Right (CDR)** | Where applicable for banking data received from CDR-accredited data holders | CDR rules and standards compliance |
| **ATO DSP Operational Security Framework** | Mandatory for registered Digital Service Providers; 12 domains covering governance through privacy | DSP OSF Control Mapping Matrix (DSP-001) |
| **DSPANZ SSAM** | Security Standard for Add-on Marketplaces — applicable for marketplace-listed integrations | SSAM self-assessment |
| **ISO/IEC 27001:2022** | International standard for information security management systems; Statement of Applicability maps all Annex A controls | ISO 27001 Statement of Applicability (ISO-SOA-001) |
| **SOC 2 Type II** | Trust Services Criteria (Security, Availability, Confidentiality, Processing Integrity, Privacy) | SOC 2 TSC Mapping (SOC2-001) |
| **Taxation Administration Act 1953** | Record-keeping obligations (s.262A) — 7-year retention for tax records | Data Retention Policy (DRP-001) |
| **Notifiable Data Breaches (NDB) scheme** | Part IIIC of the Privacy Act 1988 — mandatory breach notification to OAIC and affected individuals | Privacy Policy (PP-001) Section 9 |

---

## 12. Incident Response and Breach Notification

In the event of a data security incident affecting partner data:

| Step | Action | Timeline |
|------|--------|----------|
| 1 | Contain the incident and assess scope | Immediate |
| 2 | Notify affected API partners | Within 24 hours of confirmed breach |
| 3 | Notify the OAIC (if eligible data breach under NDB scheme) | Within 30 days (or as soon as practicable) |
| 4 | Notify affected individuals | As soon as practicable after OAIC notification |
| 5 | Provide incident report to partners | Within 5 business days of containment |
| 6 | Conduct post-incident review and remediation | Within 30 days |

ClearCompliance maintains a documented Incident Response Plan with P1-P4 severity classification and a 5-phase response process: Detection, Containment, Investigation, Remediation, and Post-Incident Review.

---

## 13. Contact

For data handling enquiries, compliance audits, or privacy requests:

| Contact | Detail |
|---------|--------|
| **Privacy Officer** | privacy@clearcompliance.com.au |
| **Security Team** | security@clearcompliance.com.au |
| **Partner Integrations** | integrations@clearcompliance.com.au |

For security vulnerabilities, see `SECURITY.md` in the ClearCompliance repository.

---

## 14. Related Documents

| Document | Document ID | Classification |
|----------|-------------|----------------|
| Privacy Policy | PP-001 | Public |
| Privacy Impact Assessment | PIA-001 | Internal |
| Information Security Policy | ISP-001 | Internal |
| Data Retention and Destruction Policy | DRP-001 | Internal |
| Customer Data Segregation Architecture | CDS-001 | Internal |
| Security Architecture | SA-001 | Internal |
| DSP OSF Control Mapping Matrix | DSP-001 | Internal |
| ISO 27001 Statement of Applicability | ISO-SOA-001 | Internal |
| Determinism Proof | INT-DP-001 | Internal / Regulator Distributable |
| Risk Management Framework | RMF-001 | Internal |
| Incident Response Runbook | — | Internal |

---

## 15. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | Privacy Officer / CISO | 2026-02-17 |
| Reviewed | — | Engineering Lead | Pending |
| Reviewed | — | Legal Counsel | Pending |
| Approved | — | Executive Leadership | Pending |

**Review Schedule:** Every 6 months, or upon:
- Addition of a new API partner or connector type
- Material change to data processing practices
- Change in applicable legislation (Privacy Act, CDR rules, TAA)
- A data security incident affecting partner data

---

## 16. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-17 | Privacy Officer / CISO | Initial release |

---

*Data Handling and Privacy Compliance v1.0 -- ClearCompliance Pty Ltd*
*Document ID: DHP-001*
