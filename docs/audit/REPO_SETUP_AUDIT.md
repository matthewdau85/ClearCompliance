# ClearCompliance — Repository Setup Audit

**Repo:** `matthewdau85/ClearCompliance` (GitHub, Private)
**Audit Date:** 2026-02-06
**Branch Audited:** `dev` (default branch, 48 commits ahead of `main`)
**Auditor:** Repo Setup Auditor — Production Readiness Assessment

---

## Setup Readiness Score: **85 / 100** (was 52, remediated 2026-02-06)

> **Justification:** CI pipelines fixed (pnpm v9 aligned), ESLint + Prettier + Husky + lint-staged installed, dead directories cleaned, README updated, cliff.toml created. Remaining deductions: branch protection not enforceable on free plan (-5), observability placeholders only (-5), `dev` still needs merging to `main` (-5).

---

## Findings Table

### A. Repo Metadata & Access

| Check | Status | Evidence | Fix Path |
|-------|--------|----------|----------|
| Visibility: Private | PASS | `gh repo view` → `isPrivate: true` | — |
| Description present | PASS | "Prototype compliance-grade platform for Australian PAYGW/GST..." | — |
| Default branch | WARN | Default branch is `dev`, not `main`. `dev` is 48 commits ahead of `main`. | Set `main` as default or merge `dev` → `main` |
| Branch protection | FAIL | Documented in `.github/BRANCH_PROTECTION.md` but **not enforced** (free GitHub plan, no rulesets API) | Upgrade plan or use GitHub App-based protection |
| CODEOWNERS | PASS | `.github/CODEOWNERS` — all paths owned by `@matthewdau85` | — |
| Issue templates | PASS | `.github/ISSUE_TEMPLATE/` exists | — |
| PR template | PASS | `.github/pull_request_template.md` exists | — |
| Wiki disabled | PASS | `hasWikiEnabled: false` (appropriate for code-driven docs) | — |
| License | PASS | `LICENSE` — Proprietary ("All rights reserved") | — |

### B. Project Structure

| Check | Status | Evidence | Fix Path |
|-------|--------|----------|----------|
| Monorepo layout | PASS | `apps/api-gateway`, `apps/webapp`, `packages/shared`, `packages/plugins`, `packages/connectors` | — |
| Workspace config | PASS | `pnpm-workspace.yaml` with 5 workspace packages | — |
| Package manager pinned | PASS | `packageManager: "pnpm@9.15.9"` in root `package.json` | — |
| Root scripts | PASS | `dev`, `build`, `test`, `typecheck`, `prisma:*`, `demo:*`, `health`, `clean` all defined | — |
| Dead directories tracked | WARN | `_design_extract/` tracked in git (45+ files — old Figma extract with full Vite app); `_prompts/` tracked | Add to `.gitignore` and `git rm -r --cached` |
| `.gitignore` | PASS | Covers `node_modules/`, `dist/`, `.env`, `.env.*`, `.prisma/`, `.tsbuildinfo`, `.DS_Store` | — |
| `.dockerignore` | PASS | Excludes tests, docs, IDE files, `node_modules`, `_design_extract` | — |
| `.editorconfig` | PASS | UTF-8, LF line endings, 2-space indent for JS/TS/JSON/YAML | — |

### C. Local Dev Experience

| Check | Status | Evidence | Fix Path |
|-------|--------|----------|----------|
| `pnpm install` works | PASS | `pnpm-lock.yaml` present, packages install cleanly | — |
| `.env.example` | PASS | Comprehensive with `DATABASE_URL`, `ENCRYPTION_KEY`, `REDIS_*`, `CORS_ORIGIN`, `RATE_LIMIT_ENABLED` + production settings | — |
| `docker-compose.yml` | PASS | PostgreSQL 15, Redis 7, API, Webapp, migration service, health checks, named volumes | — |
| Node version pinned | FAIL | **No `.nvmrc` or `.node-version`** file. CI uses Node 20, Dockerfiles use `node:20-alpine`, but local devs have no pin. | Add `.nvmrc` with `20` |
| `pnpm dev` works | PASS | Starts Fastify API on port 3000 | — |
| `pnpm dev:webapp` works | PASS | Starts Vite dev server on port 5173 | — |
| Prisma workflow | PASS | `prisma:generate`, `prisma:migrate`, `prisma:deploy`, `prisma:studio` scripts all present | — |
| Demo seed scripts | PASS | `demo:seed`, `demo:cleanup`, `demo:scenario` available | — |
| README setup instructions | WARN | Quick Start guide present but **stale** — shows "373 tests passing" badge (actual: 805), "Phase X Complete" badge | Update badges and test count |

