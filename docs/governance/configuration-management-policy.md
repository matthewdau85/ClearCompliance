# Configuration Management Policy

> **Last verified:** 24 February 2026 | **Codebase:** v1.43.0 | **Status:** New document

**Document ID:** CMP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Engineering Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This policy establishes the requirements and procedures for managing configuration items (CIs) across the ClearCompliance APGMS platform. It ensures that all system configurations are version-controlled, auditable, consistent across environments, and protected against unauthorised or accidental modification.

This policy supports compliance with:

- ISO/IEC 27001:2022 -- Annex A, Control A.8.9 (Configuration Management)
- NIST SP 800-128 (Guide for Security-Focused Configuration Management of Information Systems)
- SOC 2 Common Criteria CC8.1 (Change Management)
- ATO DSP Operational Security Framework -- Domain D7 (System Development)

---

## 2. Scope

This policy applies to all system configurations across the ClearCompliance platform, including:

- Infrastructure configurations (cloud resources, networking, compute)
- Application configurations (environment variables, feature flags, runtime settings)
- Database schema and seed configurations
- CI/CD pipeline configurations
- Container and build configurations
- Security configurations (access controls, encryption settings, firewall rules)
- Desktop and mobile application configurations

All personnel who create, modify, or deploy configurations are subject to this policy.

---

## 3. Configuration Items (CIs)

### 3.1 CI Inventory

| CI Category | Items | Location | Format |
|-------------|-------|----------|--------|
| **Infrastructure as Code** | AWS resource definitions (ECS, RDS, VPC, S3, IAM, etc.) | `infra/terraform/` | Terraform HCL (.tf) |
| **Database Schema** | Data models (45 models), enums (17), indexes, constraints | `infra/prisma/schema.prisma` | Prisma Schema Language |
| **Database Migrations** | Schema change history | `infra/prisma/migrations/` | SQL |
| **Database Seeds** | Development and demo data | `infra/prisma/seed.ts` | TypeScript |
| **API Configuration** | Server settings, CORS, rate limits, timeouts | `apps/api-gateway/src/server.ts` | TypeScript |
| **Webapp Configuration** | Build settings, routing, feature flags | `apps/webapp/vite.config.ts` | TypeScript |
| **Environment Variables** | Runtime configuration per environment | `.env`, `.env.example` | Dotenv |
| **CI/CD Workflows** | Build, test, deploy, release pipelines | `.github/workflows/` | YAML |
| **Docker Configuration** | Container build instructions | `Dockerfile`, `docker-compose.yml` | Dockerfile / YAML |
| **Package Dependencies** | Direct and transitive dependency versions | `package.json`, `pnpm-lock.yaml` | JSON / YAML |
| **TypeScript Configuration** | Compiler options, project references | `tsconfig.json` (multiple) | JSON |
| **Linting and Formatting** | Code quality rules | `.eslintrc.*`, `.prettierrc`, `commitlint.config.*` | JS / JSON |
| **Desktop App Configuration** | Electron settings, build scripts, platform config | `desktop-app/main.js`, `desktop-app/electron-builder.*` | JS / YAML |
| **Mobile App Configuration** | Capacitor settings, platform config | `mobile-app/capacitor.config.ts` | TypeScript |
| **Connector Configuration** | Integration adapter settings, credential schemas | `packages/connectors/src/` | TypeScript |
| **Tax Plugin Configuration** | Tax rates, thresholds, rules per financial year | `packages/plugins/src/` | TypeScript |
| **Branch Protection Rules** | GitHub repository protection settings | GitHub Settings / `docs/governance/BRANCH_PROTECTION.md` | Documented |
| **Dependabot Configuration** | Automated dependency update settings | `.github/dependabot.yml` | YAML |

### 3.2 CI Classification

