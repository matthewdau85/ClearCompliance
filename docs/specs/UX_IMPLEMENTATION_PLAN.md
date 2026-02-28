# UX Implementation Plan

**Version:** 1.0
**Date:** 2026-02-25
**Source:** UX_PHASED_DELIVERY_PLAN.md
**Baseline:** v1.43.0 (2,853 tests, 50 pages, 244 endpoints)

---

## Sprint Breakdown

### Sprint UX-1: Role-Based Navigation and Progressive Disclosure (Phase 1)

**Goal:** Reduce sidebar items to role-appropriate subsets (5-8 for AGENT, ~10 for simplified mode) without removing any OWNER/ADMIN functionality.

**Files to create:**

| File | Purpose |
|------|---------|
| `apps/webapp/src/components/layout/useNavVisibility.ts` | Shared hook: `isVisible(navItem)` consuming `useAuth`, `useOrgSettings`, localStorage `simplifiedMode` preference. Single source of truth for both Sidebar and MobileTabBar. |
| `apps/webapp/src/components/layout/useNavVisibility.test.ts` | Unit tests for all 6 roles, simplified mode on/off, combination matrix. |
| `apps/webapp/src/components/shared/RoleGuard.tsx` | `<RoleGuard roles={[...]}>` wrapper. Renders children for allowed roles, "access denied" card with Dashboard link for disallowed roles. |
| `apps/webapp/src/components/shared/RoleGuard.test.tsx` | Unit tests: renders children for allowed role, renders access-denied for disallowed, handles SYSTEM role. |
| `apps/webapp/src/components/layout/MobileTabBar.test.tsx` | Verify tab filtering matches sidebar filtering for each role. |

**Files to modify:**

| File | Change |
|------|--------|
| `apps/webapp/src/components/layout/Sidebar.tsx` | Add `roles?: Role[]` to `NavItem` interface. Annotate each item in `navGroups` with its allowed roles per the role-to-page mapping table. |
| `apps/webapp/src/components/layout/useFilteredNavGroups.ts` | Replace inline filtering logic with `useNavVisibility` hook. Add `simplifiedMode` check. Keep `isActive` and `allHrefs` unchanged. |
| `apps/webapp/src/components/layout/useFilteredNavGroups.test.ts` | Update existing tests to cover role-based filtering. Add AGENT/REGULATOR/simplified test cases. |
| `apps/webapp/src/components/layout/MobileTabBar.tsx` | Consume `useNavVisibility` for sub-menu filtering instead of independent logic. |
| `apps/webapp/src/contexts/AuthContext.tsx` | Add `simplifiedMode: boolean` and `toggleSimplifiedMode()` to context value. Persist in `localStorage` keyed by `cc_simplified_<userId>`. |
| `apps/webapp/src/pages/settings/SettingsPage.tsx` | Add "Simplified Navigation" toggle card (visible to OWNER, ADMIN, MEMBER). |
| `apps/webapp/src/App.tsx` | Wrap restricted routes with `<RoleGuard>` (billing, settings, team, regulator/tokens, monitor, allocations, payto, trust, clients). |

**Tests to write:**

| Test file | Cases |
|-----------|-------|
| `apps/webapp/src/components/layout/useNavVisibility.test.ts` | OWNER sees all 50 pages. AGENT sees 8. REGULATOR_READONLY sees ~10 read-only. MEMBER sees no allocations/reconciliation. Simplified mode limits to 9 pages. Toggle simplified on/off persists. |
| `apps/webapp/src/components/shared/RoleGuard.test.tsx` | Allowed role renders children. Disallowed role renders access-denied card. Multiple roles in array. |
| `apps/webapp/src/components/layout/MobileTabBar.test.tsx` | AGENT tab count. REGULATOR tab count. Sub-menu items match sidebar items for same role. |

**Definition of done:**
- AGENT users see <= 8 sidebar items
- REGULATOR_READONLY users see <= 10 sidebar items
- Simplified mode toggle reduces to <= 9 items
- Direct URL to `/billing` as MEMBER shows access-denied card (not blank page)
- OWNER/ADMIN still see all 50 pages
- All 2,853+ existing tests pass
- New tests: ~15-20 test cases

**Dependencies:** None. Can start immediately.

---

### Sprint UX-2: Unified BAS Workflow (Phase 2)

**Goal:** Enable full quarterly BAS cycle (ingest through evidence) without leaving the workflow page, reducing 6 parallel API calls to 1.

**Files to create:**

