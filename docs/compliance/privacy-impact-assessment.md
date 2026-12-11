> [!WARNING]
> **DRAFT PIA — NOT APPROVED OR CURRENT ATO EVIDENCE.**
>
> This assessment is dated 6 February 2026 and contains APP-control claims marked “Implemented” while Privacy Officer, Security Lead, Legal and Executive approval fields remain pending. It predates the 30 November 2026 security audit and the current ATO DSP evidence review. It does not establish that the actual hosting, AI, telemetry, support or subprocessor data flows have been assessed. Do not submit it as a completed PIA. Reassess actual current data flows and obtain sign-off from the real accountable owner.
>
> Current gap register: docs/dsp/02-OSF-EVIDENCE-REGISTER.md.
>
> ---
>
# Privacy Impact Assessment (PIA)

## System: ClearCompliance APGMS
## Assessment Date: 2026-02-06
## Assessor: Systems Architecture Team

---

## 1. System Description

ClearCompliance APGMS is a multi-tenant compliance control plane for managing Australian PAYGW, GST, and Superannuation obligations. The system processes payroll and financial transaction data to calculate tax obligations, manage compliance periods, and generate regulatory evidence packs.

## 2. Personal Information Inventory

| Data Category | Fields | Sensitivity | Retention |
|---------------|--------|-------------|-----------|
| User Identity | userId, email, name, role | Medium | Active account lifetime |
| Organisation | orgId, name | Low | Account lifetime |
| Payroll Data | Gross amounts, tax withheld, pay periods | High | Period + 7 years |
| Financial Transactions | Ledger entries, account balances | High | Period + 7 years |
| Audit Trail | User actions, timestamps, IP addresses | Medium | 7 years |
| Regulator Access | Token usage, access timestamps | Medium | Token lifetime + 1 year |

## 3. Data Flow Analysis

### Collection
- Payroll data ingested via connector integrations (Xero, MYOB, STP)
- User actions recorded in audit log
- Regulator access via time-limited bearer tokens

### Processing
- Tax calculations using deterministic plugin-based calculators
- Reconciliation of expected vs actual allocations
- Evidence pack generation with cryptographic signing

### Storage
- PostgreSQL database with per-organisation scoping
- Connector credentials encrypted with AES-256-GCM
- Evidence packs include SHA-256 file checksums

### Disclosure
- Regulator portal: read-only access via scoped tokens
- Evidence packs: downloadable by authorised users
- No data shared with third parties beyond ATO reporting

## 4. Privacy Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation | Residual Risk |
|------|-----------|--------|------------|---------------|
| Unauthorised access to payroll data | Medium | High | RBAC enforcement on all routes, per-org tenant isolation | Low |
| Cross-tenant data leakage | Low | Critical | Organisation-scoped queries, tenant context middleware | Low |
| Credential exposure | Low | High | AES-256-GCM encryption, key versioning, rotation runbook | Low |
| Excessive data retention | Medium | Medium | Period archival mechanism, retention policies | Medium |
| Audit log tampering | Low | High | Prisma middleware blocks update/delete, ED25519 signing | Low |
| Regulator over-access | Low | Medium | Time-limited tokens, read-only role enforcement | Low |

## 5. Privacy Principles Compliance

### APPs (Australian Privacy Principles)

| APP | Requirement | Status |
|-----|-------------|--------|
| APP 1 | Open and transparent management | Implemented — audit trail, evidence packs |
| APP 3 | Collection of solicited personal information | Implemented — only collects data necessary for tax compliance |
| APP 6 | Use or disclosure | Implemented — data used only for tax calculation and regulatory reporting |
| APP 8 | Cross-border disclosure | N/A — all data stored in AU jurisdiction |
| APP 11 | Security of personal information | Implemented — encryption at rest, RBAC, immutability controls |
| APP 12 | Access to personal information | Implemented — users can view their org data via API |
| APP 13 | Correction of personal information | Partial — ledger entries are append-only (corrections via reversal entries) |

## 6. Recommendations

1. **Implement data retention automation** — Auto-archive periods older than 7 years
2. **Add data export capability** — Support APP 12 right of access requests
3. **Enhance audit logging** — Include request/response payloads for sensitive operations
4. **Regular access reviews** — Quarterly review of user roles and regulator tokens
5. **Penetration testing** — Annual security assessment by independent auditor

## 7. Sign-off

| Reviewer | Role | Status | Date | Signature |
|----------|------|--------|------|-----------|
| — | Privacy Officer | Pending Review | — | — |
| — | Security Lead / CISO | Pending Review | — | — |
| — | Legal Counsel | Pending Review | — | — |
| — | CEO / Executive Sponsor | Pending Approval | — | — |

### Sign-off Criteria
- **Privacy Officer:** Confirms data inventory is complete, APP mapping is accurate, and residual risks are acceptable
- **Security Lead:** Confirms technical controls (encryption, RBAC, tenant isolation, audit logging) adequately mitigate identified privacy risks
- **Legal Counsel:** Confirms compliance with Privacy Act 1988, APP obligations, and NDB scheme readiness
- **Executive Sponsor:** Accepts residual privacy risk and approves system operation

### Review Schedule
This PIA must be reviewed:
- Annually (next review: 2027-02-06)
- When new categories of personal information are collected
- When new data processors or recipients are added
- When a privacy incident occurs
- When relevant legislation changes

## 8. Related Documents

| Document | Reference |
|----------|-----------|
| Privacy Policy | PP-001 (`docs/governance/privacy-policy.md`) |
| Information Security Policy | ISP-001 (`docs/governance/information-security-policy.md`) |
| Data Retention & Destruction Policy | DRP-001 (`docs/governance/data-retention-policy.md`) |
| Incident Response Runbook | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| Customer Data Segregation | `docs/compliance/customer-data-segregation.md` |

---
*Privacy Impact Assessment v1.0 — ClearCompliance APGMS*
*Document ID: PIA-001*