| Classification | Definition | Change Approval | Examples |
|---------------|------------|-----------------|----------|
| **Critical** | Configuration whose incorrect setting could cause data breach, data loss, financial miscalculation, or regulatory non-compliance | Engineering Lead + compliance review | Encryption keys, IAM policies, tax calculation rules, tenant isolation config |
| **High** | Configuration whose incorrect setting could cause service degradation, incorrect behaviour, or security weakening | Engineering Lead review | Database schema, API authentication settings, CORS policy, rate limits |
| **Standard** | Configuration whose incorrect setting could cause minor issues, easily reversible | CI pipeline validation | Linting rules, build settings, formatting config, development-only settings |

---

## 4. Configuration Baseline Management

### 4.1 Git as Single Source of Truth

All configuration items are stored in the Git repository. The `main` branch represents the production configuration baseline. This principle ensures:

| Principle | Implementation |
|-----------|---------------|
| **Version control** | Every configuration change is recorded as a Git commit with author, timestamp, and description |
| **Auditability** | `git log` provides complete history of all configuration changes |
| **Reproducibility** | Any past configuration state can be reconstructed by checking out a specific commit or tag |
| **Accountability** | Conventional commit messages identify the author and purpose of every change |
| **Review** | All changes visible in diff format before and after merge |

### 4.2 Baseline Snapshots

| Baseline Type | Mechanism | Frequency |
|---------------|-----------|-----------|
| **Release Baseline** | Annotated Git tag (e.g. `v1.43.0`) | Each release |
| **Migration Baseline** | Prisma migration files (sequentially numbered, immutable once applied) | Each schema change |
| **Dependency Baseline** | `pnpm-lock.yaml` (exact dependency tree) | Each dependency change |
| **Infrastructure Baseline** | Terraform state file (stored securely) | Each infrastructure change |

### 4.3 Baseline Refresh

The configuration baseline is formally reviewed and refreshed annually. The refresh includes:

1. Verify all CIs are accounted for in the inventory (Section 3.1)
2. Confirm all environments are aligned with the documented baseline
3. Remove deprecated or unused configuration items
4. Update this document to reflect any new CI categories

---

## 5. Change Control

### 5.1 Change Process

All configuration changes follow the Change Management Policy (GOV-CM-001). The process is:

```
Author → Commit → CI Validation → Review → Merge → Deploy → Verify
```

| Step | Detail |
|------|--------|
| **Author** | Engineer creates a commit on a feature branch following conventional commit standards |
| **Commit** | Commit message describes the change (e.g. `fix(db): add index on ledger_entries.periodId`) |
| **CI Validation** | GitHub Actions pipeline runs: lint, typecheck, unit tests, E2E tests, integration tests, commitlint |
| **Review** | For Normal and Compliance-Critical changes, Engineering Lead reviews the diff |
| **Merge** | Merge to `main` (merge commit or squash merge; rebase disabled) |
| **Deploy** | Deployment to staging, then production per deployment procedures |
| **Verify** | Post-deployment health checks and smoke tests confirm correct operation |

### 5.2 CI Pipeline Validation

The following validations run automatically on every configuration change:

| Check | Tool | Scope |
|-------|------|-------|
| Code linting | ESLint | All TypeScript source files |
| Type checking | TypeScript compiler (`tsc`) | All workspaces |
| Unit tests | Vitest | 2,853 tests across 165 test files |
| E2E tests (API) | Vitest + Supertest | API endpoint integration |
| E2E tests (Webapp) | Playwright | Browser-based UI testing |
| Commit message format | commitlint | Conventional commit compliance |
| Dependency audit | `pnpm audit` | Known vulnerability detection |
| Schema validation | Prisma CLI | Database schema correctness |

### 5.3 Prohibited Changes

The following configuration changes are prohibited without explicit Executive Leadership approval:

| Prohibited Change | Reason |
|-------------------|--------|
| Disabling tenant isolation middleware | Cross-tenant data exposure risk |
| Disabling audit log immutability middleware | Compliance evidence destruction risk |
| Weakening encryption algorithms or key lengths | Data protection degradation |
| Adding wildcard IAM permissions in production | Excessive privilege risk |
| Removing CI pipeline stages | Quality gate bypass |
| Changing data residency region | Regulatory and contractual obligation |

