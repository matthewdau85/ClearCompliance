# DSP Operational Security Framework — Control Mapping Matrix

**Document ID:** DSP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Compliance Lead
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06
**Framework:** ATO Digital Service Provider Operational Security Framework (DSP OSF)

---

## 1. Purpose

This document maps ClearCompliance APGMS security controls to the ATO Digital Service Provider Operational Security Framework (DSP OSF) domains. It serves as the self-assessment artefact required for DSP registration and ongoing compliance demonstration.

## 2. Assessment Methodology

Each DSP OSF domain is assessed against:
- **Implemented controls** — Technical and administrative controls in production
- **Evidence references** — Source code, configuration, documentation, and test artefacts
- **Compliance status** — Compliant, Partially Compliant, Non-Compliant, or Not Applicable
- **Gap and remediation** — Identified gaps with planned remediation actions

## 3. Control Mapping

### D1: Governance

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Information security policy | Formal ISP with scope, objectives, roles, review cycle | `docs/governance/information-security-policy.md` (ISP-001) | Compliant |
| Management commitment | Executive approval of ISP; CISO appointment | ISP-001 Section 5 | Compliant |
| Security roles defined | CISO, Engineering Lead, Operations Lead, Privacy Officer | ISP-001 Section 6 | Compliant |
| Risk management | Risk Management Framework with register, appetite, treatment | `docs/governance/risk-management-framework.md` (RMF-001) | Compliant |
| Policy review cycle | 6-monthly review schedule documented | ISP-001 Section 15 | Compliant |
| Architectural decisions documented | MVP decisions log with rationale | `docs/governance/DECISIONS.md` | Compliant |
| Change management process | Git workflow, conventional commits, commitlint enforcement | `docs/operations/GIT_WORKFLOW.md`, `commitlint.config.js` | Compliant |

**Domain Assessment: Compliant**

### D2: Personnel Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Background checks | Personnel Security Policy defines screening requirements | `docs/governance/personnel-security-policy.md` | Planned |
| Security awareness training | Annual training programme defined in ISP | ISP-001 Section 11 | Partially Compliant |
| Onboarding/offboarding procedures | Access provisioning and revocation documented | Personnel Security Policy | Planned |
| Confidentiality agreements | NDA/confidentiality clause requirement | Personnel Security Policy | Planned |

**Domain Assessment: Partially Compliant**
**Gap:** Personnel Security Policy not yet finalised. Training programme defined but not yet operationalised.
**Remediation:** Personnel Security Policy (PSP-001) in progress — target completion Stage 3.

### D3: Information Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Data classification scheme | 3-tier classification (Confidential, Internal, Public) | ISP-001 Section 7 | Compliant |
| Encryption at rest | AES-256-GCM for connector credentials; database encryption | `packages/shared/src/utils/encryption.ts`, `SECURITY.md` | Compliant |
| Encryption in transit | TLS 1.3 required; HSTS enabled in production | `SECURITY.md` Section: Encryption in Transit | Compliant |
| Cryptographic key management | Key rotation runbook with ED25519 and AES-256-GCM procedures | `docs/runbooks/key-rotation.md` | Compliant |
| Canonicalisation standard | Deterministic JSON serialisation for hashing | `docs/security/CRYPTO_CANONICALIZATION.md` | Compliant |
| Threat modelling | Baseline + domain-specific threat models | `docs/security/threat-model.md`, `docs/security/threat-model.md` | Compliant |
| Information handling procedures | Classification-based handling in ISP | ISP-001 Section 7 | Compliant |

**Domain Assessment: Compliant**

### D4: Physical Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Physical access controls | Cloud-hosted; cloud provider physical controls apply | Physical Security Statement (planned) | Partially Compliant |
| Shared responsibility model | Statement referencing cloud provider certifications | `docs/governance/physical-security-statement.md` (planned) | Partially Compliant |
| Environmental controls | Cloud provider responsibility (AWS/GCP/Azure) | Deployment documentation | Partially Compliant |

**Domain Assessment: Partially Compliant**
**Gap:** No formal Physical Security Statement documenting cloud provider shared responsibility model.
**Remediation:** Physical Security Statement in progress — target completion Stage 3.

### D5: Communications Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| TLS enforcement | TLS 1.3 for all connections | `SECURITY.md` | Compliant |
| Security headers | X-Content-Type-Options, X-Frame-Options, CSP, HSTS, Referrer-Policy, Permissions-Policy | `SECURITY.md` Section: Security Headers | Compliant |
| CORS policy | Restricted to approved origins in production | `apps/api-gateway/src/server.ts` (CORS config) | Compliant |
| API rate limiting | Per-endpoint limits (Auth: 20/min, General: 100/min, Evidence: 30/min, Regulator: 60/min) | `SECURITY.md` Section: Rate Limiting | Compliant |
| Input validation | Zod schema validation on all API endpoints | `packages/shared/src/contracts/`, route handlers | Compliant |
| Request size limits | 1MB body size limit | `SECURITY.md` Section: Request Validation | Compliant |

**Domain Assessment: Compliant**

