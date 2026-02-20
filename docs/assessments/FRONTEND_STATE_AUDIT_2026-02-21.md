# Frontend State Management Audit — ClearCompliance

> **Date:** 2026-02-21
> **Scope:** All React Query hooks, mutation cache invalidation, demo client fidelity, auth session management
> **Files examined:** 53 reads across `apps/webapp/src/`

---

## 1. Architecture Overview

**File:** `apps/webapp/src/App.tsx` (lines 66-77)

Global `QueryClient` configuration:
```typescript
staleTime: 1000 * 60,        // 1 minute
retry: 1,
refetchOnWindowFocus: false,
mutations: { retry: 0 }
```

Two API clients:
- `ApiClient` (`api/client.ts`) — real HTTP
- `DemoApiClient` (`api/demoClient.ts`) — in-memory mock

The `ApiProvider` (`api/context.tsx`) selects between them. If neither `isDemoMode` nor `isAuthenticated` with a token, it falls back to `DemoApiClient` — meaning an expired session can serve the demo client silently.

---

## 2. Mutation Hooks — Cache Invalidation Map

### usePeriods.ts

| Hook | Invalidates |
|------|-------------|
| `useCreatePeriod` | `['periods']`, `['nextActions']` |
| `useLockPeriod` | `['periods']`, `['periods', periodId]`, `['obligations']`, `['bas']`, `['reconciliation', periodId]`, `['allocations', periodId]`, `['taxBalances']`, `['nextActions']`, `['ledger', periodId]` |
| `useReopenPeriod` | Same as lock |

Note: `useCreatePeriod` does NOT invalidate `['bas']`, `['reconciliation']`, or `['allocations']`. Low risk since those queries are period-keyed.

### useLedger.ts

| Hook | Invalidates |
|------|-------------|
| `usePostEntry` | `['ledger', periodId]`, `['allocations', periodId]`, `['reconciliation', periodId]`, `['taxBalances']` |

**Missing:** Does NOT invalidate `['nextActions']` or `['bas']`. If a ledger entry changes underlying totals of a DRAFT BAS, the BAS page shows stale calculated fields until navigation or 1-minute stale expiry.

### useAllocations.ts

`useExecuteAllocations` (lines 37-83):
- Performs an **optimistic update** via `queryClient.setQueryData` before invalidation
- Then invalidates `['allocations', periodId]`, `['reconciliation', periodId]`, `['taxBalances']`, `['ledger']`
- **DANGEROUS:** No `onError` callback to roll back the optimistic write. If `executeAllocations` fails, the cache shows incorrect allocated amounts for up to 1 minute until staleTime expiry triggers refetch. The invalidation at line 79 fires only in `onSuccess`.

### useReconciliation.ts

`useReconcilePeriod`:
- Calls `queryClient.setQueryData(['reconciliation', periodId], data)` then `invalidateQueries`
- Invalidates `['bas']`, `['canLock', periodId]`
- **Missing:** Does NOT invalidate `['nextActions']`. Dashboard widget still shows "Reconcile" after reconciliation for up to 60 seconds.

### useBas.ts

| Hook | Invalidates |
|------|-------------|
| `usePrepareBas` | `['bas']`, `['obligations']`, `['nextActions']`, `['ledger']` |
| `useLodgeBas` | `['bas']`, `['ledger']`, `['obligations']`, `['nextActions']`, `['taxBalances']`, `['paytoAgreements']`, `['paytoPayments']` |
| `useConfirmAtoLodgment` | `['bas']`, `['obligations']`, `['nextActions']` |

**Missing hook:** `updateBasAdjustments` is called **directly on `client`** in `BasPage.tsx` (line 1237), bypassing React Query entirely:
```typescript
await client.updateBasAdjustments(selectedBas.id, overrides);
await queryClient.invalidateQueries({ queryKey: ['bas'] });
```
No React Query mutation wrapper means no `isLoading`/`isError` lifecycle, no retry, and if `updateBasAdjustments` throws, the invalidation does NOT run (same try block).

### useAlerts.ts

**Optimistic update with proper rollback** (lines 28-53):
- `onMutate`: cancels queries, saves previous, updates optimistically
- `onError`: rolls back via saved `context.previous`
- `onSuccess`: applies server truth and then invalidates
- **This is the only mutation in the codebase with a proper rollback.** Correctly implemented.

### useObligations.ts

`useSatisfyObligation` and `useWaiveObligation`:
- No optimistic update, but set data immediately on success, then invalidate
- **Missing:** Does NOT invalidate `['evidence-packs']` or `['ledger']`
- No `onError` handlers

### useIncidents.ts

`useResolveIncident`:
- Only invalidates `['incidents']`
- **Missing:** Does NOT invalidate `['nextActions']`
- No `onError` handler

### useEvidence.ts

`useGenerateEvidence`:
- Only invalidates `['evidence-packs']`
- **Missing:** Does NOT invalidate `['obligations']`
- No `onError` handler

### useIntegrations.ts