| File | Purpose |
|------|---------|
| `apps/webapp/src/components/workflow/WorkflowStepPanel.tsx` | Expandable panel with ARIA expand/collapse, animation, `expanded`/`onToggle`/`children` props. |
| `apps/webapp/src/components/workflow/InlineLedgerSummary.tsx` | Condensed ledger: entry count, total debits/credits, allocation gap indicator, link to full ledger. Reuses `useLedgerEntries`. |
| `apps/webapp/src/components/workflow/InlineLedgerSummary.test.tsx` | Renders entry count and allocation gap. Shows link to full ledger. |
| `apps/webapp/src/components/workflow/InlineReconciliationStatus.tsx` | BALANCED/UNBALANCED badge, top 3 variances, link to full reconciliation page. Reuses `useReconciliation`. |
| `apps/webapp/src/components/workflow/InlineBasReview.tsx` | Read-only BAS field grid (2-column) with adjustment inputs for G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C. Reuses `useBasReturns` and BAS adjustment mutation. |
| `apps/webapp/src/components/workflow/InlineBasReview.test.tsx` | Renders all 14 adjustable fields. Handles input change. Calls adjustment API on submit. |
| `apps/webapp/src/components/workflow/InlineEvidenceTrigger.tsx` | "Generate Evidence Pack" button with progress indicator. Reuses `useEvidence` hook. |
| `apps/api-gateway/src/services/basWorkflowService.ts` | Aggregates: integrations status, period info, allocation gaps, reconciliation status, BAS fields, obligations, and computes `readiness` enum. |
| `apps/api-gateway/src/services/basWorkflowService.test.ts` | Test each readiness state: NOT_STARTED, IN_PROGRESS, READY, COMPLETE. Edge cases: no integrations, synced but unreconciled, already lodged. |

**Files to modify:**

| File | Change |
|------|--------|
| `apps/webapp/src/pages/workflow/BasWorkflowPage.tsx` | Replace step cards with `WorkflowStepPanel`. When step is "current", show inline panel: step 2 = `InlineLedgerSummary`, step 3 = `InlineReconciliationStatus`, step 4 = `InlineBasReview`, step 5 = `InlineEvidenceTrigger`. Replace 6 parallel React Query hooks with single `useBasWorkflowStatus` hook. |
| `apps/webapp/src/pages/workflow/BasWorkflowPage.test.tsx` | Add tests: panels expand/collapse, BAS review shows fields, evidence trigger calls API. |
| `apps/webapp/src/components/shared/Skeleton.tsx` | Add `WorkflowStepSkeleton` export. |
| `apps/api-gateway/src/routes/bas.ts` | Register `GET /v1/bas/workflow-status`. Wire to `basWorkflowService.getWorkflowStatus()`. |
| `apps/api-gateway/src/routes/bas.ts` (test) | The route file already has a co-located test. Add integration test for workflow-status endpoint. |
| `apps/webapp/src/api/hooks/useBas.ts` | Add `useBasWorkflowStatus()` hook calling `GET /v1/bas/workflow-status`. |
| `apps/webapp/src/api/client.ts` | Add `getBasWorkflowStatus()` method. |
| `apps/webapp/src/api/demoClient.ts` | Add `getBasWorkflowStatus()` mock returning demo data. |

**Tests to write:**

| Test file | Cases |
|-----------|-------|
| `apps/api-gateway/src/services/basWorkflowService.test.ts` | 4 readiness states, aggregation from 6 services, error handling when sub-service fails. |
| `apps/webapp/src/components/workflow/InlineLedgerSummary.test.tsx` | Renders count, shows gap warning, links to full page. |
| `apps/webapp/src/components/workflow/InlineBasReview.test.tsx` | All 14 adjustable fields rendered, adjustment submit, read-only for non-DRAFT BAS. |
| `apps/webapp/src/pages/workflow/BasWorkflowPage.test.tsx` (update) | Panel expand/collapse, single API call verification. |

**Definition of done:**
- Full BAS cycle completable from workflow page (no page-hopping)
- Network tab shows 1 API call for workflow status, not 6
- Inline BAS review shows all 14 adjustable fields
- Evidence pack can be triggered from step 5
- `deriveStepStatuses` pure function tests unchanged and passing
- All existing tests pass
- New tests: ~20-25 test cases

**Dependencies:** Sprint UX-1 recommended (AGENT sees workflow prominently) but not blocking.

---

### Sprint UX-3: Onboarding and Guided Experiences (Phase 3)

**Goal:** Deliver first-run tour for production users, contextual tooltips on all BAS fields, re-engagement banner for returning users, and prototype-to-production transition wizard.

**Files to create:**

