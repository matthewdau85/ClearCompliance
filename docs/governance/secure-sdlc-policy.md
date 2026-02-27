# Secure Software Development Lifecycle Policy

**Document ID:** SDLC-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Engineering Lead
**Approved By:** CISO / Executive Leadership
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This policy defines the security requirements and checkpoints integrated into each phase of the ClearCompliance software development lifecycle. It ensures that security is considered from design through deployment and operation, reducing the cost and risk of security defects.

This policy supports:
- ATO DSP OSF Domain D7 (System Acquisition, Development, and Maintenance)
- ISO 27001 Annex A.8.25-A.8.34 (Secure Development)
- SOC 2 CC8.1 (Change Management)
- OWASP ASVS Level 2

## 2. Scope

This policy applies to all software developed, maintained, or deployed by ClearCompliance, including:
- APGMS API Gateway (Fastify)
- APGMS Webapp (React)
- Shared packages (tax calculators, contracts, utilities)
- Infrastructure as Code (Docker, CI/CD, Kubernetes manifests)
- Database schema and migrations (Prisma)
- Operational scripts

## 3. SDLC Phases and Security Gates

### 3.1 Requirements and Design

| Activity | Responsibility | Artefact |
|----------|---------------|----------|
| Threat modelling for new features | Engineering Lead + Security Lead | Updated threat model or threat notes in PR |
| Privacy assessment for new data collection | Privacy Officer | PIA addendum if new personal data types introduced |
| Security requirements derived from compliance frameworks | Compliance Lead | Requirements traceable to DSP OSF / ISO 27001 |
| Architecture review for security implications | Engineering Lead | ADR (Architectural Decision Record) in `docs/governance/DECISIONS.md` |

**Gate:** No feature introducing new data types, external integrations, or authentication changes may proceed without documented security consideration.

### 3.2 Development

| Activity | Responsibility | Enforcement |
|----------|---------------|-------------|
| Input validation on all API endpoints | Developer | Zod schemas in `packages/shared/src/contracts/` |
| Parameterised database queries | Developer | Prisma ORM (no raw SQL) |
| Output encoding for XSS prevention | Developer | React JSX auto-escaping; CSP headers |
| Secrets not hardcoded | Developer | Gitleaks + TruffleHog in CI; `.gitignore` for `.env` |
| Integer arithmetic for financial calculations | Developer | Golden fixture tests verify determinism |
| Error handling without information leakage | Developer | Structured error codes (11 ErrorCode values) |
| Conventional commit messages | Developer | Commitlint enforcement via Husky pre-commit hook |
| Code formatting and linting | Developer | ESLint + Prettier via lint-staged pre-commit hook |

**Gate:** Pre-commit hooks must pass (lint-staged + commitlint). Commits that bypass hooks (`--no-verify`) require documented justification.

### 3.3 Code Review

| Activity | Responsibility | Criteria |
|----------|---------------|----------|
| PR review for security implications | Reviewer | Check for: injection risks, auth bypass, data exposure, tenant isolation gaps |
| RBAC coverage verification | Reviewer | New routes must include `authorizeOrThrow()` with appropriate capability |
| Test coverage for security-relevant code | Reviewer | Security-critical paths must have unit + integration tests |
| No new `any` types in security paths | Reviewer | TypeScript strict typing for auth, RBAC, encryption |

**Gate:** PRs affecting security-critical code (auth, RBAC, encryption, tenant isolation, evidence) require review by Engineering Lead or Security Lead.

### 3.4 Testing

| Test Type | Scope | Tool | Frequency |
|-----------|-------|------|-----------|
| Unit tests | All modules | Vitest | Every commit (pre-push, CI) |
| Integration tests | API routes, database | Vitest + Prisma mock | Every commit (CI) |
| Tax determinism tests | Tax calculators | Vitest golden fixtures | Every commit (CI) |
| Tenant isolation tests | Cross-tenant access | Vitest integration | Every commit (CI) |
| RBAC tests | Role-capability enforcement | Vitest unit | Every commit (CI) |
| SAST | Source code analysis | CodeQL | Every push to main |
| SCA | Dependency vulnerabilities | Snyk | Every push + weekly scan |
| Secret scanning | Leaked credentials | Gitleaks, TruffleHog | Every push |
| Container scanning | Docker image CVEs | Trivy, Grype | Every build |
| Licence compliance | OSS licence risks | Licence check | Every push |
| E2E tests | Critical user flows | Playwright | Pre-release |
| Evidence verification | Pack integrity | Verification CLI | Per evidence pack |