---

## 6. Environment Management

### 6.1 Environments

| Environment | Purpose | Configuration Source | Database |
|-------------|---------|---------------------|----------|
| **Development** | Local developer workstations | `.env` (local, not committed) + `.env.example` (template) | Local PostgreSQL or embedded (desktop) |
| **Staging** | Pre-production validation | GitHub Secrets → ECS task definition | RDS PostgreSQL (staging instance) |
| **Production** | Live customer-facing service | GitHub Secrets → ECS task definition → AWS Secrets Manager | RDS PostgreSQL (production instance, Multi-AZ) |

### 6.2 Configuration Parity

Staging and production environments must maintain architectural parity:

| Aspect | Parity Requirement |
|--------|-------------------|
| **Application version** | Same Docker image tag deployed to staging before production |
| **Database schema** | Same Prisma migration history applied to both environments |
| **Environment variables** | Same variable names; values differ only for environment-specific resources (database URLs, API keys) |
| **Infrastructure** | Same Terraform modules; instance sizes may differ |
| **Feature flags** | Same flags available; activation state may differ for staged rollouts |
| **Middleware stack** | Identical middleware ordering (immutability → soft delete → tenant isolation) |

### 6.3 Environment Promotion

Configuration changes are promoted through environments in order:

```
Development → Staging → Production
```

No configuration change may be applied to production without first being validated in staging, except for Emergency changes as defined in GOV-CM-001.

---

## 7. Secrets Management

### 7.1 Secret Classification

| Secret | Classification | Storage | Rotation |
|--------|---------------|---------|----------|
| JWT signing secret | Critical | AWS Secrets Manager (production) / `.env` (development) | Annually or on suspected compromise |
| AES-256-GCM encryption key | Critical | AWS Secrets Manager (production) / `.env` (development) | Annually or on suspected compromise |
| Ed25519 private key | Critical | AWS Secrets Manager (production) / `.env` (development) | Annually or on suspected compromise |
| Database connection string | Critical | AWS Secrets Manager (production) / GitHub Secrets (CI) | On credential rotation |
| Anthropic API key | Confidential | AWS Secrets Manager (production) / `.env` (development) | Annually |
| GitHub personal access tokens | Confidential | GitHub Secrets | 90 days |
| AWS IAM access keys | Critical | AWS IAM (service roles preferred) | 90 days |

### 7.2 Secret Management Rules

| Rule | Detail |
|------|--------|
| **Never in code** | Secrets must never be committed to the Git repository. `.env` files are in `.gitignore`. |
| **Never in logs** | Application logging must not output secret values. Pino logger redaction configured for sensitive fields. |
| **Never in Docker images** | Secrets are injected at runtime via ECS task definition environment/secrets, never baked into images. |
| **Minimum privilege** | Each secret is accessible only to the services that require it. |
| **Encrypted at rest** | All secrets encrypted via AWS KMS (Secrets Manager) or GitHub's encrypted secrets. |
| **Audit trail** | Secret access logged via CloudTrail (AWS) or GitHub audit log. |
| **`.env.example`** | A template file with placeholder values is maintained for developer onboarding. |

### 7.3 Secret Rotation Procedure

1. Generate new secret value
2. Update in AWS Secrets Manager (or GitHub Secrets for CI)
3. Deploy updated configuration to staging
4. Validate application functions correctly with new secret
5. Deploy to production
6. Verify production health checks pass
7. Revoke the old secret value after a grace period (default: 24 hours)
8. Document rotation in the change log

---

## 8. Infrastructure as Code

### 8.1 Terraform Management

| Aspect | Detail |
|--------|--------|
| **Location** | `infra/terraform/` directory in the repository |
| **State** | Terraform state stored in S3 with DynamoDB locking (planned) |
| **Modules** | Modular structure: networking, compute, database, storage, security |
| **Plan Before Apply** | `terraform plan` output must be reviewed before `terraform apply` |
| **No Manual Changes** | Production infrastructure must not be modified via the AWS console. All changes via Terraform. |
| **Version Pinning** | Terraform provider versions pinned in `versions.tf` |

