# Runtime Architecture Audit — React Mutations & Context Staleness

**Date:** 2026-02-21
**Scope:** BAS Page (`apps/webapp/src/pages/bas/BasPage.tsx`) and supporting data layer
**Purpose:** Identify why mutations and context changes do not cause live UI updates

---

## SECTION 1 — ACTIVE DATA FLOW PATH

| Item | Value |
|------|-------|
| Reads | `DemoApiClient` (when `VITE_DEMO_MODE=true`) or `ApiClient` (when JWT authenticated) |
| Writes | Same client as reads — determined by `ApiProvider` `useMemo` |
| Base URL (reads) | Demo: none (no HTTP). Real: `VITE_API_URL` / `window.desktop?.apiUrl` / `''` |
| Base URL (writes) | Same as reads |
| Mode source | `VITE_DEMO_MODE === 'true'` → `isDemoMode` via `AuthContext` → `ApiProvider` selects client |
| **Mismatch?** | **YES** — within `DemoApiClient`, reads/writes target different storage. `listPeriods()` reads instance-level `this.periods`. `listBasReturns()` reads module-level `DEMO_BAS_RETURNS`. |

**Evidence:**
- `apps/webapp/src/api/context.tsx:24-48`
- `apps/webapp/src/api/demoClient.ts:154-155` (instance state)
- `apps/webapp/src/api/demoClient.ts:419-421` (`listPeriods` → `this.periods`)
- `apps/webapp/src/api/demoClient.ts:1569-1575` (`listBasReturns` → `DEMO_BAS_RETURNS`)

---

## SECTION 2 — QUERY MAP

**QueryClient defaults** (`App.tsx:66-77`): `staleTime: 60s`, `retry: 1`, `refetchOnWindowFocus: false`

### Query 1: Periods (list)
- **QueryKey:** `['periods']`
- **Hook:** `usePeriods(client)` — `api/hooks/usePeriods.ts:13-18`
- **Params:** none
- **Key completeness:** Complete
- **Notes:** Also used in `PeriodContext.tsx:40-43` — shared cache

### Query 2: BAS Returns (list)
- **QueryKey:** `['bas', undefined]`
- **Hook:** `useBasReturns(client)` — `api/hooks/useBas.ts:10-15`
- **Params:** `periodId` (optional, not passed on BasPage)
- **Key completeness:** `periodId` in key but is `undefined`; `client` NOT in key
- **Notes:** Fetches all BAS returns

### Query 3: BAS Return (detail) — NOT used on BasPage
- **QueryKey:** `['bas', 'detail', basId]`
- **Hook:** `useBasReturn(client, basId)` — `api/hooks/useBas.ts:17-23`
- **enabled:** `!!basId`

### Query 4: AI Forecast
- **QueryKey:** `['ai', 'forecast']`
- **Hook:** `useAiForecast(client)` — `api/hooks/useAi.ts:51-56`
- **Notes:** Display-only

---

## SECTION 3 — MUTATION MAP

### Mutation 1: Prepare BAS
- **Hook:** `usePrepareBas(client)` — `useBas.ts:25-36`
- **Endpoint:** `POST /bas/prepare` / `DemoApiClient.prepareBas`
- **Cache updates:** None (`setQueryData` not used)
- **Invalidations:** `['bas']`, `['obligations']`, `['nextActions']`, `['ledger']`
- **Optimistic update:** No
- **Return used:** Yes — `result.basReturn.id` → `setSelectedBasId`

### Mutation 2: Lodge (Record) BAS
- **Hook:** `useLodgeBas(client)` — `useBas.ts:38-53`
- **Endpoint:** `POST /bas/{id}/lodge` / `DemoApiClient.lodgeBas`
- **Cache updates:** None
- **Invalidations:** `['bas']`, `['ledger']`, `['obligations']`, `['nextActions']`, `['taxBalances']`, `['paytoAgreements']`, `['paytoPayments']`
- **Optimistic update:** No
- **Return used:** Yes — `result.basReturn.id` → `setSelectedBasId`

