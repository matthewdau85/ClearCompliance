> **CONTROL NOTICE — HISTORICAL SELF-ASSESSMENT, NOT ATO EVIDENCE (30 November 2026).** This document contains earlier self-assessed “Compliant” statuses that have not been independently revalidated against the current repository, deployed environment, actual operating evidence or current ATO OSF questionnaire. Do not submit it to the ATO or rely on its status labels without re-assessment. The authoritative working process and evidence register are now in [docs/ato-dsp-pack/README.md](../ato-dsp-pack/README.md). The current applicant is proposed as a sole trader, not ClearCompliance Pty Ltd. No ATO OSF acceptance or production authorisation is evidenced.

> [!WARNING]
> **SUPERSEDED HISTORICAL SELF-ASSESSMENT — DO NOT SUBMIT TO THE ATO.**
>
> The compliance statuses in this document were not supported by a current evidence audit and must not be relied upon as proof that controls are implemented or operating. In particular, statements such as “Compliant” for tenant isolation, authentication, encryption, key management, monitoring and audit logging are not established by this document. Some referenced roles, policies, controls and production configurations have not been independently verified. All prior “Compliant” and “Implemented” ratings are withdrawn pending evidence.
>
> Use the current pre-submission assessment and control register in docs/dsp/02-OSF-EVIDENCE-REGISTER.md and docs/compliance/ATO_DSP_OSF_AND_CONNECTOR_ASSURANCE_2026-11-30.md. Reassess every control against actual deployed configuration, test evidence, provider evidence and accountable owner approval before completing the ATO questionnaire.
>
> **Status correction:** this document is an internal historical draft only. It is not an ATO-approved assessment, certification, attestation or evidence of DSP OSF compliance.
>
> ---
>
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
- **Implemented controls** — Controls whose operation in the actual production environment has been evidenced and independently checked
- **Evidence references** — Source code, configuration, documentation, and test artefacts
- **Evidence status** — Implemented (evidence verified), Partially implemented, Not implemented, or Not applicable; no status is final until independently checked
- **Gap and remediation** — Identified gaps with planned remediation actions

## 3. Control Mapping

### D1: Governance

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Info security policy | Formal ISP with scope, objectives, roles, review | ISP-001 | Not independently verified |
| Management commitment | Executive approval of ISP; CISO appointment | ISP-001 s5 | Not independently verified |
| Security roles defined | CISO, Eng Lead, Ops Lead, Privacy Officer | ISP-001 s6 | Not independently verified |
| Risk management | RMF with register, appetite, treatment | RMF-001 | Not independently verified |
| Policy review cycle | 6-monthly review schedule documented | ISP-001 s15 | Not independently verified |
| Architectural decisions | MVP decisions log with rationale | `DECISIONS.md` | Not independently verified |
| Change management | Git workflow, conventional commits, commitlint | GIT_WORKFLOW.md | Not independently verified |

**Domain Assessment: Not independently verified**

### D2: Personnel Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Background checks | Personnel Security Policy defines screening requirements | `docs/governance/personnel-security-policy.md` | Implementation asserted — evidence pending |
| Security awareness training | Annual training programme defined in ISP | ISP-001 Section 11 | Partially implemented — evidence pending |
| Onboarding/offboarding procedures | Access provisioning and revocation documented | Personnel Security Policy | Implementation asserted — evidence pending |
| Confidentiality agreements | NDA/confidentiality clause requirement | Personnel Security Policy | Implementation asserted — evidence pending |

**Domain Assessment: Partially implemented — evidence pending**
**Gap:** Training programme defined but not yet operationalised.
**Remediation:** Security awareness training operationalisation in progress.

### D3: Information Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Data classification | 3-tier: Confidential, Internal, Public | ISP-001 s7 | Not independently verified |
| Encryption at rest | AES-256-GCM for credentials; DB encryption | `encryption.ts`, SECURITY.md | Not independently verified |
| Encryption in transit | TLS 1.3 required; HSTS in production | SECURITY.md | Not independently verified |
| Key management | ED25519 + AES-256-GCM rotation runbook | `key-rotation.md` | Not independently verified |
| Canonicalisation | Deterministic JSON serialisation for hashing | CRYPTO_CANONICALIZATION.md | Not independently verified |
| Threat modelling | Baseline + domain-specific threat models | `threat-model.md` | Not independently verified |
| Information handling | Classification-based handling in ISP | ISP-001 s7 | Not independently verified |

**Domain Assessment: Not independently verified**

### D4: Physical Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Physical access controls | Cloud-hosted; cloud provider physical controls apply | `docs/governance/physical-security-statement.md` | Implementation asserted — evidence pending |
| Shared responsibility model | Statement referencing cloud provider certifications | `docs/governance/physical-security-statement.md` | Implementation asserted — evidence pending |
| Environmental controls | Cloud provider responsibility (AWS/GCP/Azure) | Deployment documentation | Implementation asserted — evidence pending |

**Domain Assessment: Not independently verified**

### D5: Communications Security

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| TLS enforcement | TLS 1.3 for all connections | SECURITY.md | Not independently verified |
| Security headers | CSP, HSTS, X-Frame-Options, X-Content-Type, etc. | SECURITY.md | Not independently verified |
| CORS policy | Restricted to approved origins in production | `server.ts` CORS config | Not independently verified |
| API rate limiting | Per-endpoint: Auth 20, General 100, Evidence 30/min | SECURITY.md | Not independently verified |
| Input validation | Zod schema validation on all API endpoints | `contracts/`, route handlers | Not independently verified |
| Request size limits | 1MB body size limit | `SECURITY.md` Section: Request Validation | Not independently verified |

**Domain Assessment: Not independently verified**

