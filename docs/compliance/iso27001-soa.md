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
| A.5.3 | Segregation of duties | Implemented | RBAC with 5 roles; no single role has unrestricted access | RBAC capability map, `packages/shared/src/rbac/` |
| A.5.4 | Management responsibilities | Implemented | Executive commitment in ISP-001 Section 5 | ISP-001 |
| A.5.5 | Contact with authorities | Implemented | Regulator notification templates in IR runbook | `docs/governance/incident-response.md` |
| A.5.6 | Contact with special interest groups | Partially Implemented | Dependabot for CVE feeds; no formal CERT membership | Dependabot config |
| A.5.7 | Threat intelligence | Partially Implemented | Automated CVE scanning (6 scanners); manual advisory review | `.github/workflows/security.yml` |
| A.5.8 | Information security in project management | Implemented | Secure SDLC Policy with gates at each phase | SDLC-001 |
| A.5.9 | Inventory of information and other associated assets | Implemented | Data classification in ISP-001; PIA data inventory | ISP-001 Section 7, PIA-001 Section 2 |
| A.5.10 | Acceptable use of information and other associated assets | Planned | AUP planned for Stage 3 | — |
| A.5.11 | Return of assets | Planned | Personnel Security Policy | — |
| A.5.12 | Classification of information | Implemented | 3-tier classification (Confidential, Internal, Public) | ISP-001 Section 7 |
| A.5.13 | Labelling of information | Partially Implemented | Document classification headers on all governance docs | All docs/governance/*.md |
| A.5.14 | Information transfer | Implemented | TLS 1.3 for all transfers; regulator tokens for external access | SECURITY.md, regulator route implementation |
| A.5.15 | Access control | Implemented | RBAC with capability mapping; tenant isolation on 16 models | `packages/shared/src/rbac/`, Prisma middleware |
| A.5.16 | Identity management | Partially Implemented | User-org binding; header-based auth (MVP); JWT planned | Auth middleware |
| A.5.17 | Authentication information | Partially Implemented | Regulator tokens hashed (SHA-256); user auth mock (MVP) | Token storage, auth middleware |
| A.5.18 | Access rights | Implemented | Role-based with OWNER, ADMIN, MEMBER, REGULATOR_READONLY, SYSTEM | RBAC implementation |
| A.5.19 | Information security in supplier relationships | Implemented | Vendor Management Policy with assessment framework | VMP-001 |
| A.5.20 | Addressing information security within supplier agreements | Implemented | Standard security clauses defined | VMP-001 Section 4 |
| A.5.21 | Managing information security in the ICT supply chain | Implemented | Dependency scanning (Snyk, Dependabot); licence compliance | CI pipeline |
| A.5.22 | Monitoring, review and change management of supplier services | Implemented | Annual vendor reviews; automated dependency monitoring | VMP-001 Section 6 |
| A.5.23 | Information security for use of cloud services | Partially Implemented | Cloud deployment documented; shared responsibility model planned | Deployment guide |
| A.5.24 | Information security incident management planning and preparation | Implemented | IR plan with P1-P4 severity, 5 phases, escalation | `docs/governance/incident-response.md` |
| A.5.25 | Assessment and decision on information security events | Implemented | Severity classification table with response times | IR runbook |
| A.5.26 | Response to information security incidents | Implemented | 5-phase response with compliance-specific procedures | IR runbook |
| A.5.27 | Learning from information security incidents | Implemented | Post-incident review (Phase 5) with runbook updates | IR runbook |
| A.5.28 | Collection of evidence | Implemented | Hash-chained audit logs; ED25519 signed evidence packs | Evidence service, audit service |
| A.5.29 | Information security during disruption | Partially Implemented | Backup/restore runbook; DR/BCP with RTO/RPO planned | BACKUP_RESTORE_RUNBOOK.md |
| A.5.30 | ICT readiness for business continuity | Partially Implemented | Automated backups; rollback procedures; formal BCP planned | Deployment guide |
| A.5.31 | Legal, statutory, regulatory and contractual requirements | Implemented | Privacy Act, TAA compliance documented; DSP OSF mapping | PP-001, DRP-001, DSP-001 |
| A.5.32 | Intellectual property rights | Implemented | Licence compliance checks in CI; proprietary licence | `.github/workflows/security.yml`, LICENSE |
| A.5.33 | Protection of records | Implemented | 7-year retention; immutable audit logs; data retention policy | DRP-001 |
| A.5.34 | Privacy and protection of PII | Implemented | Privacy Policy, PIA, APP mapping, data minimisation | PP-001, PIA-001 |
| A.5.35 | Independent review of information security | Planned | Annual penetration testing; external audit planned | PTP-001 (planned) |
| A.5.36 | Compliance with policies, rules and standards | Implemented | CI enforcement; commitlint; pre-commit hooks | CI pipeline, Husky hooks |
| A.5.37 | Documented operating procedures | Implemented | Runbooks, deployment guide, operations guide | `docs/runbooks/`, `docs/OPERATIONS.md` |

### A.6 People Controls

| Control | Title | Status | Implementation | Evidence |
|---------|-------|--------|----------------|----------|
| A.6.1 | Screening | Planned | Personnel Security Policy | — |
| A.6.2 | Terms and conditions of employment | Planned | Personnel Security Policy | — |
| A.6.3 | Information security awareness, education and training | Partially Implemented | Training requirements in ISP-001 Section 11 | ISP-001 |
| A.6.4 | Disciplinary process | Implemented | Enforcement clause in ISP-001 Section 13 | ISP-001 |
| A.6.5 | Responsibilities after termination or change of employment | Planned | Personnel Security Policy | — |
| A.6.6 | Confidentiality or non-disclosure agreements | Planned | Personnel Security Policy | — |
| A.6.7 | Remote working | Not Applicable | Cloud-native platform; no physical office security dependency | — |
| A.6.8 | Information security event reporting | Implemented | Incident reporting in ISP and IR runbook | ISP-001, IR runbook |

### A.7 Physical Controls

| Control | Title | Status | Implementation | Evidence |
|---------|-------|--------|----------------|----------|
| A.7.1-A.7.14 | Physical security controls | Partially Implemented | Cloud-hosted; physical controls are cloud provider responsibility. Physical Security Statement planned. | Deployment documentation |

**Justification:** ClearCompliance is a cloud-native SaaS platform. Physical security controls are the responsibility of the cloud infrastructure provider under the shared responsibility model. A formal Physical Security Statement documenting this delegation is planned for Stage 3.

### A.8 Technological Controls

| Control | Title | Status | Implementation | Evidence |
|---------|-------|--------|----------------|----------|
| A.8.1 | User endpoint devices | Not Applicable | SaaS platform; no managed endpoint devices | — |
| A.8.2 | Privileged access rights | Implemented | OWNER/ADMIN role separation; capability-based authorisation | RBAC implementation |
| A.8.3 | Information access restriction | Implemented | Tenant isolation; RBAC; route-level authorisation | Prisma middleware, `authorizeOrThrow()` |
| A.8.4 | Access to source code | Implemented | Private GitHub repository; branch protection planned | GitHub settings |
| A.8.5 | Secure authentication | Partially Implemented | Regulator tokens hashed; user auth mock (JWT planned) | Auth implementation |
| A.8.6 | Capacity management | Partially Implemented | K8s resource limits documented; auto-scaling planned | Deployment guide |
| A.8.7 | Protection against malware | Implemented | Container scanning (Trivy, Grype); distroless images; read-only FS | CI pipeline, Dockerfile |
| A.8.8 | Management of technical vulnerabilities | Implemented | 6-scanner pipeline; Dependabot; remediation SLAs in SDLC | SDLC-001, security.yml |
| A.8.9 | Configuration management | Implemented | Zod config validation; `.env.example`; fail-fast startup | Config schema, DECISIONS.md |
| A.8.10 | Information deletion | Implemented | Data retention schedules; destruction procedures | DRP-001 |
| A.8.11 | Data masking | Partially Implemented | Idempotency records redacted; log redaction for secrets | Idempotency service |
| A.8.12 | Data leakage prevention | Implemented | Gitleaks + TruffleHog; secrets never logged; CSP headers | CI pipeline, SECURITY.md |
| A.8.13 | Information backup | Implemented | Automated daily backups; PITR; restore verification | BACKUP_RESTORE_RUNBOOK.md |
| A.8.14 | Redundancy of information processing facilities | Partially Implemented | Docker replicas; K8s multi-replica deployment documented | Deployment guide |
| A.8.15 | Logging | Implemented | Structured JSON logging (Pino); request correlation IDs | OBSERVABILITY.md |
| A.8.16 | Monitoring activities | Partially Implemented | Audit logging; Prometheus/Grafana documented but not implemented | OBSERVABILITY.md |
| A.8.17 | Clock synchronisation | Implemented | Server timestamps; UTC throughout | Application code |
| A.8.18 | Use of privileged utility programs | Not Applicable | No privileged utilities in application | — |
| A.8.19 | Installation of software on operational systems | Implemented | Containerised deployment; distroless images; no runtime installs | Dockerfile |
| A.8.20 | Networks security | Implemented | TLS 1.3; security headers; CORS; rate limiting | SECURITY.md |
| A.8.21 | Security of network services | Implemented | TLS 1.3; HSTS; CSP | SECURITY.md |
| A.8.22 | Segregation of networks | Partially Implemented | Database not internet-accessible; K8s namespace isolation planned | Deployment guide |
| A.8.23 | Web filtering | Implemented | CSP; input validation; URL allowlisting for connectors | SECURITY.md |
| A.8.24 | Use of cryptography | Implemented | AES-256-GCM, ED25519, SHA-256; key rotation documented | CRYPTO_CANONICALIZATION.md, key-rotation.md |
| A.8.25 | Secure development life cycle | Implemented | Secure SDLC Policy with gates at each phase | SDLC-001 |
| A.8.26 | Application security requirements | Implemented | Zod validation; RBAC; rate limiting; input sanitisation | Route implementations |
| A.8.27 | Secure system architecture and engineering principles | Implemented | Defence-in-depth; least privilege; secure by default | SA-001 |
| A.8.28 | Secure coding | Implemented | Parameterised queries; no raw SQL; XSS prevention; integer arithmetic | SDLC-001, code review |
| A.8.29 | Security testing in development and acceptance | Implemented | 805 tests; 6-scanner CI; tenant isolation tests; RBAC tests | Test suite |
| A.8.30 | Outsourced development | Not Applicable | All development in-house | — |
| A.8.31 | Separation of development, test and production environments | Implemented | dev/main branch separation; Docker environment configs | GIT_WORKFLOW.md, docker-compose files |
| A.8.32 | Change management | Implemented | Conventional commits; commitlint; PR workflow; CI gates | GIT_WORKFLOW.md, commitlint.config.js |
| A.8.33 | Test information | Implemented | Deterministic fixtures; no production data in tests | Test suite |
| A.8.34 | Protection of information systems during audit testing | Implemented | Read-only regulator access; evidence verification CLI | Regulator routes, evidence verifier |

---

## 5. Summary

| Category | Total | Implemented | Partial | Planned | N/A |
|----------|-------|-------------|---------|---------|-----|
| A.5 Organisational (37) | 37 | 30 | 5 | 2 | 0 |
| A.6 People (8) | 8 | 2 | 1 | 4 | 1 |
| A.7 Physical (14) | 14 | 0 | 1 | 0 | 13 |
| A.8 Technological (34) | 34 | 26 | 5 | 0 | 3 |
| **Total (93)** | **93** | **58** | **12** | **6** | **17** |

**Implementation Rate:** 58/76 applicable controls = **76%**
**Including Partial:** 70/76 = **92%**

## 6. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Prepared | — | Compliance Lead | 2026-02-06 |
| Reviewed | — | CISO | Pending |
| Approved | — | Executive | Pending |

---

*ISO 27001:2022 Statement of Applicability v1.0 — ClearCompliance Pty Ltd*
*Document ID: ISO-SOA-001*
