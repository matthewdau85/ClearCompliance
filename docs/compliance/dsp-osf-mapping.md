# DSP Operational Security Framework — Control Mapping Matrix

**Document ID:** DSP-001
**Version:** 1.0
**Classification:** Internal — Draft self-assessment; not independently verified
**Owner:** To be appointed
**Effective Date:** Not effective — working draft
**Next Review:** Before any ATO DSP submission or external representation
**Framework:** ATO Digital Service Provider Operational Security Framework (DSP OSF)

---

## 1. Purpose

This is a preliminary internal mapping of selected ClearCompliance project controls against DSP OSF domains. It is not an ATO submission, ATO acceptance, DSP registration, certification, independent audit, or evidence that any control is implemented in a production environment. Each control and evidence reference must be checked against the current code, deployment, contracts, logs and test results before it is relied on.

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
| Info security policy | Formal ISP with scope, objectives, roles, review | ISP-001 | Not independently verified |
| Management commitment | Executive approval of ISP; CISO appointment | ISP-001 s5 | Compliant |
| Security roles defined | CISO, Eng Lead, Ops Lead, Privacy Officer | ISP-001 s6 | Compliant |
| Risk management | RMF with register, appetite, treatment | RMF-001 | Compliant |
| Policy review cycle | 6-monthly review schedule documented | ISP-001 s15 | Compliant |
| Architectural decisions | MVP decisions log with rationale | `DECISIONS.md` | Compliant |
| Change management | Git workflow, conventional commits, commitlint | GIT_WORKFLOW.md | Compliant |

**Domain Assessment: Not independently verified**

### D2: Personnel Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Background checks | Personnel Security Policy defines screening requirements | `docs/governance/personnel-security-policy.md` | Implementation asserted — evidence pending |
| Security awareness training | Annual training programme defined in ISP | ISP-001 Section 11 | Partially implemented — evidence pending |
| Onboarding/offboarding procedures | Access provisioning and revocation documented | Personnel Security Policy | Implemented |
| Confidentiality agreements | NDA/confidentiality clause requirement | Personnel Security Policy | Implemented |

**Domain Assessment: Partially implemented — evidence pending**
**Gap:** Training programme defined but not yet operationalised.
**Remediation:** Security awareness training operationalisation in progress.

### D3: Information Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Data classification | 3-tier: Confidential, Internal, Public | ISP-001 s7 | Compliant |
| Encryption at rest | AES-256-GCM for credentials; DB encryption | `encryption.ts`, SECURITY.md | Compliant |
| Encryption in transit | TLS 1.3 required; HSTS in production | SECURITY.md | Compliant |
| Key management | ED25519 + AES-256-GCM rotation runbook | `key-rotation.md` | Compliant |
| Canonicalisation | Deterministic JSON serialisation for hashing | CRYPTO_CANONICALIZATION.md | Compliant |
| Threat modelling | Baseline + domain-specific threat models | `threat-model.md` | Compliant |
| Information handling | Classification-based handling in ISP | ISP-001 s7 | Compliant |

**Domain Assessment: Compliant**

### D4: Physical Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Physical access controls | Cloud-hosted; cloud provider physical controls apply | `docs/governance/physical-security-statement.md` | Implemented |
| Shared responsibility model | Statement referencing cloud provider certifications | `docs/governance/physical-security-statement.md` | Implemented |
| Environmental controls | Cloud provider responsibility (AWS/GCP/Azure) | Deployment documentation | Implemented |

**Domain Assessment: Compliant**

### D5: Communications Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| TLS enforcement | TLS 1.3 for all connections | SECURITY.md | Compliant |
| Security headers | CSP, HSTS, X-Frame-Options, X-Content-Type, etc. | SECURITY.md | Compliant |
| CORS policy | Restricted to approved origins in production | `server.ts` CORS config | Compliant |
| API rate limiting | Per-endpoint: Auth 20, General 100, Evidence 30/min | SECURITY.md | Compliant |
| Input validation | Zod schema validation on all API endpoints | `contracts/`, route handlers | Compliant |
| Request size limits | 1MB body size limit | `SECURITY.md` Section: Request Validation | Compliant |

**Domain Assessment: Compliant**

### D6: Access Control

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| RBAC implementation | 6 roles with capability mapping | `rbac/`, `permissions.md` | Compliant |
| Tenant isolation | Org-scoped queries via Prisma middleware (45 models) | `prisma.ts` middleware | Compliant |
| Cross-tenant prevention | 404 for cross-tenant; orgId from auth context only | Tenant isolation tests | Compliant |
| Regulator access model | Time-limited tokens (7d/30d max); revocable; read-only | `regulator.ts` routes | Compliant |
| Authorisation enforcement | `authorizeOrThrow()` on all protected routes | Route handlers, RBAC tests | Compliant |
| Privileged access mgmt | OWNER for org management; ADMIN for operational | RBAC capability map | Compliant |

**Domain Assessment: Compliant**

### D7: System Acquisition, Development, and Maintenance

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Secure SDLC | SDLC Policy with security gates per phase | SDLC-001 | Compliant |
| SAST | CodeQL analysis in CI | `security.yml` | Compliant |
| SCA / dependency scanning | Snyk + Dependabot + licence compliance | `security.yml`, `dependabot.yml` | Compliant |
| Secret scanning | Gitleaks + TruffleHog in CI | `security.yml` | Compliant |
| Container scanning | Trivy + Grype in CI | `security.yml` | Compliant |
| Test coverage | test suite exists; current passing status not established | Test suite, CI results | Compliant |
| Deterministic testing | Golden fixtures for tax + ledger recompute | `shared/__tests__/` | Compliant |
| Code review | PR-based workflow | GIT_WORKFLOW.md, PR template | Compliant |
| Conventional commits | Commitlint enforcement | `commitlint.config.js`, Husky | Compliant |
| Linting and formatting | ESLint + Prettier with pre-commit hooks | `eslint.config.mjs`, `.prettierrc` | Compliant |

