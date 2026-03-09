# ClearCompliance Codebase Best Practice Assessment

**Date:** 2026-02-28
**Assessor:** Independent Code Quality Review
**Codebase:** ClearCompliance APGMS Monorepo (v1.43.0)
**Stack:** TypeScript, Fastify 5, Prisma, React 19, Vite 7, Vitest 4

---

## 1. Executive Summary

**Overall Grade: 4.1 / 5.0**

This is a well-engineered production codebase that demonstrates strong architectural fundamentals, particularly around security, data integrity, and compliance domain modelling. The code reflects disciplined engineering practices: strict TypeScript configuration, comprehensive middleware layering, append-only audit logs with hash chaining, and thorough tenant isolation. The codebase is notably mature for a solo-developer project.

### Key Strengths

- **Exceptional security posture**: Multi-layer tenant isolation (AsyncLocalStorage + Prisma middleware), immutable ledger/audit models, hash-chained audit trail, RBAC enforcement at both route and middleware levels, production fail-fast guards for secrets
- **Strong data integrity guarantees**: Append-only ledger with middleware-enforced immutability, cryptographic evidence packs with multi-check verification, TOCTOU-safe atomic operations (e.g., BAS delete)
- **Disciplined TypeScript usage**: Strict mode enabled, `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, zero `eslint-disable` directives, zero `@ts-ignore`/`@ts-expect-error` pragmas
- **Clean architecture separation**: Routes → Services → Data layer with clear boundaries, Zod validation at API boundaries, shared contracts between frontend and backend
- **Production hardening**: Sentry integration, structured error handler, rate limiting, compression, body size limits, session inactivity timeout, CORS configuration

### Key Concerns

- **Moderate `as any` usage** (429 occurrences across 86 files in api-gateway), though heavily concentrated in test files and a few specific services
- **Duplicated type definitions**: Frontend `client.ts` re-declares types (Period, LedgerEntry, Account) that should be shared from the contracts package
- **Route file bloat**: `bas.ts` at 1,289 lines is a monolith that handles BAS, refund verification, instalment variations, no-TFN withholding, payment summaries, GST apportionment, workflow status, and label configuration — too many concerns in one file
- **Service instantiation pattern**: Services are created per-request (`new BasService(fastify.prisma)`) rather than registered as singletons, adding unnecessary allocation overhead
- **Dashboard component size**: At approximately 800+ lines, the Dashboard violates single-responsibility and should be decomposed

---

## 2. Backend Assessment

### 2.1 Architecture (Score: 4.5/5)

**`apps/api-gateway/src/server.ts`**

The server bootstrap is exemplary. Key observations:

- **Fail-fast on missing secrets**: Lines 63–80 enforce `EVIDENCE_SIGNING_KEY` and `JWT_SECRET` in production with clear error messages. This is a best practice that prevents misconfigured deployments.
- **Middleware ordering is deliberate and documented**: requestId → auth → rateLimit (after auth for per-user keying) → tenantContext → idempotency. The comment on line 175 explaining why rate limiting comes after auth demonstrates thoughtful engineering.
- **Clean plugin registration**: All routes under `/v1` prefix via Fastify's encapsulation model.
- **Proper lifecycle management**: Scheduler starts on `onReady`, cleanup on `onClose`, graceful shutdown on SIGINT/SIGTERM.
- **Health check hierarchy**: `/health` (liveness), `/health/ready` (readiness with DB check), `/health/detailed` (degradation detection), `/health/metrics` (operational telemetry). This is production-grade.

**Minor concern**: The 39 route imports at the top of `server.ts` are numerous but acceptable given the domain scope. Barrel imports or dynamic registration could reduce this, but the current approach is explicit and easy to follow.

### 2.2 Route Patterns (Score: 3.5/5)

**`apps/api-gateway/src/routes/bas.ts`** (1,289 lines)

Strengths:
- Consistent pattern: Fastify schema declaration (for OpenAPI), Zod body validation, RBAC guard, service delegation, structured error responses
- Good inline JSDoc on every endpoint
- TOCTOU-safe delete pattern (lines 313–333): atomic `deleteMany` with where-clause, then fallback check for specific error messages

Concerns:
- **Single file handles 8+ distinct sub-domains**: BAS CRUD, refund verification (5 endpoints), instalment variations (2), no-TFN withholding (2), payment summaries (2), GST apportionment (3), workflow status, label config. Each of these should be its own route module.
- **Inconsistent type assertion patterns**: Some endpoints use Zod parsing (`PrepareBASRequestSchema.parse(request.body)`), while others cast inline (`request.body as { periodIds: string[]; autoPayOnLodge?: boolean }`). The Zod path is correct; the inline cast path bypasses runtime validation.
- **`request.params as { id: string }`** appears repeatedly (lines 126, 173, 211, etc.). Fastify supports typed params via schema generics which would be safer.

**`apps/api-gateway/src/routes/auth.ts`** (634 lines)

Strengths:
- Proper PKCE implementation for Xero OAuth with S256 code challenge
- JWKS caching with TTL (1 hour) to avoid hammering the identity provider
- Pluggable OAuth state store (in-memory with fallback, Redis for multi-instance) — good design
- Full ID token signature verification before trusting claims

Concerns:
- **Xero-specific code in auth routes**: The `verifyXeroIdToken`, `getXeroJwks`, and OAuth state store implementations (lines 30–197) should live in a dedicated service or utility module, not in the route file. This is approximately 170 lines of JWT/JWKS/crypto infrastructure mixed with route handlers.
- **Raw SQL in callback handler** (line 606–608): `$queryRaw` to bypass tenant isolation for email lookup is a pragmatic choice, but it should be encapsulated in the AuthService rather than in the route handler.
- **Module-level state**: `xeroJwksCache` (line 41) and `oauthStateStore` (line 195) are module-level singletons. While this works in a single-process model, it couples the route module to lifecycle concerns.

### 2.3 Service Patterns (Score: 4.0/5)

**`apps/api-gateway/src/services/basService.ts`** (large file)

Strengths:
- Rich domain modelling with Australian tax law specifics (Division 14 non-cash benefits, Division 45 instalment variations, GSTR 2006/3 apportionment)
- Static utility methods for pure calculations (`calculateNonCashBenefitGrossUp`)
- Comprehensive BAS field mapping with source ledger entry tracing
- Status validation with type assertion (`asserts status is ...`)

**`apps/api-gateway/src/services/auditLogService.ts`** (219 lines)

This is the standout service in the codebase:
- **Hash-chained audit log**: Each event's hash includes the previous event's hash, creating a tamper-evident chain
- **Advisory lock for serialization** (line 65): `pg_advisory_xact_lock(hashtext(...))` ensures concurrent writes within the same org are serialized — prevents hash chain corruption
- **Transaction awareness** (lines 53–59): Detects whether already inside a transaction to avoid nested `$transaction` calls
- **Chain verification** (lines 143–208): Full re-computation of hashes to detect tampering
- **Canonical JSON for deterministic hashing**: Ensures consistent hash computation regardless of property ordering

The only minor observation is the `emitAuditEventInTx` accepting `tx: any` (line 63) — the Prisma transaction client type is available but complex. This is an acceptable pragmatic trade-off.

### 2.4 Data Layer (Score: 4.5/5)

**`apps/api-gateway/src/plugins/prisma.ts`** (62 lines)

The middleware stack is well-ordered and compact:
1. **Immutability enforcement**: Blocks update/delete on LedgerEntry and AuditLog — fundamental for financial compliance
2. **Soft delete**: Converts hard deletes to `deletedAt` updates on 4 models
3. **Tenant isolation**: Auto-injects `organisationId` on 36 models

**`apps/api-gateway/src/middleware/tenantIsolation.ts`** (269 lines)

This is production-quality multi-tenant isolation:
- **Default-deny**: Tenant-scoped models without context throw immediately
- **Cross-tenant detection**: Both reads and writes that specify a mismatched `organisationId` are rejected
- **AsyncLocalStorage**: Request-scoped context that is safe for concurrent requests
- **Agent access levels**: READ_ONLY and LIMITED access enforcement at the query layer
- **Auth flow bypass**: User queries without tenant context are allowed only when filtered by email (for login)
- **`runWithTenantContext`**: Isolated context for batch processing — prevents context leaking between parallel org operations

**`infra/prisma/schema.prisma`**

Strengths:
- Consistent use of `@db.Timestamptz` for all date fields
- Well-defined enums for domain states (PeriodStatus, BasReturnStatus, etc.)
- Composite unique constraints with meaningful names (`period_unique_key`)
- Strategic indexing on `[organisationId, status]` for tenant-scoped queries
- `@@map` for explicit table naming

---

## 3. Frontend Assessment

### 3.1 Application Shell (Score: 4.0/5)

**`apps/webapp/src/App.tsx`** (511 lines)

Strengths:
- **Comprehensive lazy loading**: Every page component uses `React.lazy()` with appropriate Suspense fallbacks
- **Differentiated skeletons**: `DashboardSkeleton`, `TablePageSkeleton`, `PageSkeleton` — users see contextually appropriate loading states
- **Provider hierarchy is correct**: ErrorBoundary wraps everything, QueryClient is properly configured with sensible defaults (30s stale time, 1 retry for queries, 0 for mutations)
- **RoleGuard pattern**: Route-level access control with explicit role arrays
- **Capacitor-aware routing**: HashRouter for native mobile, BrowserRouter for web — correctly detects platform

Concerns:
- **All routes in one file**: 40+ routes defined inline. A route configuration array or a separate routes module would improve maintainability.
- **Suspense fallback repetition**: Every route wraps its component in `<Suspense fallback={...}>`. A wrapper component or HOC could eliminate this boilerplate.
- **QueryClient created at module level** (line 147): While acceptable for SPAs, this prevents server-side rendering and makes testing harder.

### 3.2 Component Patterns (Score: 3.5/5)

**Dashboard page** (~800+ lines)

Strengths:
- Accessible stat cards with `role="region"` and `aria-label` with loading states
- Collapsible sections with `localStorage` persistence
- Pull-to-refresh support via custom hook
- Custom chart tooltips
- Re-engagement banner for inactive users

Concerns:
- **Massive component**: The Dashboard component is a monolith. It contains `StatCard`, `ChartTooltip`, `CollapsibleHeader`, and the main `Dashboard` function with numerous data fetching hooks. Each of these should be separate components.
- **12 data-fetching hooks in one component**: `usePeriods`, `useTaxAccountBalances`, `useAlerts`, `useObligations`, `useBasReturns`, `useAiAnomalies`, `useAiForecast`, `useIngestSweepStatus`, `useTriggerIngestSweep`, `useOrgSettings`, `useIntegrations`, plus `useOnboardingProgress`. This creates a waterfall of state updates and makes the component hard to reason about. A data aggregation hook or a dedicated DashboardDataProvider would help.
- **`localStorage` access in state initializer**: `getInitialSections()` does a JSON.parse in a try/catch which is fine, but the pattern of `setSectionsRaw` with immediate `localStorage.setItem` on every toggle creates unnecessary serialization.

### 3.3 API Client (Score: 3.0/5)

**`apps/webapp/src/api/client.ts`** (300+ lines)

Concerns:
- **Duplicated type definitions**: Lines 10–160 define `Period`, `LedgerEntry`, `Account`, `AllocationRecommendation`, `ReconciliationVariance`, `PayToAgreement`, `PayToPayment`, `TrustAccount`, etc. These are the same domain types that exist in the shared package. They should be imported from `@clearcompliance/shared` to maintain a single source of truth.
- **4 occurrences of `: any`** in the client code, which is moderately concerning for a typed API client.
- **Interface-based `ApiError`** is well-structured with `statusCode` and `details` fields.

Strength:
- The `isMfaRequired` type guard function (line 223) is a proper discriminated union pattern.

---

## 4. Shared Code Assessment (Score: 4.5/5)

### 4.1 Evidence Verifier

**`packages/shared/src/evidence/verifier.ts`** (416 lines)

This is high-quality verification code:
- **7 verification checks**: required files, manifest schema, file checksums, period locked, ledger root hash, audit chain integrity, cryptographic signature
- **Deterministic hash computation**: Uses `canonicalJson()` for consistent JSON serialization before hashing
- **4-state result model**: PASS, FAIL, WARN (non-blocking), SKIP (e.g., unsigned packs)
- **No external dependencies** beyond the shared utils — good for portability
- **Clean function decomposition**: Each check is a separate function returning a typed `VerificationCheck`
- **Human-readable report formatting**: `formatVerificationSummary()` produces a structured text report

The only minor observation is that the signature check could be more explicit about key management (which key to verify against), but this is handled by the `verifySignature` utility.

### 4.2 Validators

**`packages/shared/src/contracts/validators/common.ts`** (51 lines)

- `IsoUtcZod`: Handles both Date objects and strings with strict regex — accounts for Prisma returning Dates
- `CuidZod`: Accepts any non-empty string (pragmatic — supports both CUIDs and readable test fixtures)
- `MoneyAmountZod`: Enforces integer cents — prevents floating-point money bugs
- `AccountCodeZod`: Regex-validated uppercase alphanumeric with hyphens

**`packages/shared/src/contracts/requests/bas.ts`** (115 lines)

Strengths:
- ATO-defined reason codes as const arrays with derived types
- All monetary values validated as integers with appropriate min/max bounds
- `BasOverridesSchema` reused for both initial prepare and adjustment endpoints (`UpdateBasAdjustmentsRequestSchema = BasOverridesSchema`)
- Clear JSDoc with ATO NAT document references

---

## 5. Testing Assessment (Score: 3.5/5)

### 5.1 Backend Tests

**`apps/api-gateway/src/routes/auth.test.ts`** (150 lines examined)

Strengths:
- **Fastify `inject()` pattern**: Proper integration-style tests that hit the route handler through the Fastify HTTP pipeline
- **Mock isolation**: `vi.mock` for AuthService with explicit mock implementations, `vi.clearAllMocks()` in `beforeEach`
- **Custom error class mocking**: ConflictError, UnauthorizedError, TooManyRequestsError are recreated in the mock factory with correct prototype chains
- **Edge case coverage**: Duplicate email (409), invalid email (400), missing fields
- **Factory function for app creation**: `createApp()` creates a fresh Fastify instance per test suite

Concerns:
- **Heavy reliance on `as any`**: Test files account for a large share of the 429 `as any` occurrences. While test code has different quality bars, excessive `any` can mask type mismatches between test expectations and actual runtime behavior.
- **Mock auth middleware in tests** (line 92–96): URL-based auth injection (`if (request.url === '/auth/me')`) is fragile — adding query params would break the match.
- **`JSON.parse(res.body)`** is used directly instead of Fastify's typed response parsing.

### 5.2 Frontend Tests

**`apps/webapp/src/pages/dashboard/Dashboard.test.tsx`** (209 lines)

Strengths:
- **Comprehensive mock setup**: 12 hooks mocked with realistic return values
- **Recharts mocking**: Properly replaces SVG-based chart components with simple divs for jsdom compatibility
- **`renderWithProviders`**: Custom test utility wrapping all required providers
- **`queryAllBy*` pattern**: Correctly handles multiple matching elements

Concerns:
- **Thin assertions**: Tests verify that headings exist and "Periods" text is present, but do not verify data rendering (e.g., that the $500.00 PAYGW balance is displayed), chart data binding, or conditional UI logic.
- **No interaction testing**: No click handlers, no state transition tests, no error state rendering verification.
- **`as any` on mock return values** (lines 87, 102, etc.): Every `vi.mocked().mockReturnValue()` uses `as any`, which means type changes in the hook signatures would not cause test compilation failures.

### 5.3 Test Count and Coverage

Per the project memory: 2,853 tests across 165 files (1,441 api-gateway, 504 shared, 509 plugins, 113 connectors, 286 webapp). This is solid volume for a codebase of 259 source files.

---

## 6. Security Assessment (Score: 4.5/5)

### 6.1 Authentication

- **Dual-mode auth with production lockdown**: JWT Bearer in production, header fallback only in non-production with explicit warning
- **Session inactivity timeout**: 30-minute inactivity check in production (line 136–149 of auth.ts)
- **MFA support**: TOTP and WebAuthn with recovery codes
- **Token rotation**: 15-minute access tokens, 7-day refresh tokens with SHA-256 hashes stored (not plaintext)
- **JWT secret rotation**: Supports `jwtSecretPrevious` for zero-downtime secret rotation
- **bcrypt cost factor 12**: Appropriate for password hashing (line 435 of auth routes)
- **Xero SSO with full verification**: PKCE flow, JWKS-based ID token signature verification, state parameter validation

### 6.2 Input Validation

- **Zod at API boundaries**: Consistent use across auth, BAS, and other routes
- **Fastify JSON schema**: OpenAPI schema definitions provide a first layer of validation
- **Body size limit**: 1MB max (line 112 of server.ts)
- **ABN validation**: Custom validator with Luhn-style algorithm

### 6.3 Tenant Isolation

- **Three-layer defence**:
  1. Auth middleware sets tenant context via AsyncLocalStorage
  2. Prisma middleware auto-injects `organisationId` on all queries
  3. Cross-tenant detection rejects mismatched IDs with explicit error messages
- **Default-deny**: Missing tenant context on scoped models throws immediately
- **Agent access levels**: READ_ONLY and LIMITED enforced at the query layer, not just the route layer

### 6.4 Error Handling

**`apps/api-gateway/src/middleware/errorHandler.ts`** (152 lines)

- **Structured error codes**: Consistent `{ error: { code, message, details? } }` format
- **No information leakage**: Generic 500 errors sanitized to "Internal server error"
- **Sentry integration**: Unhandled errors reported automatically
- **Prisma P2002 → 409**: Unique constraint violations mapped to user-friendly conflicts
- **"Not found" regex sanitization**: Prevents entity enumeration by normalizing error messages

Concern: The error handler uses string matching for some cases (`error.message.includes('Immutability violation')`) which is fragile. Custom error classes would be more robust.

### 6.5 Security Headers

- Response compression enabled
- Sentry scrubs `authorization` and `cookie` headers from error reports (line 99–102 of server.ts)

---

## 7. Performance Assessment (Score: 3.5/5)

### 7.1 Backend Performance

Strengths:
- **Connection pooling**: Configurable pool size via config
- **Response compression**: gzip/deflate for responses > 1KB
- **Efficient tenant isolation**: AsyncLocalStorage has near-zero overhead per request
- **Advisory locks for audit**: Prevents excessive lock contention by using per-org advisory locks

Concerns:
- **Service instantiation per request**: `new BasService(fastify.prisma)` is called in every route handler. Since services only need the Prisma client (which is a singleton), services could be registered as singletons during plugin setup. This creates unnecessary garbage collection pressure under load.
- **Audit chain verification loads all events**: `verifyChain()` does `findMany` with no pagination (line 145 of auditLogService.ts). For an organisation with thousands of audit events, this could be a significant memory and query time issue.
- **Metrics endpoint scans in-memory log**: `getRequestLog(10000)` processes up to 10,000 entries per metrics call (line 214 of server.ts). Pre-computed running averages would be more efficient.
- **Auth middleware DB query per request**: Every authenticated request does a `findUnique` to verify the user still exists (lines 95–98, 119–122 of auth.ts). A short-lived user cache (30s) would reduce DB load significantly without meaningful security impact.
- **Bulk BAS prepare is sequential**: The bulk prepare endpoint (line 700) iterates `for (const periodId of periodIds)` sequentially. Since each prepare is independent, these could run concurrently with `Promise.allSettled`.

### 7.2 Frontend Performance

Strengths:
- **React Query with staleTime**: 30-second stale window prevents unnecessary refetches
- **Lazy loading**: All page components are code-split
- **Appropriate gc time**: 5-minute garbage collection for cache entries
- **Differentiated skeletons**: Users see content-appropriate loading states

Concerns:
- **12 hooks in Dashboard**: Each hook triggers its own React Query fetch. While React Query batches renders, 12 separate network requests on initial dashboard load creates a request waterfall. A single aggregated API endpoint (like the existing `/bas/workflow-status`) for dashboard data would reduce this to 1–2 requests.
- **No `useMemo` / `useCallback` for expensive computations**: The Dashboard computes chart data inline on every render.

---

## 8. Recommendations (Prioritized)

### High Priority (should address before production launch)

1. **Extract duplicate types from `client.ts` to shared package**: The frontend API client manually re-declares 15+ types that exist in `@clearcompliance/shared`. This creates a maintenance burden and risks type drift. Import directly from the contracts package.

2. **Split `bas.ts` route file**: At 1,289 lines handling 8 sub-domains, this violates single responsibility. Split into `basRoutes.ts`, `refundVerificationRoutes.ts`, `instalmentVariationRoutes.ts`, `paymentSummaryRoutes.ts`, `gstApportionmentRoutes.ts`. Each can register under the same `/bas` prefix.

3. **Make service instantiation consistent**: Create services once during plugin registration and access via `fastify.basService` rather than `new BasService(fastify.prisma)` per request. This eliminates per-request allocation and makes dependency injection explicit.

4. **Add pagination to audit chain verification**: `verifyChain()` loading all events into memory is a production risk. Add streaming verification or chunked processing.

### Medium Priority (quality improvements)

5. **Reduce `as any` in test files**: Replace `as any` on mock return values with proper typing using `vi.mocked<typeof useHookName>()`. This ensures tests break when hook signatures change.

6. **Decompose Dashboard component**: Extract `StatCard`, `ChartTooltip`, `CollapsibleHeader` into separate files. Create a `useDashboardData()` hook that aggregates the 12 individual hooks into a single data object with unified loading/error states.

7. **Replace string-matching error handling with custom error classes**: The error handler's `error.message.includes('Immutability violation')` pattern (line 84) is fragile. Define `ImmutabilityViolationError`, `TenantIsolationError`, etc.

8. **Move Xero JWKS/OAuth logic out of auth routes**: The 170 lines of JWKS verification, OAuth state store, and token verification belong in a `XeroSsoService` or `OidcService`, not inline in the route file.

9. **Use Fastify typed route generics for params**: Replace `request.params as { id: string }` with typed generics on route definitions. Fastify 5 supports `RouteShorthandOptions<{ Params: { id: string } }>`.

### Low Priority (polish)

10. **Consider a user cache in auth middleware**: A 30-second cache for user lookups would significantly reduce database queries without meaningful security impact. Invalidate on password change or role change.

11. **Dashboard aggregation API endpoint**: Create a single `/v1/dashboard/summary` endpoint that returns periods, balances, alerts, obligations, and BAS data in one response. The frontend currently makes 12 separate API calls on mount.

12. **Add more meaningful Dashboard test assertions**: Current tests verify that headings render but do not verify data display, chart rendering, or conditional UI logic.

13. **Consistent Zod vs inline cast validation**: Some route handlers use Zod `parse()` for body validation while others use TypeScript `as` casts. Standardize on Zod parsing for all request bodies to ensure runtime validation.

---

## Summary Table

| Category | Score | Notes |
|---|---|---|
| Architecture & Organization | 4.5/5 | Clean separation, well-ordered middleware, minor route bloat |
| Type Safety | 4.0/5 | Strict TS config, but `as any` in tests and duplicated types |
| Error Handling | 4.0/5 | Structured and consistent, some string-matching fragility |
| Security | 4.5/5 | Multi-layer tenant isolation, proper auth, production guards |
| Testing | 3.5/5 | Good volume (2,853 tests), thin UI assertions, heavy mocking |
| Performance | 3.5/5 | Sensible defaults, per-request service allocation, request waterfall |
| Code Style & Readability | 4.0/5 | Consistent naming, good JSDoc, some files too long |
| Modern Patterns | 4.0/5 | React 19, Fastify 5, Zod 4, lazy loading, AsyncLocalStorage |
| **Overall** | **4.1/5** | **Production-ready with targeted improvements needed** |
