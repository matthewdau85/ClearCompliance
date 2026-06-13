# ClearCompliance — Code Quality, Testing & Refactoring Review

**Date:** 2026-06-13
**Scope:** How to stress/edge-test the code, where the test gaps are, and what needs refactoring.
Produced by three parallel analysis agents (auth bug, test coverage, refactoring) over the live repo.

---

## 0. The "not fully loading" bug — root cause + fix (DONE in code)

The dashboard half-loads because **`POST /v1/auth/refresh` returns 500**, so the session can't
recover and every data call 401s.

**Root cause (traced):** `/auth/refresh` is a public route that runs *before* any tenant context
exists. `authService.refreshAccessToken` then does `prisma.user.findUnique({ where: { id } })`
(`authService.ts:361`). But `User` is in `TENANT_SCOPED_MODELS`, and the tenant-isolation
middleware's pre-auth carve-out only allowed lookups by `email`, not `id` — so it hit the
default-deny `throw` (`tenantIsolation.ts:210`), which became a 500 instead of a 401. It was a
regression: commit `e987126` added `'User'` to the scoped list; the refresh unit test mocks
`refreshAccessToken`, so CI stayed green.

**Fix applied:** allow the pre-auth `User` lookup by `id` (one condition added) in
`tenantIsolation.ts`. Needs an **api rebuild** to take effect:
```
docker compose build api && docker compose up -d api
```
**Follow-up test to add (so it can't regress):** a `/auth/refresh` test using the real AuthService
against a Prisma test client, not the mock.

---

## 1. How to run the tests, stress & edge suites

Run from repo root (`pnpm@9.15.9`).

**Unit tests — no Docker needed (Prisma is mocked):**
```
pnpm install
pnpm test                                  # all workspaces (143 unit test files)
pnpm --filter @clearcompliance/api-gateway test   # api only
pnpm --filter @clearcompliance/shared test        # tax calculators
pnpm exec vitest run <path>                # single file
```

**Coverage report — NOT wired up yet.** `@vitest/coverage-v8` isn't installed and there's no
`coverage` script. To enable:
```
pnpm add -Dw @vitest/coverage-v8
pnpm exec vitest run --coverage
```

**E2E (Playwright) — needs DB + API:**
```
pnpm db:up && pnpm prisma:deploy
pnpm test:e2e            # smoke + api + coverage projects
pnpm test:e2e:smoke
pnpm exec playwright test apps/webapp/e2e
```

**Stress & edge harnesses (bash; need API on :3000 + seeded data):**
```
pnpm docker:up            # full stack
pnpm demo:seed
./scripts/demo-stress.sh all       # idempotency (concurrent+serial), evidence determinism,
                                   # concurrent reads/writes, rate-limit -> stress-results.json
./scripts/demo-edgecases.sh        # 13 negative tests: cross-tenant 404, locked-period, RBAC 403,
                                   # SQLi/XSS/path-traversal, oversized body -> edgecase-results.json
node scripts/user-journey-sim.mjs  # 4-persona OWNER/ADMIN/MEMBER/REGULATOR journeys
pnpm verify:chain --all            # independent audit hash-chain recompute (needs DB)
pnpm verify:snapshots              # period-snapshot integrity
```

**k6 load suite (`tests/load/`, needs k6 + running API):**
```
k6 run tests/load/baseline.js
k6 run tests/load/stress-test.js
k6 run tests/load/spike-test.js
```

> So the answer to "how do I stress/edge-test it": the harnesses already exist
> (`demo-stress.sh`, `demo-edgecases.sh`, `user-journey-sim.mjs`, `tests/load/*` k6). They just
> need the stack running and demo data seeded. The gap is they run against a live server, not in CI.

---

## 2. Test coverage map

**Counts:** 143 unit `.test.ts` (api 91, shared 31, plugins 13, connectors 6, webapp ~7); 13
Playwright specs; 7 k6 load scripts. **No live-DB integration tier in Vitest** — every api-gateway
service test mocks Prisma; real-DB checks live only in Playwright + the bash harnesses.

**Genuinely well-tested (deep, edge-aware) — leave these alone:**
- Tax calculators (`packages/shared/src/tax/`): GST, PAYGW (thresholds, 50c ATO rounding, STSL,
  negative/zero), Super, FBT/FTC/GIC/LCT/Medicare/SGC/WET. **Strongest area.**
- Audit hash-chain, tenant isolation (27 cases), evidence signing/verify, MFA (29), period
  optimistic locking (409 conflicts), BAS label aggregation, connector OAuth/webhook/retry, ledger
  validation.

**Thin spots:** money utils (7 tests, `dollarsToCents` untested), idempotency (happy-path only),
period-lock "stress" test is mocked (not real concurrency), SGC.

---

## 3. Top 10 missing edge-case / stress tests (prioritized)

All are money/compliance-critical and currently only (if at all) exercised by bash harnesses:

1. **Idempotency concurrent conflict** (`idempotencyService.ts`) — two concurrent requests both pass
   `findUnique` (null) then both `create` → Prisma P2002 is **not caught**. Risk: **duplicate ledger
   postings = double money movement.** Highest priority.
2. **Idempotency key semantics** — coverage keys on a body fingerprint, not the `Idempotency-Key`
   header; same key/different body and vice-versa untested and surprising.
3. **Refresh-token reuse/theft detection** — replaying a revoked token returns 401 but doesn't
   invalidate the token family (OWASP rotation). Likely not implemented.
4. **`dollarsToCents` rounding + overflow** (`packages/shared/src/utils/money.ts`, untested) —
   half-up direction, negatives, and **no upper bound** (`validateAmountCents` accepts $9e16, silently
   corrupting balances).
5. **Real-DB concurrent period-lock** — `periodLockStress.test.ts` mocks an in-memory counter; the
   actual `updateMany {version, status:OPEN}` row race is never exercised. Assert exactly one 200.
6. **Ledger append-only enforcement** — no direct test that UPDATE/DELETE of a posted entry is
   rejected (relied on via middleware + lock, never asserted).
7. **Mid-chain audit tamper + cross-org** in `verifyChain` (existing test only hits the tail).
8. **Malformed connector/webhook payloads** — missing/typed-wrong fields, oversized, valid-signature-
   but-malformed body. Connectors are the external trust boundary.
9. **BAS refund (negative net GST) at cent boundary** — 1B > 1A refund with half-cent rounding.
10. **Evidence-pack determinism under mutation** — identical rootHash across regenerations + negative
    test that post-lock drift flips the pack invalid.

---

## 4. Refactoring targets (prioritized, evidence-backed)

**Quantified:** 374 source files; **51 files >500 lines**; largest **3,419** (`demoData.ts`);
**521 `as any`** (432 in api-gateway), **45 `(prisma as any)`** casts; **170 `: any`**; 111 non-null
assertions. **Healthy signals:** zero `@ts-ignore`/`eslint-disable`, zero swallowed catches, no dead
`.bak`/`_migrations_hold` files, ~5 genuine TODOs.

**Highest leverage (do these first):**

1. **Collapse the dual API clients.** `apps/webapp/src/api/client.ts` (2,375 lines) and
   `demoClient.ts` (3,139) implement **442 identically-named methods twice**. Every endpoint change
   must be made in both → demo/prod drift = silent bugs in sales demos. Define one `ApiClient`
   interface with a swappable real/demo transport.
2. **Delete 45 `(prisma as any)` casts** (`sbrSubmissionService.ts`, `routes/sbr.ts` (30!),
   `alertGeneratorService.ts`, `routes/periods.ts`). `SbrSubmission`/`BasReturn` **are** real models
   (`schema.prisma:972,822`) — the casts are stale-client debt that disables type-checking on the
   tax/payment DB layer. Near-zero-risk: run `prisma generate`, remove casts.
3. **De-dupe OAuth token refresh** into `OAuthConnector` base — `xero.ts:434`, `myob.ts:321`,
   `quickbooks.ts` repeat near-identical refresh bodies; a security fix must be applied 3+ times.

**Also worth doing:**
4. `demoData.ts` (3,419 lines of hand-maintained mock data in `src/`) → JSON fixtures / shared factory.
5. `BasPage.tsx` (1,955 lines, 13 useState) → extract `useBasReturn` hook + subcomponents; fix the
   shared `BasReturn.status` union to include `'PREPARED'` (removes a cast).
6. `connectors.ts` route (1,551 lines, business logic in handlers) → push DB logic into a service.
7. `demoResetService.ts` (1,502 lines) and `basService.ts` (1,501, with a 167-line method) → split;
   extract pure per-label BAS calc functions.
8. **Standardise the error model** — 179 raw `throw new Error` vs 47 typed errors vs 210
   `reply.status().send`. Adopt a small typed error hierarchy + one Fastify error handler. (This is
   also what turned the auth bug into a 500 instead of a clean 401 — the route only caught
   `UnauthorizedError`.)
9. `Dashboard.tsx:297-362` — 25 `: any` on already-typed `Period`/`Account`/`TaxAccountBalance`;
   typing the query results removes ~15% of all webapp `any`.
10. `routes/sbr.ts` — 30 `as any` on the ATO lodgement path (least safe place to lose typing).

---

## 5. Recommended order

1. **Rebuild api** to ship the `/auth/refresh` fix → app stops logging you out / half-loading.
2. Quick type-safety wins: `prisma generate` + delete the 45 `(prisma as any)` casts (#2 above) —
   near-zero risk, big safety gain on the financial layer.
3. Add the top-3 missing tests (idempotency concurrency, `dollarsToCents` overflow, refresh-token
   reuse) — these guard against duplicate money movement and balance corruption.
4. Wire up `@vitest/coverage-v8` so you get a real coverage number going forward.
5. Schedule the structural refactors (dual API clients, oversized files) — higher effort, do when not
   mid-trial.

*All findings are evidence-backed with file:line references in this doc. The bash/k6 harnesses are
real and ready — they just need the stack up (`pnpm docker:up`) and demo data seeded.*
