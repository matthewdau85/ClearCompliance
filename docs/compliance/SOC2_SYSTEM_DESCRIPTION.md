# SOC 2 Type II System Description

> **Last verified:** 24 February 2026 | **Codebase:** v1.42.0 | **Status:** New document

**Document ID:** SSD-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Chief Information Security Officer (CISO)
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Overview of the Organisation

ClearCompliance Pty Ltd ("ClearCompliance") is an Australian financial technology company that develops and operates the Australian PAYGW and GST Management System (APGMS) -- a multi-tenant software-as-a-service (SaaS) platform for automated tax compliance management.

Founded and headquartered in Australia, ClearCompliance serves accounting firms, payroll bureaux, and small-to-medium enterprises that require accurate, auditable management of their Pay As You Go Withholding (PAYGW), Goods and Services Tax (GST), Superannuation Guarantee, Fringe Benefits Tax (FBT), and Business Activity Statement (BAS) obligations under Australian tax law.

**Registered Entity:** ClearCompliance Pty Ltd
**ABN:** [INPUT REQUIRED: Australian Business Number]
**Registered Address:** [INPUT REQUIRED: Registered office address]
**Principal Place of Business:** [INPUT REQUIRED: Principal office address]
**Industry:** Financial Technology / Regulatory Technology (RegTech)
**Platform Version:** 1.37.0

---

## 2. Services Provided

### 2.1 Principal Services

ClearCompliance provides the following services through the APGMS platform:

| Service | Description |
|---------|-------------|
| **Tax Compliance Management** | Automated calculation of PAYGW, GST, Superannuation, FBT, PAYG Instalments, Fuel Tax Credits, Wine Equalisation Tax, and Luxury Car Tax using ATO-published rates and rules |
| **BAS Preparation and Lodgment** | End-to-end Business Activity Statement lifecycle management including preparation, review, adjustment, lodgment, and payment tracking |
| **Evidence Pack Generation** | Cryptographically signed compliance evidence bundles with SHA-256 hash chains and Ed25519 digital signatures for audit-grade recordkeeping |
| **Financial Ledger** | Double-entry compliance ledger with immutable entries, period management (OPEN/LOCKED/ARCHIVED), and automated reconciliation |
| **Connector Integrations** | Data ingestion from external accounting software, payroll systems, bank feeds, and the ATO Portal via 17 mock-ready connector adapters |
| **AI-Assisted Compliance** | Anomaly detection (Z-score analysis), BAS forecasting (linear regression), natural language search, smart categorisation, and compliance chatbot |
| **Education Module (ClearLearn)** | 20 built-in courses (62 lessons) across 4 modules: Tax Debt Prevention, Platform Mastery, Tax Fundamentals, and Compliance & Best Practices |
| **PayTo Payment Processing** | Agreement management and payment processing for ATO obligations via the PayTo real-time payments framework |
| **Outbound Payment Automation** | Event-driven payment processing triggered by BAS lodgment, with ATO routing (PayTo, BPAY, NPP, EFT) and trust account management |

### 2.2 Delivery Channels

| Channel | Technology | Description |
|---------|-----------|-------------|
| Web Application | React + Vite SPA | Primary interface accessed via modern web browsers |
| Desktop Application | Electron | Standalone application with embedded PostgreSQL for offline-capable operation |
| Mobile Application | Capacitor (iOS/Android) | Native mobile wrapper for on-the-go compliance monitoring |
| REST API | Fastify | Programmatic access to all platform capabilities via 158 HTTP endpoints |

---

## 3. Principal Service Commitments and System Requirements

### 3.1 Service Commitments

ClearCompliance makes the following commitments to its users:

1. **Accuracy** -- Tax calculations conform to ATO-published rates and rules (NAT 1004 Schedule 1 for PAYGW, current GST rates, Superannuation Guarantee percentages)
2. **Availability** -- The platform targets [INPUT REQUIRED: SLA availability percentage, e.g. 99.9%] uptime during Australian Eastern business hours
3. **Data Protection** -- All client data is encrypted at rest (AES-256) and in transit (TLS 1.3), with strict multi-tenant isolation
4. **Auditability** -- All significant actions are recorded in an immutable audit log with SHA-256 hash chain integrity verification
5. **Data Residency** -- All data is stored within the AWS ap-southeast-2 (Sydney) region
6. **Regulatory Compliance** -- The platform operates in accordance with the Privacy Act 1988 (Cth), Australian Privacy Principles, and ATO Digital Service Provider requirements