`useSyncIntegration`:
- Invalidates `['integrations']`, `['integrations', integrationId]`, `['syncHistory', integrationId]`, `['ledger']`, `['taxBalances']`
- **Missing:** Does NOT invalidate `['allocations']`, `['reconciliation']`, or `['nextActions']`

`useDisconnectIntegration`:
- Only invalidates `['integrations']`

### useIngestSweep.ts

`useTriggerIngestSweep`:
- Invalidates `['ingestSweepStatus']`, `['ingestSweepHistory']`, `['integrations']`, `['ledger']`, `['taxBalances']`
- **Missing:** Does NOT invalidate `['allocations']`, `['reconciliation']`, `['nextActions']`

### Other Hooks

| Hook | Invalidates | Notes |
|------|-------------|-------|
| `useFundTrustAccount` | `['trustAccounts']`, `['trustAccountSummary']`, `['ledger', periodId]`, `['taxBalances']` | Correct |
| `useSubmitPayToPayment` | `['paytoPayments']`, `['paytoAgreements']`, `['ledger']`, `['taxBalances']` | Correct |
| `useSwitchOrganisation` | All queries (no key) | Correct for org switch |
| `useUpdateOrgSettings` | `['orgSettings']`, `['activeTaxSpecs']` | Missing `['ingestSweepStatus']` |
| `useUpdateLessonProgress` | `['learn', 'progress', courseId]`, `['learn', 'certificates']` | Correct |
| `useResetDemoData` | All queries + refetch active + CustomEvent dispatch | Correct |

---

## 3. Error Handling in Mutations

| Hook | Has `onError`? | Behavior on Failure |
|------|----------------|----------------------|
| `useAcknowledgeAlert` | **YES** | Rolls back optimistic update |
| `useExecuteAllocations` | NO | Stale optimistic cache for up to 1 min |
| `useReconcilePeriod` | NO | Throws; caller must catch |
| `useLockPeriod` | NO | Throws; caller must catch |
| `useReopenPeriod` | NO | Throws; caller must catch |
| `usePrepareBas` | NO | Throws |
| `useLodgeBas` | NO | Throws |
| `useConfirmAtoLodgment` | NO | Throws |
| `useSatisfyObligation` | NO | Throws |
| `useGenerateEvidence` | NO | Throws |
| `usePostEntry` | NO | Throws |
| `useCreatePeriod` | NO | Throws |
| All others | NO | Throws |

**Error presentation:** Almost all pages call mutations via `mutateAsync` in try/catch blocks, then call `showError(...)` from the toast system. This pattern is correct. However, `retry: 0` for mutations means any transient network failure surfaces immediately without retry.

No global React Query `onError` handler configured — errors surface only if hooks or pages handle them explicitly.

---

## 4. Stale Data Risks

**Global staleTime: 1 minute**, **refetchOnWindowFocus: false**.

Implications:
- All compliance data goes stale after 1 minute but only refetches when a component is actively mounted
- Returning from another browser tab does NOT trigger refetch — a user who tabs away for 5 minutes sees potentially 6-minute-old data

**Periodic polling (60s refetchInterval):**
- `useAlerts` — every 60s
- `useObligations` — every 60s
- `useIncidents` — every 60s
- `useNextActions` — every 60s

**NOT polled (potentially critical):**
- `['periods']` — period status changes by another user not detected
- `['bas']` — BAS lodgement by another team member not detected
- `['reconciliation']` — reconciliation status changes not detected
- `['ledger']` — new transactions from background sync not reflected

---

## 5. Local State vs. Server State

### PeriodContext.tsx (lines 38-39, 57-65)

`selectedPeriod` is a local copy that updates correctly via `useEffect` when the `periods` query data changes. The effect finds the saved period by ID and updates. **Correct.**

### EvidencePage.tsx (lines 63-65)

`generatedPack` and `selectedPack` held in local state. Not stored in React Query cache. Lost on page navigation. Low risk — packs appear in the list after invalidation.

### BasPage.tsx

Adjustments form reads from `selectedBas` (React Query cache). No controlled component copy of server state. After invalidation, form re-renders with server truth. **Correct.**

---

## 6. Demo Client Fidelity Issues

**File:** `apps/webapp/src/api/demoClient.ts`

| Issue | Description | Impact |
|-------|-------------|--------|
| **Accounts mutate module-level array** | `createAccount`/`updateAccount`/`deleteAccount` mutate `DEMO_ACCOUNTS` directly, not an instance copy | Correct behavior — `resetDemoData` restores from `PRISTINE_ACCOUNTS` |
| **`reconcilePeriod` always BALANCED** | Returns zero variances immediately | Demo never shows failed reconciliation workflow |
| **`calculateTax` flat rates** | PAYGW hardcoded at 31%, GST at 10% | Demo tax figures materially different from production NAT 1004 coefficients |
| **`lodgeBas` null atoReferenceNumber** | Never set during demo lodge | Demo allows state (LODGED + null ref) that real API would not produce |
| **`orgSettings.name` type mismatch** | Not in demo `Pick` type but in real client | Runtime works via `Object.assign` but types disagree |
| **`listEvidencePacks` generates dynamic IDs** | Pack IDs regenerated on every call | Could cause spurious UI updates if React compares pack IDs between renders |
| **Instance recreation clears reconciledPeriods** | `ApiProvider` `useMemo` creates new `DemoApiClient` on AuthContext state change | Reconciliation state lost — period shown as UNRECONCILED |