| File | Purpose |
|------|---------|
| `apps/webapp/src/components/shared/ContextualTooltip.tsx` | Lightweight `?` icon tooltip. Hover/focus shows explanation. Uses `aria-describedby`. |
| `apps/webapp/src/components/shared/ContextualTooltip.test.tsx` | Renders tooltip on hover, verifies ARIA attributes. |
| `apps/webapp/src/lib/tooltipContent.ts` | Map of `fieldId -> { title, description, learnMore? }`. Covers BAS fields (G1-G20, W1-W5), obligation types, alert severities, tax types. |
| `apps/webapp/src/components/shared/ReEngagementBanner.tsx` | Top-of-dashboard banner when `daysSinceLastLogin > 60`. Shows new alerts, upcoming obligations, pending BAS. Dismissible. |
| `apps/webapp/src/components/shared/ReEngagementBanner.test.tsx` | Shows when > 60 days, hidden when < 60, dismiss works, reappears after next 60-day gap. |
| `apps/webapp/src/components/shared/ProductionTransitionWizard.tsx` | 4-step modal: verify ABN, confirm integrations, review period data, confirm switch. Green/red status per step. |
| `apps/webapp/src/components/shared/ProductionTransitionWizard.test.tsx` | Each step validates, final step triggers mode toggle, cancel aborts. |
| `apps/api-gateway/src/services/userPreferenceService.ts` | CRUD for per-user preferences (`tourCompleted`, `lastLoginAt`, `reEngagementDismissedAt`). Re-engagement aggregation query. |
| `apps/api-gateway/src/services/userPreferenceService.test.ts` | CRUD operations, re-engagement data only when > 60 days. |

**Files to modify:**

| File | Change |
|------|--------|
| `apps/webapp/src/components/tour/TourProvider.tsx` | Remove demo-mode gate. Run tour for any user on first visit (tracked via `localStorage` `cc_tour_completed_<userId>`). |
| `apps/webapp/src/components/tour/tourSteps.ts` | Add production tour steps: sidebar nav, context bar, workflow page, BAS prep, help panel. Keep demo steps as separate set. |
| `apps/webapp/src/pages/workflow/BasWorkflowPage.tsx` | Add `ContextualTooltip` next to each step title. |
| `apps/webapp/src/pages/bas/BasPage.tsx` | Add `ContextualTooltip` next to each BAS field label. |
| `apps/webapp/src/pages/settings/SettingsPage.tsx` | Replace immediate prototype toggle with `ProductionTransitionWizard` modal. |
| `apps/webapp/src/pages/dashboard/Dashboard.tsx` | Mount `ReEngagementBanner` at top, fed by re-engagement API data. |
| `apps/api-gateway/src/services/authService.ts` | On login success, update `lastLoginAt` in user preferences. |
| `apps/api-gateway/src/routes/auth.ts` | No route changes needed (login handler already in place; service-level change only). |
| `apps/api-gateway/src/routes/auth.test.ts` | Add test: verify `lastLoginAt` updated on login. |
| `apps/webapp/src/api/hooks/index.ts` | Export new `useUserPreferences` and `useReEngagement` hooks. |
| `apps/webapp/src/api/client.ts` | Add `getUserPreferences()`, `updateUserPreferences()`, `getReEngagement()` methods. |
| `apps/webapp/src/api/demoClient.ts` | Add matching demo stubs. |

**New API endpoints:**

| Endpoint | Method | Route file |
|----------|--------|------------|
| `PATCH /v1/users/:id/preferences` | PATCH | New route in `apps/api-gateway/src/routes/auth.ts` (or new `userPreferences.ts`) |
| `GET /v1/users/me/re-engagement` | GET | Same route file |

**Tests to write:**

| Test file | Cases |
|-----------|-------|
| `apps/webapp/src/components/shared/ContextualTooltip.test.tsx` | Renders on hover, ARIA, keyboard focus triggers tooltip. |
| `apps/webapp/src/components/shared/ReEngagementBanner.test.tsx` | Show/hide threshold, dismiss, alert/obligation counts. |
| `apps/webapp/src/components/shared/ProductionTransitionWizard.test.tsx` | Step validation, final confirm, cancel. |
| `apps/api-gateway/src/services/userPreferenceService.test.ts` | CRUD, aggregation query, 60-day threshold. |

**Definition of done:**
- New production users see tour on first login (completes in < 2 min)
- Tour does NOT restart after completion
- Every BAS field has a contextual tooltip
- Users returning after 60+ days see re-engagement banner
- Prototype-to-production requires 4-step verification
- All existing tests pass
- New tests: ~20-25 test cases

**Dependencies:** Sprint UX-1 (tour adapts to role-specific nav).

---

### Sprint UX-4: Accessibility (WCAG 2.1 AA) (Phase 4)

**Goal:** Achieve zero axe-core critical/serious violations across all 50 pages, full keyboard navigation, and accessible PDF evidence packs.

**Files to create:**

| File | Purpose |
|------|---------|
| `apps/webapp/src/components/shared/AccessibleChart.tsx` | Wrapper for Recharts: renders visually hidden `<table>` with same data. Screen readers get table, visual users get chart. |
| `apps/webapp/src/components/shared/AccessibleChart.test.tsx` | Hidden table renders correct data, chart and table both in DOM. |
| `apps/webapp/e2e/accessibility.spec.ts` (or CI script) | Axe-core Playwright integration: scan every page, assert zero critical/serious violations. |