### 3.2 System Requirements

The system is designed to meet the following requirements:

- Process tax calculations for all eight federal tax types across five financial years (2021--2025)
- Support multi-tenant operations with cryptographic isolation guarantees
- Maintain immutable ledger entries and audit trails
- Generate evidence packs that are independently verifiable via digital signatures
- Provide role-based access control with five distinct roles (OWNER, ADMIN, MEMBER, REGULATOR_READONLY, SYSTEM)
- Support agent/client relationship management with scoped access grants

---

## 4. Components of the System

### 4.1 Infrastructure

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Compute | AWS ECS Fargate | Serverless container orchestration for the API gateway |
| Database | Amazon RDS PostgreSQL | Multi-tenant relational data store with 45 data models |
| Object Storage | Amazon S3 | Evidence pack storage and static asset hosting |
| CDN | Amazon CloudFront | Web application delivery and TLS termination |
| DNS | Amazon Route 53 | Domain management and health-checked routing |
| Secrets | AWS Secrets Manager | Runtime secrets (JWT signing keys, encryption keys, API keys) |
| Monitoring | Amazon CloudWatch | Metrics, logs, and alerting |
| Audit | AWS CloudTrail | AWS API call logging for infrastructure audit trail |
| Threat Detection | Amazon GuardDuty | Continuous threat monitoring across AWS accounts |
| Load Balancing | Application Load Balancer | HTTPS ingress with health check routing |
| Networking | Amazon VPC | Network isolation with public, private, and data subnets |
| IaC | Terraform | Infrastructure-as-code in the `infra/` directory |

**Data Centre Location:** AWS ap-southeast-2 (Sydney, New South Wales, Australia)

### 4.2 Software

#### Application Stack

| Component | Technology | Source Files | Description |
|-----------|-----------|-------------|-------------|
| API Gateway | Fastify + TypeScript | `apps/api-gateway/` | REST API with 38 route files, 158 endpoints |
| Web Application | React + Vite + TypeScript | `apps/webapp/` | Single-page application for compliance management |
| Desktop Application | Electron | `desktop-app/` | Standalone app with embedded PostgreSQL |
| Mobile Application | Capacitor | `mobile-app/` | Native mobile wrapper (iOS/Android) |
| Shared Libraries | TypeScript | `packages/shared/` | Contracts, validators, utilities shared across applications |
| Tax Plugins | TypeScript | `packages/plugins/` | 5 tax year plugins (au-2021 through au-2025), 9 tax types each (including Medicare Levy) |
| Connectors | TypeScript | `packages/connectors/` | 17 mock-ready integration adapters |
| Database ORM | Prisma | `infra/prisma/schema.prisma` | 45 models, 23 enums, migration-managed schema |

#### Security Components

| Component | Implementation | Purpose |
|-----------|---------------|---------|
| Authentication | JWT (jose library) | Access tokens (15 min) + refresh tokens (7 days, SHA-256 hashed) |
| Password Hashing | bcrypt (12 salt rounds) | Secure credential storage |
| Credential Encryption | AES-256-GCM | Connector credential protection at rest |
| Evidence Signing | Ed25519 | Digital signatures on compliance evidence packs |
| Hash Chains | SHA-256 | Tamper-evident audit log integrity |
| Input Validation | Zod schemas | Request validation on all API endpoints |
| Tenant Isolation | 3-layer (app middleware + Prisma middleware + AsyncLocalStorage) | Cross-tenant data leak prevention across 34 tenant-scoped models |
| RBAC | 6 roles, 49 actions | Role-based access control with granular permission checks |

### 4.3 People

