# ClearCompliance Prototype — Agent Diagnostic & Action Report

**Repo:** `/home/matth/src/ClearCompliance` | **Branch:** `dev` | **Date:** 2026-02-06
**Persona:** Principal Software Architect + AI Systems Strategist

---

## A. Agent-Friendliness Scorecard

Scores 0–5 on how well this codebase supports autonomous agent operation.

| Dimension | Score | Evidence |
|-----------|-------|---------|
| **Spec Clarity** | 3 | 95 markdown docs in `docs/` provide extensive context, but no machine-readable API contracts (e.g., OpenAPI YAML export). Route schemas are inline Zod objects, not shared. Swagger UI exists but spec is generated at runtime, not committed. |
| **Test Surface** | 4 | 805+ tests across 4 packages. Route integration tests cover 16/16 modules. Tax calculators have unit tests. Gaps: no tenant-isolation integration tests that verify cross-tenant queries fail; no chaos/failure-path tests. |
| **Modularity** | 4 | Clean separation: `packages/shared` (domain logic), `apps/api-gateway` (HTTP), `apps/webapp` (UI). Services use constructor injection. Weakness: middleware ordering is implicit in `server.ts`, not declared. |
| **Determinism** | 3 | Tax calculators are pure functions. `canonicalJson()` ensures hash stability. `allocationService.ts:314` uses `Date.now()` in idempotency keys, breaking determinism. Evidence generation uses wall-clock timestamps. |
| **Side-effect Isolation** | 2 | `_currentOrgId` at `tenantIsolation.ts:47` is a module-global mutable variable, not request-scoped. `rateLimit.ts:66` `setInterval` runs forever (no cleanup). `tenantContext.ts:44` silently continues on DB failure. |
| **Naming Clarity** | 4 | Files and functions are well-named. `authorizeOrThrow`, `canonicalJson`, `encryptSecret` are self-documenting. Minor: `mockAuthMiddleware` is production code with a "mock" name, misleading agents about its role. |
| **Build Reproducibility** | 4 | `pnpm-lock.yaml` + `packageManager: pnpm@9.15.9` + `.nvmrc: 20` + frozen lockfile in CI. Docker multi-stage builds pinned. Gap: no `engines` field enforcement, Prisma version not locked to exact patch. |
| **Refactor Safety** | 3 | TypeScript strict mode, ESLint, Prettier, pre-commit hooks. But: middleware ordering has no compile-time enforcement. Prisma middleware registration order is a runtime correctness constraint with no type-level guarantee. |

**Composite: 3.4 / 5.0** — Solid foundation. Critical gaps are concurrency safety (`_currentOrgId`), side-effect containment (timers, silent failures), and machine-readable contracts.

---

## B. Hidden-Assumption Audit

| # | Assumption | Location | Impact if Violated |
|---|-----------|----------|-------------------|
| B1 | **Middleware ordering is correct and never changes** | `server.ts:105-111` | Auth before tenant context. Rate limit before auth. If reordered, `request.auth` is undefined at tenant injection. No compile-time enforcement — pure convention. |
| B2 | **`_currentOrgId` is set synchronously per-request** | `tenantIsolation.ts:47` | Module-scoped mutable. Under concurrent async operations (parallel requests in same Node.js process), Request A can overwrite Request B's tenant context. |
| B3 | **`set_config('app.current_org', ..., true)` scopes to transaction** | `tenantContext.ts:39` | `true` = transaction-local. But most queries DON'T run inside an explicit transaction — `set_config` with `true` outside a transaction scopes to the current function call, which may not be what's intended. |
| B4 | **Prisma middleware executes in registration order** | `prisma.ts:26-44` | Immutability → Soft Delete → Tenant Isolation. If registration order changes (e.g., refactoring), soft-delete could bypass immutability checks or tenant isolation could miss queries. |
| B5 | **`X-Forwarded-For` header is trustworthy** | `rateLimit.ts:48` | Trusted without validation. Behind no reverse proxy in dev, spoofable in any environment. Allows rate limit bypass by rotating the first IP in the header. |
| B6 | **Empty audit chain is valid** | `verifier.ts:269-275` | A pack with zero audit events passes verification (`status: 'PASS'`). An attacker who strips the audit chain gets a "verified" pack. |
| B7 | **Tax table year is always 2024** | `paygwCalculator.ts` (hardcoded table IDs) | PAYGW bracket tables reference a specific tax year. System provides no mechanism to select different financial years. Will silently produce wrong calculations for 2025+. |
| B8 | **SUPER allocations map to `GST_COLLECTED`** | `allocationService.ts:309-310` | Explicit placeholder comment: "until we add a proper SUPER_CONTRIBUTED entry type." Ledger entries for SUPER are misclassified. Any query filtering by `entryType` will miscategorize SUPER. |
| B9 | **Evidence pack audit events are org-scoped** | `evidenceService.ts:~line 60+` | Fetches ALL audit events for the organisation, not filtered by period. Produces oversized evidence packs and includes events from unrelated periods. |
| B10 | **`mockAuthMiddleware` will be replaced before production** | `server.ts:107` | Named "mock" but is the actual auth pathway. Trusts request headers without JWT verification. Flagged as R-010 Critical in risk register but nothing prevents deploy. |

