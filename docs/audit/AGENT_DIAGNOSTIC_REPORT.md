# ClearCompliance Prototype — Agent Diagnostic & Action Report

**Repo:** `/home/matth/src/ClearCompliance` | **Branch:** `dev` | **Date:** 2026-02-06
**Persona:** Principal Software Architect + AI Systems Strategist

---

## A. Agent-Friendliness Scorecard

Scores 0–5 on how well this codebase supports autonomous agent operation.

| Dimension | Score | Assessment |
|-----------|-------|------------|
| **Spec Clarity** | 3 | 95 docs, no machine-readable API contracts. See details below. |
| **Test Surface** | 4 | 2,119+ tests, 5 packages, 28/28 route modules. See details below. |
| **Modularity** | 4 | Clean separation across packages. See details below. |
| **Determinism** | 3 | Pure tax calcs, but Date.now() in idempotency keys. See details below. |
| **Side-effect Isolation** | 2 | Module-global mutable state, leaked timers. See details below. |
| **Naming Clarity** | 4 | Self-documenting names. Minor "mock" misnomer. See details below. |
| **Build Reproducibility** | 4 | Pinned deps, frozen lockfile in CI. See details below. |
| **Refactor Safety** | 3 | Strict TS + linting, but no compile-time middleware ordering. See details below. |

**Dimension details:**

- **Spec Clarity (3):** 95 markdown docs in `docs/` provide extensive context, but no machine-readable API contracts (e.g., OpenAPI YAML export). Route schemas are inline Zod objects, not shared. Swagger UI exists but spec is generated at runtime, not committed.
- **Test Surface (4):** 2,119+ tests across 5 packages. Route integration tests cover 28/28 modules. Tax calculators have unit tests. Gaps: no tenant-isolation integration tests that verify cross-tenant queries fail; no chaos/failure-path tests.
- **Modularity (4):** Clean separation: `packages/shared` (domain logic), `apps/api-gateway` (HTTP), `apps/webapp` (UI). Services use constructor injection. Weakness: middleware ordering is implicit in `server.ts`, not declared.
- **Determinism (3):** Tax calculators are pure functions. `canonicalJson()` ensures hash stability. `allocationService.ts:314` uses `Date.now()` in idempotency keys, breaking determinism. Evidence generation uses wall-clock timestamps.
- **Side-effect Isolation (2):** `_currentOrgId` at `tenantIsolation.ts:47` is a module-global mutable variable, not request-scoped. `rateLimit.ts:66` `setInterval` runs forever (no cleanup). `tenantContext.ts:44` silently continues on DB failure.
- **Naming Clarity (4):** Files and functions are well-named. `authorizeOrThrow`, `canonicalJson`, `encryptSecret` are self-documenting. Minor: `mockAuthMiddleware` is production code with a "mock" name, misleading agents about its role.
- **Build Reproducibility (4):** `pnpm-lock.yaml` + `packageManager: pnpm@9.15.9` + `.nvmrc: 20` + frozen lockfile in CI. Docker multi-stage builds pinned. Gap: no `engines` field enforcement, Prisma version not locked to exact patch.
- **Refactor Safety (3):** TypeScript strict mode, ESLint, Prettier, pre-commit hooks. But: middleware ordering has no compile-time enforcement. Prisma middleware registration order is a runtime correctness constraint with no type-level guarantee.

**Composite: 3.4 / 5.0** — Solid foundation. Critical gaps are concurrency safety (`_currentOrgId`), side-effect containment (timers, silent failures), and machine-readable contracts.

---

## B. Hidden-Assumption Audit

| # | Assumption | Location | Impact |
|---|-----------|----------|--------|
| B1 | Middleware ordering never changes | `server.ts:105-111` | Reorder breaks `request.auth` |
| B2 | `_currentOrgId` set per-request | `tenantIsolation.ts:47` | Concurrent request overwrites |
| B3 | `set_config` scopes to transaction | `tenantContext.ts:39` | Scope ambiguous outside txn |
| B4 | Prisma middleware registration order | `prisma.ts:26-44` | Reorder bypasses controls |
| B5 | `X-Forwarded-For` trustworthy | `rateLimit.ts:48` | Spoofable; bypasses rate limits |
| B6 | Empty audit chain is valid | `verifier.ts:269-275` | Stripped chain passes verification |
| B7 | Tax table year is always 2024 | `paygwCalculator.ts` | Wrong calcs for 2025+ |
| B8 | SUPER maps to `GST_COLLECTED` | `allocationService.ts:309` | SUPER entries misclassified |
| B9 | Evidence audit events org-scoped | `evidenceService.ts:~60+` | Over-fetches unrelated events |
| B10 | `mockAuthMiddleware` replaced pre-prod | `server.ts:107` | Trusts headers without JWT |

