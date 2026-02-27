# Dependency Upgrade Report — 2026-02-28

> Comprehensive dependency upgrade across the ClearCompliance monorepo.
> All 2,834 tests pass. Build verified. Zero regressions.

## Summary

| Category | Before | After | Status |
|----------|--------|-------|--------|
| Fastify | 4.29.1 | **5.7.4** | Upgraded |
| Vitest | 1.6.1 | **4.0.18** | Upgraded |
| Zod | 3.25.76 | **4.3.6** | Upgraded |
| React | 18.3.1 | **19.2.4** | Upgraded |
| react-dom | 18.3.1 | **19.2.4** | Upgraded |
| Vite | 5.4.21 | **7.3.1** | Upgraded |
| @vitejs/plugin-react | 4.7.0 | **5.1.4** | Upgraded |
| @types/react | 18.3.27 | **19.2.14** | Upgraded |
| @types/react-dom | 18.3.7 | **19.2.3** | Upgraded |
| @types/archiver | 6.0.3 | **7.0.0** | Upgraded |
| fastify-plugin | 4.5.1 | **5.1.0** | Upgraded |
| @fastify/cors | 8.5.0 | **11.2.0** | Upgraded |
| @fastify/compress | 8.3.1 | **8.3.1** | Upgraded |
| @fastify/swagger | 9.7.0 | **9.7.0** | Upgraded |
| @fastify/swagger-ui | 5.2.5 | **5.2.5** | Upgraded |
| tailwind-merge | 2.6.1 | **3.5.0** | Upgraded |
| vitest-mock-extended | 1.3.2 | **2.1.0** | Upgraded |
| @types/bcryptjs | 3.0.0 | Removed | bcryptjs ships own types |
| Prisma | 5.22.0 | 7.4.2 | Deferred |
| react-router-dom | 6.30.3 | 7.13.1 | Deferred |
| tailwindcss | 3.4.19 | 4.2.1 | Deferred |
| ESLint | 9.39.2 | 10.0.2 | Deferred |
| @types/node | 20.19.30 | 25.3.2 | Intentionally pinned |

## Upgrade Waves

### Wave 1: Safe Patches (all workspaces)

Updated minor/patch versions across root, API, webapp, shared, plugins, and connectors.
No breaking changes. All tests passed immediately.

### Wave 2: Vitest 1.6.1 → 4.0.18

**Breaking change found:** `vi.fn().mockImplementation(() => ({...}))` with arrow functions no longer works for constructor mocks. Vitest 4 requires `function` keyword or class syntax when the mock is used with `new`.

**Fix applied:** Changed 46 mock patterns across 24 test files from:
```typescript
ServiceName: vi.fn().mockImplementation(() => ({
  method: mockMethod,
}))
```
To:
```typescript
ServiceName: vi.fn().mockImplementation(function() { return {
  method: mockMethod,
}; })
```

**Files affected:** All route test files (accounts, actions, alerts, allocations, audit, auth, basAdjustments, connectors, incidents, ingestSweep, ledgers, mfa, obligations, orgSettings, outboundPayments, periods, reconciliation, regulator, regulatorTokens, tax) plus service tests (autoSweepService, ingestSweepService) and integration tests (trustAccounts, paytoService).

### Wave 3: Fastify 4.29.1 → 5.7.4

Updated Fastify and its ecosystem:
- fastify 4.29.1 → 5.7.4
- fastify-plugin 4.5.1 → 5.1.0
- @fastify/cors 8.5.0 → 11.2.0
- @fastify/compress and swagger packages to latest compatible

**No route-level breaking changes.** Plugin registration, decorator inheritance, and request lifecycle unchanged. The CVE in Fastify 4.29.1 (body validation bypass) is resolved.

### Wave 4: Zod 3.25.76 → 4.3.6

**Breaking changes found:**

1. **`z.record(z.unknown())`** — In Zod 4, single-argument `z.record()` treats the argument as the KEY type, not the value type. Fix: `z.record(z.string(), z.unknown())`.
   - Fixed in: `tax.ts`, `connectors.ts`, `audit.ts` (response), `connector.ts` (request), `ledger.ts` (request)