| Role | Responsibilities |
|------|-----------------|
| **Executive Leadership** | Strategic direction, risk acceptance, policy approval |
| **Engineering Lead** | Architecture decisions, code review, release management, security oversight |
| **Software Engineers** | Feature development, bug fixes, test authoring, code review |
| **Security Lead** | Vulnerability management, incident response coordination, security testing |
| **Operations** | Infrastructure management, deployment, monitoring, backup verification |
| **Compliance Officer** | Regulatory alignment, policy maintenance, audit coordination |
| **Customer Support** | User assistance, incident triage, escalation |

**Current Team Size:** [INPUT REQUIRED: Number of personnel]

### 4.4 Procedures

| Procedure | Document Reference | Description |
|-----------|-------------------|-------------|
| Software Development Lifecycle | `docs/governance/secure-sdlc-policy.md` | Secure coding standards, peer review, CI/CD pipeline |
| Change Management | `docs/governance/change-management.md` (GOV-CM-001) | Change classification, approval workflows, rollback procedures |
| Incident Response | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` (GOV-IR-001) | P0-P3 severity classification, response timelines, escalation paths |
| Vulnerability Management | `docs/governance/vulnerability-management-policy.md` (VMP-001) | Vulnerability identification, CVSS scoring, remediation SLAs |
| Access Control | `docs/governance/access-policy.md` | Least privilege, role-based access, periodic access reviews |
| Backup and Recovery | `docs/governance/disaster-recovery-bcp.md` | RDS automated backups, recovery procedures, DR testing |
| Vendor Management | `docs/governance/vendor-management-policy.md` | Third-party risk assessment, ongoing monitoring |
| Data Retention | `docs/governance/data-retention-policy.md` | Retention periods by data classification, secure disposal |
| Penetration Testing | `docs/governance/penetration-testing-process.md` | Annual testing cadence, vendor selection, remediation tracking |
| Risk Management | `docs/governance/risk-management-framework.md` | Risk identification, assessment, treatment, and monitoring |

### 4.5 Data

#### Data Classification

| Classification | Description | Examples | Protection |
|---------------|-------------|----------|------------|
| **Critical** | Data whose compromise would cause severe regulatory or financial harm | User credentials, connector credentials, signing keys, evidence packs | Encryption (AES-256-GCM / bcrypt), immutability middleware, HSM (planned) |
| **Confidential** | Sensitive financial and tax data | Ledger entries, BAS returns, tax calculations, payroll data | Tenant isolation, RBAC, encryption at rest and in transit |
| **Internal** | Operational data with limited sensitivity | Audit logs, system configuration, connector metadata | Access control, logging |
| **Public** | Non-sensitive information | Marketing content, public documentation | Integrity controls |

#### Data Types Processed

| Data Type | Source | Storage | Retention |
|-----------|--------|---------|-----------|
| Employee payroll data | Connector ingestion (payroll systems) | PostgreSQL (tenant-isolated) | Per data retention policy |
| Tax withholding calculations | Platform-generated | PostgreSQL (immutable ledger) | 7 years minimum (ATO requirement) |
| GST transaction data | Connector ingestion (accounting software) | PostgreSQL (tenant-isolated) | 7 years minimum |
| BAS return data | Platform-generated | PostgreSQL (tenant-isolated) | 7 years minimum |
| Evidence packs | Platform-generated | PostgreSQL / S3 | 7 years minimum |
| User credentials | User-provided | PostgreSQL (bcrypt hashed) | Duration of account |
| Connector credentials | User-provided | PostgreSQL (AES-256-GCM encrypted) | Duration of connection |
| Audit logs | System-generated | PostgreSQL (immutable, hash-chained) | Indefinite |
| Payment records | System-generated | PostgreSQL (tenant-isolated) | 7 years minimum |

---

## 5. Boundaries of the System

### 5.1 In Scope

The following components are within the boundary of this system description:

- APGMS API Gateway (Fastify application on ECS Fargate)
- APGMS Web Application (React SPA on CloudFront/S3)
- APGMS Desktop Application (Electron with embedded PostgreSQL)
- APGMS Mobile Application (Capacitor wrapper)
- PostgreSQL database (RDS)
- S3 evidence storage
- VPC networking and security groups
- CI/CD pipeline (GitHub Actions)
- Infrastructure-as-code (Terraform)
- All npm packages and dependencies listed in the SBOM

### 5.2 Out of Scope

The following are explicitly outside the system boundary:

- End-user devices and browsers
- Customer-managed networks and firewalls
- Third-party accounting, payroll, and banking systems (Xero, MYOB, QuickBooks, etc.)
- The Australian Taxation Office (ATO) portal and APIs
- Payment network infrastructure (NPP, BPAY)
- Email delivery infrastructure
- Physical office security
- Employee personal devices

---

## 6. User Entity Controls

ClearCompliance's controls operate effectively only when complementary controls at user entities are in place. User entity controls include:

| Control Area | User Entity Responsibility |
|-------------|---------------------------|
| **Access Management** | Users must maintain the confidentiality of their login credentials and not share accounts. Users must promptly notify ClearCompliance of any suspected unauthorised access. |
| **User Provisioning** | The organisation OWNER must assign appropriate roles (ADMIN, MEMBER, REGULATOR_READONLY) to users and promptly revoke access for departed personnel. |
| **Data Accuracy** | Users are responsible for the accuracy of data entered into or imported via connectors. ClearCompliance calculates obligations based on the data provided. |
| **Connector Credentials** | Users must provide valid and current credentials for external system connectors and rotate them in accordance with the external system's requirements. |
| **Review of Outputs** | Users must review BAS returns, tax calculations, and evidence packs before lodgment or reliance. The platform provides calculation tools, not tax advice. |
| **Endpoint Security** | Users must maintain current, patched operating systems and browsers. Desktop application users must secure the host device. |
| **Network Security** | Users must access the platform over secure network connections. Public or untrusted networks should be avoided for sensitive operations. |
| **Incident Reporting** | Users must promptly report any suspected security incidents, data discrepancies, or unusual platform behaviour to ClearCompliance support. |

---

## 7. Complementary Subservice Organisation Controls

ClearCompliance relies on the following subservice organisations. Their controls are carved out of this system description (i.e. not included in ClearCompliance's control assertions).

### 7.1 Amazon Web Services (AWS)

| Aspect | AWS Responsibility |
|--------|-------------------|
| **Physical Security** | Data centre physical access controls, environmental protections |
| **Hypervisor Security** | Compute isolation between tenants at the infrastructure layer |
| **Network Infrastructure** | Core network backbone, DDoS mitigation (Shield Standard) |
| **Managed Service Security** | RDS engine patching, S3 durability, CloudFront edge security |
| **Compliance** | SOC 2 Type II, ISO 27001, IRAP (Australian government) attestations |

AWS's SOC 2 report is available via AWS Artifact and should be reviewed annually.

### 7.2 GitHub

| Aspect | GitHub Responsibility |
|--------|----------------------|
| **Source Code Hosting** | Repository integrity, access controls, availability |
| **CI/CD Execution** | GitHub Actions runner security, secrets isolation |
| **Dependency Scanning** | Dependabot vulnerability detection and advisory delivery |

GitHub's SOC 2 report is available upon request.

### 7.3 Future Payment Providers

When live payment processing is enabled (currently in mock mode), the selected payment gateway provider will be added as a complementary subservice organisation with controls carved out as appropriate.

---

## 8. Trust Services Categories

This SOC 2 Type II examination covers all five Trust Services Categories:

### 8.1 Security (Common Criteria CC1--CC9)

The system is protected against unauthorised access through:

- JWT-based authentication with short-lived access tokens and hashed refresh tokens
- Role-based access control (RBAC) with five roles and granular permissions
- Three-layer tenant isolation (application middleware, Prisma middleware, AsyncLocalStorage)
- AES-256-GCM encryption for sensitive data at rest
- TLS 1.3 for all data in transit
- Immutability controls on ledger entries and audit logs
- Rate limiting and input validation (Zod schemas) on all endpoints
- Comprehensive CI pipeline: lint, typecheck, 2,853 automated tests, E2E testing

### 8.2 Availability (A1)

The system maintains availability through:

- AWS ECS Fargate with multi-AZ deployment capability
- Application Load Balancer with health check routing
- RDS PostgreSQL with automated backups and multi-AZ standby
- Health check endpoints (`/health`, `/health/detailed`)
- CloudWatch monitoring and alerting
- Documented disaster recovery and business continuity plan
- Desktop application providing offline-capable fallback

### 8.3 Processing Integrity (PI1)

The system ensures processing integrity through:

- Deterministic tax calculation engine using ATO-published rates (NAT 1004 Schedule 1)
- Five tax year plugins each covering eight federal tax types with comprehensive test suites
- Immutable ledger entries preventing post-hoc modification
- SHA-256 hash chain verification on audit logs
- Ed25519 digital signatures on evidence packs
- Period lifecycle management (OPEN -> LOCKED -> ARCHIVED) preventing premature changes
- 2,853 automated tests across 165 test files validating calculation accuracy

### 8.4 Confidentiality (C1)

The system protects confidential information through:

- Data classification scheme (Critical, Confidential, Internal, Public)
- Encryption at rest (AES-256-GCM for credentials, bcrypt for passwords)
- Encryption in transit (TLS 1.3)
- Tenant isolation preventing cross-organisation data access
- RBAC restricting data visibility to authorised roles
- Soft delete with retention controls
- Secure credential storage for external system connectors
- Data residency within ap-southeast-2 (Sydney)

### 8.5 Privacy (P1--P8)

The system protects personal information through:

- Privacy Impact Assessment (see `docs/compliance/privacy-impact-assessment.md`)
- Data handling aligned with Australian Privacy Principles (APPs)
- Purpose limitation: personal data processed only for tax compliance obligations
- Data minimisation: only data necessary for compliance calculations is collected
- Individual rights: data access and deletion capabilities
- Breach notification procedures aligned with the Notifiable Data Breaches scheme
- TFN handling policy (see `docs/compliance/TFN_HANDLING_POLICY.md`)

---

## 9. Significant Changes During the Period

This is the first SOC 2 Type II examination for ClearCompliance. There are no significant changes to report during the initial observation period.

The platform was developed through structured phases (A-AC) and ten development sprints, reaching general availability at v1.1.0 and continuing through to v1.42.0 at the time of this description.

---

## 10. Incidents

No security incidents, data breaches, or material service disruptions have occurred to date.

---

## 11. Criteria Exceptions

No exceptions to the Trust Services Criteria have been identified or claimed.

---

## 12. Related Documents

| Document | ID | Purpose |
|----------|-----|---------|
| Information Security Policy | ISP-001 | Overarching security framework |
| SOC 2 Engagement Plan | -- | Auditor selection and pre-audit checklist |
| SOC 2 TSC Mapping | -- | Detailed mapping of controls to Trust Services Criteria |
| Threat Model | SEC-TM-001 | STRIDE-based threat analysis |
| Incident Response Plan | GOV-IR-001 | Incident classification and response procedures |
| Change Management Policy | GOV-CM-001 | Change control and approval workflows |
| Vulnerability Management Policy | VMP-001 | Vulnerability identification and remediation |
| Penetration Testing Process | -- | Annual testing cadence and methodology |
| Privacy Impact Assessment | -- | APP compliance assessment |
| Data Handling Policy | -- | Data classification and handling procedures |

---

## 13. Management Assertion

ClearCompliance Pty Ltd's management is responsible for:

1. Preparing the system description and assertion
2. Identifying the applicable Trust Services Criteria
3. Designing, implementing, and operating controls that are suitably designed and operating effectively
4. Providing a complete and accurate description of the system

This system description is intended to provide information about the APGMS platform to user entities and their auditors. It is not intended to, and does not, provide an opinion on the effectiveness of the controls described.

**Prepared By:** [INPUT REQUIRED: Name and title of preparer]
**Date:** 2026-02-24

---

*This document is prepared in accordance with AICPA SOC 2 Type II requirements, Section III -- System Description. It should be read in conjunction with the independent service auditor's report when available.*