### D6: Access Control

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| RBAC implementation | 5 roles (OWNER, ADMIN, MEMBER, REGULATOR_READONLY, SYSTEM) with capability mapping | `packages/shared/src/rbac/`, `docs/security/threat-model.md` | Compliant |
| Tenant isolation | Organisation-scoped queries via Prisma middleware on 16 models | `apps/api-gateway/src/prisma.ts` (tenant isolation middleware) | Compliant |
| Cross-tenant prevention | Returns 404 for cross-tenant access; orgId from auth context only | Tenant isolation tests, `docs/security/permissions.md` | Compliant |
| Regulator access model | Time-limited bearer tokens (7d default, 30d max); revocable; read-only | `apps/api-gateway/src/routes/regulator.ts`, `regulatorTokens.ts` | Compliant |
| Authorisation enforcement | `authorizeOrThrow()` on all protected routes | Route handlers, RBAC tests | Compliant |
| Privileged access management | OWNER role for org management; ADMIN for operational access | RBAC capability map | Compliant |

**Domain Assessment: Compliant**

### D7: System Acquisition, Development, and Maintenance

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Secure SDLC | Secure SDLC Policy with security gates at each phase | `docs/governance/secure-sdlc-policy.md` (SDLC-001) | Compliant |
| SAST | CodeQL analysis in CI pipeline | `.github/workflows/security.yml` | Compliant |
| SCA / dependency scanning | Snyk + Dependabot with licence compliance | `.github/workflows/security.yml`, `dependabot.yml` | Compliant |
| Secret scanning | Gitleaks + TruffleHog in CI | `.github/workflows/security.yml` | Compliant |
| Container scanning | Trivy + Grype in CI | `.github/workflows/security.yml` | Compliant |
| Test coverage | 1,622+ tests (438 API gateway, 245 shared, 59 plugins, 63 webapp) | Test suite, CI results | Compliant |
| Deterministic testing | Golden fixture tests for tax calculations and ledger recompute | `packages/shared/src/__tests__/` | Compliant |
| Code review | PR-based workflow (when collaboration active) | `docs/operations/GIT_WORKFLOW.md`, `.github/pull_request_template.md` | Compliant |
| Conventional commits | Commitlint enforces conventional commit format | `commitlint.config.js`, `.husky/commit-msg` | Compliant |
| Linting and formatting | ESLint + Prettier with pre-commit hooks | `eslint.config.mjs`, `.prettierrc`, `.husky/pre-commit` | Compliant |

**Domain Assessment: Compliant**

### D8: Supplier Management

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Dependency scanning | Automated Snyk + Dependabot scanning | `.github/workflows/security.yml`, `dependabot.yml` | Compliant |
| Licence compliance | Licence check in security pipeline | `.github/workflows/security.yml` (licence-check job) | Compliant |
| Vendor assessment framework | Vendor Management Policy with assessment criteria | `docs/governance/vendor-management-policy.md` (planned) | Partially Compliant |
| Third-party risk register | Vendor risk register template | Vendor Management Policy (planned) | Partially Compliant |
| Contractual security requirements | Standard security clauses for vendors | Vendor Management Policy (planned) | Partially Compliant |

**Domain Assessment: Partially Compliant**
**Gap:** Vendor Management Policy not yet finalised. Automated scanning in place but no formal assessment framework.
**Remediation:** Vendor Management Policy (VMP-001) in progress — target completion Stage 2.

### D9: Incident Management

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Incident response plan | P1-P4 severity, 5-phase response, escalation path | `docs/governance/incident-response.md` | Compliant |
| Compliance-specific procedures | Evidence tampering, unauthorised access, ledger integrity procedures | `docs/governance/incident-response.md` Sections: Compliance-Specific Procedures | Compliant |
| Communication templates | Internal and regulator notification templates | `docs/governance/incident-response.md` Section: Communication Templates | Compliant |
| Escalation path | On-call → Engineering Lead → CTO → Legal/Compliance | `docs/governance/incident-response.md` Section: Escalation Path | Compliant |
| Key rotation | ED25519, AES-256-GCM, and HMAC key rotation procedures | `docs/runbooks/key-rotation.md` | Compliant |
| Post-incident review | Blameless post-mortem and runbook update | `docs/governance/incident-response.md` Phase 5 | Compliant |

**Domain Assessment: Compliant**

### D10: Business Continuity

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Backup procedures | Automated daily backups with PITR capability | `docs/runbooks/BACKUP_RESTORE_RUNBOOK.md` | Compliant |
| Restore procedures | Documented restore with verification steps | `docs/runbooks/BACKUP_RESTORE_RUNBOOK.md` | Compliant |
| Application rollback | Container image tagging and K8s rollout undo | `docs/operations/deployment.md` Section: Rollback Procedures | Compliant |
| DR/BCP with RTO/RPO | Formal BCP with targets and BIA | `docs/governance/disaster-recovery-bcp.md` (planned) | Partially Compliant |
| Continuity testing | Regular testing schedule | DR/BCP (planned) | Partially Compliant |

**Domain Assessment: Partially Compliant**
**Gap:** Formal BCP with RTO/RPO targets not yet complete. Operational procedures exist but lack formal targets.
**Remediation:** DR/BCP document in progress — target completion Stage 2.

