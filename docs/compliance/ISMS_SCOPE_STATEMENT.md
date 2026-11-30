> **CONTROL NOTICE — LEGACY ORGANISATIONAL SCOPE, NOT AN APPROVED CURRENT ISMS SCOPE (30 November 2026).** This statement identifies ClearCompliance Pty Ltd and assigns roles, headcount, hosting and system facts that have not been verified for the proposed sole-trader applicant or current deployment. Do not use it as certification evidence until the legal entity, actual personnel, production architecture and control operation have been corrected and approved. See [docs/ato-dsp-pack/README.md](../ato-dsp-pack/README.md).

# ISMS Scope Statement

> **Last verified:** 24 February 2026 | **Codebase:** v1.43.0 | **Status:** New document

**Document ID:** ISMS-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO / Security Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document defines the scope of the Information Security Management System (ISMS) for ClearCompliance Pty Ltd, in accordance with ISO/IEC 27001:2022 Clause 4.3. It establishes the boundaries and applicability of the ISMS by documenting the organisational context (Clause 4.1), interested parties (Clause 4.2), and the specific systems, processes, locations, and data types covered.

This scope statement is a mandatory document for ISO 27001:2022 certification and serves as the foundation for all subsequent ISMS activities including risk assessment, control selection, and audit planning.

**Related documents:**
- Information Security Policy (ISP-001)
- Risk Management Framework (RMF-001)
- ISO 27001 Statement of Applicability (ISO-SOA-001)
- ISO 27001 Gap Assessment (docs/compliance/iso27001-gap-assessment.md)
- Security Architecture (SA-001)

---

## 2. Organisation Overview

### 2.1 Organisation Identity

| Field | Value |
|-------|-------|
| **Legal Name** | ClearCompliance Pty Ltd |
| **ABN** | [INPUT REQUIRED: ClearCompliance Pty Ltd ABN] |
| **ACN** | [INPUT REQUIRED: ClearCompliance Pty Ltd ACN] |
| **Industry** | Financial Technology (FinTech) -- Tax Compliance Software |
| **Product** | Australian PAYGW and GST Management System (APGMS) |
| **Platform Version** | v1.43.0 |
| **Jurisdiction** | Australia |
| **Registered Address** | [INPUT REQUIRED: Registered business address] |
| **Employees** | [INPUT REQUIRED: Current headcount] |

### 2.2 Business Description

ClearCompliance develops and operates the APGMS platform, a multi-tenant Software-as-a-Service (SaaS) application that enables Australian businesses and their tax agents to manage Pay As You Go Withholding (PAYGW), Goods and Services Tax (GST), Superannuation Guarantee, Fringe Benefits Tax (FBT), and related tax compliance obligations. The platform processes sensitive financial and taxpayer data, prepares Business Activity Statements (BAS), generates cryptographically signed evidence packs for regulatory audit, and integrates with external accounting, payroll, and banking systems.

---

## 3. Context of the Organisation (Clause 4.1)

### 3.1 Internal Issues

| Issue | Description | ISMS Impact |
|-------|-------------|-------------|
| **Early-stage startup** | Small team with limited dedicated security personnel; founder/CTO fulfils multiple roles including CISO | Resource constraints on security investment; need for proportionate controls |
| **Rapid development pace** | Frequent releases (conventional commits, CI/CD pipeline) with 462+ source files across monorepo | Change management rigour required; risk of security regression |
| **Multi-tenant architecture** | 34 tenant-scoped Prisma models with AsyncLocalStorage-based isolation; no database-level RLS yet | Cross-tenant data exposure is the highest-impact risk (R-001) |
| **Mock connector ecosystem** | All 17 connectors are currently mock implementations awaiting production integrations | Reduced attack surface today, but production connectors will introduce new trust boundaries |
| **Comprehensive test suite** | 2,853 automated tests across 165 files with 100% pass rate | Strong regression detection capability; supports secure SDLC |
| **Technical debt inventory** | Known gaps documented: no RLS, manual key rotation (MFA implemented v1.8.0) | Prioritised remediation roadmap exists (risk treatment plan) |
| **AI feature integration** | Anthropic Claude API for anomaly detection, NL search, categorisation, chatbot | Third-party data processing dependency; graceful degradation implemented |

### 3.2 External Issues

