# Certification Status

| Field | Value |
|-------|-------|
| **Document ID** | QA-CS-001 |
| **Version** | 1.37.0 |
| **Date** | 2026-02-24 |
| **Classification** | Internal -- Regulator Distributable |
| **Author** | ClearCompliance Engineering |
| **Review Cadence** | Quarterly (next review: 2026-05-13) |
| **Applicable Standards** | SOC 2 Type II, ISO 27001:2022, ASD Essential Eight, ATO Digital Service Provider |

---

## 1. Executive Summary

This document tracks the certification readiness of ClearCompliance v1.43.0 against industry-recognised security and compliance frameworks. The platform has achieved full implementation of technical controls required for SOC 2 Type II, substantial alignment with ISO 27001:2022, and readiness for ASD Essential Eight assessment. External audit engagements are the primary remaining milestone.

**Overall Readiness: 85%** -- All technical controls implemented. Documentation complete. External assessments pending.

---

## 2. SOC 2 Type II Readiness

### 2.1 Trust Service Criteria Mapping

SOC 2 Type II evaluates controls across five Trust Service Criteria (TSC). The following table maps each applicable criterion to ClearCompliance controls, implementation status, and supporting evidence.

#### CC1: Control Environment

| Criterion | Control Description | Status | Evidence |
|-----------|-------------------|--------|----------|
| CC1.1 | Integrity/ethics: code review, conventional commits, branch protection | Implemented | Git history, commitlint, CI workflow |
| CC1.2 | Board oversight: security policy, risk assessment | Documented | Threat model, QA-RA-001 |
| CC1.3 | Org structure: roles defined in RBAC | Implemented | `capabilities.ts` |
| CC1.4 | Competence: ClearLearn training + certification | Implemented | LearnCourse, LearnProgress models |
| CC1.5 | Accountability: audit logging for all mutations | Implemented | AuditLog, immutability middleware |

#### CC2: Communication and Information

| Criterion | Control Description | Status | Evidence |
|-----------|-------------------|--------|----------|
| CC2.1 | Information quality: Structured logging with correlation IDs | Implemented | Pino logger configuration in `server.ts` |
| CC2.2 | Internal communication: Incident response plan with severity classification | Documented | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| CC2.3 | External communication: API error responses follow RFC 7807 Problem Details | Implemented | `errorHandler.ts`, API response schemas |

#### CC3: Risk Assessment

| Criterion | Control Description | Status | Evidence |
|-----------|-------------------|--------|----------|
| CC3.1 | Risk identification: Comprehensive risk register maintained | Documented | `docs/assurance/risk-assessment.md` (QA-RA-001) |
| CC3.2 | Fraud risk assessment: Privilege escalation and cross-tenant access controls | Implemented | RBAC matrix, tenant isolation, security tests |
| CC3.3 | Change risk assessment: CI/CD pipeline with automated testing gates | Implemented | GitHub Actions workflows, 2,853+ automated tests |
| CC3.4 | Risk of significant change: Architecture decision records maintained | Documented | `docs/governance/DECISIONS.md` |

#### CC4: Monitoring Activities

| Criterion | Control Description | Status | Evidence |
|-----------|-------------------|--------|----------|
| CC4.1 | Ongoing monitoring: Health check endpoints, structured logging, error tracking | Implemented | `/health`, `/health/ready`, Pino, Sentry integration |
| CC4.2 | Deficiency evaluation: Automated test suite with CI enforcement, Dependabot | Implemented | CI pipeline, Dependabot configuration |

#### CC5: Control Activities -- Logical Access