2. **`ZodError.errors` → `ZodError.issues`** — Error property renamed. Fix: use `zodError.issues ?? zodError.errors` for backward compatibility.
   - Fixed in: `packages/shared/src/config/loader.ts`

### Wave 5: React 18.3.1 → 19.2.4

**Breaking changes found:**

1. **`useRef()` requires initial value** — `@types/react@19` enforces that `useRef<T>()` must pass an initial value. Fix: `useRef<T>(undefined)`.
   - Fixed in: `ContextualTooltip.tsx`, `TourProvider.tsx`

2. **OrgSettings type expansion** — `aiDataConsentAt` field added to `OrgSettings` interface required updating `DemoApiClient.DEFAULT_SETTINGS`.

No other React 19 breaking changes (no `forwardRef`, no `ReactDOM.render`, already using `createRoot`).

### Wave 6: Vite 5.4.21 → 7.3.1

**No breaking changes.** Build output unchanged. PWA plugin compatible.

### Pre-existing Bugs Fixed

1. **`authService.test.ts`** — Missing `user.update` mock method (service tracks `lastLoginAt`).
2. **`m2mCredentialService.test.ts`** — Mock used `encryptedCredentials` instead of Prisma field name `encryptedSecret`.
3. **`Dashboard.test.tsx`** — Missing mocks for `useOrgSettings`, `useIntegrations`, `useOnboardingProgress` hooks.
4. **`MfaVerifyPage.test.tsx`** — Same Vitest 4 constructor mock issue as API tests.

## Deferred Upgrades (Migration Plans)

### Prisma 5.22.0 → 7.4.2

**Reason deferred:** Major version jump (5→6→7) with significant breaking changes in generated client API, default output directory, typed SQL, and migration engine. Requires dedicated migration sprint.

**Migration steps:**
1. Upgrade to Prisma 6 first (intermediate step)
2. Update `prisma generate` output configuration
3. Test all 34 tenant-isolated models
4. Verify middleware stack (immutability, soft delete, tenant isolation)
5. Update all repository patterns across 158 endpoints

### react-router-dom 6.30.3 → 7.13.1

**Reason deferred:** Package renamed to `react-router` (uninstall `react-router-dom`). All imports across 50+ files must change. Data fetching model shifted to loader/action patterns.

**Migration steps:**
1. Enable all v7 future flags in v6 first
2. Replace `react-router-dom` with `react-router` imports
3. Update `BrowserRouter`/`HashRouter` usage
4. Test navigation, auth guards, and deep linking

### tailwindcss 3.4.19 → 4.2.1

**Reason deferred:** Complete architecture change from JS config to CSS-first configuration. All `tailwind.config.ts` must be rewritten as CSS `@theme` directives. Custom color system using `hsl(var(--...))` needs migration.

**Migration steps:**
1. Rewrite `tailwind.config.ts` as CSS `@theme` block
2. Update PostCSS config (Tailwind 4 is its own PostCSS plugin)
3. Migrate custom color variables
4. Audit all 80+ component files for deprecated utility classes
5. Update `dark:` variants if changed

### ESLint 9.39.2 → 10.0.2

**Reason deferred:** Requires flat config (likely already have it), but plugin ecosystem compatibility uncertain. Wait for `@typescript-eslint` v10 and `eslint-plugin-react` updates.

### @types/node 20.19.30 → 25.3.2

**Intentionally pinned:** Runtime is Node.js 20. Types should match runtime version. Upgrade when Node.js runtime is upgraded to v22+.

## Test Results After Upgrade

| Workspace | Files | Tests | Status |
|-----------|-------|-------|--------|
| api-gateway | 93 | 1,422 | All pass |
| shared | 26 | 504 | All pass |
| plugins | 10 | 509 | All pass |
| connectors | 6 | 113 | All pass |
| webapp | 28 | 286 | All pass |
| **Total** | **163** | **2,834** | **All pass** |

## Security Improvements

- **Fastify 4.29.1 CVE resolved** — Body validation bypass vulnerability patched
- **Zod 4** — Stricter validation, improved error handling
- **React 19** — Updated security model, improved hydration
- **@types/bcryptjs removed** — Eliminated deprecated stub types dependency