---

## C. Bloat & Over-Engineering Audit

| # | Item | Location | LOC | Verdict |
|---|------|----------|-----|---------|
| C1 | **28 `PHASE_*_COMPLETE.md` files** | `docs/PHASE_A_COMPLETE.md` through `docs/PHASE_AB_COMPLETE.md` | ~4,200 | **Bloat.** Build history with no runtime value. Should be a single changelog entry per phase. |
| C2 | **3 overlapping audit reports** | `docs/COMPREHENSIVE_AUDIT_REPORT.md`, `docs/audit/FULL_COMPLIANCE_AUDIT_S10.md`, `docs/audit/repo-gap-report.md` | ~3,000 | **Bloat.** Three documents covering the same ground. Consolidate to one living audit doc + gap register. |
| C3 | **95 total markdown docs** | `docs/` | ~15,000 | **Excessive for codebase size.** 19,767 LOC of source code generates 15,000 LOC of documentation. Ratio of ~0.76 docs-to-code is unsustainable. |
| C4 | **18 middleware files (incl. tests)** | `apps/api-gateway/src/middleware/` | 1,954 | **Appropriate.** Each middleware is single-purpose and tested. Not over-engineered. |
| C5 | **Tax calculators** | `packages/shared/src/tax/` | 2,263 | **Appropriate.** Domain-critical with hardcoded bracket tables. `TaxFacade` is a legitimate unified entry point. |
| C6 | **3-layer Prisma middleware** | `prisma.ts` | 53 | **Compact.** Three orthogonal concerns (immutability, soft delete, tenant isolation) in 53 lines. |
| C7 | **Dual tenant isolation** | `tenantContext.ts` + `tenantIsolation.ts` | 181 | **Over-engineered.** Two separate tenant isolation mechanisms (PostgreSQL RLS session vars + Prisma middleware) that don't coordinate. Pick one. |

---

## D. Missing Leverage Surfaces

| # | Surface | What's Missing | Effort | Value |
|---|---------|---------------|--------|-------|
| D1 | **Config-driven middleware ordering** | Middleware ordering is hardcoded in `server.ts`. A declarative ordering (array/config) would let an agent add/remove/reorder middleware without understanding the file structure. | 2h | High |
| D2 | **Typed error catalog** | Errors are ad-hoc strings. A `packages/shared/src/errors/` with typed error codes (e.g., `TENANT_CONTEXT_FAILED`, `IMMUTABILITY_VIOLATION`) would let agents and monitoring parse errors structurally. | 3h | High |
| D3 | **Exported OpenAPI spec** | Swagger is runtime-generated. A committed `openapi.yaml` would give agents the full API contract without running the server. | 1h | High |
| D4 | **Schema-derived route contracts** | Route handlers define Zod schemas inline. A shared `contracts/` layer in `packages/shared` would give agents a single source of truth for API shapes. | 4h | Medium |
| D5 | **Deep health check** | `/health` returns `{ok: true}`. No DB, Redis, or Prisma pool check. Agents can't distinguish "app running" from "app connected." | 1h | High |
| D6 | **Deterministic idempotency keys** | `Date.now()` in `allocationService.ts:314` breaks idempotency. `hash(periodId + taxType + accountId)` would make allocations replayable. | 30m | High |
| D7 | **Test tags / domains** | Tests don't tag which subsystem they cover. Agents can't run "only tax tests" or "only tenant tests" without path heuristics. | 1h | Medium |
| D8 | **Failure-path tests** | No tests for: Prisma middleware ordering violations, tenant context failure propagation, evidence pack with empty audit chain, concurrent tenant context overwrites. | 4h | High |

---

## E. Naive Baseline Opportunities