**Hidden-assumption details:**

- **B1:** Auth before tenant context, rate limit before auth. If reordered, `request.auth` is undefined at tenant injection. No compile-time enforcement -- pure convention.
- **B2:** Module-scoped mutable. Under concurrent async operations (parallel requests in same process), Request A can overwrite Request B's tenant context.
- **B3:** `true` = transaction-local. But most queries don't run inside an explicit transaction -- `set_config` with `true` outside a transaction scopes to the current function call.
- **B4:** Immutability -> Soft Delete -> Tenant Isolation. If registration order changes, soft-delete could bypass immutability checks or tenant isolation could miss queries.
- **B5:** Trusted without validation. Behind no reverse proxy in dev, spoofable in any environment. Allows rate limit bypass by rotating the first IP in the header.
- **B6:** A pack with zero audit events passes verification (`status: 'PASS'`). An attacker who strips the audit chain gets a "verified" pack.
- **B7:** PAYGW bracket tables reference a specific tax year. System provides no mechanism to select different financial years. Will silently produce wrong calculations for 2025+.
- **B8:** Explicit placeholder comment: "until we add a proper SUPER_CONTRIBUTED entry type." Ledger entries for SUPER are misclassified. Any query filtering by `entryType` will miscategorize SUPER.
- **B9:** Fetches ALL audit events for the organisation, not filtered by period. Produces oversized evidence packs and includes events from unrelated periods.
- **B10:** Named "mock" but is the actual auth pathway. Trusts request headers without JWT verification. Flagged as R-010 Critical in risk register but nothing prevents deploy.

---

## C. Bloat & Over-Engineering Audit

| # | Item | Location | LOC | Verdict |
|---|------|----------|-----|---------|
| C1 | 28 `PHASE_*.md` files | `docs/PHASE_A..AB_COMPLETE.md` | ~4,200 | **Bloat.** Single changelog per phase. |
| C2 | 3 overlapping audit reports | `docs/` audit files | ~3,000 | **Bloat.** Consolidate to one doc. |
| C3 | 95 total markdown docs | `docs/` | ~15,000 | **Excessive.** 0.76 docs-to-code ratio. |
| C4 | 18 middleware files | `src/middleware/` | 1,954 | **Appropriate.** Single-purpose, tested. |
| C5 | Tax calculators | `shared/src/tax/` | 2,263 | **Appropriate.** Domain-critical. |
| C6 | 3-layer Prisma middleware | `prisma.ts` | 53 | **Compact.** 3 concerns in 53 lines. |
| C7 | Dual tenant isolation | `tenantContext` + `tenantIsolation` | 181 | **Over-engineered.** Two uncoordinated layers. |

**Bloat details:**

- **C1:** Build history files with no runtime value. Should be a single changelog entry per phase.
- **C2:** `COMPREHENSIVE_AUDIT_REPORT.md`, `FULL_COMPLIANCE_AUDIT_S10.md`, `repo-gap-report.md` -- three documents covering the same ground. Consolidate to one living audit doc + gap register.
- **C3:** 19,767 LOC of source code generates 15,000 LOC of documentation. Ratio of ~0.76 docs-to-code is unsustainable.
- **C7:** Two separate tenant isolation mechanisms (PostgreSQL RLS session vars + Prisma middleware) that don't coordinate. Pick one.

---

## D. Missing Leverage Surfaces