**Files to modify:**

| File | Change |
|------|--------|
| `apps/webapp/src/components/layout/Layout.tsx` | Add skip-to-content link before `<DemoBanner />`. Add `id="main-content"` to `<main>`. |
| `apps/webapp/src/index.css` | Add `*:focus-visible` ring styles (2px solid, 2px offset, meets 3:1 contrast). |
| `apps/webapp/src/components/ui/Button.tsx` | Add `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` to all variants. |
| `apps/webapp/src/components/ui/Card.tsx` | Ensure clickable cards have `role="link"`, `tabIndex={0}`, `onKeyDown` for Enter/Space. |
| `apps/webapp/src/pages/wizard/StartupWizard.tsx` | Link validation errors to inputs via `aria-describedby`, add `aria-invalid`. |
| `apps/webapp/src/pages/bas/BasPage.tsx` | Same: `aria-describedby` for adjustment field errors. |
| `apps/webapp/src/pages/settings/SettingsPage.tsx` | Same: `aria-describedby` for form validation. |
| `apps/webapp/src/pages/settings/MfaSetupSection.tsx` | Same: `aria-describedby` for MFA code input. |
| `apps/webapp/src/components/shared/IrreversibleActionModal.tsx` | Implement focus trap (Tab loops, Escape closes, focus first element on open). |
| `apps/webapp/src/pages/integrations/ConnectorConnectModal.tsx` | Same focus trap implementation. |
| `apps/webapp/src/pages/integrations/AccountMappingModal.tsx` | Same focus trap implementation. |
| `apps/webapp/src/components/shared/ErrorBoundary.tsx` | Add `role="alert"`, focus error heading on mount. |
| `apps/webapp/src/pages/dashboard/Dashboard.tsx` | Replace raw Recharts with `AccessibleChart` wrapper. Add `aria-label` to chart containers. |
| `apps/api-gateway/src/services/evidenceService.ts` | Add tagged PDF structure: document title, H1/H2 headings, `<TH>` table headers, `lang="en-AU"`, alt text. |
| Colour contrast (global) | Replace `text-amber-600` with `text-amber-700`, `text-red-600/80` with `text-red-700`, `text-blue-600/80` with `text-blue-700` across all files using these classes. |

**Tests to write:**

| Test | Type |
|------|------|
| Axe-core scan all 50 pages | E2E (Playwright + `@axe-core/playwright`) |
| Keyboard tab through Dashboard, Workflow, BAS, Settings | E2E (Playwright) |
| Modal focus trap on `IrreversibleActionModal` | Unit test update |
| `AccessibleChart.test.tsx` | Unit: table data matches chart data |
| PDF accessibility | Manual: Adobe Acrobat checker |
| Screen reader | Manual: NVDA/VoiceOver on key flows |

**Definition of done:**
- Axe-core: zero critical or serious violations on all 50 pages
- All interactive elements reachable via Tab/Shift+Tab
- All modals trap focus and close on Escape
- All form errors linked via `aria-describedby`
- All charts have accessible table alternatives
- Skip-to-content link present and functional
- Colour contrast: all meaningful text meets 4.5:1 (normal) / 3:1 (large)
- All existing tests pass
- New tests: ~15-20 test cases + axe-core CI integration

**Dependencies:** Sprints UX-1 through UX-3 (avoids retrofitting new components).

---

### Sprint UX-5: Mobile Optimisation (Phase 5)

**Goal:** Make BAS usable on mobile, add offline indicator, enforce 48px touch targets, and add pull-to-refresh on key data pages.

**Files to create:**

| File | Purpose |
|------|---------|
| `apps/webapp/src/components/mobile/BottomSheet.tsx` | Swipe-to-dismiss, drag handle, snap points. Replaces MobileTabBar sub-menu overlay. |
| `apps/webapp/src/components/mobile/BottomSheet.test.tsx` | Renders, swipe-to-dismiss, snap points, keyboard escape. |
| `apps/webapp/src/components/mobile/MobileBasView.tsx` | Vertical card layout: key fields (G1, G9, 1A, W4, W5, 5A, Total Payable), large touch targets, "Show All Fields" expansion, sticky Lodge/Pay buttons. |
| `apps/webapp/src/components/mobile/MobileBasView.test.tsx` | Renders key fields, Lodge calls API, "Show All Fields" expands. |
| `apps/webapp/src/components/mobile/OfflineIndicator.tsx` | Fixed top banner on `navigator.onLine === false`. Capacitor: `@capacitor/network` plugin. |
| `apps/webapp/src/components/mobile/OfflineIndicator.test.tsx` | Shows offline, hides online. |
| `apps/webapp/src/components/mobile/SyncStatus.tsx` | Navbar indicator: last sync time + manual refresh button. Mobile-only. |
| `apps/webapp/src/hooks/usePullToRefresh.ts` | Touch event hook triggering React Query `refetch`. |
| `apps/api-gateway/src/services/syncStatusService.ts` | Returns `{ lastSyncAt, pendingChanges, isOnline }`. Processes offline mutation queue. |
| `apps/api-gateway/src/services/syncStatusService.test.ts` | Status query, queue mutation processing, idempotency. |

