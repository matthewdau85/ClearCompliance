# UX Phased Delivery Plan

**Version:** 1.4
**Date:** 2026-02-25
**Status:** COMPLETE (6 of 6 phases complete)
**Platform Version:** 1.42.0

---

## Executive Summary

ClearCompliance has reached engineering completeness: 50 webapp pages, 158 HTTP endpoints across 38 route files, 59 backend services, 45 Prisma models, and 2,853 tests passing with zero failures. The platform is functionally comprehensive. The challenge is now one of usability, not capability.

UX audits (Parts 1-3) and persona assessments have surfaced a consistent set of issues:

1. **Feature sprawl**: 50 pages is overwhelming for every persona. A BAS agent needs 5 pages. An SME owner may use 8. Only an OWNER/ADMIN needs the full surface area.
2. **Fragmented workflows**: The quarterly BAS cycle (ingest, review, reconcile, prepare, lodge, evidence) spans multiple pages with no unified progression indicator.
3. **Onboarding gaps**: The startup wizard handles initial setup, but there is no contextual guidance after day one, no re-engagement for quarterly users, and no structured demo-to-production transition.
4. **Accessibility debt**: WCAG 2.1 AA compliance has not been audited. Keyboard navigation, screen reader compatibility, colour contrast for critical indicators, and accessible PDFs are all untested.
5. **Mobile optimisation**: The Capacitor app has responsive layout but lacks touch-target verification, offline indicators, and mobile-optimised BAS views.
6. **Performance**: No lazy loading for rarely-used pages, skeleton states are inconsistent, and error boundaries do not provide recovery guidance.

### Design Principles

All six phases adhere to these principles:

- **Progressive disclosure**: Show less by default, reveal on demand. Never show a BAS agent the ledger allocations page unless they ask for it.
- **Role-appropriate surfaces**: The sidebar, mobile tab bar, and route guards should all reflect what the current user actually needs.
- **Zero-redundancy backend changes**: The API already enforces RBAC on every endpoint. UX changes should leverage existing enforcement, not duplicate it. New endpoints are only added where aggregation reduces round-trips.
- **Accessible by default**: Every new component must meet WCAG 2.1 AA. Retrofitting accessibility is Phase 4, but new work in Phases 1-3 must not create additional debt.
- **Mobile-native behaviour**: Touch targets, bottom sheets, and offline indicators are not afterthoughts; they are part of the design specification.

---

## Phase 1: Role-Based Navigation and Progressive Disclosure — COMPLETE

> **Status:** COMPLETE — committed 25 Feb 2026 (`62860a1`)
> **Implemented:** Role-based `NavItem.roles` filtering, `useNavVisibility` hook, `RoleGuard` component, simplified mode toggle in Settings, route-level guards in `App.tsx`.

### Goal

Reduce the visible surface area from 50 pages to the appropriate subset for each user role, without removing any functionality for power users. An AGENT should see 5-8 items in the sidebar. An SME OWNER in "simple mode" should see approximately 10. The full navigation remains available to OWNER and ADMIN roles.

### Current State

The sidebar (`apps/webapp/src/components/layout/Sidebar.tsx`) already has:
- `advanced` flag on `NavGroup` and `NavItem` (hidden until wizard is completed)
- `ownerOnly` flag on `NavItem` (hidden for non-OWNER roles)
- Filtering logic in `useFilteredNavGroups.ts` based on `wizardDone`, `learnEnabled`, and `user.role`

The mobile tab bar (`MobileTabBar.tsx`) independently re-implements similar filtering for its 5-tab structure.

What is missing:
- No role-based page grouping beyond OWNER-only items
- No "simplified mode" toggle for SME users
- No AGENT-specific view that limits to Dashboard, Workflow, BAS, Evidence, and Client management
- No REGULATOR_READONLY view limited to read-only compliance data
- Route-level guards that redirect users away from pages they cannot use

### Frontend Changes

| File | Change |
|------|--------|
| `components/layout/Sidebar.tsx` | Add `roles?: Role[]` to `NavItem` interface. Each item declares which roles can see it. Default: all roles. |
| `components/layout/useFilteredNavGroups.ts` | Extend filtering logic: filter items by `roles` array against `user.role`. Add `simplifiedMode` check from org settings or localStorage. In simplified mode, hide all `advanced` groups and items regardless of wizard completion. |
| `components/layout/MobileTabBar.tsx` | Mirror the same role-based filtering. Extract shared filtering logic into a `useNavVisibility` hook to deduplicate with `useFilteredNavGroups`. |
| `components/layout/Layout.tsx` | No structural changes. Sidebar and MobileTabBar already consume the hook. |
| `contexts/AuthContext.tsx` | Add `simplifiedMode: boolean` and `toggleSimplifiedMode()` to the auth context. Persist in `localStorage` keyed by user ID. |
| `pages/settings/SettingsPage.tsx` | Add a "Simplified Navigation" toggle card (visible to OWNER, ADMIN, MEMBER). When enabled, sidebar collapses to "Do Now" and "Setup" groups only. |
| New: `components/layout/useNavVisibility.ts` | Shared hook consuming `useAuth`, `useOrgSettings`, and `localStorage` to produce a single `isVisible(navItem): boolean` function used by both Sidebar and MobileTabBar. |
| New: `components/shared/RoleGuard.tsx` | Wrapper component: `<RoleGuard roles={['OWNER', 'ADMIN']}>{children}</RoleGuard>`. Renders children only if user has one of the specified roles. Otherwise renders a "You don't have access to this page" card with a link to Dashboard. |
| `App.tsx` | Wrap route elements with `RoleGuard` where appropriate. Example: `<Route path="billing" element={<RoleGuard roles={['OWNER']}><BillingPage /></RoleGuard>} />`. This is a safety net; the sidebar already hides the link, but direct URL navigation should also be guarded. |

#### Role-to-Page Mapping