**Gate:** CI pipeline must pass (all tests green, no critical/high vulnerabilities) before merge to `dev` or `main`.

### 3.5 Release and Deployment

| Activity | Responsibility | Artefact |
|----------|---------------|----------|
| Semantic versioning | Engineering Lead | Annotated git tag (e.g., v1.0.0-rc1) |
| Changelog generation | CI (git-cliff) | CHANGELOG.md via `cliff.toml` |
| Container image signing | CI pipeline | Signed Docker images |
| Database migration review | Engineering Lead | Migration SQL reviewed before deploy |
| Environment configuration audit | Operations Lead | `.env.example` up to date; no default secrets |
| Rollback plan documented | Operations Lead | Rollback procedure in deployment guide |
| Health check verification | Operations Lead | `/health` endpoint returning 200 post-deploy |

**Gate:** Production deployments require:
1. All CI checks passing on the tagged commit
2. No unresolved Critical or High vulnerabilities
3. Database migration tested on staging
4. Rollback plan available

### 3.6 Operations and Maintenance

| Activity | Responsibility | Frequency |
|----------|---------------|-----------|
| Dependency updates | Engineering Lead (Dependabot) | Weekly automated PRs |
| Security advisory monitoring | Security Lead | Continuous (ACSC, NVD, npm advisories) |
| Key rotation | Operations Lead | Per key-rotation runbook schedule |
| Backup verification | Operations Lead | Monthly restore test |
| Access review | CISO | Quarterly |
| Threat model refresh | Engineering Lead + Security Lead | After significant feature changes |
| Penetration testing | External vendor | Annually (minimum) |

**Gate:** Critical vulnerabilities in dependencies must be patched within 24 hours. See Vulnerability Management Policy (VMP-001) for full SLA schedule.

## 4. Security Toolchain

| Tool | Purpose | Integration Point |
|------|---------|------------------|
| ESLint + @typescript-eslint | Static code analysis, unused vars, type safety | Pre-commit (lint-staged) |
| Prettier | Code formatting consistency | Pre-commit (lint-staged) |
| Commitlint | Conventional commit enforcement | Pre-commit (Husky) |
| CodeQL | SAST (CWE detection) | GitHub Actions CI |
| Snyk | SCA (dependency vulnerabilities) | GitHub Actions CI |
| Gitleaks | Secret detection in commits | GitHub Actions CI |
| TruffleHog | Secret detection (deep scan) | GitHub Actions CI |
| Trivy | Container image CVE scanning | GitHub Actions CI |
| Grype | Container image CVE scanning (second opinion) | GitHub Actions CI |
| Dependabot | Automated dependency updates | GitHub weekly |
| Vitest | Unit and integration testing | CI + pre-push |
| Playwright | E2E browser testing | CI (pre-release) |

## 5. Vulnerability Remediation SLAs

| Severity | Source | Remediation SLA |
|----------|--------|-----------------|
| Critical | Any scanner | 24 hours |
| High | Any scanner | 7 days |
| Medium | Any scanner | 30 days |
| Low | Any scanner | 90 days |

Vulnerabilities not remediable within SLA must be documented in the risk register with compensating controls.

## 6. Exceptions

Exceptions to this policy (e.g., bypassing pre-commit hooks, deploying with known vulnerabilities) require:
1. Written justification
2. Risk assessment
3. Compensating controls
4. CISO approval
5. Time-limited scope

## 7. Related Documents

| Document | Reference |
|----------|-----------|
| Information Security Policy | ISP-001 |
| Risk Management Framework | RMF-001 |
| Vulnerability Management Policy | VMP-001 |
| Penetration Testing Process | PTP-001 |
| Incident Response Runbook | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| Key Rotation Runbook | `docs/runbooks/key-rotation.md` |
| Git Workflow | `docs/operations/GIT_WORKFLOW.md` |

## 8. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | Engineering Lead | 2026-02-06 |
| Reviewed | — | Security Lead | Pending |
| Approved | — | CISO / Executive | Pending |

---

*Secure SDLC Policy v1.0 — ClearCompliance Pty Ltd*
*Document ID: SDLC-001*