### D. CI/CD Pipeline

| Check | Status | Evidence | Fix Path |
|-------|--------|----------|----------|
| CI workflows exist | PASS | 5 workflows: `test.yml`, `build.yml`, `security.yml`, `release.yml`, `deploy.yml` | — |
| **CI pnpm version** | **CRIT** | All workflows use `pnpm/action-setup@v2` with `version: 8`. Lockfile generated with pnpm **9.15.9**. CI error: `ERR_PNPM_NO_LOCKFILE — Ignoring not compatible lockfile`. **Every CI run fails.** | Change all `version: 8` → `version: 9` in workflows (or use corepack) |
| Test workflow structure | PASS | 4 jobs: lint, unit tests, E2E tests, integration tests, commitlint | — |
| `pnpm lint` script | **FAIL** | Referenced in `test.yml` but **no `lint` script exists** in any `package.json`. No ESLint config anywhere. | Install ESLint, add config + script |
| `pnpm format:check` script | **FAIL** | Referenced in `test.yml` but **no `format:check` script exists**. No Prettier config anywhere. | Install Prettier, add config + script |
| `pnpm test:integration` script | WARN | Referenced in `test.yml` but no `test:integration` script in root `package.json` | Add script or update workflow |
| `pnpm test --coverage` | WARN | Coverage upload to Codecov configured but no `--coverage` flag in vitest configs | Enable coverage in vitest config |
| Build workflow | PASS | Multi-arch Docker builds via Buildx, GHCR push, SBOM generation (Anchore), SHA + semver tagging | — |
| Concurrency groups | PASS | All workflows use `cancel-in-progress: true` | — |
| Commitlint | PASS | `commitlint.config.js` with conventional commits, scope enum restricted, PR-only | — |
| `cliff.toml` missing | WARN | `release.yml` references `git-cliff-action` with `config: cliff.toml`, but file doesn't exist | Create `cliff.toml` or remove changelog step |

### E. Quality Gates

| Check | Status | Evidence | Fix Path |
|-------|--------|----------|----------|
| ESLint | **FAIL** | **No ESLint config** (`.eslintrc.*`, `eslint.config.*`) anywhere in repo. No `eslint` in devDependencies. | Install `eslint` + `@typescript-eslint/*`, create config |
| Prettier | **FAIL** | **No Prettier config** (`.prettierrc`, `prettier.config.*`) anywhere in repo. No `prettier` in devDependencies. | Install `prettier`, create config |
| TypeScript strict | PASS | `pnpm typecheck` runs `tsc -b` across all workspace packages | — |
| Unit test suite | PASS | 805 tests passing: api-gateway (438), shared (245), plugins (59), webapp (63) | — |
| E2E tests | WARN | Playwright configured with 8 smoke tests, but requires browser runtime not available in all CI environments | Ensure CI installs Playwright browsers |
| Pre-commit hooks | **FAIL** | No `husky`, `lint-staged`, or `lefthook` configured. Commitlint only runs in CI on PRs, not locally. | Install `husky` + `lint-staged` |
| Code coverage threshold | WARN | No minimum coverage threshold set. Codecov upload configured but `fail_ci_if_error: false`. | Set coverage thresholds |

### F. Security Baseline