### D11: Compliance

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| DSP OSF self-assessment | This mapping matrix document | This document (DSP-001) | Compliant |
| Privacy impact assessment | PIA with APP mapping and risk assessment | `docs/compliance/privacy-impact-assessment.md` | Compliant |
| Compliance audit | Sprint 10 comprehensive compliance audit (100% alignment) | `docs/audit/FULL_COMPLIANCE_AUDIT_S10.md` | Compliant |
| Repo setup audit | Repository readiness assessment (85/100) | `docs/audit/REPO_SETUP_AUDIT.md` | Compliant |
| Documentation compliance audit | 7-phase audit against DSP/ISO/SOC2/OWASP/NIST | `docs/audit/DOCUMENTATION_COMPLIANCE_AUDIT.md` | Compliant |
| ISO 27001 mapping | Statement of Applicability with Annex A controls | `docs/compliance/iso27001-soa.md` (planned) | Partially Compliant |
| SOC 2 mapping | TSC criteria mapping | `docs/compliance/soc2-tsc-mapping.md` (planned) | Partially Compliant |

**Domain Assessment: Partially Compliant**
**Gap:** ISO 27001 SoA and SOC 2 mapping not yet complete.
**Remediation:** ISO 27001 SoA and SOC 2 mapping in progress — target completion Stage 2.

### D12: Privacy

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Privacy policy | External-facing privacy policy covering collection, use, disclosure, retention | `docs/governance/privacy-policy.md` (PP-001) | Compliant |
| Privacy impact assessment | PIA with data inventory, risk assessment, APP mapping | `docs/compliance/privacy-impact-assessment.md` | Compliant |
| Data retention policy | Retention schedules per data class with destruction procedures | `docs/governance/data-retention-policy.md` (DRP-001) | Compliant |
| Data minimisation | Only collect data necessary for tax compliance (APP 3) | PP-001 Section 6.3, PIA Section 3 | Compliant |
| Cross-border disclosure | All data stored in Australian jurisdiction (APP 8) | PP-001 Section 5 | Compliant |
| Breach notification | NDB scheme compliance documented | PP-001 Section 9 | Compliant |
| Consent and rights | Access (APP 12), correction (APP 13), complaints process | PP-001 Section 8 | Compliant |

**Domain Assessment: Compliant**

---

## 4. Summary

| Domain | Status | Notes |
|--------|--------|-------|
| D1: Governance | **Compliant** | ISP, RMF, change management all documented |
| D2: Personnel Security | **Partially Compliant** | Personnel Security Policy planned (Stage 3) |
| D3: Information Security | **Compliant** | Encryption, key management, threat models comprehensive |
| D4: Physical Security | **Partially Compliant** | Cloud shared responsibility statement planned (Stage 3) |
| D5: Communications Security | **Compliant** | TLS, headers, CORS, rate limiting, validation |
| D6: Access Control | **Compliant** | RBAC, tenant isolation, regulator tokens |
| D7: System Development | **Compliant** | 6-scanner CI, 1,622+ tests, secure SDLC |
| D8: Supplier Management | **Partially Compliant** | Vendor Management Policy planned (Stage 2) |
| D9: Incident Management | **Compliant** | Full IR plan with compliance procedures |
| D10: Business Continuity | **Partially Compliant** | DR/BCP planned (Stage 2) |
| D11: Compliance | **Partially Compliant** | ISO/SOC2 mappings planned (Stage 2) |
| D12: Privacy | **Compliant** | Privacy policy, PIA, retention policy |

**Overall: 7 Compliant, 5 Partially Compliant, 0 Non-Compliant**

### Comparison with Previous Assessment

| Metric | Before (Doc Audit) | After (Stage 1) |
|--------|---------------------|------------------|
| Compliant | 1 | 7 |
| Partially Compliant | 9 | 5 |
| Non-Compliant | 2 | 0 |

---

## 5. Remediation Timeline

| Gap | Target | Owner |
|-----|--------|-------|
| Vendor Management Policy | Stage 2 | Procurement / Legal |
| DR/BCP with RTO/RPO | Stage 2 | Operations Lead |
| ISO 27001 SoA | Stage 2 | Compliance Lead |
| SOC 2 TSC Mapping | Stage 2 | Compliance Lead |
| Personnel Security Policy | Stage 3 | HR / Security |
| Physical Security Statement | Stage 3 | Operations Lead |

## 6. Attestation

This self-assessment has been prepared in good faith based on documented controls and evidence artefacts. Controls referenced herein are implemented in the ClearCompliance codebase (1,622+ tests, 100% spec alignment) and supporting documentation (~35,000 lines across 80+ documents).

| Action | Name | Role | Date |
|--------|------|------|------|
| Prepared | — | Compliance Lead | 2026-02-06 |
| Reviewed | — | CISO / Security Lead | Pending |
| Approved | — | Executive Leadership | Pending |

---

*DSP OSF Control Mapping Matrix v1.0 — ClearCompliance Pty Ltd*
*Document ID: DSP-001*