**Files to modify:**

| File | Change |
|------|--------|
| `apps/webapp/src/index.css` | Add `.touch-target { min-height: 48px; min-width: 48px; }` under `@media (pointer: coarse)`. |
| `apps/webapp/src/components/layout/MobileTabBar.tsx` | 3-column sub-menu layout, `min-h-[56px]` items, truncated labels, haptic feedback via Capacitor `Haptics`. Replace sub-menu overlay with `BottomSheet`. |
| `apps/webapp/src/pages/bas/BasPage.tsx` | Render `MobileBasView` on mobile (`< lg` breakpoint) instead of `DesktopOnlyBanner`. |
| `apps/webapp/src/components/shared/DesktopOnlyBanner.tsx` | Keep for Ledger, Allocations, Period Detail. Remove from BAS. Add "View Anyway" dismiss link. |
| `apps/webapp/src/pages/dashboard/Dashboard.tsx` | Add `usePullToRefresh` to refresh all queries. |
| `apps/webapp/src/components/layout/Layout.tsx` | Mount `OfflineIndicator` at top of layout. |
| `apps/api-gateway/src/routes/bas.ts` (or new `sync.ts`) | Register `GET /v1/sync/status` and `POST /v1/sync/queue`. |
| `apps/webapp/src/api/client.ts` | Add `getSyncStatus()`, `submitOfflineQueue()` methods. |
| `apps/webapp/src/api/demoClient.ts` | Add matching demo stubs. |

**Tests to write:**

| Test | Type |
|------|------|
| `BottomSheet.test.tsx` | Unit: render, dismiss, snap, keyboard |
| `MobileBasView.test.tsx` | Unit: fields, lodge button, expand |
| `OfflineIndicator.test.tsx` | Unit: online/offline state |
| `syncStatusService.test.ts` | Unit: status, queue processing, idempotency |
| Touch target audit | Manual: Chrome DevTools on mobile viewport |
| Capacitor device test | Manual: physical Android device |

**Definition of done:**
- All touch targets >= 48px on mobile viewports
- BAS page usable on mobile (no "desktop only" banner)
- Offline indicator appears within 1s of connectivity loss
- Pull-to-refresh on Dashboard
- Bottom sheet feels native (smooth animation, swipe-to-dismiss)
- All existing tests pass
- New tests: ~15-20 test cases

**Dependencies:** Sprint UX-2 (mobile BAS leverages inline workflow patterns), Sprint UX-4 (mobile components accessible from the start).

---

### Sprint UX-6: Performance and Polish (Phase 6)

**Goal:** Reduce bundle size by 40%+ via lazy loading, add consistent skeletons, user-friendly error handling, and nav prefetching.

**Files to create:**

| File | Purpose |
|------|---------|
| `apps/webapp/src/components/shared/PageSkeleton.tsx` | Generic page skeleton: header + card skeleton. Default `Suspense` fallback. |
| `apps/webapp/src/components/shared/ApiErrorBoundary.tsx` | Intercepts React Query errors. Shows contextual messages: network error, 401, 403, 500. "Try Again" and "Go to Dashboard" actions. |
| `apps/webapp/src/components/shared/ApiErrorBoundary.test.tsx` | Each error type, correct message, action buttons. |
| `apps/webapp/src/hooks/usePrefetch.ts` | Prefetch page data on nav item hover via `queryClient.prefetchQuery()`. |
| `apps/webapp/src/hooks/usePrefetch.test.ts` | Called on hover, correct query key. |
| `apps/api-gateway/src/services/healthDetailedService.ts` | Returns `{ api, database, cache, latency }` for frontend diagnostics. |
| `apps/api-gateway/src/services/healthDetailedService.test.ts` | Healthy/degraded/down states, < 200ms response. |

**Files to modify:**

