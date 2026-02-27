# Codebase Audit Fix Plan

**Date:** 2026-02-17
**Baseline:** v1.21.0 — 2,834+ tests, 0 failures
**Issues found:** 4 HIGH, 13 MEDIUM, 8 LOW (25 total)

---

## Phase 1: Security Critical (HIGH — must fix before any real users)

**Scope:** 4 issues, all directly exploitable or financially dangerous

### 1A. Xero ID Token Verification (S-1)
**File:** `apps/api-gateway/src/routes/auth.ts`
**Problem:** Xero ID token decoded with raw `base64 + JSON.parse` — no signature verification against Xero's JWKS endpoint. Forged token could set email to any value.
**Fix:**
- Install `jose` package (lightweight JWKS verification)
- Fetch Xero's JWKS from `https://identity.xero.com/.well-known/openid-configuration`
- Verify `id_token` signature before extracting `email` payload
- Cache JWKS keys with TTL (standard `jose` behaviour)
- Add test: forged token rejected, valid token accepted

### 1B. Rate Limiter IP Spoofing (S-2)
**File:** `apps/api-gateway/src/middleware/rateLimit.ts`
**Problem:** `X-Forwarded-For` header trusted without proxy validation. Attacker rotates arbitrary IPs to bypass auth rate limit (20 req/min).
**Fix:**
- Check Fastify `trustProxy` config before reading `x-forwarded-for`
- When `trustProxy` is false (default), use `request.socket.remoteAddress` exclusively
- When `trustProxy` is true (behind ALB/nginx), take only the rightmost trusted IP
- Add test: spoofed `X-Forwarded-For` ignored when `trustProxy` is false

### 1C. BAS Double-Payment Race (S-4)
**File:** `apps/api-gateway/src/services/basService.ts`
**Problem:** `confirmAtoLodgment` does read-check-update without a transaction. Concurrent calls both see `LODGED`, both create `BAS_PAYMENT` entries.
**Fix:**
- Wrap the entire `confirmAtoLodgment` flow in `this.prisma.$transaction()`
- Inside the transaction: `findFirst` → status check → `createPaymentEntries` → `update` to `PAID`
- Add optimistic locking: only update where `status = 'LODGED'` (if 0 rows updated, throw conflict)
- Add test: concurrent `confirmAtoLodgment` calls — second one rejects

### 1D. N+1 Unbounded Queries in Tax Account Balances (D-1)
**File:** `apps/api-gateway/src/services/allocationService.ts`
**Problem:** One `findMany` (no limit) per tax account in a loop. Will exhaust Node heap as ledger grows.
**Fix:**
- Replace loop with single `prisma.ledgerEntry.groupBy({ by: ['accountId'], where: { organisationId }, _sum: { amountCents: true } })`
- Map results to account balances in one pass
- Add test: verify balance computation matches old method on fixture data

**Phase 1 verification:** All 5 test suites pass, new tests for each fix.

---

## Phase 2: Security & Data Integrity (MEDIUM — fix before production data)

**Scope:** 7 issues affecting security or financial correctness

### 2A. Xero OAuth State to Redis (S-3)
**File:** `apps/api-gateway/src/routes/auth.ts`
**Problem:** In-memory `xeroOAuthStates` map doesn't work across multiple workers. PKCE protection bypassed in multi-process deployment.
**Fix:**
- Replace module-level `Map` with Redis `SET` (key: state string, value: JSON with `codeVerifier` + `orgId`, TTL: 10 minutes)
- Use existing Redis client from rate limiter module
- Fallback to in-memory map when Redis unavailable (dev mode)
- Add test: state stored and retrieved across simulated worker boundary

### 2B. BAS Adjustments GST Recalculation (D-3)
**File:** `apps/api-gateway/src/services/basService.ts`
**Problem:** `updateBasAdjustments` updates `g20` but doesn't recalculate `label1B` and `gstPayableCents`. Stale financial data.
**Fix:**
- After computing new `g20`, set `label1B = g20`
- Recompute `gstPayableCents = label1A - label1B`
- Include updated `gstPayableCents` in the `totalPayableCents` sum
- Update existing BAS override tests to verify cascading recalculation