| Page | OWNER | ADMIN | MEMBER | AGENT | REGULATOR_READONLY |
|------|-------|-------|--------|-------|--------------------|
| Dashboard | Yes | Yes | Yes | Yes | Yes |
| Workflow | Yes | Yes | Yes | Yes | No |
| Alerts | Yes | Yes | Yes | Yes | Yes |
| Obligations | Yes | Yes | Yes | Yes | Yes |
| Periods | Yes | Yes | Yes | Yes (read) | Yes (read) |
| BAS | Yes | Yes | Yes | Yes | Yes (read) |
| Ledger | Yes | Yes | Yes | Yes | Yes (read) |
| Accounts | Yes | Yes | Yes | Yes | No |
| Allocations | Yes | Yes | No | No | No |
| Reconciliation | Yes | Yes | No | Yes | No |
| Tax Calc | Yes | Yes | Yes | Yes | No |
| Evidence | Yes | Yes | Yes | Yes | Yes |
| Audit Log | Yes | Yes | No | Yes | Yes |
| AI Insights | Yes | Yes | Yes | Yes | No |
| Learn | Yes | Yes | Yes | No | No |
| Incidents | Yes | Yes | No | Yes | Yes |
| Integrations | Yes | Yes | No | No | No |
| Settings | Yes | No | No | No | No |
| Team | Yes | Yes | No | No | No |
| Billing | Yes | No | No | No | No |
| PayTo | Yes | Yes | No | No | No |
| Trust Accounts | Yes | Yes | No | No | No |
| Regulator | Yes | Yes | No | No | Yes |
| Reg. Tokens | Yes | No | No | No | No |
| ATO Monitor | Yes | No | No | No | No |
| Profile | Yes | Yes | Yes | Yes | Yes |
| Help | Yes | Yes | Yes | Yes | Yes |
| Legal | Yes | Yes | Yes | Yes | Yes |
| Clients | No | No | No | Yes | No |

#### Simplified Mode Page Set (for SME owners/members)

When simplified mode is active, only these pages are shown regardless of role:
- Dashboard, Workflow, Alerts, BAS, Evidence, Integrations, Settings, Help, Profile

### Backend Changes

None required. RBAC is already enforced on every API endpoint. The role-to-page mapping is purely a frontend concern. If a MEMBER somehow navigates to `/billing`, the API will return 403 on any billing endpoint.

One optional addition for future analytics:

| Endpoint | Purpose |
|----------|---------|
| `PATCH /v1/org-settings` (existing) | Already supports arbitrary org settings fields. Add `simplifiedMode` as a persisted org-level preference (not just localStorage) so it can sync across devices. |

### Tests Required

| Test | File | Description |
|------|------|-------------|
| `useNavVisibility.test.ts` | `components/layout/` | Unit test: given role=AGENT, verify only expected pages are visible. Test all 6 roles. Test simplified mode on/off. |
| `RoleGuard.test.tsx` | `components/shared/` | Unit test: renders children for allowed role, renders access-denied for disallowed role. |
| `Sidebar.test.tsx` (update) | `components/layout/` | Verify AGENT sees exactly 5-8 items. Verify REGULATOR sees read-only items. |
| `MobileTabBar.test.tsx` (new) | `components/layout/` | Verify tab filtering matches sidebar filtering for each role. |
| `App.test.tsx` (update) | `src/` | E2E-style test: navigate to `/billing` as MEMBER, verify redirect/access-denied. |

### Success Criteria

- AGENT users see no more than 8 sidebar items (Dashboard, Workflow, Alerts, BAS, Evidence, Audit Log, Clients, Help)
- REGULATOR_READONLY users see no more than 10 sidebar items (all read-only compliance pages)
- Simplified mode toggle reduces visible pages to 9 or fewer
- Direct URL navigation to a restricted page shows a clear "access denied" message, not a blank page or 403 error
- No regressions in OWNER/ADMIN navigation (all 50 pages still accessible)
- Existing 2,853 tests continue to pass

### Dependencies

None. This phase can begin immediately.

### Estimated Effort

3-5 days frontend development, 1 day testing.

---

## Phase 2: Unified BAS Workflow — COMPLETE

> **Status:** COMPLETE — committed 25 Feb 2026 (`b94aeea`)
> **Implemented:** `BasWorkflowService` with aggregated `GET /v1/bas/workflow-status` endpoint (replaces 6 API calls), expandable `WorkflowStepPanel` with inline panels for ledger summary, reconciliation status, BAS review with 14 adjustable fields, and evidence pack generation. `WorkflowStepSkeleton` loading state. `DemoApiClient` coverage.

### Goal

Transform the existing multi-page BAS journey into a cohesive single-page workflow with persistent progress tracking, real-time status updates, and a one-click "BAS Ready" health check. The existing `BasWorkflowPage` (862 lines) already implements a 5-step stepper; this phase enhances it with inline operations and reduces page-hopping.

### Current State

The `BasWorkflowPage` (`pages/workflow/BasWorkflowPage.tsx`) already implements:
- 5-step stepper: Connect & Ingest, Review & Allocate, Reconcile, Prepare BAS, Lodge & Pay
- `deriveStepStatuses()` pure function for status derivation
- Period selector dropdown with BAS status labels
- Auto-prepare BAS when ledger data exists
- Inline "Pull Data" and "Prepare BAS" actions
- Progress bar with deadline awareness (overdue/GIC warnings)

What is missing:
- Steps 2-3 (Review, Reconcile) still link out to separate pages (`/ledger`, `/allocations`, `/reconciliation`)
- No inline BAS field review (step 4 links to `/bas`)
- No real-time progress during long operations (ingest sweep can take seconds)
- No aggregated "readiness" check that validates all prerequisites in one call
- No evidence pack generation from within the workflow

### Frontend Changes