| File | Change |
|------|--------|
| `apps/webapp/src/App.tsx` | Convert all 30 page imports to `React.lazy()`. Wrap each Route in `<Suspense fallback={<PageSkeleton />}>`. Group primary chunk (Dashboard, Workflow, BAS, Alerts) and lazy chunks for everything else. Wrap `<Outlet />` area in Layout with `<ApiErrorBoundary>`. Update `QueryClient` defaults: `staleTime: 30_000`, `gcTime: 300_000`, `retry: 1`, `refetchOnWindowFocus: true`. |
| `apps/webapp/src/components/layout/Sidebar.tsx` | Add `onMouseEnter` to nav links calling `usePrefetch` for target page's primary query. |
| `apps/webapp/src/components/layout/MobileTabBar.tsx` | Add prefetch on long-press for sub-menu items. |
| `apps/webapp/src/components/shared/ErrorBoundary.tsx` | Add `role="alert"`, focus error heading on mount. Add `componentDidCatch` console reporting. |
| `apps/webapp/src/components/layout/Layout.tsx` | Wrap main `<Outlet />` in `<ApiErrorBoundary>`. |
| 11 page files with ad-hoc loading states | Replace "Loading..." text with appropriate skeleton components. Files: `PeriodsPage.tsx`, `LedgerPage.tsx`, `AccountsPage.tsx`, `AlertsPage.tsx`, `ObligationsPage.tsx`, `EvidencePage.tsx`, `AuditPage.tsx`, `LearnPage.tsx`, `ReconciliationPage.tsx`, `AllocationsPage.tsx`, `IncidentsPage.tsx`. |
| `apps/api-gateway/src/routes/bas.ts` (or `health.ts`) | Register `GET /v1/health/detailed`. |

**Tests to write:**

| Test | Type |
|------|------|
| Bundle size CI check | CI: primary chunk < 300KB gzip, total < 800KB gzip |
| Lazy loading E2E | Playwright: navigate to `/legal`, verify BAS code not loaded |
| `ApiErrorBoundary.test.tsx` | Unit: network, 401, 403, 500 error types |
| `usePrefetch.test.ts` | Unit: hover triggers prefetch, correct query key |
| `healthDetailedService.test.ts` | Unit: healthy/degraded/down |
| Lighthouse CI | Dashboard, Workflow, BAS: Performance > 90, Accessibility > 95 |
| Skeleton audit | Manual: screenshot every page in loading state, verify no layout shift |

**Definition of done:**
- Initial bundle size reduced >= 40% (measured before/after)
- Dashboard time-to-interactive < 1.5s on simulated 4G (Lighthouse)
- Every page shows layout-matching skeleton during load (CLS < 0.1)
- API errors show friendly messages with recovery actions
- `/v1/health/detailed` returns within 200ms
- Nav hover triggers prefetch
- Lighthouse: Performance > 90, Accessibility > 95
- All existing tests pass
- New tests: ~15-20 test cases

**Dependencies:** Sprints UX-1 through UX-5 (this is final polish).

---

## Critical Path

```
Sequential (blocking):
  UX-1 (nav/roles) --> UX-3 (onboarding, needs role-aware tour)
  UX-1 + UX-3     --> UX-4 (accessibility, avoids retrofitting new components)
  UX-2 (workflow)  --> UX-5 (mobile, leverages inline workflow)
  UX-4 + UX-5     --> UX-6 (final polish, needs all components to exist)

Parallel (non-blocking):
  UX-1 --> UX-2 (can run concurrently with UX-1; soft dependency only)
  UX-2 || UX-3    (fully independent after UX-1)
  UX-4 || UX-5    (can overlap if Phase 5 components follow a11y patterns)
```

**Shortest path to completion:**

```
Week 1-2:  UX-1 (role-based nav)
Week 2-4:  UX-2 (BAS workflow) + UX-3 start (onboarding)
Week 4-6:  UX-3 finish + UX-4 start (accessibility)
Week 6-8:  UX-4 finish + UX-5 (mobile)
Week 8-10: UX-6 (performance/polish)
```

Total: ~10 weeks at solo dev pace (assumes 4-5 productive coding days/week).

**Absolute sequence constraints:**
1. `useNavVisibility` hook (UX-1) must exist before tour steps reference nav items (UX-3)
2. `basWorkflowService` endpoint (UX-2) must exist before `MobileBasView` (UX-5) consumes it
3. All new components from UX-1 through UX-5 must exist before axe-core full-scan (UX-4 or UX-6)
4. Lazy loading in `App.tsx` (UX-6) is the last change to that file -- `RoleGuard` wrapping (UX-1) must happen first

---