### 8.2 Terraform Workflow

```
Author change → terraform plan → Review plan output → terraform apply (staging) → Validate → terraform apply (production)
```

### 8.3 Drift Detection

| Control | Status |
|---------|--------|
| **Scheduled drift check** | Planned -- weekly `terraform plan` in CI to detect manual changes |
| **Alert on drift** | Planned -- notify Engineering Lead if drift detected |
| **Remediation** | Drift must be resolved within 7 days: either import the change into Terraform or revert the manual change |

---

## 9. Database Schema Management

### 9.1 Prisma Migration Process

| Step | Detail |
|------|--------|
| **Schema Change** | Modify `infra/prisma/schema.prisma` |
| **Generate Migration** | `npx prisma migrate dev --name descriptive-name` |
| **Review Migration SQL** | Review the generated SQL in `infra/prisma/migrations/` before committing |
| **Test** | Run full test suite to confirm no regressions |
| **Commit** | Commit schema change and migration file together |
| **Apply to Staging** | `npx prisma migrate deploy` in staging environment |
| **Validate** | Confirm application functions correctly with the new schema |
| **Apply to Production** | `npx prisma migrate deploy` in production environment |

### 9.2 Migration Safety Rules

| Rule | Detail |
|------|--------|
| **Migrations are immutable** | Once a migration is committed and applied, it must not be modified. Corrections require a new migration. |
| **Backward compatibility** | Schema changes should be backward-compatible where possible (add columns with defaults, not remove columns). |
| **Large table operations** | `CREATE INDEX CONCURRENTLY` for indexes on large tables. Avoid exclusive table locks during business hours. |
| **Data migrations** | Data migrations that modify existing records require Engineering Lead approval and rollback plan. |
| **Pre-deployment review** | All migration SQL reviewed for performance impact (table locks, data volume, estimated duration). |

### 9.3 Current Schema Statistics

| Metric | Value |
|--------|-------|
| Models | 41 |
| Enums | 17 |
| Tenant-scoped models | 34 |
| Immutable models | 2 (LedgerEntry, AuditLog) |
| Soft-delete models | 4 (Account, Obligation, Alert, Incident) |

---

## 10. Application Configuration

### 10.1 Environment Variables

All application runtime configuration is provided via environment variables. The `.env.example` file documents all available variables:

| Variable Category | Examples | Classification |
|------------------|----------|---------------|
| **Database** | `DATABASE_URL` | Critical |
| **Authentication** | `JWT_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE` | Critical |
| **Encryption** | `AES_ENCRYPTION_KEY`, `ED25519_PRIVATE_KEY` | Critical |
| **API Keys** | `ANTHROPIC_API_KEY` | Confidential |
| **Feature Flags** | `VITE_DEMO_MODE`, `LEARN_MODULE_ENABLED` | Standard |
| **Server** | `PORT`, `HOST`, `NODE_ENV` | Standard |
| **Logging** | `LOG_LEVEL`, `PRETTY_PRINT` | Standard |

### 10.2 Feature Flags

| Flag | Purpose | Default | Scope |
|------|---------|---------|-------|
| `VITE_DEMO_MODE` | Enable demo/mock mode (no real backend required) | `false` | Webapp |
| `learnModuleEnabled` | Enable ClearLearn education module per organisation | `true` | Per-org (database) |
| `payToEnabled` | Enable PayTo payment processing per organisation | `false` | Per-org (database) |

### 10.3 Application Configuration Files

| File | Purpose | Change Impact |
|------|---------|--------------|
| `apps/api-gateway/src/server.ts` | API server configuration, route registration, middleware ordering | High |
| `apps/webapp/vite.config.ts` | Build configuration, proxy settings, plugins | Standard |
| `packages/shared/src/contracts/` | API contract definitions (Zod schemas) | High |
| `packages/plugins/src/*/config.ts` | Tax rates and rules per financial year | Critical |
| `packages/connectors/src/*/config.ts` | Connector-specific configuration | High |