---

## 7. Auth Provider Session State

**File:** `apps/webapp/src/contexts/AuthContext.tsx`

### Key behaviors

1. **On mount:** Attempts `GET /v1/auth/me` with stored token. If fails, tries refresh. If both fail, clears tokens and falls into demo mode if `VITE_DEMO_MODE=true`.

2. **`logout()`** (line 333): Fires `client.logout()` via `.catch(() => {})` — server-side token revocation failure silently ignored. Tokens removed from localStorage regardless.

3. **`switchOrganisation()`** (line 351): Updates localStorage with new token and calls `getMe()`. Does NOT invalidate React Query cache directly — `ApiProvider` recreates client because `organisation.id` changes via `setOrganisation`. Brief race window between state update and next render.

4. **Post-logout state:** `isDemoMode` set to `false`, `isAuthenticated` also `false`. `ApiProvider` fallback returns `DemoApiClient`. `ProtectedRoute` should redirect before queries fire.

5. **No global 401 interception:** `ApiClient.request` retries once on 401 using refresh token. If refresh fails, 401 thrown. No application-level "session expired -> redirect to login" mechanism. Expired session shows loading spinners or empty states.

### useSwitchOrganisation hook vs AuthContext.switchOrganisation

The hook version (`useOrganisations.ts` line 21) calls `client.switchOrganisation()` but does NOT update AuthContext state (token, user, org). Only `AuthContext.switchOrganisation()` properly refreshes the token and identity. Using the hook directly bypasses the token update.

---

## 8. Findings by Severity

### Critical (Misrepresents Compliance State)

| ID | Finding | Location |
|----|---------|----------|
| C1 | `useExecuteAllocations` optimistic update with no rollback — phantom allocated amounts on failure for up to 1 min | `useAllocations.ts:37-83` |
| C2 | `updateBasAdjustments` bypasses React Query — failed save doesn't invalidate cache, no mutation lifecycle | `BasPage.tsx:1237` |
| C3 | Demo `DemoApiClient` instance reset clears `reconciledPeriods` on any AuthContext state change | `context.tsx:27` + `demoClient.ts:675` |
| C4 | No token expiry -> login redirect — expired session shows loading spinners, no forced re-auth | `AuthContext.tsx` |

### High (Significant Stale Data Risk)

| ID | Finding | Location |
|----|---------|----------|
| H1 | `refetchOnWindowFocus: false` globally — colleagues' changes invisible after tab-switching | `App.tsx:71` |
| H2 | `useSyncIntegration` doesn't invalidate `['allocations']` or `['reconciliation']` | `useIntegrations.ts:116-127` |
| H3 | `usePostEntry` doesn't invalidate `['bas']` — manual entries don't update DRAFT BAS figures | `useLedger.ts:35-41` |
| H4 | `useGenerateEvidence` doesn't invalidate `['obligations']` | `useEvidence.ts:17-20` |
| H5 | `useReconcilePeriod` doesn't invalidate `['nextActions']` | `useReconciliation.ts:29-34` |

### Medium (Demo Fidelity Divergence)

| ID | Finding | Location |
|----|---------|----------|
| M1 | Demo `calculateTax` uses flat rates (31% PAYGW) vs real NAT 1004 coefficients | `demoClient.ts:880-902` |
| M2 | Demo `lodgeBas` never sets `atoReferenceNumber` | `demoClient.ts:1424` |
| M3 | Demo `reconcilePeriod` always returns BALANCED — no variance simulation | `demoClient.ts:698-713` |
| M4 | `useSwitchOrganisation` hook doesn't update AuthContext state | `useOrganisations.ts:21` |

### Low (Minor Issues)

| ID | Finding | Location |
|----|---------|----------|
| L1 | `useCreatePeriod` doesn't invalidate `['bas']` | `usePeriods.ts` |
| L2 | `useTriggerIngestSweep` doesn't invalidate `['nextActions']` | `useIngestSweep.ts` |
| L3 | `useUpdateOrgSettings` doesn't invalidate `['ingestSweepStatus']` | `useOrgSettings.ts` |
| L4 | No global React Query `onError` handler | `App.tsx` |

---

## Recommended Fixes (Priority Order)

1. **Add rollback to `useExecuteAllocations`** — follow the `useAlerts.ts` pattern with `onMutate`/`onError`/`onSettled`
2. **Wrap `updateBasAdjustments` in a React Query mutation** — create `useUpdateBasAdjustments` hook in `useBas.ts`
3. **Add global 401 interceptor** — detect expired session and redirect to login
4. **Add missing cache invalidations** — `['bas']` in `usePostEntry`, `['nextActions']` in `useReconcilePeriod`, `['allocations']` in `useSyncIntegration`
5. **Consider `refetchOnWindowFocus: true`** for compliance-critical queries (periods, reconciliation, BAS)