## Risk Items

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| `useNavVisibility` hook breaks existing sidebar for OWNER/ADMIN | P0 -- regression for primary persona | Low | Write OWNER/ADMIN regression tests first. Run full test suite before merging. |
| BAS workflow aggregation endpoint is slow (6 service calls) | Workflow page loads slower than current parallel calls | Medium | Add `Promise.allSettled` in `basWorkflowService` to parallelize sub-queries. Set 3s timeout. Return partial data on timeout. |
| axe-core scan surfaces > 100 violations | Sprint UX-4 scope balloons | Medium | Run axe-core scan before starting UX-4 to size the work. Triage by severity. Fix critical/serious only; minor can be tech debt. |
| Colour contrast fixes cause unintended visual changes | UI looks different without design review | Medium | Make colour changes in a single commit. Screenshot before/after for each affected page. |
| Focus trap in modals conflicts with Recharts tooltips | Chart tooltips unreachable via keyboard | Low | Test chart tooltip keyboard interaction separately. Use `inert` attribute on background when modal is open (modern browser support). |
| `React.lazy()` breaks existing test suite | Tests import pages synchronously | High | Mock `React.lazy` in test setup, or keep synchronous imports in test environment. Vitest handles this natively with `vi.mock`. |
| Offline mutation queue (`/v1/sync/queue`) can cause data conflicts | Stale offline writes overwrite newer server state | Medium | Use idempotency keys (already have `idempotencyService`). Last-write-wins with conflict response for caller to resolve. |
| Tagged PDF generation increases evidence pack build time | Evidence generation becomes slow | Low | Profile before/after. If > 2x slower, make tagged PDF opt-in via org setting. |
| Tooltip content map (`tooltipContent.ts`) grows unwieldy | 100+ entries hard to maintain | Low | Organize by page/domain. Consider extracting to JSON and loading lazily. |
| Mobile `BottomSheet` animation jank on low-end Android | Poor UX on target devices | Medium | Use CSS transforms (GPU-accelerated), not layout properties. Test on low-end device early. Set `will-change: transform`. |

---

## Pre-Implementation Checklist

Run these before starting Sprint UX-1:

- [ ] **Full test suite passes**: `pnpm test` across all workspaces -- confirm 2,853+ tests, 0 failures
- [ ] **Build succeeds**: `pnpm build` in `apps/webapp` and `apps/api-gateway` with zero errors
- [ ] **Git state clean**: no uncommitted changes, `main` branch up to date
- [ ] **Baseline bundle size**: run `pnpm build` in webapp, record output chunk sizes (for UX-6 before/after comparison)
- [ ] **Component inventory verified**: confirm these files exist and are importable:
  - `apps/webapp/src/components/layout/Sidebar.tsx` (has `NavItem`, `NavGroup`, `navGroups` exports)
  - `apps/webapp/src/components/layout/useFilteredNavGroups.ts` (has `useFilteredNavGroups` export)
  - `apps/webapp/src/components/layout/MobileTabBar.tsx`
  - `apps/webapp/src/components/tour/TourProvider.tsx`
  - `apps/webapp/src/components/tour/tourSteps.ts`
  - `apps/webapp/src/components/shared/ErrorBoundary.tsx`
  - `apps/webapp/src/components/shared/Skeleton.tsx`
  - `apps/webapp/src/components/shared/DesktopOnlyBanner.tsx`
  - `apps/webapp/src/contexts/AuthContext.tsx` (has `Role` type export)
  - `apps/webapp/src/pages/workflow/BasWorkflowPage.tsx` (has `deriveStepStatuses`)
  - `apps/api-gateway/src/services/evidenceService.ts`
- [ ] **Role type confirmed**: `AuthContext.tsx` exports `Role = 'OWNER' | 'ADMIN' | 'MEMBER' | 'AGENT' | 'REGULATOR_READONLY' | 'SYSTEM'`
- [ ] **axe-core baseline**: install `@axe-core/playwright`, run once on Dashboard to see current violation count (sizes UX-4 work)
- [ ] **Lighthouse baseline**: run Lighthouse on Dashboard, record Performance/Accessibility/Best Practices scores
- [ ] **Mobile viewport check**: open webapp at 375px width, note which pages are already usable vs showing `DesktopOnlyBanner`

---

## Post-Implementation Verification

### After Sprint UX-1

- [ ] Log in as AGENT: sidebar shows <= 8 items (Dashboard, Workflow, Alerts, Obligations, BAS, Evidence, Audit Log, Clients)
- [ ] Log in as REGULATOR_READONLY: sidebar shows <= 10 read-only items
- [ ] Enable simplified mode: sidebar shows <= 9 items
- [ ] Navigate directly to `/billing` as MEMBER: see "access denied" card
- [ ] Navigate directly to `/settings` as ADMIN: see "access denied" card
- [ ] Log in as OWNER: all 50 pages accessible, no regressions
- [ ] `pnpm test` passes across all workspaces

### After Sprint UX-2

- [ ] Open workflow page: single `GET /v1/bas/workflow-status` call in network tab (not 6 separate calls)
- [ ] Click step 2 (Review): inline ledger summary expands with entry count and allocation gap
- [ ] Click step 4 (Prepare): inline BAS review shows all 14 adjustable fields
- [ ] Adjust G2 value: adjustment saved without navigating away
- [ ] Click step 5 (Lodge): "Generate Evidence Pack" button present and functional
- [ ] `pnpm test` passes across all workspaces

### After Sprint UX-3