| File | Change |
|------|--------|
| `pages/workflow/BasWorkflowPage.tsx` | **Inline expansion panels**: When a step is "current", show an expandable detail panel below the step card. For step 2, embed a condensed ledger summary table (last 20 entries + allocation gap indicator). For step 3, embed reconciliation status with variance highlights. For step 4, embed the BAS field summary (G1-G20, W1-W5) with inline adjustment inputs. For step 5, embed lodge confirmation and evidence pack trigger. |
| New: `components/workflow/WorkflowStepPanel.tsx` | Shared expandable panel component used by each step. Props: `expanded`, `onToggle`, `children`. Handles animation and ARIA. |
| New: `components/workflow/InlineLedgerSummary.tsx` | Condensed ledger view: entry count, total debits/credits, allocation gap, link to full ledger. Reuses `useLedgerEntries` hook. |
| New: `components/workflow/InlineReconciliationStatus.tsx` | Condensed reconciliation view: BALANCED/UNBALANCED status, top 3 variances, link to full reconciliation page. Reuses `useReconciliation` hook. |
| New: `components/workflow/InlineBasReview.tsx` | Read-only BAS field grid (2-column layout) with adjustment inputs for manual overrides. Reuses `useBasReturns` hook and existing BAS adjustment mutation. |
| New: `components/workflow/InlineEvidenceTrigger.tsx` | "Generate Evidence Pack" button with progress indicator. Reuses `useEvidence` hook. |
| `components/shared/Skeleton.tsx` | Add `WorkflowStepSkeleton` export for loading states within step panels. |

### Backend Changes

| Endpoint | Method | Service | Purpose |
|----------|--------|---------|---------|
| `/v1/bas/workflow-status` | GET | New: `basWorkflowService.ts` | Aggregated readiness endpoint. Returns: `{ integrations: { connected: number, synced: boolean }, period: { id, status, entryCount }, allocation: { totalGapCents }, reconciliation: { status }, bas: { id, status, totalPayableCents, fields }, obligations: { nextDue, isOverdue }, readiness: 'NOT_STARTED' \| 'IN_PROGRESS' \| 'READY' \| 'COMPLETE' }`. Single query replaces 6 separate API calls the frontend currently makes. |
| `/v1/bas/workflow-status` | Route | `bas.ts` (update) | Register the new endpoint. Reuse existing service methods: `integrationService`, `periodService`, `allocationService`, `reconciliationService`, `basService`, `obligationService`. |

This endpoint reduces the current 6 parallel React Query calls (`usePeriods`, `useIntegrations`, `useBasReturns`, `useObligations`, `useCalculateAllocations`, `useReconciliation`) to a single call for the workflow page, improving load time and reducing API round-trips.

### Tests Required

| Test | File | Description |
|------|------|-------------|
| `basWorkflowService.test.ts` | `services/` | Unit test: returns correct readiness status for each combination of inputs (no integrations, synced but unreconciled, fully ready, already lodged). |
| `BasWorkflowPage.test.tsx` (update) | `pages/workflow/` | Verify inline panels expand/collapse. Verify BAS field review shows correct values. Verify evidence trigger calls the correct API. |
| `InlineLedgerSummary.test.tsx` | `components/workflow/` | Unit test: renders entry count and allocation gap. |
| `InlineBasReview.test.tsx` | `components/workflow/` | Unit test: renders BAS fields, handles adjustment input. |
| API integration test | `routes/bas.test.ts` (update) | Test `/v1/bas/workflow-status` returns correct shape and status codes. |

### Success Criteria

- A BAS agent can complete the full quarterly cycle (ingest through evidence) without leaving the workflow page
- Page load makes 1 API call instead of 6 for workflow status (measured via network tab)
- Step transitions feel instant (no full-page reload)
- Inline BAS review shows all 14 adjustable fields (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C)
- Evidence pack can be triggered from step 5 without navigating to the evidence page
- Existing workflow tests continue to pass; `deriveStepStatuses` remains a pure function with its existing test coverage

### Dependencies

Phase 1 (role-based navigation) is recommended first so that AGENT users see the workflow page prominently, but is not strictly required.

### Estimated Effort

5-8 days frontend development, 1 day backend, 2 days testing.

---

## Phase 3: Onboarding and Guided Experiences — COMPLETE

> **Status:** COMPLETE (2026-02-25)
> **Commit:** See main branch HEAD
> **Files:** 12 new/modified files, 33 new tests (16 API + 17 webapp)

### Goal

Address the "thin onboarding layer" identified by persona assessments. Build three distinct guided experiences: (1) a first-run interactive tutorial for new users, (2) contextual help tooltips embedded in every page, and (3) a quarterly re-engagement flow that resurfaces after periods of inactivity.

### Current State

The platform already has:
- **Startup Wizard** (`pages/wizard/StartupWizard.tsx`): 8-step onboarding (Welcome through Ready) with ABN validation, connector setup, PayTo, terms acceptance, ClearLearn, and MFA prompt. This handles day-one setup well.
- **Tour system** (`components/tour/TourProvider.tsx`, `TourOverlay.tsx`, `TourTooltip.tsx`, `tourSteps.ts`): Data-attribute-driven tour system with step targeting via `data-tour` attributes. Currently used only on Dashboard in demo mode.
- **Demo Guide** (`components/shared/DemoGuide.tsx`): Horizontal checklist tiles tracking progress through key workflows. localStorage-based, only rendered on Dashboard.
- **HelpPanel** (`components/shared/HelpPanel.tsx`): Slide-out help panel with per-page content (purpose, required inputs, definitions, common mistakes, acceptance conditions). Already has content for 28 pages.

What is missing:
- Tour is demo-mode only. New production users see no guided experience after the wizard.
- No contextual tooltips on form fields or complex UI elements (only the HelpPanel slide-out).
- No re-engagement detection. A user who logs in after 90 days of inactivity sees the same dashboard as a daily user.
- No demo-to-production transition wizard. The OWNER can toggle prototype/production mode in settings, but there is no guided checklist to validate real data, verify integrations, or confirm BAS readiness.

### Frontend Changes