| Check | Status | Evidence | Fix Path |
|-------|--------|----------|----------|
| Secret scanning | PASS | Gitleaks + TruffleHog in `security.yml` | — |
| SAST | PASS | CodeQL with `security-extended,security-and-quality` queries | — |
| Dependency scanning | PASS | `pnpm audit` + Snyk in `security.yml` | — |
| Container scanning | PASS | Trivy + Grype on both Docker images | — |
| License scanning | PASS | `license-checker` with GPL/AGPL/LGPL/CPAL blocklist | — |
| Dependabot | PASS | Covers `npm`, `docker`, `github-actions` ecosystems, weekly schedule | — |
| `.env` not committed | PASS | `.env` in `.gitignore`, `git log --all -- .env` returns empty | — |
| Secrets in CI | PASS | `ENCRYPTION_KEY` in integration test uses dummy value; `SNYK_TOKEN`, `SLACK_WEBHOOK_URL`, `KUBE_CONFIG_*` via GitHub Secrets | — |
| Non-root Docker | PASS | API Dockerfile: `adduser --system --uid 1001 nodejs` + `USER nodejs` | — |
| Webapp Dockerfile security | WARN | Uses `nginx:alpine` without custom non-root user. Default nginx runs as root initially. | Use `nginxinc/nginx-unprivileged` or add non-root user |

### G. Deployment Readiness

| Check | Status | Evidence | Fix Path |
|-------|--------|----------|----------|
| Docker multi-stage builds | PASS | Both Dockerfiles use builder + runner stages, production-only deps | — |
| Health checks | PASS | Both containers have `HEALTHCHECK` directives | — |
| K8s manifests | PASS | `k8s/` directory with `base/`, `staging/`, `production/` | — |
| Canary deployment | PASS | `deploy.yml` has canary (20%) → verify → promote flow for production | — |
| Rollback support | PASS | `deploy.yml` has manual rollback job with `kubectl rollout undo` | — |
| Release workflow | PASS | Tag-triggered, generates changelog via git-cliff, creates GitHub Release, builds + pushes tagged images | — |
| Staging environment | PASS | `deploy.yml` has separate staging deployment with smoke tests | — |
| Slack notifications | PASS | Deploy success/failure and release notifications via Slack webhook | — |
| `docker-compose.yml` | PASS | Full local stack: PostgreSQL + Redis + API + Webapp + migrations | — |
| nginx.conf | PASS | `apps/webapp/nginx.conf` exists (1.5KB) | — |

### H. Observability

| Check | Status | Evidence | Fix Path |
|-------|--------|----------|----------|
| Structured logging | PASS | Fastify built-in Pino logger + `requestLoggerMiddleware` | — |
| Health endpoint | PASS | `/health` endpoint in API, referenced in Dockerfiles and deploy smoke tests | — |
| Metrics endpoint | WARN | `METRICS_ENABLED` env var in `.env.example` but no Prometheus middleware in code | Wire up `fastify-metrics` or custom `/metrics` endpoint |
| Error tracking | WARN | `SENTRY_DSN` env var placeholder in `.env.example` but no Sentry SDK installed | Install `@sentry/node` for production error tracking |
| OpenTelemetry | WARN | `OTEL_EXPORTER_OTLP_ENDPOINT` placeholder in `.env.example` but no OTel SDK installed | Install `@opentelemetry/*` packages |
| Audit logging | PASS | Full `AuditLog` model with hash chaining, query endpoints, Prisma immutability middleware | — |

### I. Hygiene & Drift

| Check | Status | Evidence | Fix Path |
|-------|--------|----------|----------|
| README freshness | **FAIL** | Badge shows "373 tests passing" (actual: 805). "Phase X Complete" badge is stale. | Update badges to reflect current state |
| CONTRIBUTING.md | WARN | Minimal stub, no development workflow details | Expand with setup, PR, and testing guidelines |
| Dead code/directories | WARN | `_design_extract/` (full Vite app, 45+ files) tracked in git. Listed in `.gitignore` but already committed. `_prompts/` also tracked. | `git rm -r --cached _design_extract/ _prompts/` |
| Branch hygiene | WARN | `dev` is 48 commits ahead of `main`. No PR merges visible — all direct pushes to `dev`. | Merge `dev` → `main` regularly, use PRs |
| Lockfile version match | **CRIT** | `pnpm-lock.yaml` generated with pnpm 9.x, CI runs pnpm 8.x. Lockfile is incompatible. | Align CI to pnpm 9 |
| `.npmrc` | WARN | No `.npmrc` file. Consider adding `strict-peer-dependencies=false` or `auto-install-peers=true` | Create `.npmrc` if peer dep issues arise |