**Domain Assessment: Compliant**

### D8: Supplier Management

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Dependency scanning | Snyk + Dependabot scanning | `security.yml`, `dependabot.yml` | Compliant |
| Licence compliance | Licence check in CI pipeline | `security.yml` (licence-check job) | Compliant |
| Vendor assessment | VMP with assessment criteria | VMP-001 | Implemented |
| Third-party risk register | Vendor risk register template | VMP-001 | Implemented |
| Contractual security reqs | Security clauses for vendors | VMP-001 | Implemented |

**Domain Assessment: Compliant**

### D9: Incident Management

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Incident response plan | P1-P4 severity, 5-phase response | IR runbook | Compliant |
| Compliance procedures | Tampering, unauth access, ledger integrity | IR runbook (Compliance section) | Compliant |
| Communication templates | Internal + regulator notification | IR runbook (Templates section) | Compliant |
| Escalation path | On-call -> Eng Lead -> CTO -> Legal | IR runbook (Escalation section) | Compliant |
| Key rotation | ED25519, AES-256-GCM, HMAC rotation | `key-rotation.md` | Compliant |
| Post-incident review | Blameless post-mortem + runbook update | IR runbook Phase 5 | Compliant |

**Domain Assessment: Compliant**

### D10: Business Continuity

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Backup procedures | Daily backups with PITR | Backup/Restore Runbook | Compliant |
| Restore procedures | Documented restore + verification | Backup/Restore Runbook | Compliant |
| Application rollback | Container tagging + K8s rollout undo | Deployment guide (Rollback) | Compliant |
| DR/BCP with RTO/RPO | Formal BCP with targets and BIA | DRBCP-001 | Implemented |
| Continuity testing | Regular testing schedule | DR/BCP | Implemented |

**Domain Assessment: Compliant**

### D11: Compliance

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| DSP OSF self-assessment | This mapping matrix | DSP-001 | Compliant |
| Privacy impact assessment | PIA with APP mapping | PIA-001 | Compliant |
| Compliance audit | S10 audit (100% alignment) | Full Compliance Audit S10 | Compliant |
| Repo setup audit | Readiness assessment (85/100) | Repo Setup Audit | Compliant |
| Doc compliance audit | 7-phase DSP/ISO/SOC2/OWASP/NIST | Doc Compliance Audit | Compliant |
| ISO 27001 mapping | SoA with Annex A controls | ISO-SOA-001 | Implemented |
| SOC 2 mapping | TSC criteria mapping | SOC2-001 | Implemented |

**Domain Assessment: Compliant**

### D12: Privacy

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Privacy policy | Collection, use, disclosure, retention | PP-001 | Compliant |
| Privacy impact assessment | Data inventory, risk assessment, APPs | PIA-001 | Compliant |
| Data retention policy | Schedules per data class + destruction | DRP-001 | Compliant |
| Data minimisation | Tax-necessary data only (APP 3) | PP-001 s6.3, PIA s3 | Compliant |
| Cross-border disclosure | All data stored in Australian jurisdiction (APP 8) | PP-001 Section 5 | Compliant |
| Breach notification | NDB scheme compliance documented | PP-001 Section 9 | Compliant |
| Consent and rights | Access (APP 12), correction (APP 13), complaints process | PP-001 Section 8 | Compliant |

**Domain Assessment: Compliant**

---

## 4. Summary

No overall DSP OSF compliance conclusion is made by this document. The earlier domain-level labels were internal assertions and are withdrawn pending evidence review.

| Domain | Current status | Required next step |
|--------|----------------|-------------------|
| D1: Governance | Not independently verified | Confirm approved policies, accountable roles and operating records |
| D2: Personnel Security | Not independently verified | Confirm actual personnel, screening, training and access lifecycle |
| D3: Information Security | Not independently verified | Validate deployed controls, key management and security tests |
| D4: Physical Security | Not independently verified | Obtain provider contracts and current independent assurance |
| D5: Communications Security | Not independently verified | Validate production configuration and external attack surface |
| D6: Access Control | Not independently verified | Complete action-level RBAC and tenant-isolation testing |
| D7: System Development | Not independently verified | Obtain passing CI, review records and secure release evidence |
| D8: Supplier Management | Not independently verified | Verify supplier inventory, contracts, regions and subprocessors |
| D9: Incident Management | Not independently verified | Demonstrate operational incident handling and notification readiness |
| D10: Business Continuity | Not independently verified | Test backups, restore, recovery objectives and rollback |
| D11: Compliance | Not independently verified | Obtain specialist legal review and evidence for each applicable obligation |
| D12: Privacy | Not independently verified | Complete PIA, TFN Rule and APP 8 assessment; correct privacy notice |

## 5. Remediation Timeline

| Gap | Target | Owner |
|-----|--------|-------|
| Security awareness training operationalisation | Stage 3 | HR / Security |

## 6. Attestation

No attestation is made by this draft. No CISO, Privacy Officer, Compliance Lead or executive approval is evidenced in this document. The names, dates and approval records must be completed only by the actual authorised people after reviewing the underlying evidence.

This document must not be described as ATO-approved, DSP-approved, certified, compliant, or independently audited. Do not submit it externally until the control owners and legal reviewer have approved the evidence and wording.

---

*DSP OSF Control Mapping Matrix — internal working draft only*  
*Document ID: DSP-001*