| File | Change |
|------|--------|
| `components/tour/TourProvider.tsx` | Remove the demo-mode gate. Allow tour to run for any user on their first visit (track via `localStorage` key `cc_tour_completed_<userId>`). |
| `components/tour/tourSteps.ts` | Add production-mode tour steps covering: sidebar navigation, context bar (tenant/org/period), workflow page, BAS preparation, and help panel. Keep existing demo-mode steps as a separate tour set. |
| New: `components/shared/ContextualTooltip.tsx` | A lightweight tooltip component that renders a `?` icon next to a label. On hover/focus, shows a brief explanation. Uses `aria-describedby` for accessibility. Content sourced from a shared constant map. |
| New: `lib/tooltipContent.ts` | Map of `fieldId -> { title, description, learnMore? }` for all tooltips. Initially covers BAS fields (G1-G20, W1-W5), obligation types, alert severities, reconciliation statuses, and tax types. |
| `pages/workflow/BasWorkflowPage.tsx` | Add `ContextualTooltip` next to each step title explaining what it does and why it matters. |
| `pages/bas/BasPage.tsx` | Add `ContextualTooltip` next to each BAS field label (e.g., "G1 - Total Sales" gets a tooltip explaining what to include). |
| New: `components/shared/ReEngagementBanner.tsx` | Banner shown at the top of the dashboard when the user has not logged in for 60+ days. Content: "Welcome back! Here's what changed since your last visit." Shows: new alerts count, upcoming obligations, any BAS returns that need attention. Dismissible, but reappears after the next 60-day gap. |
| New: `components/shared/ProductionTransitionWizard.tsx` | Modal wizard (4 steps) triggered from Settings when toggling prototype-to-production. Steps: (1) Verify ABN/ACN, (2) Confirm integrations are connected and syncing real data, (3) Review most recent period for data accuracy, (4) Confirm and switch. Each step has a green check / red X status indicator. |
| `pages/settings/SettingsPage.tsx` | When clicking "Switch to Production", show `ProductionTransitionWizard` instead of immediately toggling. |

### Backend Changes

| Endpoint | Method | Service | Purpose |
|----------|--------|---------|---------|
| `PATCH /v1/users/:id/preferences` | PATCH | New: `userPreferenceService.ts` | Store per-user preferences: `tourCompleted`, `lastLoginAt`, `reEngagementDismissedAt`. Currently these are in localStorage which does not sync across devices. Moving to the backend allows re-engagement detection server-side. |
| `/v1/users/me/re-engagement` | GET | `userPreferenceService.ts` | Returns `{ daysSinceLastLogin, newAlertCount, upcomingObligationCount, pendingBasCount }`. Called by `ReEngagementBanner` on dashboard mount. Only returns data if `daysSinceLastLogin > 60`. |
| `/v1/auth/login` (existing) | POST | `authService.ts` (update) | On successful login, update `lastLoginAt` in user preferences. |

### Tests Required

| Test | File | Description |
|------|------|-------------|
| `TourProvider.test.tsx` (update) | `components/tour/` | Test that tour starts for new production users. Test that tour does not restart after completion. |
| `ContextualTooltip.test.tsx` | `components/shared/` | Unit test: renders tooltip content on hover. Verify ARIA attributes. |
| `ReEngagementBanner.test.tsx` | `components/shared/` | Unit test: shows when daysSinceLastLogin > 60, hidden when < 60. Dismissible. |
| `ProductionTransitionWizard.test.tsx` | `components/shared/` | Unit test: each step validates prerequisites. Final step triggers mode toggle. |
| `userPreferenceService.test.ts` | `services/` | Unit test: CRUD operations on user preferences. Re-engagement data aggregation. |
| API integration test | `routes/auth.test.ts` (update) | Verify `lastLoginAt` is updated on login. |

### Success Criteria

- New production users (not demo) see an interactive tour on first login
- Tour completes in under 2 minutes and covers the 5 most critical features
- Every BAS field has a contextual tooltip explaining its purpose
- Users returning after 60+ days see a "Welcome back" banner with actionable summary
- Prototype-to-production transition requires explicit verification of ABN, integrations, and data accuracy
- HelpPanel content remains accessible as a fallback for deep-dive help

### Dependencies

Phase 1 (role-based navigation) should be complete so that the tour can adapt to role-specific navigation.

### Estimated Effort

5-7 days frontend development, 2 days backend, 2 days testing.

---

## Phase 4: Accessibility (WCAG 2.1 AA) — COMPLETE

> **Status:** COMPLETE — committed 25 Feb 2026
> **Implemented:** Global focus-visible ring, `AccessibleChart` wrapper with sr-only data tables on all 9 chart pages, `useFocusTrap` hook with Escape/Tab cycling on 21 dialog modals, `aria-busy`/`aria-modal`/`aria-labelledby` on all modals, `role="alert"` on ErrorBoundary, colour contrast fixes (removed `/60` and `/80` opacity modifiers on text), tagged PDF evidence pack with `lang="en-AU"` and structured headings/tables, skip-to-content link in Layout, `aria-describedby`/`aria-invalid` on form validation.

### Goal

Achieve WCAG 2.1 AA compliance across all 50 pages. This includes keyboard navigation, ARIA attributes, colour contrast, screen reader compatibility, and accessible PDF evidence packs. The platform already has some accessibility foundations (ARIA labels on sidebar, `role` attributes on Dashboard, `aria-current="page"` on active nav items), but a systematic audit and remediation is required.

### Current State (Existing Accessibility Features)

Good foundations already in place:
- Sidebar: `role="navigation"`, `aria-label="Main navigation"`, `aria-expanded` on group toggles, `aria-current="page"` on active links
- Dashboard: `role="main"`, `aria-label` on stat cards, `role="status"` and `aria-busy` on loading states
- Context Bar: `role="status"`, `aria-label="Current context"`, `aria-hidden` on decorative icons
- MobileTabBar: `role="tablist"`, `role="tab"`, `aria-selected`, `aria-label` on tabs
- MobileSidebar: `role="dialog"`, `aria-modal="true"`, `aria-label="Navigation menu"`
- ErrorBoundary: Functional but no keyboard focus management
- ContextualTooltip (planned Phase 3): Will use `aria-describedby`
- Progress bars: `role="progressbar"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`

Known gaps:
- No `skip-to-content` link
- No visible focus indicators (relies on browser defaults, which are inconsistent)
- Colour contrast: amber warning text on light backgrounds may fail WCAG AA ratio (4.5:1 for normal text)
- Charts (Recharts): No accessible alternatives. Pie/bar/area charts are SVG with no screen reader fallback.
- PDF evidence packs: Generated without accessible tagging (no document structure, no alt text)
- Modal dialogs: `IrreversibleActionModal` and `ConnectorConnectModal` may not trap focus correctly
- Form validation errors: Not linked to inputs via `aria-describedby`

### Frontend Changes