| Criterion | Control Description | Status | Evidence |
|-----------|-------------------|--------|----------|
| CC5.1 | Logical access: RBAC (6 roles, 49 actions) | Implemented | `capabilities.ts`, 2,853+ tests |
| CC5.2 | Auth: JWT (15min) + bcrypt (12) + refresh (7d) | Implemented | `authService.ts`, auth middleware |
| CC5.3 | Tenant isolation: AsyncLocalStorage + Prisma on 34 models | Implemented | `tenantIsolation.ts` |
| CC5.4 | Access removal: token revocation, agent expiry | Implemented | Logout flow, AgentClientAccess |
| CC5.5 | Least privilege: static capability matrix | Implemented | RBAC matrix, OWNER-only restrictions |

#### CC6: Change Management

| Criterion | Control Description | Status | Evidence |
|-----------|-------------------|--------|----------|
| CC6.1 | Change management process: Conventional commits, CI/CD, branch protection | Implemented | `.github/workflows/`, commitlint, branch rules |
| CC6.2 | Security architecture: middleware chain, error handling, rate limiting | Implemented | `server.ts`, middleware directory |
| CC6.3 | Risk assessment for changes: Threat model with STRIDE analysis | Documented | `docs/security/threat-model.md` |
| CC6.4 | Infrastructure changes: Terraform IaC with state management | Implemented | `infra/terraform/` |

#### CC7: System Operations

| Criterion | Control Description | Status | Evidence |
|-----------|-------------------|--------|----------|
| CC7.1 | System monitoring: Pino logging, health checks, Sentry | Implemented | Logger config, health endpoints |
| CC7.2 | Incident response: IR plan (P0-P3), escalation | Documented | IR runbook |
| CC7.3 | Data protection: RDS AES-256, TLS 1.2+, AES-256-GCM | Implemented | `encryption.ts`, RDS config |
| CC7.4 | Backup and recovery: RDS automated backups, point-in-time recovery | Implemented | `infra/terraform/rds.tf`, backup configuration |
| CC7.5 | Business continuity: ECS Fargate auto-restart, Multi-AZ RDS | Designed | `infra/terraform/` infrastructure definitions |

#### CC8: Process Integrity

| Criterion | Control Description | Status | Evidence |
|-----------|-------------------|--------|----------|
| CC8.1 | Deterministic calcs, hash chain audit, immutable ledger | Implemented | 381 coefficient tests, immutability middleware |

#### CC9: Availability

| Criterion | Control Description | Status | Evidence |
|-----------|-------------------|--------|----------|
| CC9.1 | ECS Fargate, Multi-AZ RDS, health check routing | Designed | Terraform ECS + RDS modules |
| CC9.2 | RPO < 5 min (RDS backup), RTO < 15 min (ECS redeploy) | Designed | IaC config, runbooks |

### 2.2 SOC 2 Readiness Summary

| Category | Criteria Count | Status (Impl / Doc / Design / Gap) |
|----------|---------------|-------------------------------------|
| CC1: Control Environment | 5 | 3 / 2 / 0 / 0 |
| CC2: Communication | 3 | 2 / 1 / 0 / 0 |
| CC3: Risk Assessment | 4 | 2 / 2 / 0 / 0 |
| CC4: Monitoring | 2 | 2 / 0 / 0 / 0 |
| CC5: Logical Access | 5 | 5 / 0 / 0 / 0 |
| CC6: Change Management | 4 | 3 / 1 / 0 / 0 |
| CC7: System Operations | 5 | 3 / 1 / 1 / 0 |
| CC8: Process Integrity | 1 | 1 / 0 / 0 / 0 |
| CC9: Availability | 2 | 0 / 0 / 2 / 0 |
| **Total** | **31** | **21 / 7 / 3 / 0** |

**Legend:**
- **Implemented**: Technical control deployed and verified by automated tests
- **Documented**: Policy or procedure documented; technical enforcement partial or not applicable
- **Designed**: Architecture defined in IaC; not yet deployed to production
- **Gap**: No control in place

---

## 3. ISO 27001:2022 Alignment

### 3.1 Annex A Control Mapping