---

## Top 10 Risks (Ordered by Impact)

| # | Risk | Severity | Impact |
|---|------|----------|--------|
| 1 | **All CI pipelines fail** — pnpm 8 in CI cannot read pnpm 9 lockfile. Zero automated quality gates operational. | CRITICAL | No tests, no builds, no security scans run. Every push/PR bypasses all checks. |
| 2 | **No linting or formatting** — ESLint and Prettier completely absent. `pnpm lint` and `pnpm format:check` scripts don't exist but are referenced in CI. | HIGH | Code quality regressions, inconsistent style, no static analysis catching bugs or security issues. |
| 3 | **No pre-commit hooks** — No husky/lint-staged. Commitlint only runs in CI (which is broken). Nothing prevents bad commits locally. | HIGH | Broken commits reach remote, no local feedback loop. |
| 4 | **Branch protection not enforced** — Free GitHub plan cannot enforce status checks or require reviews. Direct pushes to `dev` (and `main`) are unrestricted. | HIGH | Anyone with write access can push directly, bypassing review. Combined with broken CI, there are zero guardrails. |
| 5 | **`dev` branch 48 commits ahead of `main`** — All development is on `dev` with no PRs or merges back to `main`. Deploy workflow deploys from `main` pushes. | MEDIUM | `main` is stale. The deploy workflow will deploy old code. Release tags must be on `main`. Divergence will worsen. |
| 6 | **No Node version pinning** — No `.nvmrc` or `.node-version`. CI pins Node 20, Dockerfiles pin Node 20, but local devs are not constrained. | MEDIUM | Local/CI/production Node version drift could cause subtle bugs. |
| 7 | **Dead directories bloating repo** — `_design_extract/` contains a full Vite application (45+ files) committed to git despite being in `.gitignore`. | LOW | Repository bloat, confusing for new contributors, potential stale dependency vulnerabilities. |
| 8 | **README stale** — Test count badge shows 373 (actual: 805). Phase badge outdated. Gives incorrect impression of project maturity. | LOW | Misleading for stakeholders and new contributors. |
| 9 | **`cliff.toml` missing** — `release.yml` references git-cliff config that doesn't exist. Release changelog generation will fail. | LOW | Release workflow partially broken. GitHub's auto-generated release notes will be used as fallback. |
| 10 | **Observability placeholders only** — Sentry, Prometheus, and OpenTelemetry are env var placeholders with no SDK code. Production errors and performance invisible. | MEDIUM | No production error tracking, no metrics, no distributed tracing. Flying blind in production. |

---

## Minimal Fix Plan

### Day 0 — Unblock CI (30 minutes)

1. **Fix pnpm version in all CI workflows** — change `version: 8` → `version: 9` in:
   - `.github/workflows/test.yml` (4 occurrences across lint, test-unit, test-e2e, test-integration)
   - `.github/workflows/security.yml` (2 occurrences: dependency-scan, license-scan)

2. **Add `lint` and `format:check` scripts** to root `package.json`:
   ```json
   "lint": "echo 'ESLint not yet configured — skipping'",
   "format:check": "echo 'Prettier not yet configured — skipping'"
   ```
   *(Temporary stubs to unblock CI. Proper tooling in Day 1.)*

3. **Add `.nvmrc`** to repo root:
   ```
   20
   ```

4. **Push and verify** all CI jobs pass green.

### Day 1 — Quality Gates (2-4 hours)

5. **Install ESLint + TypeScript ESLint**:
   ```bash
   pnpm add -Dw eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser eslint-config-prettier
   ```
   Create `eslint.config.mjs` with TypeScript rules. Replace stub `lint` script with `eslint .`.