| File | Change |
|------|--------|
| `components/layout/Layout.tsx` | Add `<a href="#main-content" className="sr-only focus:not-sr-only ...">Skip to main content</a>` before `<DemoBanner />`. Add `id="main-content"` to `<main>`. |
| `index.css` or `globals.css` | Add visible focus ring utility: `*:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }`. Ensure all interactive elements have `:focus-visible` styles that meet WCAG 2.1 AA (3:1 contrast ratio for focus indicator). |
| `components/ui/Button.tsx` | Add `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` to all button variants. |
| `components/ui/Card.tsx` | Ensure clickable cards (stat cards on Dashboard) are keyboard-accessible. Either wrap in `<a>` tags (already done for some) or add `role="link"`, `tabIndex={0}`, `onKeyDown={handleEnter}`. |
| All form pages | Link validation error messages to inputs using `aria-describedby={fieldId + '-error'}` and `aria-invalid={true}` on the input. Files affected: `StartupWizard.tsx` (ABN/ACN), `BasPage.tsx` (adjustments), `SettingsPage.tsx`, `MfaSetupSection.tsx`. |
| All modal components | Implement focus trap: on open, focus first focusable element; on Tab at last element, loop to first; on Escape, close. Files: `IrreversibleActionModal.tsx`, `ConnectorConnectModal.tsx`, `AccountMappingModal.tsx`, `ProductionTransitionWizard.tsx` (Phase 3). |
| New: `components/shared/AccessibleChart.tsx` | Wrapper for Recharts that renders a visually hidden `<table>` with the same data as the chart. Screen readers get the table; visual users get the chart. Used on Dashboard for all 5 chart instances. |
| `pages/dashboard/Dashboard.tsx` | Replace raw Recharts usage with `AccessibleChart` wrapper. Add `aria-label` to each chart container. |
| Colour contrast fixes | Update these Tailwind classes across the codebase: `text-amber-600` on light backgrounds to `text-amber-700` (passes AA). `text-red-600/80` to `text-red-700` (passes AA). `text-blue-600/80` to `text-blue-700`. `text-muted-foreground/40` and `/70` modifiers need review -- any text that conveys meaning (not just decoration) must meet 4.5:1. |
| `components/shared/ErrorBoundary.tsx` | On error, focus the error card heading so screen readers announce it. Add `role="alert"` to the error container. |

### Backend Changes

| Change | File | Purpose |
|--------|------|---------|
| Accessible PDF evidence packs | `services/evidenceService.ts` | When generating PDF evidence packs, add: document title metadata, heading structure (H1 for pack title, H2 for sections), table headers marked as `<TH>`, alt text for any embedded images/logos, language attribute (`lang="en-AU"`). The PDF generation library (likely `pdfkit` or `puppeteer`) must emit tagged PDF structure. |

### Tests Required

| Test | Type | Description |
|------|------|-------------|
| Axe-core automated scan | E2E (Playwright) | Run `@axe-core/playwright` on every page. Zero critical or serious violations. Add to CI pipeline. |
| Keyboard navigation test | E2E (Playwright) | Tab through Dashboard, Workflow, BAS, and Settings pages. Verify all interactive elements are reachable. Verify focus order is logical. Verify modals trap focus. |
| Screen reader manual test | Manual | Test with NVDA (Windows) and VoiceOver (macOS). Verify: page landmarks announced, navigation items readable, chart data accessible via hidden tables, form errors announced on submission. |
| Colour contrast automated check | CI | Use `axe-core` or `pa11y` to flag contrast violations. Integrate into CI as a non-blocking warning initially, then blocking after Phase 4 is complete. |
| `AccessibleChart.test.tsx` | Unit | Verify hidden table renders correct data. Verify chart and table are both present in DOM. |
| PDF accessibility test | Manual | Open generated PDF in Adobe Acrobat accessibility checker. Verify: tagged structure, reading order, alt text, language. |

### Success Criteria

- Axe-core automated scan: zero critical or serious violations on all 50 pages
- All interactive elements reachable via keyboard Tab/Shift+Tab
- All modals trap focus and close on Escape
- All form errors linked to inputs via `aria-describedby`
- All charts have accessible table alternatives
- Colour contrast: all text conveying meaning meets WCAG 2.1 AA (4.5:1 for normal text, 3:1 for large text)
- Skip-to-content link present and functional
- PDF evidence packs pass Adobe Acrobat accessibility checker (no critical issues)

### Dependencies

Phases 1-3 should be complete to avoid rework. New components created in those phases must meet accessibility standards from the start, but this phase performs the comprehensive audit and retrofits existing pages.

### Estimated Effort

5-7 days frontend development, 2 days backend (PDF), 3 days testing (including manual screen reader testing).

---

## Phase 5: Mobile Optimisation — COMPLETE

> **Status:** COMPLETE — committed 25 Feb 2026
> **Implemented:** BottomSheet component with swipe-to-dismiss, OfflineIndicator with online/offline events, SyncStatus with refresh button, MobileBasView replacing DesktopOnlyBanner on BAS page, usePullToRefresh hook on Dashboard, MobileTabBar upgraded to 3-column BottomSheet sub-menus with 56px touch targets, global touch target minimum (44px on coarse pointers), DesktopOnlyBanner updated with dark mode and View Anyway dismiss, sync/status API endpoint.

### Goal

Optimise the Capacitor mobile app for touch interaction, constrained viewports, and intermittent connectivity. The webapp is already responsive (Tailwind breakpoints, MobileTabBar, compact navbar), but specific mobile UX patterns need implementation.

### Current State

Existing mobile support:
- `MobileTabBar.tsx`: 5-tab bottom navigation with sub-menu sheets (4-column grid)
- `MobileSidebar.tsx`: Slide-out drawer (currently hidden; tab bar is preferred)
- `DesktopOnlyBanner.tsx`: Shown on complex pages (Ledger, BAS, Reconciliation, Allocations, Period Detail) that are difficult to use on small screens
- `Layout.tsx`: `pb-20` on main content for tab bar clearance; `sm:px-6 lg:px-8` responsive padding
- Capacitor: `capacitor.config.ts` with `HashRouter`, safe area CSS variables (`--sat`, `--sab`, `--sal`, `--sar`)
- Compact navbar: `h-14` on mobile, `h-28` on desktop