---

## 11. Audit Trail

### 11.1 Configuration Change Audit

All configuration changes are auditable through Git:

```bash
# View all changes to a specific configuration file
git log --follow -p -- infra/prisma/schema.prisma

# View all configuration changes by a specific author
git log --author="name" -- infra/ .github/ *.config.*

# View all changes between two releases
git diff v1.35.0..v1.43.0 -- infra/ .github/ apps/*/src/server.ts

# View all Prisma migrations applied
ls -la infra/prisma/migrations/
```

### 11.2 Infrastructure Change Audit

| Source | What It Records | Retention |
|--------|----------------|-----------|
| Git log | All Terraform file changes with author and timestamp | Indefinite |
| Terraform state | Current resource state and last-applied configuration | Current + previous version |
| AWS CloudTrail | All AWS API calls (resource creation, modification, deletion) | 90 days (default); 1 year (archived) |
| GitHub audit log | Repository setting changes, branch protection modifications | Per GitHub retention |

---

## 12. Roles and Responsibilities

| Role | Configuration Responsibilities |
|------|-------------------------------|
| **Executive Leadership** | Approve policy exceptions, approve Critical classification changes when escalated |
| **Engineering Lead** | Approve Normal and Compliance-Critical configuration changes; conduct quarterly reviews; manage production configuration access |
| **Security Lead** | Review security-related configuration changes; conduct annual encryption and access control audits |
| **Software Engineers** | Author configuration changes following this policy; run CI validation; maintain `.env.example` |
| **Operations** | Execute production deployments; monitor for configuration drift; manage secret rotation |

### 12.1 Production Configuration Access

| Access Level | Who | What They Can Do |
|-------------|-----|-----------------|
| **Full** | Engineering Lead | Modify all production configurations via Terraform and deployment pipeline |
| **Deploy** | Authorised engineers | Deploy approved changes to production via CI/CD pipeline |
| **Read** | All engineering team | View production configurations (not secrets) via monitoring and dashboards |
| **None** | Non-engineering personnel | No direct access to production configuration |

---

## 13. Review Schedule

| Review Activity | Frequency | Reviewer | Scope |
|----------------|-----------|----------|-------|
| CI inventory completeness | Annually | Engineering Lead | All CI categories in Section 3.1 |
| Environment parity check | Quarterly | Engineering Lead | Staging vs production configuration alignment |
| Secret rotation compliance | Quarterly | Security Lead | All secrets within rotation schedule |
| Terraform drift check | Monthly (planned) | Automated / Engineering Lead | All Terraform-managed resources |
| Dependency baseline review | Monthly | Engineering Lead | `pnpm-lock.yaml` changes and audit results |
| Configuration baseline refresh | Annually | Engineering Lead + Security Lead | Full baseline review per Section 4.3 |
| Policy review | Annually | Engineering Lead + Executive Leadership | This document |

---

## 14. Related Documents

| Document | ID | Relevance |
|----------|-----|-----------|
| Information Security Policy | ISP-001 | Overarching security framework |
| Change Management Policy | GOV-CM-001 | Change classification and approval workflows |
| Cloud Security Policy | CSP-001 | Cloud-specific configuration requirements |
| Secure SDLC Policy | -- | Development lifecycle and code review standards |
| Incident Response Plan | GOV-IR-001 | Response procedures for configuration-related incidents |
| Disaster Recovery and BCP | -- | Recovery procedures including configuration restoration |
| Asset Register | -- | Inventory of all IT assets including configuration items |
| GitHub Secrets Setup | -- | CI/CD secrets configuration guide |
| SBOM | SBOM-001 | Software component inventory and dependency management |
| Vulnerability Management Policy | VMP-001 | Dependency vulnerability remediation |

---

*This policy is reviewed annually or when significant changes occur to the system architecture or configuration management tooling. All exceptions must be documented, risk-assessed, and approved by the Engineering Lead.*