### 2C. Tax Account Exact Matching (D-4)
**File:** `apps/api-gateway/src/services/allocationService.ts`
**Problem:** `findTaxAccount` substring matching can pick wrong account (e.g., "Payroll PAYGW" matches before "Payroll Tax").
**Fix:**
- Change matching priority: exact code match first, then exact name match, then `startsWith`, then `includes` (last resort)
- Add account type metadata to designated tax accounts (the `Account.type` field) and filter by type before name matching
- Add test: ambiguous account names resolve to correct account

### 2D. Plugin ID from Effective Plugin (D-5)
**File:** `apps/api-gateway/src/services/allocationService.ts`
**Problem:** `pluginId` hardcoded to `'au-2024'` regardless of effective tax year.
**Fix:**
- Call `pluginLoader.getEffective(period.startDate)` to get the actual plugin
- Use `plugin.manifest.id` in the `AllocationResult`
- Add test: FY2025 period returns `au-2025` plugin ID

### 2E. PayTo Unique Constraint (D-6)
**File:** `infra/prisma/schema.prisma` + migration
**Problem:** No DB constraint preventing duplicate PayTo payments for same BAS return.
**Fix:**
- Add Prisma migration: `CREATE UNIQUE INDEX payto_payment_bas_return_active ON PayToPayment(bas_return_id) WHERE status NOT IN ('REVERSED', 'FAILED')`
- Update `paytoService.ts` to catch `P2002` and return "Payment already exists"
- Add test: concurrent payment creation — second rejects with conflict

### 2F. BAS Unique Constraint (SC-1)
**File:** `infra/prisma/schema.prisma` + migration
**Problem:** No DB constraint preventing duplicate BAS drafts for same period.
**Fix:**
- Add Prisma migration: `CREATE UNIQUE INDEX bas_return_org_period_active ON BasReturn(organisation_id, period_id) WHERE status != 'REJECTED'`
- Update `prepareBas` to catch `P2002` and return "BAS already exists for this period"
- Add test: concurrent `prepareBas` — second rejects

### 2G. Tenant Context Isolation in Ingest Sweep (B-1)
**File:** `apps/api-gateway/src/services/ingestSweepService.ts`
**Problem:** `setTenantContext` uses `enterWith()` — safe only if scheduler uses separate async contexts per org.
**Fix:**
- Wrap `runForOrg` body in `AsyncLocalStorage.run()` instead of `enterWith()`
- This guarantees isolation regardless of how the scheduler calls it
- Add test: concurrent `runForOrg` calls don't leak tenant context

**Phase 2 verification:** All 5 test suites pass, migration tested against dev database.

---

## Phase 3: Performance & Logic (MEDIUM — fix before scale)

**Scope:** 6 issues affecting performance, correctness, or frontend reliability

### 3A. Reconciliation N+1 Queries (P-2)
**File:** `apps/api-gateway/src/services/reconciliationService.ts`
**Problem:** One `recomputeAccountBalanceCents` query per recommendation in a loop.
**Fix:**
- Batch all account IDs, run single `groupBy` aggregation
- Map results back to recommendations
- Same pattern as Phase 1D fix

### 3B. Double Reconciliation on Period Lock (B-2)
**File:** `apps/api-gateway/src/routes/periods.ts`
**Problem:** `canLockPeriod` runs `reconcilePeriod` internally, then `reconcilePeriod` is called again.
**Fix:**
- Return the full reconciliation result from `canLockPeriod`
- Use that result for the audit log instead of running it again
- Add test: period lock only triggers one reconciliation

### 3C. AuthService Per-Request Instantiation (B-3)
**File:** `apps/api-gateway/src/middleware/auth.ts`
**Problem:** New `AuthService` instance created per request just to call `verifyAccessToken`.
**Fix:**
- Extract `verifyAccessToken` as a standalone function that takes `(token, secret, previousSecret)`
- Or create a singleton `AuthService` at server startup and attach to Fastify instance
- No functional change; reduces GC pressure