Known gaps:
- Touch targets: Some buttons and links are smaller than 48x48px (especially in tables and compact list views)
- No offline indicator or sync status
- BAS page is marked "desktop only" rather than having a mobile-optimised view
- Sub-menu items in MobileTabBar are 4-column grid but may be too small on phones (especially items like "Reconciliation")
- No pull-to-refresh on data pages
- No swipe gestures for common actions (dismiss alerts, navigate periods)

### Frontend Changes

| File | Change |
|------|--------|
| `index.css` | Add global touch target minimum: `.touch-target { min-height: 48px; min-width: 48px; }`. Apply to all `<button>` and `<a>` elements on mobile via `@media (pointer: coarse)`. |
| `components/layout/MobileTabBar.tsx` | Increase sub-menu item size from current compact grid to 3-column layout with `min-h-[56px]` items. Truncate long labels (e.g., "Reconciliation" -> "Recon."). Add haptic feedback via Capacitor `Haptics` plugin on tab press. |
| New: `components/mobile/BottomSheet.tsx` | Reusable bottom sheet component (swipe-to-dismiss, drag handle, snap points). Used for action menus, filter panels, and inline forms on mobile. Replaces the current sub-menu overlay in MobileTabBar with a more native-feeling interaction. |
| New: `components/mobile/MobileBasView.tsx` | Simplified BAS view for mobile: vertical card layout showing key fields (G1, G9, 1A, W4, W5, 5A, Total Payable) with large touch targets. Full BAS field list accessible via "Show All Fields" expansion. Lodge and Pay buttons at the bottom with sticky positioning. Replaces `DesktopOnlyBanner` on the BAS page for mobile users. |
| New: `components/mobile/OfflineIndicator.tsx` | Fixed banner at top of screen when `navigator.onLine` is false. Listens to `online`/`offline` events. Shows: "You are offline. Changes will sync when connected." For Capacitor: uses `@capacitor/network` plugin for more reliable detection. |
| New: `components/mobile/SyncStatus.tsx` | Small indicator in the navbar showing last sync time and a manual refresh button. Visible only on mobile. Uses `useIngestSweepStatus` hook for last ingest timestamp. |
| `pages/bas/BasPage.tsx` | Conditionally render `MobileBasView` on mobile viewports (below `lg` breakpoint) instead of `DesktopOnlyBanner`. |
| `components/shared/DesktopOnlyBanner.tsx` | Keep for Ledger, Allocations, and Period Detail (genuinely complex data tables). Remove from BAS page (replaced by MobileBasView). Add a "View Anyway" link that dismisses the banner for power users. |
| New: `hooks/usePullToRefresh.ts` | Custom hook that adds pull-to-refresh behaviour to data pages. Uses `touchstart`/`touchmove`/`touchend` events. Triggers React Query `refetch` on the page's primary data hook. |
| `pages/dashboard/Dashboard.tsx` | Add `usePullToRefresh` to refresh all dashboard data queries. |

### Backend Changes

| Endpoint | Method | Service | Purpose |
|----------|--------|---------|---------|
| `/v1/sync/status` | GET | New: `syncStatusService.ts` | Returns `{ lastSyncAt, pendingChanges: number, isOnline: boolean }`. Lightweight endpoint for the mobile sync indicator. Aggregates last ingest timestamp and any queued offline mutations. |
| `/v1/sync/queue` | POST | `syncStatusService.ts` | Accepts an array of offline mutations (created while offline) and replays them in order. Each mutation is idempotent (uses `idempotencyService` with client-generated keys). Returns results per mutation. |

### Tests Required

| Test | Type | Description |
|------|------|-------------|
| Touch target audit | Manual + automated | Use Chrome DevTools "Show touch targets" overlay. Verify all interactive elements are >= 48x48px on mobile viewport. |
| `BottomSheet.test.tsx` | Unit | Renders, supports swipe-to-dismiss, snap points, keyboard escape. |
| `MobileBasView.test.tsx` | Unit | Renders key BAS fields. Lodge button triggers correct API call. "Show All Fields" expands. |
| `OfflineIndicator.test.tsx` | Unit | Shows when offline, hides when online. |
| `syncStatusService.test.ts` | Unit | Returns correct status. Queue processes mutations in order. |
| Capacitor E2E | Manual | Test on physical Android device: tab navigation, bottom sheet, offline indicator, pull-to-refresh. |

### Success Criteria

- All touch targets are >= 48x48px on mobile viewports
- BAS page is usable on mobile (no more "desktop only" banner for BAS)
- Offline indicator appears within 1 second of losing connectivity
- Pull-to-refresh works on Dashboard, Workflow, Alerts, and Obligations pages
- Bottom sheet interactions feel native (smooth animation, swipe-to-dismiss)
- Sub-menu items in MobileTabBar are easily tappable (no mis-taps)

### Dependencies

Phase 2 (unified workflow) should be complete so that the mobile BAS view can leverage the same inline workflow patterns. Phase 4 (accessibility) should be concurrent or complete to ensure mobile components are accessible.

### Estimated Effort

5-7 days frontend development, 1 day backend, 2 days testing (including device testing).

---

## Phase 6: Performance and Polish — COMPLETE

> **Status:** COMPLETE — committed 25 Feb 2026
> **Implemented:** React.lazy() on all 36 page components with Suspense boundaries (DashboardSkeleton, TablePageSkeleton, PageSkeleton fallbacks), React Query global defaults (30s stale, 5min gc, retry 1, refetchOnWindowFocus), ApiErrorBoundary wrapping Outlet in Layout (network/401/403/500 contextual messages), usePrefetch hook on Sidebar nav hover, PageSkeleton generic skeleton, GET /health/detailed endpoint with DB latency check.

### Goal

Optimise load times, reduce bundle size, improve perceived performance with consistent skeleton states, and harden error handling across all pages. This is the final polish phase before the platform is considered UX-complete.

### Current State