### Mutation 3: Confirm ATO Lodgment
- **Hook:** `useConfirmAtoLodgment(client)` — `useBas.ts:55-66`
- **Endpoint:** `POST /bas/{id}/confirm-ato` / `DemoApiClient.confirmAtoLodgment`
- **Cache updates:** None
- **Invalidations:** `['bas']`, `['obligations']`, `['nextActions']`
- **Optimistic update:** No
- **Return used:** Yes — `result.basReturn.id` → `setSelectedBasId`

### Mutation 4: Update BAS Adjustments
- **Hook:** `useUpdateBasAdjustments(client)` — `useBas.ts:68-80`
- **Endpoint:** `PATCH /bas/{id}/adjustments` / `DemoApiClient.updateBasAdjustments`
- **Cache updates:** None
- **Invalidations:** `['bas']`, `['allocations']`, `['reconciliation']`, `['taxBalances']`
- **Optimistic update:** No
- **Return used:** No

### Mutation 5: Delete BAS (no hook — direct client call)
- **Location:** `BasPage.tsx:652-672` (`confirmDeleteBas` callback)
- **Endpoint:** `DELETE /bas/{id}` / `DemoApiClient.deleteBasReturn`
- **Cache updates:** None
- **Invalidations:** `queryClient.invalidateQueries({ queryKey: ['bas'] })` (manual)
- **Optimistic update:** No

---

## SECTION 4 — SELECTION STATE MODEL

### Selected BAS (primary detail)
- **Variable:** `selectedBasId` — `BasPage.tsx:506`
- **Type:** `string | null` (ID only)
- **Set by:** `setSelectedBasId` on prepare/lodge/confirm/delete/view-click
- **Read via:** `useMemo(() => basReturns.find(b => b.id === selectedBasId))` — `BasPage.tsx:532-534`
- **Derived from cache?** Yes

### Selected Period (BasPage local)
- **Variable:** `selectedPeriodId` — `BasPage.tsx:505`
- **Type:** `string`
- **Set by:** URL params + dropdown
- **Derived from cache?** No (ID only; period data from query)

### Selected Period (PeriodContext — global)
- **Variable:** `selectedPeriod` — `PeriodContext.tsx:38`
- **Type:** `Period | null` (full object COPY)
- **Set by:** `useEffect` at `PeriodContext.tsx:57-65`, syncs from query via `periods.find()`
- **Derived from cache?** COPIED from cache — only re-syncs when `periods` array reference changes

---

## SECTION 5 — DERIVED STATE CHECK

| # | File:Line | Pattern | Risk |
|---|-----------|---------|------|
| 1 | `PeriodContext.tsx:57-65` | `useEffect(() => setSelectedPeriodState(periods.find(...)), [periods])` | **HIGH** — Depends on `periods` reference changing. If structuralSharing returns same reference, effect never re-runs. |
| 2 | `BasPage.tsx:541-556` | `useEffect` syncing `selectedPeriodId` from URL params | LOW — stores ID only |
| 3 | `BasPage.tsx:558-565` | `useEffect` syncing `selectedBasId` from URL params | LOW — stores ID only |

No `useState(queryData)` anti-pattern found.

---

## SECTION 6 — CACHE CONSISTENCY CHECK

| Item | Value |
|------|-------|
| BAS list key | `['bas', undefined]` |
| BAS detail key | `['bas', 'detail', basId]` (not used on BasPage) |
| Mutation updates both? | No — no `setQueryData` used |
| Invalidation covers both? | Yes — `{ queryKey: ['bas'] }` prefix-matches both |
| Periods list key (BasPage) | `['periods']` |
| Periods list key (PeriodContext) | `['periods']` — shared cache |

---

## SECTION 7 — OBJECT ID CONSISTENCY