| # | Current Approach | Simpler Alternative | Files | Risk |
|---|-----------------|---------------------|-------|------|
| E1 | **Global `_currentOrgId` for tenant isolation** | `AsyncLocalStorage` to scope tenant ID per-request. Eliminates concurrency bug. | `tenantIsolation.ts` | Low — `AsyncLocalStorage` stable since Node 16 |
| E2 | **Dual tenant isolation (RLS + Prisma middleware)** | Remove PostgreSQL RLS session variable. Prisma middleware already injects `organisationId` on all 16 scoped models. Two layers with no interop creates confusion about authority. | `tenantContext.ts`, `tenantIsolation.ts` | Low — middleware already covers all models |
| E3 | **`tx as unknown as PrismaClient` type cast** | Accept `Prisma.TransactionClient` type. Create a union type `PrismaLike = PrismaClient | Prisma.TransactionClient` in shared. | `allocationService.ts` | None — type-only |
| E4 | **In-memory rate limit with `setInterval`** | Use `@fastify/rate-limit` (already in Fastify ecosystem). Or: lazy cleanup on `get()` instead of polling timer. Eliminates unkillable timer. | `rateLimit.ts` | Low |
| E5 | **28 phase-completion docs** | Single `CHANGELOG.md`. `git-cliff` is already configured. | `docs/PHASE_*.md` | None — documentation only |
| E6 | **Evidence fetches ALL org audit events** | Add `WHERE periodId = ?` to audit event query in evidence generation. | `evidenceService.ts` | None — query filter |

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

| Priority | Refactor | Files | Effort | Impact |
|----------|---------|-------|--------|--------|
| **P0** | Replace `_currentOrgId` module global with `AsyncLocalStorage` | `tenantIsolation.ts`, `server.ts`, `tenantContext.ts` | 2h | Fixes concurrency bug (B2). Eliminates cross-tenant data leak under load. |
| **P0** | Make `tenantContext.ts` failure fatal (503, not warn) | `tenantContext.ts:42-44` | 15m | Closes cross-tenant leak path (F1). |
| **P0** | Fix allocation idempotency key — deterministic hash | `allocationService.ts:314` | 30m | Makes allocations truly idempotent (D6). |
| **P1** | Default-deny in tenant isolation when no context set | `tenantIsolation.ts:72` | 30m | Closes bypass path (F4). |
| **P1** | Fix `setInterval` leak in rate limiter | `rateLimit.ts:66` | 15m | Enables clean process shutdown (F2). |
| **P1** | Add `SUPER_CONTRIBUTED` to `LedgerEntryType` enum | `schema.prisma`, `allocationService.ts` | 2h | Fixes misclassified SUPER entries (B8). Requires migration. |
| **P1** | Typed error catalog in `packages/shared/src/errors/` | New file | 3h | Structured error codes for monitoring + agent parsing (D2). |
| **P2** | Scope evidence audit events to period | `evidenceService.ts` | 1h | Fixes over-fetch + correctness (B9, F3). |
| **P2** | Export static OpenAPI spec from build | `package.json` script, CI | 1h | Machine-readable API contract (D3). |
| **P2** | Deep health check (`/health/ready`) with DB + Redis | `server.ts` or new route | 1h | Deployment automation (D5). |
| **P3** | Collapse 28 `PHASE_*.md` into `CHANGELOG.md` | `docs/` | 1h | Reduces doc bloat by ~4,200 lines (C1). |
| **P3** | Remove dual tenant isolation — keep Prisma middleware only | `tenantContext.ts`, `tenantIsolation.ts` | 2h | Simplifies to single authority (C7, E2). |
| **P3** | Replace custom rate limiter with `@fastify/rate-limit` | `rateLimit.ts` | 2h | Production-ready, Redis support built-in (E4). |
| **P3** | Update PAYGW tax tables for FY2025+ | `paygwCalculator.ts` | 4h | Fixes hardcoded year assumption (B7). |

**Total P0: ~3 hours. Total P0+P1: ~9 hours. Total all: ~24 hours.**

---

## Summary

The codebase is functionally complete (805+ tests, 16 route modules, full RBAC, crypto controls) but has **3 concurrency/safety defects** (B2, F1, F4) that would cause cross-tenant data leaks under concurrent load. These are all fixable in under 3 hours.

The dominant bloat source is documentation (95 files, ~15K LOC for a 20K LOC codebase). Code itself is lean and well-structured.

The architecture is sound — the refactors above **harden it without changing its shape**.

---

*Report generated: 2026-02-06*
*Persona: Principal Software Architect + AI Systems Strategist*
*Repository: ClearCompliance APGMS (prototype)*
*Branch: dev*