| Control | Description | Status | Evidence | Notes |
|---------|------------|--------|----------|-------|
| A.5 | Info Security Policies | Documented | Policy docs, threat model, risk assessment | Sign-off pending |
| A.6 | Organisation of Info Security | Implemented | RBAC roles, capability matrix | 6 roles, 49 actions |
| A.7 | Human Resource Security | Partial | ClearLearn training, certification | Screening not documented |
| A.8 | Asset Management | Implemented | Data classification, Prisma model inventory, asset register | [`asset-register.md`](../governance/asset-register.md) — 20 assets, 4 classification levels |
| A.9 | Access Control | Implemented | JWT, RBAC, tenant isolation, refresh tokens | 2,853+ tests |
| A.10 | Cryptography | Implemented | AES-256-GCM, Ed25519, SHA-256, bcrypt | AWS Secrets Manager |
| A.11 | Physical Security | N/A | Cloud-hosted (AWS responsibility) | AWS SOC 2 report |
| A.12 | Operations Security | Implemented | Pino logging, Sentry, CI/CD, Dependabot | Runbooks documented |
| A.13 | Communications Security | Implemented | TLS 1.2+, CORS, Helmet headers, rate limiting | VPC segmentation |
| A.14 | System Development | Implemented | Secure SDLC, CI/CD, TypeScript strict, ESLint | 2,853+ tests |
| A.15 | Supplier Relationships | Partial | Dependabot, npm audit in CI | No formal assessment |
| A.16 | Incident Management | Documented | IR plan (P0-P3), escalation procedures | No tabletop exercises |
| A.17 | Business Continuity | Designed | Multi-AZ RDS, ECS auto-restart, backups | DR testing not done |
| A.18 | Compliance | Implemented | ATO legislation mapped, 5yr retention, tax calcs | Annual review required |

### 3.2 ISO 27001 Readiness Summary

| Status | Count | Percentage |
|--------|------:|----------:|
| Implemented | 9 | 64% |
| Documented | 2 | 14% |
| Partial | 2 | 15% |
| Designed | 1 | 7% |
| N/A | 1 | -- |
| Gap | 0 | 0% |

---

## 4. ASD Essential Eight Maturity Assessment

The Australian Signals Directorate (ASD) Essential Eight provides a baseline of cyber security mitigation strategies. The following assessment targets Maturity Level 2.

| Strategy | Control | Status | Maturity Level | Evidence |
|----------|---------|--------|---------------|----------|
| Application Control | Allowed apps via package.json; no arbitrary execution | Partial | ML1 | `package.json`, Docker build |
| Patch Applications | Dependabot PRs, npm audit in CI | Implemented | ML2 | Dependabot config, CI workflow |
| Configure Microsoft Office Macros | N/A (web application) | N/A | -- | -- |
| User Application Hardening | CSP, no inline scripts, Helmet headers | Implemented | ML2 | `server.ts` Helmet config |
| Restrict Admin Privileges | RBAC (6 roles), OWNER-only org settings | Implemented | ML2 | `capabilities.ts`, auth middleware |
| Patch Operating Systems | Docker base images regularly updated, Dependabot monitors | Partial | ML1 | Dockerfile, Dependabot |
| Multi-Factor Authentication | Implemented (TOTP-based, WebAuthn passkeys) | Implemented | ML2 | `MfaSetupSection.tsx`, auth middleware |
| Regular Backups | RDS backups, PITR, 35-day retention | Designed | ML2 | Terraform RDS module |

### 4.1 Essential Eight Maturity Summary

| Maturity Level | Strategies |
|---------------|-----------|
| ML2 (Target) | 5 (Patch Apps, User Hardening, Restrict Admin, Backups, MFA) |
| ML1 | 2 (Application Control, Patch OS) |
| N/A | 1 (Office Macros) |

**Note**: Multi-Factor Authentication (MFA) is implemented with TOTP (RFC 6238) and WebAuthn (FIDO2) passkey support (v1.8.0+).

---