### 3D. BasReturn `as any` Casts (B-4)
**File:** `apps/api-gateway/src/services/basService.ts`
**Problem:** Three `(basReturn as any)` casts on fields that exist in Prisma schema — indicates stale generated types.
**Fix:**
- Run `pnpm prisma generate` to regenerate types
- Remove all `as any` casts
- Verify TypeScript compiles without the casts

### 3E. Per-User Rate Limiting (A-1)
**File:** `apps/api-gateway/src/middleware/rateLimit.ts`
**Problem:** Rate limit key is IP-only after auth. No per-user throttling.
**Fix:**
- For authenticated requests, use `{userId}:{category}` as rate limit key
- For unauthenticated requests (login, signup), keep IP-based key
- Add test: two users from same IP get independent rate limits

### 3F. Frontend Token Refresh Interceptor (F-1)
**File:** `apps/webapp/src/api/client.ts`
**Problem:** No automatic retry with token refresh on 401.
**Fix:**
- Add refresh interceptor to `request` method: on 401, call `refreshToken()`, update `this.token`, retry original request once
- If refresh also fails, throw the original 401
- Add `isRefreshing` guard to prevent multiple simultaneous refreshes
- Add test: expired token triggers refresh and retries successfully

**Phase 3 verification:** All 5 test suites pass, no regressions.

---

## Phase 4: Tech Debt Cleanup (LOW — quality of life)

**Scope:** 8 issues, none blocking

### 4A. BAS Delete Race (S-6)
**Fix:** Replace `findFirst` + `delete` with `deleteMany({ where: { id, status: 'DRAFT' } })` and check count.

### 4B. Structured Logging (A-3)
**Fix:** Replace `console.*` calls in services with Pino logger instance. Pass `FastifyBaseLogger` to service constructors.

### 4C. API Client `/v1/` Prefix Consistency (A-4)
**Fix:** Audit all `ApiClient.request()` calls. Either set `baseUrl` to include `/v1/` or prefix all paths consistently. Pick one pattern.

### 4D. Sequential Await in Allocation Loops (P-3)
**Fix:** Replace `for...of await` with `Promise.all(entries.map(...))` since calculations are CPU-only.

### 4E. Unreachable Default in parseExpiry (B-5)
**Fix:** Remove unreachable `default` case or add exhaustive type narrowing.

### 4F. Reconciliation History Filter (B-6)
**Fix:** Add `periodId` to the database query filter instead of loading all records and JS-filtering.

### 4G. Stale Schema Comment (SC-2)
**Fix:** Update `ConnectorCredential.connectorType` comment to list current enum values.

### 4H. RefreshToken Index (SC-3)
**Fix:** Add `@@index([userId, revokedAt])` to RefreshToken model. Run migration.

**Phase 4 verification:** All 5 test suites pass.

---

## Execution Summary

| Phase | Issues | Severity | Status | Tag |
|-------|--------|----------|--------|-----|
| **1** | 4 | HIGH | **COMPLETE** (57e872e) | v1.22.0 |
| **2** | 7 | MEDIUM (security/data) | **COMPLETE** (bbe6e60) | v1.22.0 |
| **3** | 6 | MEDIUM (perf/logic) | **COMPLETE** (7f6aa47) | v1.23.0 |
| **4** | 7 of 8 | LOW | **COMPLETE** (31651ec) | v1.23.0 |
| **Total** | **24 of 25 fixed** | — | **DONE** | — |

> Issue 4B (structured logging) deferred — requires adding logger parameter to every service constructor; too disruptive for LOW priority. Tracked as tech debt.

## Git Strategy

- One commit per phase (4 commits total)
- Conventional commit format: `fix(api): phase N — [summary]`
- All 2,834+ tests passed after each phase
- v1.22.0 — security release (Phases 1-2)
- v1.23.0 — cleanup release (Phases 3-4)
- Merge to main and create GitHub Release at each tag

## Verification Gate

Each phase must satisfy:
1. `pnpm --filter api-gateway test` — 921 tests pass
2. `pnpm --filter shared test` — 517 tests pass
3. `pnpm --filter plugins test` — 444 tests pass
4. `pnpm --filter webapp test` — 163 tests pass
5. `pnpm --filter connectors test` — 112 tests pass
6. `pnpm --filter webapp exec tsc --noEmit` — clean compile
7. New tests covering each fix