| # | Surface | What's Missing | Effort | Value |
|---|---------|---------------|--------|-------|
| D1 | Config-driven middleware | Hardcoded ordering in `server.ts` | 2h | High |
| D2 | Typed error catalog | Ad-hoc string errors | 3h | High |
| D3 | Exported OpenAPI spec | Swagger is runtime-only | 1h | High |
| D4 | Schema-derived contracts | Zod schemas defined inline | 4h | Medium |
| D5 | Deep health check | `/health` returns `{ok:true}` only | 1h | High |
| D6 | Deterministic idempotency | `Date.now()` breaks idempotency | 30m | High |
| D7 | Test tags / domains | No subsystem tagging | 1h | Medium |
| D8 | Failure-path tests | No chaos/failure-path coverage | 4h | High |

**Missing leverage surface details:**

- **D1:** A declarative ordering (array/config) would let an agent add/remove/reorder middleware without understanding the file structure.
- **D2:** A `packages/shared/src/errors/` with typed error codes (e.g., `TENANT_CONTEXT_FAILED`, `IMMUTABILITY_VIOLATION`) would let agents and monitoring parse errors structurally.
- **D3:** A committed `openapi.yaml` would give agents the full API contract without running the server.
- **D4:** A shared `contracts/` layer in `packages/shared` would give agents a single source of truth for API shapes.
- **D5:** No DB, Redis, or Prisma pool check. Agents can't distinguish "app running" from "app connected."
- **D6:** `Date.now()` in `allocationService.ts:314` breaks idempotency. `hash(periodId + taxType + accountId)` would make allocations replayable.
- **D7:** Tests don't tag which subsystem they cover. Agents can't run "only tax tests" or "only tenant tests" without path heuristics.
- **D8:** No tests for: Prisma middleware ordering violations, tenant context failure propagation, evidence pack with empty audit chain, concurrent tenant context overwrites.

---

## E. Naive Baseline Opportunities

| # | Current Approach | Simpler Alternative | Files | Risk |
|---|-----------------|---------------------|-------|------|
| E1 | Global `_currentOrgId` | `AsyncLocalStorage` per-request scope | `tenantIsolation.ts` | Low |
| E2 | Dual tenant isolation | Remove RLS; keep Prisma middleware only | `tenantContext.ts`, `tenantIsolation.ts` | Low |
| E3 | `tx as unknown as PrismaClient` | Union type `PrismaLike` | `allocationService.ts` | None |
| E4 | In-memory rate limit + `setInterval` | `@fastify/rate-limit` or lazy cleanup | `rateLimit.ts` | Low |
| E5 | 28 phase-completion docs | Single `CHANGELOG.md` via `git-cliff` | `docs/PHASE_*.md` | None |
| E6 | Evidence fetches ALL org events | `WHERE periodId = ?` filter | `evidenceService.ts` | None |

---

## F. Failure Containment Design

### F1. Middleware Chain — Silent Tenant Context Failure

```
Request → requestId → rateLimit → auth → tenantContext → idempotency
                                            ↓ FAIL (DB down)
                                    Logs warning, continues
                                            ↓
                                    _currentOrgId may be stale from prior request
                                            ↓
                                    Prisma middleware uses wrong org
                                            ↓
                                    CROSS-TENANT DATA LEAK
```

**Fix:** `tenantContext.ts:42-44` — Replace `request.log.warn` with `reply.status(503).send()`. Defense-in-depth must not mean "silently degrade."

### F2. Rate Limiter Timer Leak

```
Process start → setInterval(cleanup, 60000)  [rateLimit.ts:66]
                     ↓ (runs forever, no reference stored)
Process shutdown → fastify.close() → prisma.$disconnect()
                     ↓
              setInterval still active
                     ↓
              Process hangs (never exits)
```

**Fix:** Store interval reference. Clear in Fastify `onClose` hook. Or switch to lazy cleanup.

### F3. Evidence Pack Generation — No Transaction

```
generateEvidencePack()
  → fetch period        ← DB could fail
  → fetch entries       ← DB could fail
  → fetch audit events  ← Fetches ALL org events (not period-scoped)
  → compute hashes      ← Pure
  → sign manifest       ← Key missing = silent false
  → save to DB          ← DB could fail, partial state left
```

**Gaps:** No wrapping transaction. Partial failure leaves inconsistent state. Audit event over-fetch is both a performance and correctness issue.

### F4. Tenant Isolation Bypass — No Default Deny

```
_currentOrgId = null (no tenant context set)
        ↓
tenantIsolationMiddleware: if (!orgId) → pass through
        ↓
Query executes with NO tenant filter
        ↓
Returns ALL tenants' data
```