Performance foundations:
- React Query for all API calls (automatic caching, deduplication, background refetch)
- Vite for fast HMR and optimised production builds
- Skeleton components exist (`Skeleton.tsx`): `Skeleton`, `SkeletonText`, `SkeletonCard`, `SkeletonTable`, `SkeletonStatCard`, `DashboardSkeleton`, `TablePageSkeleton`
- `ErrorBoundary` exists but only catches render errors, does not handle API errors gracefully
- All 50 pages are eagerly imported in `App.tsx` (no lazy loading)

Known gaps:
- Bundle size: All pages imported eagerly, meaning the initial bundle includes code for all 50 pages
- Skeleton states: Only Dashboard has a purpose-built skeleton (`DashboardSkeleton`). Other pages show either "Loading..." text or React Query's `isLoading` spinner.
- Error handling: API errors show raw error messages. No distinction between network errors, auth errors, and validation errors in the UI.
- React Query defaults: No global stale time or cache time configuration. Each hook sets its own (or uses defaults).
- No preloading of likely-next-page data (e.g., when hovering over a nav item)

### Frontend Changes

| File | Change |
|------|--------|
| `App.tsx` | Convert all page imports to `React.lazy()` with `Suspense` boundaries. Group commonly-used pages (Dashboard, Workflow, BAS, Alerts) into a primary chunk. Group rarely-used pages (Legal, Billing, ATO Monitor, Regulator Tokens) into separate chunks. Example: `const BasPage = lazy(() => import('./pages/bas/BasPage'));` |
| `App.tsx` | Wrap each `<Route>` element in `<Suspense fallback={<PageSkeleton />}>` where `PageSkeleton` is the appropriate skeleton for that page type (DashboardSkeleton for Dashboard, TablePageSkeleton for table-heavy pages, generic SkeletonCard for simple pages). |
| New: `components/shared/PageSkeleton.tsx` | Generic page skeleton: header skeleton + card skeleton. Used as the default `Suspense` fallback. Individual pages can override with purpose-built skeletons. |
| `api/hooks/index.ts` | Export a `queryClientConfig` with global defaults: `staleTime: 30_000` (30 seconds), `gcTime: 300_000` (5 minutes), `retry: 1`, `refetchOnWindowFocus: true`. Apply to the `QueryClient` in `App.tsx`. |
| New: `components/shared/ApiErrorBoundary.tsx` | Component that wraps page content and intercepts React Query errors. Displays contextual error messages: "Network error -- check your connection" for fetch failures, "Session expired -- please log in again" for 401, "You don't have access" for 403, "Something went wrong" for 500. Provides "Try Again" and "Go to Dashboard" actions. |
| `App.tsx` | Wrap the main `<Outlet />` in `Layout.tsx` with `<ApiErrorBoundary>`. |
| `components/shared/ErrorBoundary.tsx` | Enhance: add `componentDidCatch` reporting to a monitoring endpoint (or console in dev). Add focus management (focus the error heading on mount). Add `role="alert"`. |
| New: `hooks/usePrefetch.ts` | Custom hook that prefetches page data on nav item hover. Uses React Query's `queryClient.prefetchQuery()`. Applied to sidebar nav items and mobile tab bar items. Prefetches the primary data query for the hovered page. |
| `components/layout/Sidebar.tsx` | Add `onMouseEnter` handler to nav links that calls `usePrefetch` for the target page's primary data. |
| `components/layout/MobileTabBar.tsx` | Add prefetch on long-press for sub-menu items. |
| All page components | Replace ad-hoc loading states ("Loading..." text) with appropriate skeleton components. Files: `PeriodsPage.tsx`, `LedgerPage.tsx`, `AccountsPage.tsx`, `AlertsPage.tsx`, `ObligationsPage.tsx`, `EvidencePage.tsx`, `AuditPage.tsx`, `LearnPage.tsx`, `ReconciliationPage.tsx`, `AllocationsPage.tsx`, `IncidentsPage.tsx`. |

### Backend Changes

| Endpoint | Method | Service | Purpose |
|----------|--------|---------|---------|
| `/v1/health/detailed` | GET | New: `healthDetailedService.ts` | Returns detailed health status for frontend status checks: `{ api: 'ok', database: 'ok' \| 'degraded' \| 'down', cache: 'ok' \| 'unavailable', latency: { db: number, cache: number } }`. The frontend `ApiErrorBoundary` calls this on error to distinguish between "API is down" and "this specific request failed". |
| Existing `/health` | GET | No change | Keep the simple `{ status: 'ok' }` endpoint for load balancer health checks. The detailed endpoint is for frontend diagnostics only. |

### Tests Required

| Test | Type | Description |
|------|------|-------------|
| Bundle size check | CI | Add a build step that reports bundle size. Set a budget: primary chunk < 300KB gzipped, total < 800KB gzipped. Fail CI if exceeded. |
| Lazy loading test | E2E (Playwright) | Navigate to each page, verify it loads. Verify that navigating to `/legal` does not load BAS page code (check network requests). |
| `ApiErrorBoundary.test.tsx` | Unit | Test each error type: network, 401, 403, 500. Verify correct message and action buttons. |
| `usePrefetch.test.ts` | Unit | Verify prefetch is called on hover. Verify it uses the correct query key. |
| Skeleton consistency audit | Manual | Screenshot every page in loading state. Verify skeletons match the final layout structure (no layout shift). |
| `healthDetailedService.test.ts` | Unit | Returns correct status for healthy/degraded/down database. |
| Lighthouse performance audit | CI | Run Lighthouse CI on Dashboard, Workflow, and BAS pages. Target: Performance > 90, Accessibility > 95, Best Practices > 90. |

### Success Criteria

- Initial bundle size reduced by 40% or more via lazy loading (measured before/after)
- Time-to-interactive on Dashboard < 1.5 seconds on 4G connection (Lighthouse)
- Every page shows a skeleton that matches the final layout during loading (no layout shift, CLS < 0.1)
- API errors show user-friendly messages with recovery actions, never raw error text
- `/v1/health/detailed` returns within 200ms and accurately reflects system status
- Nav item hover triggers data prefetch, reducing perceived navigation latency
- Lighthouse scores: Performance > 90, Accessibility > 95

### Dependencies

Phases 1-5 should be complete. This phase polishes the entire application.

### Estimated Effort

5-7 days frontend development, 1 day backend, 2 days testing.

---

## Summary Table

