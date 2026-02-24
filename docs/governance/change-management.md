# Change Management Policy

## ClearCompliance Software Change Management

**Document ID:** GOV-CM-001
**Version:** 1.37.0
**Effective Date:** 2026-02-13
**Review Cycle:** Annually

---

## 1. Purpose

This document defines the change management procedures for the ClearCompliance platform, covering code changes, database migrations, configuration changes, and infrastructure modifications.

## 2. Change Classification

### 2.1 Change Categories

| Category | Definition | Approval Required | Examples |
|----------|-----------|-------------------|----------|
| **Standard** | Routine changes that follow established patterns and have been pre-approved | No additional approval | Bug fixes, dependency patches, documentation updates |
| **Normal** | Changes that modify behaviour, add features, or alter data structures | Engineering Lead review | New endpoints, schema migrations, calculation changes |
| **Emergency** | Changes required to resolve P0/P1 incidents in production | Post-hoc review acceptable | Security patches, data integrity fixes, hotfixes |
| **Compliance-Critical** | Changes affecting tax calculations, BAS figures, or regulatory reporting | Engineering Lead + compliance review | Calculator changes, lodgment logic, evidence generation |

### 2.2 Risk Assessment

Each non-standard change must assess:

| Factor | Low Risk | Medium Risk | High Risk |
|--------|----------|-------------|-----------|
| Scope | Single file, no API changes | Multiple files, backward-compatible API changes | Schema migration, breaking API changes |
| Data Impact | Read-only, no data mutation | New data created, existing data unchanged | Existing data modified or migrated |
| Financial Impact | No calculation changes | Non-tax calculations changed | Tax calculation or BAS logic changed |
| Reversibility | Fully reversible | Reversible with effort | Irreversible (data migration, deleted records) |

## 3. Development Workflow

### 3.1 Branch Strategy

| Branch | Purpose | Protection |
|--------|---------|------------|
| `main` | Production-ready code. Default branch. | Push protection, CI required |
| `dev` | Integration branch for ongoing development | CI required |
| `feat/*` | Feature branches for discrete work items | Deleted after merge |

### 3.2 Commit Standards

All commits must use the Conventional Commits specification:

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

**Types:** `feat`, `fix`, `refactor`, `test`, `docs`, `ci`, `deps`, `config`, `release`

**Scopes:** `api`, `webapp`, `shared`, `plugins`, `db`, `docs`, `ci`, `deps`, `config`, `release`

**Constraints:**
- Subject line must be all lowercase
- Body lines must not exceed 100 characters
- Reference issue numbers when relevant (e.g., `closes #22`)

### 3.3 Merge Strategy

- Merge commits and squash merges are permitted
- Rebase merges are disabled
- Feature branches are automatically deleted after merge

## 4. Version Management

### 4.1 Versioning Scheme

Strict Semantic Versioning (`vMAJOR.MINOR.PATCH`):

| Component | Increment When |
|-----------|---------------|
| MAJOR | Breaking API changes, incompatible data migrations |
| MINOR | New features, non-breaking additions |
| PATCH | Bug fixes, security patches, documentation |

### 4.2 Release Process

1. All changes committed and pushed to `dev`
2. Full test suite passes (2,714+ tests, 0 failures)
3. Merge `dev` to `main`
4. Create annotated tag: `git tag -a vX.Y.Z -m "Release vX.Y.Z"`
5. Push tag: `git push origin vX.Y.Z`
6. Create GitHub Release with release notes: `gh release create vX.Y.Z`
7. Sync dev: `git checkout dev && git merge main && git push`

### 4.3 Release History

| Version | Date | Highlights |
|---------|------|-----------|
| v1.0.0 | 2026-01 | General availability |
| v1.3.0 | 2026-01 | JWT authentication, startup wizard |
| v1.5.0 | 2026-01 | Agent multi-org, connectors |
| v1.7.0 | 2026-02 | AI features, ClearLearn |
| v1.8.0 | 2026-02 | PayTo, trust accounts |
| v1.9.1 | 2026-02 | Agent RBAC, client management |
| v1.10.0 | 2026-02 | Production hardening audit |

## 5. Database Migration Policy

### 5.1 Migration Requirements

- All schema changes must be expressed as Prisma migrations
- Migrations must be idempotent (safe to re-run)
- Destructive migrations (column drops, table drops) require explicit approval
- Data migrations must include rollback procedures where feasible

### 5.2 Migration Review Checklist

- [ ] Migration SQL reviewed for correctness
- [ ] Backward compatibility assessed (can the previous code version operate with the new schema?)
- [ ] Index impact assessed (new indexes, removed indexes, query plan changes)
- [ ] Data volume impact assessed (migration duration for production data volumes)
- [ ] Rollback procedure documented

## 6. Configuration Changes

### 6.1 Environment Variables

Configuration is managed through environment variables validated by a Zod schema at startup. Invalid configuration causes the server to fail fast with a descriptive error.

**Critical configuration changes:**
- `JWT_SECRET`: Rotation requires coordinated deployment (old tokens must remain valid during transition)
- `DATABASE_URL`: Connection string changes require controlled cutover
- `NODE_ENV`: Switching to `production` enables security hardening (header auth disabled, JWT_SECRET required)

### 6.2 Feature Flags

- `VITE_DEMO_MODE`: Enables demo mode in the web application (client-side only)
- `ANTHROPIC_API_KEY`: Enables AI features; system degrades gracefully without it

## 7. CI/CD Pipeline

### 7.1 Pipeline Stages

| Stage | Checks | Blocking |
|-------|--------|----------|
| Lint | ESLint, Prettier, commitlint | Yes |
| Unit Tests | Vitest (api-gateway, shared, plugins, connectors) | Yes |
| Webapp Tests | Vitest (webapp component tests) | Yes |
| E2E Tests | Playwright (webapp), Supertest (API) | Yes |
| Build | TypeScript compilation, Vite build | Yes |

### 7.2 Quality Gates

No deployment proceeds unless:
- All test suites pass with zero failures
- TypeScript compilation succeeds with no errors
- Commit messages conform to conventional commits
- No known security vulnerabilities in dependencies (Dependabot)

## 8. Dependency Management

### 8.1 Dependabot Policy

- **Patch updates:** Automatically merged if CI passes
- **Minor updates:** Reviewed and merged if CI passes and no breaking changes
- **Major updates:** Reviewed, assessed for breaking changes, closed with comment if not ready

### 8.2 Dependency Review

New dependencies must be assessed for:
- License compatibility
- Maintenance status (last commit, open issues)
- Security track record (known vulnerabilities)
- Bundle size impact (for webapp dependencies)

## 9. Audit Trail

All changes are traceable through:

1. **Git history:** Every change has a commit with author, timestamp, and conventional commit message
2. **GitHub Releases:** Every version tag has associated release notes
3. **GitHub Issues:** Known tech debt and bugs are tracked as issues with appropriate labels
4. **CI logs:** Build and test results are retained for each commit