| Issue | Description | ISMS Impact |
|-------|-------------|-------------|
| **Australian regulatory environment** | ATO Digital Service Provider (DSP) requirements, Tax Agent Services Act, Privacy Act 1988 | Must maintain DSP registration; mandatory compliance obligations |
| **ATO Operational Security Framework** | DSP OSF mandates security controls across 10 domains for registered providers | Direct control requirements mapped in DSP-001 |
| **Privacy Act 1988 / APPs** | Australian Privacy Principles govern handling of personal information including Tax File Numbers | TFN handling policy required; data breach notification obligations under NDB scheme |
| **Cyber Security Act 2024** | New Australian legislation imposing cybersecurity obligations on critical infrastructure and SaaS | Mapped in CYBER_SECURITY_ACT_2024_MAPPING.md; ongoing compliance required |
| **Evolving threat landscape** | Increasing sophistication of supply chain attacks, credential stuffing, API abuse | Continuous monitoring and dependency scanning required |
| **Cloud provider dependency** | AWS ap-southeast-2 (Sydney) as sole deployment region | Single-region risk; AWS shared responsibility model applies |
| **Competitive environment** | Incumbents (Xero Tax, MYOB, Reckon) have established security postures | Security maturity is a market differentiator for enterprise clients |
| **Tax law changes** | Annual updates to PAYGW coefficients (NAT 1004), GST rules, Super Guarantee rates | Calculation engines must be updated before each financial year |

---

## 4. Interested Parties and Their Requirements (Clause 4.2)

### 4.1 Stakeholder Register

| Stakeholder | Category | Information Security Requirements | Communication Method |
|-------------|----------|-----------------------------------|---------------------|
| **Australian Taxation Office (ATO)** | Regulator | DSP OSF compliance; secure data transmission; TFN protection; audit trail integrity; incident notification within 72 hours | DSP portal; formal correspondence |
| **Office of the Australian Information Commissioner (OAIC)** | Regulator | Privacy Act compliance; APPs adherence; Notifiable Data Breaches scheme compliance; TFN handling per TFN Rule 2015 | Formal correspondence; NDB portal |
| **Client organisations** | Customers | Confidentiality of financial/tax data; service availability for BAS deadlines; data portability; tenant isolation assurance | Platform notifications; SLA |
| **Tax agents and BAS agents** | Users | Secure multi-client access; appropriate access controls; evidence integrity for client audits | Platform interface; agent access controls |
| **Employees and contractors** | Internal | Clear security policies; security awareness training; acceptable use guidelines; incident reporting channels | Internal communications; ClearLearn module |
| **Investors and shareholders** | Governance | Risk management; regulatory compliance; business continuity; incident transparency | [INPUT REQUIRED: Investor reporting cadence and method] |
| **Cloud infrastructure provider (AWS)** | Supplier | Shared responsibility model adherence; secure configuration; compliance certifications (SOC 2, ISO 27001) | AWS support; shared responsibility documentation |
| **Integration partners** | Supplier | Secure API integration; credential protection; data minimisation in transit | Vendor security assessments (VMP-001) |
| **Auditors (internal and external)** | Assurance | Access to evidence; documented controls; audit trail availability; management cooperation | Audit engagement; document access |
| **ACSC / ASD** | Advisory | Essential Eight alignment; threat intelligence consumption; incident reporting for significant events | Advisory publications; ACSC portal |

### 4.2 Requirements Traceability

| Requirement Source | Key Requirements | ISMS Document |
|--------------------|-----------------|---------------|
| ATO DSP OSF | 10 security domains (D1-D10) | DSP-001 |
| Privacy Act 1988 | 13 APPs; TFN protection; NDB scheme | PP-001, TFN Handling Policy |
| ISO 27001:2022 | Annex A controls; ISMS clauses 4-10 | ISO-SOA-001, this document |
| SOC 2 TSC | CC1-CC9, A1, C1, PI1 | SOC2_READINESS_ASSESSMENT.md |
| Cyber Security Act 2024 | Incident reporting; security standards | CYBER_SECURITY_ACT_2024_MAPPING.md |
| Client contracts | Data confidentiality; SLA; data retention | [INPUT REQUIRED: Standard client agreement reference] |

---

## 5. ISMS Scope Definition (Clause 4.3)

### 5.1 Scope Statement

The ISMS of ClearCompliance Pty Ltd covers the design, development, deployment, operation, and support of the Australian PAYGW and GST Management System (APGMS) platform, including all information assets, processes, personnel, and third-party services involved in processing, storing, and transmitting financial and tax compliance data for Australian businesses.

### 5.2 Systems and Services In Scope