| Entity | Mock ID | API ID | State ID | Mismatch? |
|--------|---------|--------|----------|-----------|
| BAS | `string` (`demo_bas_q1fy25` / `bas-${Date.now()}`) | `string` (DB UUID) | `string` | No |
| Period | `string` (`demo_period_q1fy25` / `demo_period_${Date.now()}`) | `string` (DB UUID) | `string` | No |

---

## SECTION 8 — RERENDER BLOCKERS

### CRITICAL: structuralSharing reference-equality short-circuit

| # | File:Line | Pattern | Impact |
|---|-----------|---------|--------|
| **1** | `demoClient.ts:1569-1575` | `listBasReturns()` returns `DEMO_BAS_RETURNS` by reference | React Query's `replaceEqualDeep` sees `old.basReturns === new.basReturns` → returns old data → **no re-render** |
| **2** | `demoClient.ts:419-421` | `listPeriods()` returns `this.periods` by reference | Same mechanism — period mutations invisible to React |
| **3** | `demoClient.ts:1520,1536,1591,1605,1617` | In-place mutation of `DEMO_BAS_RETURNS` via `.push()`, `[idx]=`, `.splice()` | Cached data auto-reflects mutations via shared reference, making refetch data indistinguishable |
| **4** | `demoClient.ts:476-478,507-509` | In-place mutation of `this.periods` via `this.periods[index] = updatedPeriod` | Same issue for periods |
| **5** | `PeriodContext.tsx:57-65` | `useEffect([periods])` gated on reference change | Never fires because blocker #2 prevents reference change |
| **6** | `App.tsx:71` | `refetchOnWindowFocus: false` | Prevents self-healing; stale data persists |

**Not found:** No `React.memo`, no in-place object mutation in components, no stale closures.

---

## SECTION 9 — NETWORK TRACE (Simulated: "Record BAS" in demo mode)

```
1. MUTATION
   DemoApiClient.lodgeBas(basId, { autoPayOnLodge })
   → No HTTP. Mutates DEMO_BAS_RETURNS[idx] in-place: DRAFT → LODGED

2. MUTATION RESPONSE
   { basReturn: DEMO_BAS_RETURNS[idx] }  // status: 'LODGED'

3. onSuccess → invalidateQueries({ queryKey: ['bas'] })
   → Marks ['bas', undefined] stale → triggers refetch
   → client.listBasReturns() → { basReturns: DEMO_BAS_RETURNS }
                                              ↑ SAME JS REFERENCE

4. structuralSharing (replaceEqualDeep)
   old.basReturns === new.basReturns  →  TRUE
   → Returns old data reference → React Query: UNCHANGED → NO RE-RENDER

5. UI RESULT
   Status badge still shows "Draft"
   Data IS correct in DEMO_BAS_RETURNS but React is unaware
   Next unrelated re-render (e.g., clicking elsewhere) may reveal updated data
```

**In real API mode:** HTTP response creates new JSON → new references → structuralSharing detects diff → re-render occurs correctly.

---

## SECTION 10 — ROOT CAUSE RANKING

### 1. DemoApiClient returns mutable shared state by reference, defeating structuralSharing

All list methods return direct references to mutable arrays. Mutations modify these in-place. `replaceEqualDeep` short-circuits on `a === b`. Cached data reference never changes. Components never re-render.

**Affected methods:** Every `list*()` and `get*()` in `DemoApiClient` that returns instance or module-level arrays/objects.

### 2. PeriodContext selectedPeriod sync gated on reference change that never arrives

`useEffect([periods])` only re-runs when `periods` array reference changes. Since blocker #1 prevents this, `selectedPeriod` in context remains stale after any period mutation in demo mode.

### 3. Split instance vs module storage in DemoApiClient causes cross-entity inconsistency

Periods/ledger on instance (reset on client recreation), BAS/obligations on module level (persist). Client recreation via `ApiProvider.useMemo` causes period data to revert while BAS data retains mutations.