### D6: Access Control

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| RBAC implementation | 6 roles with capability mapping | `rbac/`, `permissions.md` | Not independently verified |
| Tenant isolation | Org-scoped queries via Prisma middleware (45 models) | `prisma.ts` middleware | Not independently verified |
| Cross-tenant prevention | 404 for cross-tenant; orgId from auth context only | Tenant isolation tests | Not independently verified |
| Regulator access model | Time-limited tokens (7d/30d max); revocable; read-only | `regulator.ts` routes | Not independently verified |
| Authorisation enforcement | `authorizeOrThrow()` on all protected routes | Route handlers, RBAC tests | Not independently verified |
| Privileged access mgmt | OWNER for org management; ADMIN for operational | RBAC capability map | Not independently verified |

**Domain Assessment: Not independently verified**

### D7: System Acquisition, Development, and Maintenance

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Secure SDLC | SDLC Policy with security gates per phase | SDLC-001 | Not independently verified |
| SAST | CodeQL analysis in CI | `security.yml` | Not independently verified |
| SCA / dependency scanning | Snyk + Dependabot + licence compliance | `security.yml`, `dependabot.yml` | Not independently verified |
| Secret scanning | Gitleaks + TruffleHog in CI | `security.yml` | Not independently verified |
| Container scanning | Trivy + Grype in CI | `security.yml` | Not independently verified |
| Test coverage | test suite exists; current passing status not established | Test suite, CI results | Not independently verified |
| Deterministic testing | Golden fixtures for tax + ledger recompute | `shared/__tests__/` | Not independently verified |
| Code review | PR-based workflow | GIT_WORKFLOW.md, PR template | Not independently verified |
| Conventional commits | Commitlint enforcement | `commitlint.config.js`, Husky | Not independently verified |
| Linting and formatting | ESLint + Prettier with pre-commit hooks | `eslint.config.mjs`, `.prettierrc` | Not independently verified |

**Domain Assessment: Not independently verified**

### D8: Supplier Management

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Dependency scanning | Snyk + Dependabot scanning | `security.yml`, `dependabot.yml` | Not independently verified |
| Licence compliance | Licence check in CI pipeline | `security.yml` (licence-check job) | Not independently verified |
| Vendor assessment | VMP with assessment criteria | VMP-001 | Implementation asserted — evidence pending |
| Third-party risk register | Vendor risk register template | VMP-001 | Implementation asserted — evidence pending |
| Contractual security reqs | Security clauses for vendors | VMP-001 | Implementation asserted — evidence pending |

**Domain Assessment: Not independently verified**

### D9: Incident Management

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Incident response plan | P1-P4 severity, 5-phase response | IR runbook | Not independently verified |
| Compliance procedures | Tampering, unauth access, ledger integrity | IR runbook (Compliance section) | Not independently verified |
| Communication templates | Internal + regulator notification | IR runbook (Templates section) | Not independently verified |
| Escalation path | On-call -> Eng Lead -> CTO -> Legal | IR runbook (Escalation section) | Not independently verified |
| Key rotation | ED25519, AES-256-GCM, HMAC rotation | `key-rotation.md` | Not independently verified |
| Post-incident review | Blameless post-mortem + runbook update | IR runbook Phase 5 | Not independently verified |

**Domain Assessment: Not independently verified**

### D10: Business Continuity

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Backup procedures | Daily backups with PITR | Backup/Restore Runbook | Not independently verified |
| Restore procedures | Documented restore + verification | Backup/Restore Runbook | Not independently verified |
| Application rollback | Container tagging + K8s rollout undo | Deployment guide (Rollback) | Not independently verified |
| DR/BCP with RTO/RPO | Formal BCP with targets and BIA | DRBCP-001 | Implementation asserted — evidence pending |
| Continuity testing | Regular testing schedule | DR/BCP | Implementation asserted — evidence pending |

**Domain Assessment: Not independently verified**

### D11: Compliance

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| DSP OSF self-assessment | This mapping matrix | DSP-001 | Not independently verified |
| Privacy impact assessment | PIA with APP mapping | PIA-001 | Not independently verified |
| Compliance audit | S10 audit (100% alignment) | Full Compliance Audit S10 | Not independently verified |
| Repo setup audit | Readiness assessment (85/100) | Repo Setup Audit | Not independently verified |
| Doc compliance audit | 7-phase DSP/ISO/SOC2/OWASP/NIST | Doc Compliance Audit | Not independently verified |
| ISO 27001 mapping | SoA with Annex A controls | ISO-SOA-001 | Implementation asserted — evidence pending |
| SOC 2 mapping | TSC criteria mapping | SOC2-001 | Implementation asserted — evidence pending |

**Domain Assessment: Not independently verified**

### D12: Privacy

| Requirement | Control | Evidence | Status |
|-------------|---------|----------|--------|
| Privacy policy | Collection, use, disclosure, retention | PP-001 | Not independently verified |
| Privacy impact assessment | Data inventory, risk assessment, APPs | PIA-001 | Not independently verified |
| Data retention policy | Schedules per data class + destruction | DRP-001 | Not independently verified |
| Data minimisation | Tax-necessary data only (APP 3) | PP-001 s6.3, PIA s3 | Not independently verified |
| Cross-border disclosure | Provider, data-region and support-access inventory; Anthropic USA disclosure if AI enabled; APP 8 assessment required | PP-001 Section 5 | Not independently verified |
| Breach notification | NDB scheme compliance documented | PP-001 Section 9 | Not independently verified |
| Consent and rights | Access (APP 12), correction (APP 13), complaints process | PP-001 Section 8 | Not independently verified |

**Domain Assessment: Not independently verified**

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