| System/Service | Description | Data Classification |
|----------------|-------------|---------------------|
| **APGMS API Gateway** | Fastify REST API with 244 HTTP endpoints across 38 route files; processes tax calculations, BAS preparation, ledger operations, evidence generation | Confidential |
| **APGMS Webapp** | React + Vite single-page application with 50 pages; user interface for all compliance operations | Internal |
| **APGMS Desktop App** | Electron wrapper with embedded PostgreSQL; offline-capable desktop client | Confidential |
| **APGMS Mobile App** | Capacitor-based iOS/Android application wrapping the React webapp | Internal |
| **PostgreSQL Database** | Multi-tenant data store with 45 Prisma models, 23 enums, 34 tenant-scoped models; stores all financial, tax, and user data | Confidential |
| **Tax Calculation Engines** | 5 tax year plugins (au-2021 through au-2025) covering 9 tax types (PAYGW, GST, SUPER, FBT, PAYGI, MEDICARE, FTC, WET, LCT) | Confidential |
| **Evidence Pack System** | Ed25519-signed, SHA-256 checksummed compliance evidence bundles | Confidential |
| **Audit Log System** | Immutable, hash-chained audit trail for all state-changing operations | Confidential |
| **Connector Framework** | 17 connector adapters (mock) for banks, accounting software, payroll systems, ATO portal, payment gateways | Confidential |
| **AI/ML Features** | Anomaly detection, BAS forecasting, NL search, smart categorisation, compliance chatbot (Anthropic Claude API) | Confidential |
| **ClearLearn Module** | 20 built-in compliance training courses (62 lessons) with progress tracking and certification | Internal |
| **Authentication System** | JWT access tokens (15min) + refresh tokens (7 days); bcrypt password hashing; 6 RBAC roles with 49 actions | Confidential |
| **PayTo/Trust Accounts** | Payment agreement management, trust account operations, outbound payment automation | Confidential |
| **CI/CD Pipeline** | GitHub Actions workflows (lint, unit, E2E, integration, security scanning with CodeQL, Snyk, Gitleaks, TruffleHog, Trivy, Grype) | Internal |
| **AWS Infrastructure** | ECS Fargate, RDS PostgreSQL, VPC, ALB, Secrets Manager, CloudWatch, S3 (target architecture in ap-southeast-2) | Confidential |

### 5.3 Processes In Scope

| Process | Description | Owner |
|---------|-------------|-------|
| Software development lifecycle (SDLC) | Design, coding, review, testing, deployment per Secure SDLC Policy (SDLC-001) | Engineering |
| Change management | Classification, approval, and deployment of changes per GOV-CM-001 | Engineering |
| Risk management | Identification, assessment, treatment, and monitoring per RMF-001 | CISO |
| Incident response | Detection, classification, containment, eradication, recovery per GOV-IR-001 | CISO |
| Access management | User provisioning, role assignment, agent access grants, deprovisioning | Operations |
| Data backup and recovery | Automated backups, PITR, restoration procedures per DRBCP-001 | Infrastructure |
| Vulnerability management | Scanning, triage, patching, verification per VMP-001 | Engineering |
| Vendor management | Assessment, onboarding, monitoring, offboarding of third parties per VMP-001 | CISO |
| Business continuity | DR/BCP planning and testing per DRBCP-001 | Operations |
| Internal audit | ISMS audit programme per IAP-001 | Compliance |
| Security awareness training | ClearLearn module delivery and tracking | CISO |
| Evidence pack lifecycle | Generation, signing, storage, verification, distribution | Engineering |

### 5.4 Locations In Scope

| Location | Type | Description |
|----------|------|-------------|
| **AWS ap-southeast-2 (Sydney)** | Cloud | Primary deployment region for all production workloads |
| **GitHub (cloud)** | SaaS | Source code repository, CI/CD pipeline execution, issue tracking |
| **Developer workstations** | Remote | [INPUT REQUIRED: Number of developer locations] developer workstations used for development and administration |
| **Anthropic API (cloud)** | SaaS | AI feature processing (anomaly detection, NL search, chatbot) |

### 5.5 Data Types In Scope