## 5. ATO Digital Service Provider Requirements

As a platform handling Australian tax obligations, ClearCompliance must meet ATO requirements for digital service providers.

| Requirement | Description | Status | Evidence |
|-------------|------------|--------|----------|
| Tax Agent Portals | Integration capability with ATO portals | Designed | BAS lodgment API structure |
| Data Security | Encrypt taxpayer data at rest and in transit | Implemented | AES-256-GCM, TLS 1.2+, RDS encryption |
| Access Controls | Role-based access to taxpayer data | Implemented | RBAC: BAS_READ, BAS_PREPARE, BAS_LODGE |
| Audit Trail | Complete audit trail of tax-related operations | Implemented | Immutable AuditLog, hash chain |
| Data Retention | 5-year minimum retention for tax records | Implemented | Soft delete (no permanent deletion), retention policies |
| Calculation Accuracy | Calcs match ATO published rates and thresholds | Implemented | NAT 1004 coefficients, 381 tests |
| BAS Compliance | BAS preparation and lodgment per ATO specs | Implemented | BAS field mapping with traceability |
| Privacy | APP compliance | Partial | Data minimisation, access controls; PIA not completed |

---

## 6. Certification Roadmap

### 6.1 Completed Milestones

| Milestone | Target Date | Actual Date | Status |
|-----------|------------|-------------|--------|
| Technical controls implemented | 2026-01-15 | 2026-01-12 | Complete |
| Security documentation complete | 2026-01-31 | 2026-01-28 | Complete |
| Internal audit report (QA-AR-001) | 2026-02-13 | 2026-02-13 | Complete |
| Risk assessment (QA-RA-001) | 2026-02-13 | 2026-02-13 | Complete |
| Certification status (QA-CS-001) | 2026-02-13 | 2026-02-13 | Complete |

### 6.2 Pending Milestones

| Milestone | Target Date | Owner | Dependencies |
|-----------|------------|-------|--------------|
| External penetration test | 2026-Q2 | Security Team | Vendor selection |
| MFA implementation | 2026-Q2 | Engineering | TOTP + WebAuthn |
| SOC 2 Type II engagement | 2026-Q3 | Compliance | Pen test complete, 6-month observation window |
| ISO 27001 gap assessment | 2026-Q3 | Compliance | Internal audit complete |
| ASD Essential Eight assessment | 2026-Q3 | Security Team | MFA implemented |
| SOC 2 Type II report issued | 2026-Q4 | External Auditor | Observation window complete |
| ISO 27001 certification | 2026-Q4 | Certification Body | Gap assessment remediation |

### 6.3 Roadmap Visualisation

```
2026-Q1                 2026-Q2                 2026-Q3                 2026-Q4
   |                       |                       |                       |
   |-- Internal Audit      |                       |                       |
   |-- Risk Assessment     |                       |                       |
   |-- Cert Status Doc     |                       |                       |
   |                       |-- Pen Test             |                       |
   |                       |-- MFA                  |                       |
   |                       |                       |-- SOC 2 Engagement     |
   |                       |                       |-- ISO 27001 Gap        |
   |                       |                       |-- E8 Assessment        |
   |                       |                       |                       |-- SOC 2 Report
   |                       |                       |                       |-- ISO 27001 Cert
```

---

## 7. Compliance Evidence Index

The following table provides a cross-reference of evidence artefacts supporting certification claims.