**Fix:** `tenantIsolation.ts:72` — When `orgId` is null and model IS tenant-scoped, throw rather than pass through. System-level operations should explicitly opt out (e.g., `setTenantContext('SYSTEM')`).

### F5. Signing Verification — Silent Swallow

```
verifySignature() at signing.ts:102
        ↓ catch (error)
        return false  ← No logging, no error code
```

**Fix:** Log the error with structured data. Return `{ valid: false, reason: 'KEY_PARSE_ERROR' }` instead of bare boolean.

---

## G. Agent-Oriented Refactor Plan

Ordered by impact/effort ratio. Each item is independently shippable.

| Priority | Refactor | Files | Effort | Ref |
|----------|---------|-------|--------|-----|
| **P0** | `AsyncLocalStorage` for tenant context | `tenantIsolation.ts`, `server.ts` | 2h | B2 |
| **P0** | Fatal 503 on tenant context failure | `tenantContext.ts:42-44` | 15m | F1 |
| **P0** | Deterministic allocation idempotency key | `allocationService.ts:314` | 30m | D6 |
| **P1** | Default-deny when no tenant context | `tenantIsolation.ts:72` | 30m | F4 |
| **P1** | Fix `setInterval` leak in rate limiter | `rateLimit.ts:66` | 15m | F2 |
| **P1** | Add `SUPER_CONTRIBUTED` enum value | `schema.prisma`, `allocationService.ts` | 2h | B8 |
| **P1** | Typed error catalog | `packages/shared/src/errors/` | 3h | D2 |
| **P2** | Scope evidence events to period | `evidenceService.ts` | 1h | B9, F3 |
| **P2** | Export static OpenAPI spec | `package.json` script, CI | 1h | D3 |
| **P2** | Deep health check `/health/ready` | `server.ts` or new route | 1h | D5 |
| **P3** | Collapse 28 `PHASE_*.md` to changelog | `docs/` | 1h | C1 |
| **P3** | Remove dual tenant isolation | `tenantContext.ts`, `tenantIsolation.ts` | 2h | C7, E2 |
| **P3** | Replace custom rate limiter | `rateLimit.ts` | 2h | E4 |
| **P3** | Update PAYGW tables for FY2025+ | `paygwCalculator.ts` | 4h | B7 |

**Refactor impact details:**

- **P0 AsyncLocalStorage:** Eliminates cross-tenant data leak under load.
- **P0 Fatal 503:** Closes cross-tenant leak path -- defense-in-depth must not silently degrade.
- **P0 Idempotency:** Makes allocations truly idempotent and replayable.
- **P1 Default-deny:** Closes tenant isolation bypass path.
- **P1 setInterval:** Enables clean process shutdown.
- **P1 SUPER_CONTRIBUTED:** Fixes misclassified SUPER entries. Requires migration.
- **P1 Error catalog:** Structured error codes for monitoring + agent parsing.
- **P2 Evidence scope:** Fixes over-fetch and correctness issue.
- **P2 OpenAPI:** Machine-readable API contract without running the server.
- **P2 Health check:** Deployment automation -- distinguish "running" from "connected."
- **P3 Phase docs:** Reduces doc bloat by ~4,200 lines.
- **P3 Dual tenant:** Simplifies to single authority.
- **P3 Rate limiter:** Production-ready, Redis support built-in.
- **P3 Tax tables:** Fixes hardcoded year assumption, prevents wrong calculations.

**Total P0: ~3 hours. Total P0+P1: ~9 hours. Total all: ~24 hours.**

---

## Summary

The codebase is functionally complete (2,119+ tests, 28 route modules, full RBAC, crypto controls) but has **3 concurrency/safety defects** (B2, F1, F4) that would cause cross-tenant data leaks under concurrent load. These are all fixable in under 3 hours.

The dominant bloat source is documentation (95 files, ~15K LOC for a 20K LOC codebase). Code itself is lean and well-structured.

The architecture is sound — the refactors above **harden it without changing its shape**.

---

*Report generated: 2026-02-06*
*Persona: Principal Software Architect + AI Systems Strategist*
*Repository: ClearCompliance APGMS (prototype)*
*Branch: dev*
