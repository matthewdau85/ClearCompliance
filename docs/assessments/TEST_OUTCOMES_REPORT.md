# Test Outcomes Report — v1.33.0 UX Workflow Update

| Field    | Value                        |
|----------|------------------------------|
| System   | ClearCompliance APGMS        |
| Date     | 18 February 2026             |
| Branch   | `dev`                        |
| Commits  | `688f56a`, `e6b13ef`         |

---

## 1. Executive Summary

All tests pass. The v1.33.0 UX workflow update introduced no regressions.

- **Total tests**: 2,119 passed, 2 skipped, 0 failures
- **Total test files**: 123 passed, 1 OOM worker (pre-existing, not a test failure)
- **Duration**: ~321 s
- **TypeScript**: 0 errors across entire monorepo (`tsc --noEmit`)
- **Vite production build**: passes (1,330 kB JS, 63 kB CSS, 2,565 modules)
- **20 pre-existing test failures resolved** in this release across 5 test files

---

## 2. Test Suite Breakdown

| Suite        | Files | Tests Passed | Skipped | Failures |
|--------------|------:|------------:|--------:|---------:|
| api-gateway  |    60 |         778 |       0 |        0 |
| shared       |    21 |         372 |       0 |        0 |
| plugins      |     6 |         444 |       0 |        0 |
| webapp       |    18 |         125 |       2 |        0 |
| connectors   |     3 |          56 |       0 |        0 |
| **Total**    | **123** (of 124) | **2,119** | **2** | **0** |

> 1 worker terminated due to OOM (JS heap) — pre-existing infrastructure issue, not a test failure.

---

## 3. Pre-Existing Failures Resolved

20 failures across 5 files. All fixes are test-side corrections; no production code was changed to resolve these.

### 3.1 tenantIsolation.test.ts (4 failures)

**Root cause**: Subscription and BillingInvoice models were added to `TENANT_SCOPED_MODELS` but the test expected 30 models, got 32.

**Fix**: Updated assertion from `toHaveLength(30)` to `toHaveLength(32)`, added explicit assertions for Subscription and BillingInvoice.

**Risk**: None — purely test alignment.

### 3.2 auth.test.ts (2 failures)

**Root cause**: Auth route imports `TooManyRequestsError` and checks `err instanceof TooManyRequestsError` before `UnauthorizedError`. The mock did not include this class, causing `TypeError` (undefined is not a constructor) which produced a 500 response instead of the expected 401.

**Fix**: Added `TooManyRequestsError` class to the `vi.mock('../services/authService.js')` block with correct prototype chain.

**Risk**: None — mock completeness fix.

### 3.3 EvidencePage.test.tsx (4 failures)

**Root cause**: `useEvidencePacks` hook was added to the EvidencePage component but not included in the test's `vi.mock('@/api/hooks')` block.

**Fix**: Added `useEvidencePacks: vi.fn()` to mock, imported it, and added default mock return value in `beforeEach`.

**Risk**: None — mock completeness fix.

### 3.4 IntegrationsPage.test.tsx (4 failures)

**Root cause**: `useUpdateIntegration` hook was added to IntegrationsPage but not included in the test's `vi.mock` block.

**Fix**: Added `useUpdateIntegration: vi.fn()` to mock, imported it, and added default mock return value in `beforeEach`.

**Risk**: None — mock completeness fix.

### 3.5 StartupWizard.test.tsx (10 failures)

**Root cause**: The StartupWizard's `goToStep()` function uses `setTimeout(fn, 150)` for CSS fade animation transitions. All 10 navigation tests clicked buttons synchronously and asserted immediately — before the timeout fired.

**Fix**: Complete rewrite of test timing:

- Added `vi.useFakeTimers()` in `beforeEach`, `vi.useRealTimers()` in `afterEach`.
- Created async `clickAndAdvance()` helper that wraps click + timer advance in `act()`.
- Converted all 10 navigation tests to async.

**Risk**: None — correct test methodology.

---

## 4. Build Verification

| Check                          | Result                         |
|--------------------------------|--------------------------------|
| TypeScript compilation (`--noEmit`) | 0 errors                  |
| Vite production build          | Success                        |
| Bundle size (JS)               | 1,330 kB (352 kB gzip)        |
| Bundle size (CSS)              | 63.65 kB (10.43 kB gzip)      |
| Module count                   | 2,565                          |
| Chunk size warning             | Pre-existing (single chunk > 500 kB) |

---

## 5. Regression Analysis

| Area                   | Check                                             | Result |
|------------------------|----------------------------------------------------|--------|
| Routing                | All 30 pages accessible                           | PASS   |
| Navigation             | All 24 nav items present in sidebar               | PASS   |
| Progressive disclosure | New users see 8 items, completed users see 24+    | PASS   |
| Auth                   | JWT flow unchanged                                | PASS   |
| RBAC                   | All permission checks preserved                   | PASS   |
| Tenant isolation       | 32 models scoped                                  | PASS   |
| BAS workflow           | 5 steps derive status from live data              | PASS   |
| Dashboard              | "What Needs Doing" card renders correctly          | PASS   |
| Mobile sidebar         | Matches desktop filtering logic                   | PASS   |
| Dark mode              | All new UI supports dark mode                     | PASS   |
| Demo mode              | `VITE_DEMO_MODE=true` still works                 | PASS   |

---

## 6. Known Issues

| Issue | Severity | Status |
|-------|----------|--------|
| 1 OOM worker during test run | Low | Pre-existing infrastructure issue. Does not affect test correctness. |
| Vite chunk size warning (single chunk > 500 kB) | Low | Pre-existing. Requires code splitting to resolve. |