| Data Type | Examples | Classification | Regulatory Requirements |
|-----------|----------|----------------|------------------------|
| **Taxpayer identification** | Tax File Numbers (TFNs), ABNs | Confidential -- Regulated | TFN Rule 2015; Privacy Act s.17 |
| **Payroll data** | Employee names, salaries, PAYGW withholding amounts | Confidential | Privacy Act APP 6; ATO STP requirements |
| **Financial data** | GST amounts, BAS field values, ledger entries, trust account balances | Confidential | Tax Administration Act 1953 |
| **Authentication credentials** | JWT tokens, bcrypt password hashes, refresh token SHA-256 hashes | Confidential | ISO 27001 A.5.17 |
| **Cryptographic keys** | Ed25519 signing keys, connector encryption keys | Confidential | Key management policy |
| **Audit records** | Immutable audit log entries, hash chain, evidence pack signatures | Confidential | ATO record-keeping requirements |
| **Organisation data** | Business names, addresses, ABNs, BAS agent details | Confidential | Privacy Act APP 3, 6 |
| **System configuration** | Environment variables, feature flags, connector configurations | Internal | Change management policy |
| **AI interaction data** | Chat messages, anomaly alerts, categorisation results | Confidential | Anthropic data processing terms |

### 5.6 Personnel In Scope

All personnel with access to ClearCompliance systems, data, or development environments are in scope, including:

- Founders and executive leadership
- Software engineers and developers
- Operations and infrastructure personnel
- Contractors and consultants with system access
- Tax agents and BAS agents using the platform (as users subject to access controls)

---

## 6. Exclusions

The following are explicitly excluded from the ISMS scope, with justification:

| Exclusion | Justification |
|-----------|---------------|
| **Physical office security** | ClearCompliance is a cloud-native organisation with no dedicated office premises. Physical security of cloud infrastructure is the responsibility of AWS under the shared responsibility model. A Physical Security Statement (docs/governance/physical-security-statement.md) documents this delegation. |
| **Manufacturing processes** | ClearCompliance is a software company with no physical manufacturing operations. |
| **Non-Australian jurisdictions** | The APGMS platform is designed exclusively for Australian tax compliance (PAYGW, GST, Super, FBT under Australian tax law). No non-Australian tax jurisdictions are supported or planned. |
| **End-user endpoint management** | The platform is delivered as SaaS; ClearCompliance does not manage client endpoint devices. ISO 27001 A.8.1 is marked Not Applicable in the SoA. |
| **Physical media handling** | All data storage and transmission is electronic. No physical media (tapes, disks, paper records) is used for production data. |
| **Third-party dependency source code** | Covered by automated scanning (Dependabot, npm audit, Snyk, Trivy, Grype) rather than direct code review. |

---

## 7. Interfaces and Dependencies

### 7.1 External System Interfaces

| Interface | Direction | Data Exchanged | Security Controls |
|-----------|-----------|----------------|-------------------|
| **ATO APIs** | Bidirectional | BAS lodgment data, STP reports, ABN validation | TLS 1.3; ATO authentication; currently mock implementation |
| **Bank feed connectors** | Inbound | Transaction data from ANZ, CBA, NAB, Westpac | TLS 1.3; OAuth2/API key; encrypted credential storage |
| **Accounting software** | Bidirectional | Chart of accounts, journal entries (Xero, MYOB, QuickBooks, Reckon) | TLS 1.3; OAuth2; pagination controls |
| **Payroll systems** | Inbound | Employee records, pay runs, withholding data (KeyPay, Employment Hero) | TLS 1.3; API key authentication |
| **Payment gateways** | Outbound | PayTo agreements, outbound payments to ATO | TLS 1.3; payment gateway authentication |
| **Anthropic Claude API** | Outbound | Anonymised queries for AI features (anomaly detection, NL search, chatbot) | TLS 1.3; API key; graceful degradation without key |
| **AWS services** | Internal | Infrastructure management, secrets, monitoring, storage | IAM roles; VPC isolation; encryption at rest |
| **GitHub** | Internal | Source code, CI/CD execution, issue tracking | SSH keys; personal access tokens; branch protection |

### 7.2 Dependency Matrix

| Dependency | Type | Criticality | Failure Impact | Mitigation |
|------------|------|-------------|----------------|------------|
| AWS ECS Fargate | Infrastructure | Critical | Complete service outage | Multi-AZ; health checks; planned multi-region |
| AWS RDS PostgreSQL | Data store | Critical | Data unavailability; potential data loss | Multi-AZ; automated backups; PITR (1h RPO) |
| AWS Secrets Manager | Security | Critical | Cannot start services; key unavailable | Cached at boot; secret rotation planned |
| GitHub Actions | Development | High | Cannot deploy updates or run security scans | Manual deployment fallback |
| Anthropic Claude API | Feature | Low | AI features degrade to rule-based fallback | Graceful degradation implemented |
| npm registry | Development | Medium | Cannot install dependencies | Lock file ensures reproducible builds |

---

