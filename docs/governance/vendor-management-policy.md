# Vendor Management Policy

**Document ID:** VMP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Procurement / Engineering Lead
**Approved By:** CISO / Executive Leadership
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This policy establishes the framework for assessing, onboarding, monitoring, and offboarding third-party vendors and service providers that interact with ClearCompliance systems or data. It ensures supply chain risk is systematically managed in accordance with:
- ATO DSP OSF Domain D8 (Supplier Management)
- ISO 27001 Annex A.5.19-A.5.23 (Supplier Relationships)
- SOC 2 CC9.2 (Risk Mitigation — Vendor Risk)
- NIST 800-53 SA (System and Services Acquisition)

## 2. Scope

This policy applies to all third-party relationships where the vendor:
- Has access to ClearCompliance systems or infrastructure
- Processes, stores, or transmits ClearCompliance or client data
- Provides software libraries or dependencies used in the platform
- Provides hosting, infrastructure, or managed services

### 2.1 Vendor Categories

| Category | Description | Risk Tier | Examples |
|----------|-------------|-----------|---------|
| **Critical** | Direct access to production data or infrastructure | Tier 1 | Cloud hosting provider, database provider |
| **High** | Processes or stores client data; provides core dependencies | Tier 2 | Payroll integration APIs (Xero, MYOB), core npm packages |
| **Medium** | Provides development tools or non-production services | Tier 3 | CI/CD platform (GitHub), monitoring tools, dev dependencies |
| **Low** | No data access; limited operational impact | Tier 4 | Documentation tools, design tools, communication platforms |

## 3. Vendor Assessment Framework

### 3.1 Pre-Engagement Assessment

Before onboarding any Tier 1 or Tier 2 vendor:

| Criterion | Requirement | Evidence Required |
|-----------|-------------|-------------------|
| Security certifications | ISO 27001, SOC 2 Type II, or equivalent | Certificate or audit report |
| Data residency | Data stored in Australian jurisdiction (or approved jurisdiction) | Architecture documentation or contractual commitment |
| Encryption | Encryption at rest and in transit | Technical documentation |
| Access controls | RBAC or equivalent access management | Security documentation |
| Incident response | Documented IR process with notification SLAs | IR policy or contractual SLA |
| Business continuity | DR/BCP with defined RTO/RPO | BCP documentation or SLA |
| Subprocessor management | Disclosure of subprocessors; notification of changes | Subprocessor list |
| Privacy compliance | Privacy Act 1988 compliance (for AU data) | Privacy policy or DPA |

### 3.2 Assessment Scoring

| Score | Rating | Action |
|-------|--------|--------|
| 90-100 | Excellent | Approve; standard monitoring |
| 70-89 | Acceptable | Approve with conditions; enhanced monitoring |
| 50-69 | Marginal | Require remediation before approval; risk acceptance by CISO |
| Below 50 | Unacceptable | Do not engage; find alternative |

### 3.3 Tier 3 and Tier 4 Simplified Assessment
- Verify vendor has a published security policy
- Confirm no access to production data
- Review licence compatibility
- Document in vendor register

## 4. Contractual Requirements

### 4.1 Standard Security Clauses

All Tier 1 and Tier 2 vendor contracts must include:

1. **Confidentiality obligations** — Vendor must protect ClearCompliance and client data
2. **Data processing terms** — Purpose limitation, data minimisation, retention schedules
3. **Breach notification** — Vendor must notify ClearCompliance within 72 hours of a breach
4. **Audit rights** — ClearCompliance may audit vendor security controls annually
5. **Subprocessor controls** — Prior approval required for new subprocessors
6. **Data return/destruction** — On termination, vendor returns or destroys all data
7. **Insurance** — Cyber liability insurance appropriate to risk tier
8. **Compliance** — Vendor warrants compliance with applicable privacy and security laws

### 4.2 Data Processing Agreement (DPA)
A DPA aligned with the Privacy Act 1988 is required for any vendor processing personal information on behalf of ClearCompliance.

## 5. Vendor Register

### 5.1 Current Vendor Inventory

| Vendor | Category | Tier | Service | Data Access | Status |
|--------|----------|------|---------|-------------|--------|
| **GitHub** | CI/CD, Source Control | Medium (3) | Code hosting, CI/CD pipeline | Source code, CI artefacts | Active |
| **npm Registry** | Package Registry | Medium (3) | Package distribution | No data access | Active |
| **PostgreSQL (self-hosted)** | Database | Critical (1) | Data storage | All application data | Active |
| **Xero** | Integration | High (2) | Payroll data connector | Payroll data (via API) | Planned |
| **MYOB** | Integration | High (2) | Accounting data connector | Financial data (via API) | Planned |
| **AWS / GCP / Azure** | Cloud Hosting | Critical (1) | Infrastructure hosting | All application data | Planned |
| **Snyk** | Security | Medium (3) | Dependency scanning | Dependency metadata | Active |
| **Let's Encrypt** | Certificate Authority | Low (4) | TLS certificates | No data access | Planned |

### 5.2 Open Source Dependency Management

Open source dependencies are managed through:
- **Dependabot** — Automated weekly PRs for dependency updates
- **Snyk** — Vulnerability scanning on every CI push
- **Licence compliance** — Automated licence check in CI pipeline
- **pnpm lockfile** — Integrity verification of dependency tree

Dependencies are treated as Tier 3 vendors collectively. Individual critical dependencies (e.g., Prisma, Fastify, React) are reviewed when major version changes occur.

## 6. Ongoing Monitoring

| Activity | Frequency | Responsibility |
|----------|-----------|---------------|
| Dependency vulnerability scan | Every CI push + weekly | Automated (Snyk, Dependabot) |
| Tier 1 vendor review | Annually | CISO |
| Tier 2 vendor review | Annually | Engineering Lead |
| Tier 3/4 vendor review | Every 2 years | Engineering Lead |
| Vendor incident response | As needed | CISO + relevant vendor |
| Licence compliance check | Every CI push | Automated (CI pipeline) |
| Subprocessor change review | On notification | Privacy Officer |

## 7. Vendor Offboarding

When a vendor relationship ends:
1. Revoke all vendor access to ClearCompliance systems
2. Confirm data return or destruction per contractual terms
3. Obtain written confirmation of data destruction
4. Update vendor register
5. Rotate any shared credentials or API keys
6. Update integration code to remove vendor dependencies
7. Document offboarding in audit log

## 8. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| **CISO** | Approve Tier 1/2 vendor onboarding; oversee vendor risk programme |
| **Engineering Lead** | Conduct technical assessments; manage dependency lifecycle |
| **Privacy Officer** | Review DPAs; assess privacy implications of vendor data access |
| **Procurement** | Manage contracts; ensure security clauses included |
| **Operations Lead** | Monitor vendor SLAs; manage vendor access |

## 9. Related Documents

| Document | Reference |
|----------|-----------|
| Information Security Policy | ISP-001 |
| Risk Management Framework | RMF-001 |
| Data Retention & Destruction Policy | DRP-001 |
| Privacy Impact Assessment | PIA-001 |
| Secure SDLC Policy | SDLC-001 |

## 10. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | Engineering Lead | 2026-02-06 |
| Reviewed | — | CISO | Pending |
| Reviewed | — | Legal | Pending |
| Approved | — | Executive | Pending |

---

*Vendor Management Policy v1.0 — ClearCompliance Pty Ltd*
*Document ID: VMP-001*