- [ ] Create new user (not demo): interactive tour starts on first dashboard visit
- [ ] Complete tour: does not restart on next visit
- [ ] Open BAS page: every field label has a `?` tooltip with relevant explanation
- [ ] Simulate 60+ days since last login (adjust `lastLoginAt`): re-engagement banner shows with alert/obligation counts
- [ ] Dismiss re-engagement banner: stays dismissed until next 60-day gap
- [ ] Settings > toggle to Production: `ProductionTransitionWizard` modal appears (4 steps)
- [ ] `pnpm test` passes across all workspaces

### After Sprint UX-4

- [ ] Run axe-core scan on all 50 pages: zero critical/serious violations
- [ ] Tab through Dashboard: all interactive elements reachable, focus ring visible
- [ ] Open `IrreversibleActionModal`: focus trapped, Escape closes, focus returns to trigger element
- [ ] Skip-to-content link: Tab on page load, press Enter, focus jumps to `#main-content`
- [ ] Dashboard charts: enable screen reader, verify hidden table data is announced
- [ ] Generate evidence pack PDF: open in Adobe Acrobat accessibility checker, zero critical issues
- [ ] `pnpm test` passes across all workspaces

### After Sprint UX-5

- [ ] Open webapp at 375px: all buttons/links >= 48px tall
- [ ] Open BAS page on mobile: `MobileBasView` renders (no "desktop only" banner)
- [ ] BAS Lodge button: sticky at bottom, easily tappable
- [ ] Toggle airplane mode: offline indicator appears within 1s
- [ ] Dashboard on mobile: pull down to refresh, all queries refetch
- [ ] MobileTabBar sub-menu: opens as bottom sheet, swipe-down dismisses
- [ ] `pnpm test` passes across all workspaces

### After Sprint UX-6

- [ ] Compare `pnpm build` output to baseline: primary chunk < 300KB gzip, total < 800KB gzip, >= 40% reduction
- [ ] Navigate to `/legal`: check network tab, BAS page code not loaded
- [ ] Simulate network error: `ApiErrorBoundary` shows "check your connection" with "Try Again" button
- [ ] Simulate 401: shows "session expired" with login redirect
- [ ] Hover over sidebar "BAS" link: network tab shows prefetch request for BAS data
- [ ] Every page shows skeleton during load (throttle network to verify, no layout shift)
- [ ] `GET /v1/health/detailed` returns `{ api: 'ok', database: 'ok', ... }` within 200ms
- [ ] Lighthouse on Dashboard: Performance > 90, Accessibility > 95, Best Practices > 90
- [ ] `pnpm test` passes across all workspaces
- [ ] Full regression: OWNER login, complete BAS cycle, generate evidence, review audit log

---

## Commit Strategy

Each sprint produces 2-4 commits following conventional commit format:

| Sprint | Commits |
|--------|---------|
| UX-1 | `feat(webapp): add useNavVisibility hook and RoleGuard component`, `feat(webapp): integrate role-based nav filtering into Sidebar and MobileTabBar`, `feat(webapp): add simplified mode toggle to Settings` |
| UX-2 | `feat(api): add /v1/bas/workflow-status aggregation endpoint`, `feat(webapp): add inline workflow step panels (ledger, reconciliation, BAS review, evidence)` |
| UX-3 | `feat(api): add user preferences and re-engagement endpoints`, `feat(webapp): enable production tour and contextual tooltips`, `feat(webapp): add re-engagement banner and production transition wizard` |
| UX-4 | `fix(webapp): add skip-to-content, focus management, and ARIA fixes`, `feat(webapp): add AccessibleChart wrapper for screen readers`, `fix(webapp): colour contrast fixes for WCAG AA`, `feat(api): add tagged PDF structure to evidence packs` |
| UX-5 | `feat(api): add sync status and offline queue endpoints`, `feat(webapp): add BottomSheet, MobileBasView, OfflineIndicator`, `feat(webapp): add pull-to-refresh and touch target enforcement` |
| UX-6 | `perf(webapp): lazy load all pages, reduce bundle size`, `feat(webapp): add ApiErrorBoundary and consistent skeletons`, `feat(webapp): add nav prefetching on hover`, `feat(api): add /v1/health/detailed endpoint` |

Tag after each sprint: `v1.35.0` (UX-1), `v1.36.0` (UX-2), `v1.37.0` (UX-3), `v1.38.0` (UX-4), `v1.39.0` (UX-5), `v1.40.0` (UX-6).

---

## New File Summary (All Sprints)

Total new files: **31** (19 webapp components/hooks, 5 webapp tests, 4 API services, 3 API tests)

| Sprint | New Files | Modified Files | New Test Cases (approx) |
|--------|-----------|----------------|------------------------|
| UX-1 | 5 | 7 | 15-20 |
| UX-2 | 9 | 8 | 20-25 |
| UX-3 | 9 | 12 | 20-25 |
| UX-4 | 3 | 14+ | 15-20 |
| UX-5 | 10 | 8 | 15-20 |
| UX-6 | 7 | 14+ | 15-20 |
| **Total** | **43** | **~63** | **100-130** |