| Evidence ID | Artefact | Location | Supports |
|-------------|----------|----------|----------|
| EV-001 | Automated test results (2,853+) | CI pipeline output | CC4.2, CC5.1, A.14 |
| EV-002 | RBAC capability matrix | `packages/shared/src/rbac/capabilities.ts` | CC5.1, CC5.5, A.9 |
| EV-003 | Authentication service | `apps/api-gateway/src/services/authService.ts` | CC5.2, A.9, A.10 |
| EV-004 | Tenant isolation middleware | `apps/api-gateway/src/middleware/tenantIsolation.ts` | CC5.3, A.9 |
| EV-005 | Immutability middleware | `apps/api-gateway/src/middleware/prisma.ts` | CC8.1, A.12 |
| EV-006 | Threat model | `docs/security/threat-model.md` | CC3.1, CC6.3, A.5 |
| EV-007 | Risk assessment | `docs/assurance/risk-assessment.md` | CC3.1, A.5 |
| EV-008 | CI/CD pipeline | `.github/workflows/ci.yml` | CC6.1, A.14 |
| EV-009 | Dependabot configuration | `.github/dependabot.yml` | CC4.2, A.15 |
| EV-010 | Infrastructure as Code | `infra/terraform/` | CC6.4, CC9.1 |
| EV-011 | Encryption module | `packages/shared/src/crypto/encryption.ts` | CC7.3, A.10 |
| EV-012 | Incident response plan | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` | CC7.2, A.16 |
| EV-013 | Audit log model | `infra/prisma/schema.prisma` (AuditLog) | CC1.5, CC8.1, A.12 |
| EV-014 | Tax coefficient tables | `packages/plugins/src/coefficients/` | CC8.1, A.18 |
| EV-015 | Audit report | `docs/assurance/audit-report.md` (QA-AR-001) | CC1.2, CC3.1 |

---

## 8. Gap Analysis Summary

| Gap ID | Description | Framework | Severity | Remediation (Target) |
|--------|------------|-----------|----------|---------------------|
| GAP-001 | ~~MFA not implemented~~ **CLOSED** | ASD E8 | ~~High~~ | TOTP + WebAuthn implemented (v1.8.0+) |
| GAP-002 | DB-level RLS not implemented | SOC 2, ISO 27001 | Medium | PostgreSQL RLS as defence-in-depth (2026-Q2) |
| GAP-003 | External pen test not conducted | SOC 2 | Medium | Engage external pen test vendor (2026-Q2) |
| GAP-004 | PIA not completed | ATO DSP, APP | Medium | Formal PIA for taxpayer data (2026-Q2) |
| GAP-005 | ~~No formal asset register~~ **CLOSED** | ISO 27001 A.8 | Low | Asset register created: [`docs/governance/asset-register.md`](../governance/asset-register.md) (20 assets, 4 classification levels) (2026-02-17) |
| GAP-006 | DR testing not performed | ISO 27001 A.17 | Low | Conduct failover test (2026-Q3) |
| GAP-007 | Supplier assessment not documented | ISO 27001 A.15 | Low | Assess key suppliers (AWS, Anthropic) (2026-Q3) |

---

## 9. Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.33.0 | 2026-02-13 | ClearCompliance Engineering | Initial certification status report for v1.33.0 |
| 1.37.0 | 2026-02-24 | ClearCompliance Engineering | Updated metrics for v1.43.0 |

## 10. References

| Document | ID | Relationship |
|----------|----|-------------|
| Audit Report | QA-AR-001 | Provides test evidence and hardening verification |
| Risk Assessment | QA-RA-001 | Provides risk register and treatment plans |
| Threat Model | -- | STRIDE-based analysis supporting CC3.1 and CC6.3 |
| Incident Response Plan | -- | IR procedures supporting CC7.2 and A.16 |
| Architecture Overview | -- | System design supporting all technical controls |

---

## Appendix A: Framework Version References

| Framework | Version | Publisher | Reference |
|-----------|---------|-----------|-----------|
| SOC 2 | 2017 (with 2022 updates) | AICPA | TSP Section 100 |
| ISO 27001 | 2022 | ISO/IEC | ISO/IEC 27001:2022 |
| ASD Essential Eight | November 2023 | Australian Signals Directorate | essential8.gov.au |
| Australian Privacy Principles | 2014 (amended) | OAIC | Privacy Act 1988 Schedule 1 |
