# ISO 27001:2022 Statement of Applicability

**Document ID:** ISO-SOA-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Compliance Lead
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This Statement of Applicability (SoA) maps the ISO/IEC 27001:2022 Annex A controls to ClearCompliance's implemented security controls. It documents which controls are applicable, how they are implemented, and justification for any exclusions.

## 2. Scope

The ISMS scope covers the ClearCompliance APGMS platform: API Gateway, Webapp, shared packages, database, CI/CD pipeline, and supporting documentation and processes.

## 3. Control Status Legend

| Status | Meaning |
|--------|---------|
| **Implemented** | Control is fully implemented with evidence |
| **Partially Implemented** | Control exists but gaps remain |
| **Planned** | Control is scheduled for implementation |
| **Not Applicable** | Control excluded with justification |

---

## 4. Annex A Control Mapping

### A.5 Organisational Controls

| Control | Title | Status | Implementation | Evidence |
|---------|-------|--------|----------------|----------|
| A.5.1 | Policies for information security | Implemented | ISP-001 with 6-monthly review cycle | `docs/governance/information-security-policy.md` |
| A.5.2 | Information security roles and responsibilities | Implemented | Roles defined in ISP-001 Section 6 | ISP-001 |
| A.5.3 | Segregation of duties | Implemented | RBAC with 6 roles; no unrestricted access | RBAC capability map |
| A.5.4 | Management responsibilities | Implemented | Executive commitment in ISP-001 Section 5 | ISP-001 |
| A.5.5 | Contact with authorities | Implemented | Regulator notification templates in IR runbook | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| A.5.6 | Contact with special interest groups | Partially Implemented | Dependabot for CVE feeds; no formal CERT membership | Dependabot config |
| A.5.7 | Threat intelligence | Partially Implemented | Automated CVE scanning (6 scanners); manual advisory review | `.github/workflows/security.yml` |
| A.5.8 | Information security in project management | Implemented | Secure SDLC Policy with gates at each phase | SDLC-001 |
| A.5.9 | Inventory of information assets | Implemented | Data classification; PIA data inventory | ISP-001 s7, PIA-001 s2 |
| A.5.10 | Acceptable use of assets | Implemented | Acceptable Use Policy | `docs/governance/acceptable-use-policy.md` |
| A.5.11 | Return of assets | Implemented | Personnel Security Policy | `docs/governance/personnel-security-policy.md` |
| A.5.12 | Classification of information | Implemented | 3-tier classification (Confidential, Internal, Public) | ISP-001 Section 7 |
| A.5.13 | Labelling of information | Partially Implemented | Document classification headers on all governance docs | All docs/governance/*.md |
| A.5.14 | Information transfer | Implemented | TLS 1.3; regulator tokens for external access | SECURITY.md, regulator routes |
| A.5.15 | Access control | Implemented | RBAC + tenant isolation on 45 models | RBAC, Prisma middleware |
| A.5.16 | Identity management | Partially Implemented | User-org binding; header auth (MVP) | Auth middleware |
| A.5.17 | Authentication information | Partially Implemented | Regulator tokens hashed (SHA-256) | Token storage, auth middleware |
| A.5.18 | Access rights | Implemented | 6 roles: OWNER, ADMIN, MEMBER, AGENT, REGULATOR_READONLY, SYSTEM | RBAC implementation |
| A.5.19 | Supplier security | Implemented | VMP with assessment framework | VMP-001 |
| A.5.20 | Supplier agreement security | Implemented | Standard security clauses | VMP-001 s4 |
| A.5.21 | ICT supply chain security | Implemented | Snyk, Dependabot; licence compliance | CI pipeline |
| A.5.22 | Supplier service monitoring | Implemented | Annual reviews; automated monitoring | VMP-001 s6 |
| A.5.23 | Information security for use of cloud services | Partially Implemented | Cloud deployment documented; shared responsibility model planned | Deployment guide |
| A.5.24 | Incident management planning | Implemented | IR plan: P1-P4 severity, 5 phases | IR runbook |
| A.5.25 | Security event assessment | Implemented | Severity classification + response times | IR runbook |
| A.5.26 | Incident response | Implemented | 5-phase response + compliance procedures | IR runbook |
| A.5.27 | Learning from incidents | Implemented | Post-incident review + runbook updates | IR runbook |
| A.5.28 | Evidence collection | Implemented | Hash-chained audit; ED25519 evidence packs | Evidence + audit services |
| A.5.29 | Security during disruption | Partially Implemented | Backup/restore; DR/BCP planned | Backup runbook |
| A.5.30 | ICT business continuity | Partially Implemented | Backups; rollback; BCP planned | Deployment guide |
| A.5.31 | Legal/regulatory compliance | Implemented | Privacy Act, TAA, DSP OSF mapping | PP-001, DRP-001, DSP-001 |
| A.5.32 | Intellectual property rights | Implemented | Licence compliance checks in CI; proprietary licence | `.github/workflows/security.yml`, LICENSE |
| A.5.33 | Protection of records | Implemented | 7-year retention; immutable audit logs; data retention policy | DRP-001 |
| A.5.34 | Privacy and protection of PII | Implemented | Privacy Policy, PIA, APP mapping, data minimisation | PP-001, PIA-001 |
| A.5.35 | Independent review of information security | Planned | Annual penetration testing; external audit planned | PTP-001 (planned) |
| A.5.36 | Compliance with policies, rules and standards | Implemented | CI enforcement; commitlint; pre-commit hooks | CI pipeline, Husky hooks |
| A.5.37 | Documented operating procedures | Implemented | Runbooks, deployment guide, operations guide | `docs/runbooks/`, `docs/OPERATIONS.md` |

### A.6 People Controls

| Control | Title | Status | Implementation | Evidence |
|---------|-------|--------|----------------|----------|
| A.6.1 | Screening | Implemented | Personnel Security Policy | `docs/governance/personnel-security-policy.md` |
| A.6.2 | Terms and conditions of employment | Implemented | Personnel Security Policy | `docs/governance/personnel-security-policy.md` |
| A.6.3 | Information security awareness, education and training | Partially Implemented | Training requirements in ISP-001 Section 11 | ISP-001 |
| A.6.4 | Disciplinary process | Implemented | Enforcement clause in ISP-001 Section 13 | ISP-001 |
| A.6.5 | Responsibilities after termination or change of employment | Implemented | Personnel Security Policy | `docs/governance/personnel-security-policy.md` |
| A.6.6 | Confidentiality or non-disclosure agreements | Implemented | Personnel Security Policy | `docs/governance/personnel-security-policy.md` |
| A.6.7 | Remote working | Not Applicable | Cloud-native platform; no physical office security dependency | — |
| A.6.8 | Information security event reporting | Implemented | Incident reporting in ISP and IR runbook | ISP-001, IR runbook |

### A.7 Physical Controls

| Control | Title | Status | Implementation | Evidence |
|---------|-------|--------|----------------|----------|
| A.7.1-A.7.14 | Physical security | Implemented | Cloud-hosted; provider responsibility. Physical Security Statement documented. | `docs/governance/physical-security-statement.md` |

**Justification:** ClearCompliance is a cloud-native SaaS platform. Physical security controls are the responsibility of the cloud infrastructure provider under the shared responsibility model. A formal Physical Security Statement documenting this delegation is planned for Stage 3.

### A.8 Technological Controls

| Control | Title | Status | Implementation | Evidence |
|---------|-------|--------|----------------|----------|
| A.8.1 | User endpoint devices | Not Applicable | SaaS platform; no managed endpoint devices | — |
| A.8.2 | Privileged access rights | Implemented | OWNER/ADMIN role separation; capability-based authorisation | RBAC implementation |
| A.8.3 | Information access restriction | Implemented | Tenant isolation; RBAC; route auth | Prisma middleware, `authorizeOrThrow()` |
| A.8.4 | Access to source code | Implemented | Private GitHub repository; branch protection configured | `BRANCH_PROTECTION.md`, GitHub settings |
| A.8.5 | Secure authentication | Implemented | Regulator tokens hashed; JWT authentication (15-min access + 7-day refresh tokens, v1.3.0+) | Auth implementation |
| A.8.6 | Capacity management | Partially Implemented | K8s resource limits documented; auto-scaling planned | Deployment guide |
| A.8.7 | Malware protection | Implemented | Trivy, Grype scanning; distroless images | CI pipeline, Dockerfile |
| A.8.8 | Vulnerability management | Implemented | 6-scanner pipeline; Dependabot; SLAs | SDLC-001, security.yml |
| A.8.9 | Configuration management | Implemented | Zod validation; fail-fast startup | Config schema, DECISIONS.md |
| A.8.10 | Information deletion | Implemented | Data retention schedules; destruction procedures | DRP-001 |
| A.8.11 | Data masking | Partially Implemented | Idempotency records redacted; log redaction for secrets | Idempotency service |
| A.8.12 | Data leakage prevention | Implemented | Gitleaks + TruffleHog; CSP headers | CI pipeline, SECURITY.md |
| A.8.13 | Information backup | Implemented | Automated daily backups; PITR; restore verification | BACKUP_RESTORE_RUNBOOK.md |
| A.8.14 | Processing redundancy | Partially Implemented | Docker replicas; K8s multi-replica | Deployment guide |
| A.8.15 | Logging | Implemented | Structured JSON logging (Pino); request correlation IDs | OBSERVABILITY.md |
| A.8.16 | Monitoring activities | Partially Implemented | Audit logging; Prometheus/Grafana planned | OBSERVABILITY.md |
| A.8.17 | Clock synchronisation | Implemented | Server timestamps; UTC throughout | Application code |
| A.8.18 | Use of privileged utility programs | Not Applicable | No privileged utilities in application | — |
| A.8.19 | Installation of software on operational systems | Implemented | Containerised deployment; distroless images; no runtime installs | Dockerfile |
| A.8.20 | Networks security | Implemented | TLS 1.3; security headers; CORS; rate limiting | SECURITY.md |
| A.8.21 | Security of network services | Implemented | TLS 1.3; HSTS; CSP | SECURITY.md |
| A.8.22 | Network segregation | Partially Implemented | DB not internet-facing; K8s isolation planned | Deployment guide |
| A.8.23 | Web filtering | Implemented | CSP; input validation; URL allowlisting for connectors | SECURITY.md |
| A.8.24 | Use of cryptography | Implemented | AES-256-GCM, ED25519, SHA-256; rotation | Crypto spec, key-rotation.md |
| A.8.25 | Secure development life cycle | Implemented | Secure SDLC Policy with gates at each phase | SDLC-001 |
| A.8.26 | Application security requirements | Implemented | Zod validation; RBAC; rate limiting; input sanitisation | Route implementations |
| A.8.27 | Secure architecture | Implemented | Defence-in-depth; least privilege | SA-001 |
| A.8.28 | Secure coding | Implemented | Parameterised queries; integer arithmetic | SDLC-001, code review |
| A.8.29 | Security testing | Implemented | 2,834+ tests; 6-scanner CI; RBAC tests | Test suite |
| A.8.30 | Outsourced development | Not Applicable | All development in-house | — |
| A.8.31 | Environment separation | Implemented | dev/main branches; Docker env configs | GIT_WORKFLOW.md, docker-compose |
| A.8.32 | Change management | Implemented | Conventional commits; commitlint; CI gates | GIT_WORKFLOW.md, commitlint |
| A.8.33 | Test information | Implemented | Deterministic fixtures; no production data in tests | Test suite |
| A.8.34 | Audit testing protection | Implemented | Read-only regulator; verification CLI | Regulator routes, verifier |

---

## 5. Summary

| Category | Total | Implemented / Partial | Planned / N/A |
|----------|-------|----------------------|---------------|
| A.5 Organisational (37) | 37 | 32 / 5 | 0 / 0 |
| A.6 People (8) | 8 | 6 / 1 | 0 / 1 |
| A.7 Physical (14) | 14 | 1 / 0 | 0 / 13 |
| A.8 Technological (34) | 34 | 26 / 5 | 0 / 3 |
| **Total (93)** | **93** | **65 / 11** | **0 / 17** |

**Implementation Rate:** 65/76 applicable controls = **86%**
**Including Partial:** 76/76 = **100%**

## 6. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Prepared | — | Compliance Lead | 2026-02-06 |
| Reviewed | — | CISO | Pending |
| Approved | — | Executive | Pending |

---

*ISO 27001:2022 Statement of Applicability v1.0 — ClearCompliance Pty Ltd*
*Document ID: ISO-SOA-001*