| Phase | Name | Priority | Estimated Effort | Frontend | Backend | Key Deliverable |
|-------|------|----------|------------------|----------|---------|-----------------|
| 1 | Role-Based Navigation and Progressive Disclosure | P0 - Critical | **COMPLETE** | `useNavVisibility` hook, `RoleGuard` component, simplified mode toggle | None (RBAC already enforced) | Sidebar shows 5-8 items for agents, 10 for simplified mode, full for admins |
| 2 | Unified BAS Workflow | P0 - Critical | **COMPLETE** | Inline step panels, `InlineBasReview`, `InlineEvidenceTrigger` | `/v1/bas/workflow-status` aggregation endpoint | Full BAS cycle completable without leaving workflow page |
| 3 | Onboarding and Guided Experiences | P1 - High | **COMPLETE** | Production tour, `ContextualTooltip`, `ReEngagementBanner`, `ProductionTransitionWizard` | User preferences, re-engagement endpoint | First-run tour, contextual tooltips, quarterly re-engagement |
| 4 | Accessibility (WCAG 2.1 AA) | P1 - High | 10-12 days | Skip link, focus management, `AccessibleChart`, colour contrast, form errors, modal focus trap | Accessible PDF evidence packs | Zero axe-core critical violations, full keyboard navigation |
| 5 | Mobile Optimisation | P2 - Medium | 8-10 days | `BottomSheet`, `MobileBasView`, `OfflineIndicator`, pull-to-refresh, touch targets | `/v1/sync/status`, `/v1/sync/queue` | BAS usable on mobile, offline indicator, 48px touch targets |
| 6 | Performance and Polish | P2 - Medium | 8-10 days | Lazy loading, `ApiErrorBoundary`, prefetching, skeleton consistency, React Query optimisation | `/v1/health/detailed` | Bundle size -40%, Lighthouse > 90, consistent skeletons |

**Completed: Phases 1, 2 & 3** (Phases 1-2 P0 Critical, Phase 3 P1 High — all delivered 25 Feb 2026)
**Remaining effort: 26-32 days** (Phases 4-6, approximately 5-7 weeks at solo dev pace)

### Recommended Execution Order

```
Phase 1 (4-6 days)
    |
    v
Phase 2 (8-11 days) -----> Phase 3 (9-11 days)
                                |
                                v
                     Phase 4 (10-12 days) -----> Phase 5 (8-10 days)
                                                      |
                                                      v
                                                Phase 6 (8-10 days)
```

Phases 2 and 3 can run in parallel after Phase 1 is complete. Phase 4 should follow Phase 3 to avoid retrofitting accessibility on new components. Phase 5 follows Phase 4 to ensure mobile components are accessible from the start. Phase 6 is the final polish.

### New Backend Endpoints Summary

| Endpoint | Method | Phase | Service File |
|----------|--------|-------|-------------|
| `GET /v1/bas/workflow-status` | GET | 2 | `basWorkflowService.ts` |
| `GET /v1/users/me/preferences` | GET | 3 | `routes/userPreferences.ts` |
| `PATCH /v1/users/me/preferences` | PATCH | 3 | `routes/userPreferences.ts` |
| `GET /v1/users/me/re-engagement` | GET | 3 | `routes/userPreferences.ts` |
| `GET /v1/sync/status` | GET | 5 | `syncStatusService.ts` |
| `POST /v1/sync/queue` | POST | 5 | `syncStatusService.ts` |
| `GET /v1/health/detailed` | GET | 6 | `healthDetailedService.ts` |

### New Frontend Components Summary

| Component | Phase | Location |
|-----------|-------|----------|
| `useNavVisibility.ts` | 1 | `components/layout/` |
| `RoleGuard.tsx` | 1 | `components/shared/` |
| `WorkflowStepPanel.tsx` | 2 | `components/workflow/` |
| `InlineLedgerSummary.tsx` | 2 | `components/workflow/` |
| `InlineReconciliationStatus.tsx` | 2 | `components/workflow/` |
| `InlineBasReview.tsx` | 2 | `components/workflow/` |
| `InlineEvidenceTrigger.tsx` | 2 | `components/workflow/` |
| `ContextualTooltip.tsx` | 3 | `components/shared/` |
| `ReEngagementBanner.tsx` | 3 | `components/shared/` |
| `ProductionTransitionWizard.tsx` | 3 | `components/shared/` |
| `AccessibleChart.tsx` | 4 | `components/shared/` |
| `BottomSheet.tsx` | 5 | `components/mobile/` |
| `MobileBasView.tsx` | 5 | `components/mobile/` |
| `OfflineIndicator.tsx` | 5 | `components/mobile/` |
| `SyncStatus.tsx` | 5 | `components/mobile/` |
| `PageSkeleton.tsx` | 6 | `components/shared/` |
| `ApiErrorBoundary.tsx` | 6 | `components/shared/` |
| `usePrefetch.ts` | 6 | `hooks/` |
| `usePullToRefresh.ts` | 5 | `hooks/` |

### Files Modified Across All Phases

| File | Phases |
|------|--------|
| `App.tsx` | 1, 6 |
| `components/layout/Sidebar.tsx` | 1, 6 |
| `components/layout/useFilteredNavGroups.ts` | 1 |
| `components/layout/MobileTabBar.tsx` | 1, 5, 6 |
| `components/layout/Layout.tsx` | 4, 6 |
| `components/shared/ErrorBoundary.tsx` | 4, 6 |
| `components/shared/DesktopOnlyBanner.tsx` | 5 |
| `components/shared/Skeleton.tsx` | 2 |
| `components/tour/TourProvider.tsx` | 3 |
| `components/tour/tourSteps.ts` | 3 |
| `contexts/AuthContext.tsx` | 1 |
| `pages/workflow/BasWorkflowPage.tsx` | 2, 3 |
| `pages/bas/BasPage.tsx` | 3, 5 |
| `pages/settings/SettingsPage.tsx` | 1, 3 |
| `pages/dashboard/Dashboard.tsx` | 4, 5 |
| `pages/wizard/StartupWizard.tsx` | 4 |
| `services/evidenceService.ts` | 4 |
| `services/authService.ts` | 3 |
| `routes/bas.ts` | 2 |