## 8. ISMS Boundary Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          ISMS SCOPE BOUNDARY                                │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────┐              │
│  │                   APGMS Platform                          │              │
│  │  ┌──────────┐  ┌──────────┐  ┌─────────┐  ┌──────────┐  │              │
│  │  │   API    │  │  Webapp  │  │ Desktop │  │  Mobile  │  │              │
│  │  │ Gateway  │  │  (React) │  │(Electron)│  │(Capacitor)│  │              │
│  │  │ (Fastify)│  │  50 pgs  │  │         │  │         │  │              │
│  │  │ 261 eps  │  │         │  │         │  │         │  │              │
│  │  └────┬─────┘  └─────────┘  └─────────┘  └─────────┘  │              │
│  │       │                                                   │              │
│  │  ┌────▼──────────────────────────────────────────────┐   │              │
│  │  │  PostgreSQL (45 models, 34 tenant-scoped)          │   │              │
│  │  └───────────────────────────────────────────────────┘   │              │
│  └──────────────────────────────────────────────────────────┘              │
│                                                                             │
│  ┌────────────────────────┐  ┌─────────────────────────────┐              │
│  │  AWS Infrastructure    │  │  Development & CI/CD         │              │
│  │  (ECS, RDS, VPC, ALB, │  │  (GitHub Actions, CodeQL,   │              │
│  │   Secrets Mgr, S3,    │  │   Snyk, Gitleaks, Trivy)    │              │
│  │   CloudWatch)          │  │                              │              │
│  └────────────────────────┘  └─────────────────────────────┘              │
│                                                                             │
│  ┌────────────────────────┐  ┌─────────────────────────────┐              │
│  │  Personnel & Processes │  │  Governance & Documentation  │              │
│  │  (All staff with       │  │  (115+ docs, policies,       │              │
│  │   system access)       │  │   procedures, runbooks)      │              │
│  └────────────────────────┘  └─────────────────────────────┘              │
│                                                                             │
├─── ─── ─── ─── ─── ─── ─── ─── INTERFACES ─── ─── ─── ─── ─── ─── ─── ──┤
│                                                                             │
│  [ATO APIs]  [Bank Feeds]  [Accounting SW]  [Payroll]  [Payments]  [AI]   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

OUT OF SCOPE: Physical offices | Non-AU jurisdictions | End-user endpoints
              Manufacturing | Physical media | Dependency source code
```

---

## 9. Scope Maintenance

### 9.1 Review Triggers

This scope statement shall be reviewed when any of the following occur:

1. **Scheduled review** -- Every six months (next: 2026-08-24)
2. **Significant system change** -- New deployment regions, new data types, new integration partners
3. **Organisational change** -- Mergers, acquisitions, significant headcount changes
4. **Regulatory change** -- New or amended legislation affecting information security obligations
5. **Incident findings** -- Post-incident review identifies scope gaps
6. **Audit findings** -- Internal or external audit identifies scope inadequacy

### 9.2 Change Control

Changes to the ISMS scope require:
- Documentation of the proposed change and rationale
- Impact assessment on existing risk treatment plans and controls
- Approval by the CISO and Executive Leadership
- Update to this document, the SoA (ISO-SOA-001), and the risk register (QA-RA-001)
- Communication to all affected stakeholders

---

## 10. Document Cross-References

| Document | ID | Relevance |
|----------|----|-----------|
| Information Security Policy | ISP-001 | Overarching security policy governing the ISMS |
| Risk Management Framework | RMF-001 | Methodology for risk identification, assessment, and treatment |
| Risk Assessment | QA-RA-001 | Current risk register with 15 identified risks |
| Statement of Applicability | ISO-SOA-001 | Annex A control applicability and implementation status |
| Security Architecture | SA-001 | Technical security controls and trust boundaries |
| Disaster Recovery / BCP | DRBCP-001 | Business continuity and disaster recovery plans |
| Incident Response Plan | GOV-IR-001 | Security and operational incident procedures |
| DSP OSF Mapping | DSP-001 | ATO DSP requirements mapping |
| Privacy Impact Assessment | PIA-001 | Privacy risk assessment for personal data processing |

---

## Appendix A: Approval Record

| Role | Name | Signature | Date |
|------|------|-----------|------|
| CISO / Security Lead | [INPUT REQUIRED: Name] | | 2026-02-24 |
| CEO / Managing Director | [INPUT REQUIRED: Name] | | 2026-02-24 |

---

*This document was prepared in accordance with ISO/IEC 27001:2022 Clause 4.3 and supports the ClearCompliance ISMS certification programme.*