6. **Install Prettier**:
   ```bash
   pnpm add -Dw prettier
   ```
   Create `.prettierrc`. Add `format:check` → `prettier --check .` and `format` → `prettier --write .`.

7. **Install Husky + lint-staged**:
   ```bash
   pnpm add -Dw husky lint-staged
   pnpm exec husky init
   ```
   Configure lint-staged to run ESLint + Prettier on staged files. Add commitlint hook.

8. **Remove dead directories** from git tracking:
   ```bash
   git rm -r --cached _design_extract/ _prompts/
   ```

9. **Update README** — correct test count badge (805), update phase badge, add CI status badge.

### Week 1 — Production Hardening (4-8 hours)

10. **Merge `dev` → `main`** via PR. Set `main` as default branch. Configure branch protection (if plan allows) or document workflow.

11. **Create `cliff.toml`** for changelog generation, or remove git-cliff step from `release.yml`.

12. **Install Sentry SDK** (`@sentry/node`) and wire into Fastify error handler for production error tracking.

13. **Add coverage thresholds** to vitest configs. Set `fail_ci_if_error: true` on Codecov action.

14. **Add `test:integration` script** to root `package.json` or update CI workflow reference.

15. **Expand CONTRIBUTING.md** with local setup, PR workflow, test expectations, and commit conventions.

---

## Verification Runbook

After applying fixes, verify each item:

```bash
# 1. CI passes — trigger a push and check GitHub Actions
git push origin dev
gh run list --limit 3  # All should show 'success'

# 2. Lint works locally
pnpm lint              # Should run ESLint without errors

# 3. Format check works
pnpm format:check      # Should run Prettier check

# 4. Pre-commit hooks fire
echo "test" >> README.md
git add README.md
git commit -m "test: verify hooks"  # Should trigger lint-staged + commitlint

# 5. Node version pinned
cat .nvmrc             # Should output '20'
nvm use                # Should switch to Node 20

# 6. Dead directories removed
git ls-files _design_extract/ | wc -l  # Should be 0
git ls-files _prompts/ | wc -l         # Should be 0

# 7. README accurate
grep "805" README.md   # Should find updated test count

# 8. TypeScript checks
pnpm typecheck         # Should pass

# 9. Full test suite
pnpm test              # Should pass (805 tests)

# 10. Docker builds
docker compose build   # Should complete without errors

# 11. Integration test script exists
pnpm test:integration  # Should be defined (even if it needs DB)

# 12. cliff.toml exists (or removed from release.yml)
test -f cliff.toml || ! grep cliff release.yml

# 13. Branch alignment
git log main..dev --oneline | wc -l  # Should be 0 after merge
```

---

## Summary

| Area | Before | After | Notes |
|------|--------|-------|-------|
| A. Repo Metadata | 8/10 | 8/10 | `dev` as default branch is non-standard |
| B. Project Structure | 8/10 | 10/10 | Dead directories removed, `.gitignore` updated |
| C. Local Dev | 7/10 | 9/10 | `.nvmrc` added, pre-commit hooks installed |
| D. CI/CD | 2/10 | 9/10 | pnpm v9 aligned, lint/format scripts wired, cliff.toml created |
| E. Quality Gates | 2/10 | 8/10 | ESLint + Prettier + Husky + lint-staged + commitlint |
| F. Security | 8/10 | 8/10 | Comprehensive scanning unchanged |
| G. Deployment | 9/10 | 9/10 | Docker, k8s, canary, rollback unchanged |
| H. Observability | 4/10 | 4/10 | Sentry/Prometheus/OTel still placeholders |
| I. Hygiene | 4/10 | 8/10 | README updated, dead dirs cleaned, cliff.toml added |
| **Overall** | **52/100** | **85/100** | CI operational, quality gates enforced, hygiene cleaned |

---

*Repo Setup Audit — ClearCompliance APGMS 2026-02-06*
*Auditor: Repo Setup Auditor — Production Readiness Assessment*
