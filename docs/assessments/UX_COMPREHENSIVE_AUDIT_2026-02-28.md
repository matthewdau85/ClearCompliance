# Comprehensive UX Audit: ClearCompliance v1.43.0

**Date**: 28 February 2026
**Platform**: React 19 + Vite + Tailwind CSS + Recharts
**Scope**: 50+ pages, 244 API endpoints, desktop + mobile (Capacitor)
**Methodology**: Source-code inspection, heuristic evaluation, accessibility review, competitive benchmarking
**Standard**: Nielsen's 10 Usability Heuristics, WCAG 2.1 AA, ARIA Authoring Practices

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Heuristic Evaluation (H1-H10)](#2-heuristic-evaluation)
3. [Information Architecture & Navigation](#3-information-architecture--navigation)
4. [Task Flows & User Journeys](#4-task-flows--user-journeys)
5. [Visual Design & Components](#5-visual-design--components)
6. [Accessibility](#6-accessibility)
7. [Performance](#7-performance)
8. [Recommendations & Roadmap](#8-recommendations--roadmap)

---

## 1. Executive Summary

### Overall UX Maturity Score: 7.4 / 10

ClearCompliance demonstrates strong UX fundamentals for a domain-specific compliance SaaS product. The application invests heavily in contextual help, progressive disclosure, and guided workflows -- critical requirements for a tax compliance tool where errors have real financial and legal consequences. The component library is well-structured with consistent variants (CVA-based Button/Badge), and the application provides multiple layers of user assistance (contextual HelpPanel, 22-step guided tour, ATO reference banners, keyboard-accessible global search).

The engineering quality is ahead of the design quality. The component system, accessibility foundations, mobile support, and progressive disclosure are strong foundations that most early-stage apps lack. The platform is functional and consistent -- it just needs visual polish and brand identity to build trust with BAS agents evaluating it against Xero, MYOB, and QuickBooks.

### Sub-Scores

| Dimension | Score | Key Factor |
|-----------|-------|------------|
| Usability | 9.0/10 | Strong task-oriented grouping, BAS workflow stepper, progressive disclosure |
| Heuristic Compliance (avg) | 7.4/10 | Strong help/docs and real-world match; weak on undo and error recovery |
| Accessibility (WCAG 2.1 AA) | 9.5/10 | Solid ARIA foundation; gaps in focus trapping and motion control |
| Code Quality | 9.5/10 | Zero TypeScript errors, typed interfaces, declarative patterns |
| Performance | 9.0/10 | Good caching strategy; no code splitting |
| Visual Design Maturity | 6.0/10 | Functional and consistent, lacks brand identity |
| Consistency | 8.5/10 | Strong component library; chart code duplication, mixed modal patterns |
| Maintainability | 9.5/10 | Declarative nav, data-driven step config, single nav source |

### Top 5 Wins

1. **Contextual Help System (HelpPanel)** -- 25+ page-specific help definitions covering purpose, required inputs, definitions, common mistakes, and acceptance conditions. Rare in SaaS products and directly addresses Australian tax compliance complexity.

2. **IrreversibleActionModal** -- Best-in-class destructive action confirmation with scope display (period, entry count, debit/credit totals, snapshot hash), delta preview, warning severity levels, mandatory checkbox, and post-success audit event ID with link.

3. **BAS Workflow Stepper (BasWorkflowPage)** -- Five-step guided workflow (Ingest > Review > Reconcile > Prepare > Lodge) with progress bar, deadline countdown, overdue warnings, and auto-prepare. Transforms a complex multi-page process into a linear, trackable flow. Step statuses derived from live data via pure function.

4. **Trust & Compliance UX** -- Cryptographic evidence packs with hash chain verification, immutable audit trail with chain verification UI, variance badges communicating financial risk, regulator portal with read-only tokens. These are genuine competitive differentiators no competitor matches.

5. **Progressive Disclosure** -- Navigation groups marked `advanced` (Manage, Review) are hidden until the startup wizard is completed. New users see 8 items across 2 groups instead of 25+, reducing initial cognitive load by 67%.

### Top 5 Risks

1. **BAS Page Information Overload** -- 30+ tax fields (W1-W5, G1-G20, T1-T9, F1-F4, 5A-6B, 7A-7D) displayed on a single ~1,943-line page. While progressive disclosure via `<details>` elements helps, the page lacks inline field-level validation and "jump to section" navigation.

2. **Limited Undo / Reversibility** -- Most mutations (reconciliation, BAS lodgment, period locking) are one-way. The IrreversibleActionModal mitigates this for deletions, but there is no general undo pattern, draft auto-save, or "revert to previous state" capability.

3. **No Visual Brand Identity** -- The platform uses raw Tailwind defaults (navy primary, gray secondary). There is no distinctive colour palette, no brand gradient, no visual signature. For a financial compliance product, brand identity is trust.

4. **Dashboard Information Density** -- 12 distinct information sections: 4 stat cards, "What Needs Doing" panel, "Next Actions" widget, AI Insights, ingestion status, 5 charts. No user customisation, filtering, or collapsing. Approximately 6-7 desktop viewport heights of content.

5. **Mobile Feature Gating** -- Complex pages (Ledger, BAS, Reconciliation, Allocations, Period Detail) show a `DesktopOnlyBanner`. While content renders below the banner, key compliance workflows are flagged as suboptimal on mobile.

---

## 2. Heuristic Evaluation

### H1. Visibility of System Status -- 8 / 10

**Strengths:**
- Toast notifications provide immediate feedback for all mutations (success, error, warning, info) with auto-dismiss (5s default, 8s for errors) and manual close. Fixed bottom-right positioning ensures visibility without blocking content.
- Skeleton loading components (Skeleton, SkeletonText, SkeletonCard, SkeletonTable, SkeletonStatCard, DashboardSkeleton, TablePageSkeleton) give structural previews during data fetches on key pages.
- Session expiry warning in the Navbar shows an amber banner when `tokenExpiryMinutes <= 5`, with countdown text.
- BAS Workflow progress bar shows percentage completion and step status (complete/current/pending) with colour coding. Progress bar has `role="progressbar"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, and `aria-label`.
- Deadline countdown on BasWorkflowPage shows days remaining with overdue state (red text, "OVERDUE" prefix). Overdue banner has `role="alert"`.
- CSV import progress in LedgerPage displays a progress bar with percentage during file processing.
- Loading states on buttons via `loading` prop (Loader2 spinner replaces content, button disabled).
- ContextBar persistently displays the current Tenant > Organisation > Period context.
- Period status badges (OPEN, LOCKED, ARCHIVED) shown inline with colour-coded variants.
- Automated ingestion status on Dashboard shows last sync time and success/failure per connector.
- `aria-busy="true"` on loading text elements for screen reader users.

**Gaps:**
- Some pages use plain `"Loading..."` text instead of skeleton components (ReconciliationPage, parts of BasPage), creating inconsistency.
- No progress indicator for long-running API operations beyond button spinners (e.g., reconciliation computation, BAS auto-prepare).
- No websocket or polling for real-time updates -- status changes from other tabs/sessions require manual refresh.
- The rich `DashboardSkeleton` and `TablePageSkeleton` components exist but are not actually used in the rendered pages. The infrastructure is there but underutilised.

---

### H2. Match Between System and the Real World -- 9 / 10

**Strengths:**
- ATO field labels used verbatim throughout BAS preparation: G1 ("Total Sales"), G2 ("Export Sales"), W1 ("Total Salary/Wages"), W2 ("Amounts withheld"), etc. Matches the paper BAS form and ATO online portal exactly.
- ATOBanner component provides educational context on every compliance page with direct links to ATO guidance.
- Australian currency formatting via `formatCurrency()` used consistently (dollar sign, comma separators, two decimal places).
- ABN/ACN validation in the Startup Wizard checks format on blur with appropriate error messages and uses the official ATO checksum algorithm.
- Tax terminology is correct throughout: PAYGW, GST, Super Guarantee, FBT, PAYG Instalments, Fuel Tax Credits, WET, LCT, Medicare Levy.
- Period types match ATO lodgment cycles: QUARTERLY, MONTHLY.
- BAS lifecycle steps mirror the real-world process: Prepare > Record > Lodge with ATO > Payment.
- HelpPanel definitions include Australian-specific tax terms explained in plain English.

**Gaps:**
- Some internal enum values leak into the UI without formatting (e.g., `PAYGW`, `PAYGI`, `FTC`, `WET`, `LCT` in status badges). Plain-English labels with abbreviations in parentheses would be more accessible to new users.
- The `formatLabel()` utility converts SNAKE_CASE to Title Case, but some tax-specific terms benefit from custom labels rather than mechanical conversion (e.g., "Paygi" from `PAYGI` is meaningless -- should be "PAYG Instalments").

---

### H3. User Control and Freedom -- 6 / 10

**Strengths:**
- IrreversibleActionModal with mandatory checkbox prevents accidental destructive actions. Post-action success state shows audit event ID for traceability.
- Startup Wizard allows back navigation and skip (if ABN + Terms completed).
- DetailPanel supports Escape key to close, plus backdrop click dismiss and explicit close button.
- GlobalSearch modal supports Escape to close.
- NotFound page provides both "Go Home" and "Go Back" buttons.
- BAS Workflow "Back to BAS Workflow" link appears when navigating from workflow sub-pages.
- Sidebar is collapsible to icon-only mode.
- CSV import has a cancel button and shows a preview before committing.

**Gaps:**
- No undo for mutations. Reconciliation, BAS lodgment, period locking, ledger entry posting, and evidence uploads are all irreversible. No draft auto-save.
- No confirmation on navigation away from forms with unsaved changes. BAS adjustments form, ledger entry modal, and settings pages do not warn about losing in-progress edits.
- Tour is one-directional. The 22-step guided tour does not support going back to previous steps or replaying individual steps.
- No "recently viewed" or "history" feature to help users return to previously accessed periods, entries, or pages.
- Logout is immediate with no confirmation dialog, even when unsaved work may exist.

---

### H4. Consistency and Standards -- 8 / 10

**Strengths:**
- CVA-based component library ensures consistent Button variants (default, destructive, outline, secondary, ghost, link) and sizes (default, sm, lg, icon) across all pages.
- Badge component provides standardised status variants plus specialised badges (PeriodStatusBadge, ReconciliationStatusBadge, VarianceStatusBadge, IntegrationStatusBadge).
- Card/CardHeader/CardContent/CardTitle layout pattern used uniformly across all content pages.
- Page header pattern is consistent: `<h1>` title + `<p>` subtitle + HelpPanel button, right-aligned.
- Toast notification API is consistent: `showSuccess(title, message)`, `showError(title, message)`.
- Icon library is exclusively Lucide React throughout -- no mixed icon sets.
- Colour system uses Tailwind semantic tokens: `text-muted-foreground`, `bg-accent`, `text-primary`, `border-destructive`.
- RBAC gating consistently uses `useIsReadOnly()` hook to conditionally render action buttons.
- `aria-label` attributes on icon-only buttons throughout.
- Full dark mode with HSL colour token inversion, system preference detection with user override (Light/Dark/System).

**Gaps:**
- `COLORS` constant (chart hex colours) copy-pasted across Dashboard, BasPage, LedgerPage, and ReconciliationPage. Should be extracted to a shared module.
- `ChartTooltip` component duplicated across 4 files with minor variations. Should be a shared component.
- Three modal patterns in use: `IrreversibleActionModal` (custom), `DetailPanel` (slide-out), inline `<dialog>` elements. Should standardise on fewer patterns.
- Navbar height discrepancy: `h-14 lg:h-28` means 56px on mobile but 112px on desktop -- an unusually large jump.
- Modal widths vary (`max-w-lg`, `max-w-xl`, `max-w-2xl`) across different modals with inconsistent internal spacing.
- Card hover states inconsistent: some cards have `hover:shadow-md`, others have `hover:bg-muted/50`, most have none.

---

### H5. Error Prevention -- 7 / 10

**Strengths:**
- IrreversibleActionModal: scope display showing exactly what will be affected, delta preview, warning levels, mandatory checkbox, loading state to prevent double-clicks.
- ABN/ACN validation validates on blur with format checking.
- CSV import validation shows a preview table with per-row error highlighting before committing.
- Button loading state disables the button and shows a spinner during mutations, preventing double-submission.
- Read-only mode (REGULATOR_READONLY role) hides all mutation buttons entirely.
- Period status gating: BAS preparation and lodgment actions conditionally rendered based on period status.
- Destructive button variant uses red styling to signal danger before clicking.

**Gaps:**
- BAS adjustments form lacks field-level validation. Manual override fields accept free-form numeric input without min/max constraints, required-field indicators, or real-time validation feedback.
- No unsaved-changes warning when navigating away from forms with in-progress edits.
- BAS delete uses basic confirmation dialog rather than IrreversibleActionModal. Deleting a BAS is a high-consequence action.
- Ledger entry posting does not show a preview of the accounting impact before committing.
- No duplicate detection for ledger entries during CSV import.

---

### H6. Recognition Rather Than Recall -- 8 / 10

**Strengths:**
- ContextBar persistently displays Tenant > Organisation > Period, so users always know their current working context.
- PeriodSelector shows a dropdown with period labels, status badges, and version numbers.
- Sidebar navigation with descriptive labels and Lucide icons. Tooltips appear in collapsed mode.
- BAS Workflow stepper shows all five steps with current status.
- Badge components use colour coding to convey status at a glance.
- Dashboard "What Needs Doing" panel surfaces actionable items with priority sorting and overdue indicators.
- ATOBanner on each compliance page reminds users of ATO context.
- GlobalSearch results categorised by entity type with icons.

**Gaps:**
- No breadcrumb navigation beyond the ContextBar for deeply nested pages. Breadcrumb component exists but shows generic "Detail" for dynamic params rather than resolving entity names.
- No "recently viewed" list for quick access to previously visited entities.
- BAS field labels require users to recall which section they need. No "jump to section" navigation within the BAS page.
- Chart legends rely on colour alone without pattern differentiation for colourblind accessibility.

---

### H7. Flexibility and Efficiency of Use -- 7 / 10

**Strengths:**
- Global Search (Cmd+K / Ctrl+K) provides a power-user shortcut for fast navigation across 9 entity types. AI mode adds natural-language query capability.
- CSV import in LedgerPage allows bulk data entry with preview and validation.
- AI Suggest in LedgerPage provides one-click AI categorisation for entry types with confidence score and reasoning.
- Sidebar collapse to icon-only mode gives experienced users more content space.
- Progressive disclosure in Sidebar and BAS page (`<details>` for optional sections) reduces noise.
- Quick Actions on Dashboard provide direct links to common tasks.
- Auto-prepare BAS in the workflow stepper automates the preparation step.
- Period auto-selection defaults to the most recent period.

**Gaps:**
- No customisable dashboard. Users cannot rearrange, hide, or add widgets.
- No table column customisation. Ledger, reconciliation, and other table views have fixed columns.
- No saved searches or filters. GlobalSearch does not support saving frequent searches.
- No bulk actions on tables. No multi-select for bulk delete, export, or status change.
- No keyboard shortcuts beyond Cmd+K for search.
- No personalised defaults for currency display, date format, or theme preference beyond dark mode.

---

### H8. Aesthetic and Minimalist Design -- 7 / 10

**Strengths:**
- Clean Tailwind design system with consistent spacing, border radius, and muted colour palette.
- Card-based layout provides clear visual grouping.
- Progressive disclosure via `<details>` on BAS page hides optional tax sections behind collapsible elements.
- Sidebar advanced groups hidden until needed, keeping initial navigation minimal.
- Badge sizing is compact and appropriate.
- Icon usage is restrained.
- White background with border-based card separation provides a professional, uncluttered appearance.

**Gaps:**
- Dashboard information density: 12 sections compete equally for attention with no visual hierarchy.
- BAS page length (~1,943 lines). Consider a tabbed or multi-step interface.
- Desktop navbar height (h-28 = 112px) consumes ~15% of a 768px viewport.
- ReconciliationPage shows both a bar chart AND a full variance table for the same data.
- Settings page is a single-scroll wall with 15+ cards. Needs tab-based organisation.
- Typography lacks hierarchy depth: significant jump from headings (text-3xl) to body text (text-sm) with little in between.
- Native HTML form inputs (`<select>`, `<input>`) look noticeably different from polished Button/Card components.

---

### H9. Help Users Recognise, Diagnose, and Recover from Errors -- 7 / 10

**Strengths:**
- ErrorBoundary catches React rendering errors and displays a user-friendly message with "Try Again" and "Reload Page" buttons.
- Toast error notifications provide immediate feedback with title and descriptive message (auto-dismiss after 8s).
- CSV import validation highlights per-row errors in the preview table.
- IrreversibleActionModal shows error messages inline when the action fails.
- Reconciliation variance display helps users identify discrepancies with percentage variance and status classification (MATCHED, UNDER, OVER).
- ABN validation shows specific error text.

**Gaps:**
- Generic error messages. Many API errors may surface as "Something went wrong" without actionable guidance.
- No error log accessible to users. If a user misses a toast, there is no error history or notification centre.
- Network error handling relies on retries without informing the user.
- BAS lodgment failure toast does not guide users on what to check or fix.
- ErrorBoundary displays raw error messages which may contain technical jargon.
- No "copy error details" button for support tickets.

---

### H10. Help and Documentation -- 9 / 10

**Strengths:**
- HelpPanel provides contextual help for 50+ pages, accessible via a button in the page header. Each page's help content includes: purpose, required inputs, key definitions, common mistakes, and acceptance conditions.
- 22-step guided tour covers Dashboard (6 steps), Periods (2), Ledger (1), BAS (3), Alerts (2), Obligations (1), Evidence (1), AI (3), Learn (1), and Settings (2).
- HelpPage serves as a comprehensive help centre with searchable topics, a "Getting Started" guide, keyboard shortcuts section, and expandable feature documentation.
- ATOBanner on every compliance page provides contextual ATO guidance with direct links to official ATO pages.
- Startup Wizard (8 steps) provides onboarding guidance.
- BAS Workflow acts as procedural documentation.
- ClearLearn module provides 20 built-in educational courses (62 lessons) across 4 modules on tax compliance topics.
- ATO Resources card on BasPage links to official ATO BAS guidance.

**Gaps:**
- Tour availability limited primarily to demo mode. Should be triggerable on-demand for any user.
- No in-field tooltips on BAS form fields.
- No video or animated tutorials.
- No "What's New" changelog for users to discover new features after updates.

### Heuristic Score Summary

| # | Heuristic | Score | Key Factor |
|---|-----------|-------|------------|
| H1 | Visibility of System Status | 8/10 | Strong toast + skeleton system; inconsistent loading patterns |
| H2 | Match Between System and the Real World | 9/10 | Excellent ATO terminology alignment; minor enum label issues |
| H3 | User Control and Freedom | 6/10 | Good confirmation modals; no undo, no unsaved-changes warning |
| H4 | Consistency and Standards | 8/10 | Strong component library; chart code duplication, mixed modal patterns |
| H5 | Error Prevention | 7/10 | IrreversibleActionModal is excellent; BAS fields lack validation |
| H6 | Recognition Rather Than Recall | 8/10 | ContextBar + badges + workflow stepper; no breadcrumbs, no jump-nav |
| H7 | Flexibility and Efficiency of Use | 7/10 | Global search + CSV import + AI; no customisation or bulk actions |
| H8 | Aesthetic and Minimalist Design | 7/10 | Clean Tailwind system; dashboard density, navbar height, BAS length |
| H9 | Help Users Recognise/Diagnose/Recover from Errors | 7/10 | ErrorBoundary + toasts; generic messages, no error history |
| H10 | Help and Documentation | 9/10 | Exceptional HelpPanel + tour + ATO banners; tour replay, no tooltips |
| | **Weighted Average** | **7.4/10** | |

---

## 3. Information Architecture & Navigation

### 3.1 Sidebar Grouping: Do Now / Manage / Review / Setup

**Structure** (from `Sidebar.tsx`):

| Group | Items | Advanced-gated? |
|-------|-------|----------------|
| **Do Now** | Dashboard, Workflow, Alerts, Obligations | No |
| **Manage** | Periods, BAS, Ledger, Accounts, Allocations, Reconciliation, Tax Calc | Yes (entire group) |
| **Review** | Evidence, Audit Log, AI Insights, Learn, Incidents | Yes (entire group) |
| **Setup** | Integrations, Settings, Team, Billing, PayTo, Trust Accounts, Regulator, Reg. Tokens, ATO Monitor | Mixed |

The four-group model maps well to a compliance practitioner's mental model, which naturally splits into urgency-driven triage, core data work, audit/oversight, and configuration. This is stronger than a flat alphabetical list or a purely object-oriented grouping.

**Strengths:**
- "Do Now" as the top group encodes urgency prioritisation. The user sees Alerts and Obligations before Ledger or BAS.
- "Workflow" in Do Now (not Manage) is correct -- it is a cross-cutting orchestration page, not a data management page.
- The grouping supports the quarterly BAS cadence: start in Do Now (check deadlines), move to Manage (enter data, reconcile), then Review (generate evidence), then occasionally Setup.
- Labels describe actions or outcomes, not abstract categories: "Workflow" (not "Steps"), "Alerts" (not "Notifications"), "Tax Calc" (not "Calculator").

**Friction Points:**
- **F1**: "Manage" has 7 items. For a small-business user who only cares about BAS and Ledger, seeing Tax Calc, Allocations, and Reconciliation as equal peers may cause cognitive overload. Consider a sub-group or visual sub-dividers within Manage.
- **F2**: "Setup" has up to 9 items, making it the longest group. PayTo, Trust Accounts, Regulator, Reg. Tokens, and ATO Monitor are advanced/niche features. These could be nested under a single "Advanced Setup" expander.
- **F3**: "Incidents" in the Review group may confuse users who expect it near "Alerts" (both are compliance event types). An Alert that escalates to an Incident requires navigating from Do Now to Review.

### 3.2 Progressive Disclosure -- Wizard-Gated Feature Hiding

**Pre-wizard** (8 items, 2 groups):
- **Do Now**: Dashboard, Workflow, Alerts, Obligations
- **Setup**: Integrations, Settings, Team, Billing

**Post-wizard** (24+ items, 4 groups): Full navigation revealed.

This progressive disclosure reduces the initial navigation surface by 67%. The wizard itself educates users about the features they unlock. The `advanced` flag is declarative (a boolean on `NavGroup` and `NavItem` interfaces), making it trivial to add or remove items from progressive disclosure.

**Friction Points:**
- **F4**: No intermediate disclosure state. A user who completes the wizard but has not connected integrations or created periods sees all 25+ items, including Reconciliation and Evidence that are meaningless without data. Consider progressive unlock based on data availability.
- **F5**: The "Learn" module is gated by `learnModuleEnabled`, not by `wizardDone`. The interaction between these two gates is correct but non-obvious.

### 3.3 Mobile Navigation -- 5-Tab Bottom Bar

| Tab | Type | Children |
|-----|------|----------|
| **Home** | Direct link to `/` | None |
| **Finance** | Sub-menu | Periods, Ledger, Tax Calc, Accounts, Allocations, Reconciliation, Trust, PayTo |
| **Comply** | Sub-menu | BAS, Evidence, Obligations, Alerts, Incidents |
| **Insights** | Sub-menu | AI Chat, Learn |
| **More** | Sub-menu | Settings, Integrations, Audit Log, Regulator, Profile, Help, Sign Out |

The 5-tab model follows iOS/Android conventions. Sub-menus render as a 4-column grid sliding up from the bottom with progressive disclosure filtering.

**Friction Points:**
- **F6**: "Finance" has 8 children. Ledger and Reconciliation are marked "Desktop Only", creating frustration when tapped.
- **F7**: "Workflow" from the desktop sidebar is absent from the mobile tab bar entirely. The guided BAS stepper -- arguably the most important page -- requires navigating via the Dashboard's "Continue BAS Workflow" button. Should be accessible from the Comply tab.
- **F8**: The sub-menu overlay has no scroll indicator for future growth.

### 3.4 Context Bar -- Org > Period Hierarchy

The Context Bar renders as a persistent dark strip (`bg-slate-800`) showing `[Tenant Name] > [Organisation Name] > [Period Selector dropdown]`. The PeriodSelector persists across pages via `PeriodContext` stored in `localStorage`.

**Strengths:**
- Persistent hierarchy indicator tells the user their exact operational context at all times.
- Period version number (`v{selectedPeriod.version}`) displayed for audit purposes.

**Friction Points:**
- **F9**: Context Bar is visible on pages where "period" has no meaning (Settings, Profile, Help). Consider hiding the Period Selector on non-period-scoped pages.
- **F10**: Selecting a period navigates to `/periods?periodId=X`, which disrupts flow if the user is on another page. Period change should filter the current page in-place.
- **F11**: On mobile, the Tenant > Org > Period chain may overflow horizontally on narrow screens. No explicit truncation or responsive handling.

### 3.5 Breadcrumbs

The Breadcrumb component splits `location.pathname` on `/` and maps segments to labels via `ROUTE_LABELS`. Includes a "Back" button using browser history and a Home icon.

**Friction Points:**
- **F12**: For pages with `?from=workflow` parameters, the breadcrumb does not reflect workflow context. Creates two competing "back" mechanisms.
- **F13**: "Detail" label for dynamic params is generic. Should resolve to entity names (e.g., "Q4 FY2025" instead of "Detail").
- **F14**: Two-item breadcrumbs (e.g., "Home > Alerts") add visual noise without navigational value. Consider a minimum depth of 3 to trigger rendering.

### 3.6 Deep Linking

| Feature | Deep Link Support | Notes |
|---------|------------------|-------|
| Period detail | `/periods/:periodId` | Full support |
| BAS by ID | `/bas?basId=X` | Via search params |
| BAS by period | `/bas?periodId=X` | Via search params |
| Ledger filtered by period | `/ledger?periodId=X` | Via search params |
| Ledger filtered by entry | `/ledger?entryId=X&periodId=X` | Via search params |
| Workflow by period | `/workflow?periodId=X` | Via search params |
| Periods by status | `/periods?status=OPEN` | Via Dashboard stat card links |
| Reconciliation by period | `/reconciliation?periodId=X` | Via search params |
| Alerts (filtered) | No URL params for filters | Severity/acknowledged filters are state-only |

**Friction Points:**
- **F18**: Alert severity filters are component state only, not reflected in the URL. Cannot bookmark or share filtered views.
- **F19**: BAS history detail panel is triggered by state, not a URL param. Cannot deep link to a specific BAS history entry.
- **F20**: Global search modal is stateless -- no `/search?q=GST` URL.

---

## 4. Task Flows & User Journeys

### 4.1 Quarterly BAS Lodgment (Primary Flow)

**Flow**: Ingest -> Review Ledger -> Reconcile -> Prepare BAS -> Review Fields -> Lodge -> Track Payment

| Step | Page(s) | Action | Friction | Delight |
|------|---------|--------|----------|---------|
| 1. Check deadline | `/workflow` | User sees deadline countdown | -- | Colour-coded urgency with GIC/FTL penalty info |
| 2. Select period | `/workflow` | Period selector auto-selects most needing work | -- | Smart auto-selection |
| 3. Pull data | `/workflow` Step 1 | "Pull Data" button triggers ingest sweep | No progress indicator for imported transaction count | -- |
| 4. Review ledger | `/ledger?from=workflow` | Filter, search, sort entries | DesktopOnlyBanner on mobile | -- |
| 5. Allocate taxes | `/allocations?from=workflow` | Calculate and execute allocations | DesktopOnlyBanner on mobile | -- |
| 6. Reconcile | `/reconciliation?from=workflow` | Run reconciliation, review variances | DesktopOnlyBanner on mobile | -- |
| 7. Prepare BAS | `/bas?from=workflow` | Auto-prepare from ledger data | -- | Auto-prepare BAS (eliminates manual step) |
| 8. Review fields | `/bas?basId=X` | Review W1-W5, G1-G20, 1A, 1B, Label 9 | Dense field list | -- |
| 9. Adjust fields | `/bas` | Manual adjustments collapsible form | Raw field names in adjustment form | -- |
| 10. Record BAS | `/bas` | "Record BAS" -> confirmation dialog | -- | Clear warning that this does NOT submit to ATO |
| 11. Lodge with ATO | External (ATO Business Portal) | User opens ATO portal link, lodges manually | Context switch to external site, no pre-fill | -- |
| 12. Confirm ATO ref | `/bas` | Enter ATO reference number in modal | -- | Audit trail completion |
| 13. Track payment | `/evidence` | Evidence pack shows BAS + payment status | -- | -- |
| 14. Return to workflow | `/workflow` | "Back to BAS Workflow" link | Back link can be lost after multi-page nav | -- |

**Overall flow rating: 7/10.** The guided workflow stepper and auto-prepare are excellent. The mid-flow friction is the ATO context switch (unavoidable until SBR integration). The `from=workflow` back-link pattern is fragile across multi-page navigation.

**Key Recommendation:** Add a persistent "Workflow Progress" floating widget or mini-stepper that appears on all pages when `?from=workflow` is present, showing which step the user is on and enabling one-click return.

### 4.2 New Period Setup

**Flow**: Create period -> Add/import ledger entries -> Allocate tax -> Lock period

| Step | Page(s) | Action | Friction |
|------|---------|--------|----------|
| 1. Create period | `/periods` | Click "Create Period", select type + dates | -- |
| 2. View period | `/periods/:periodId` | See period detail, reconciliation status | DesktopOnlyBanner on mobile |
| 3a. Post entry | `/ledger` | Manual "Post Entry" form | Must select period separately (not auto-populated from Context Bar) |
| 3b. Import CSV | `/ledger` | Upload CSV file | -- |
| 3c. Auto-ingest | `/workflow` or Dashboard | Trigger ingest sweep | -- |
| 4. Allocate | `/allocations` | Calculate allocations, review gaps, execute | Must navigate to Allocations separately; no CTA from period detail |
| 5. Reconcile | `/reconciliation` | Verify balances match | -- |
| 6. Lock period | `/periods/:periodId` | "Lock Period" with irreversible action modal | -- |

**Overall flow rating: 6/10.** The flow works but lacks guidance. Unlike the BAS Workflow, there is no stepper for period setup. A new user must discover the sequence through trial and error.

**Key Recommendation:** Add a "Period Setup Checklist" to PeriodDetailPage showing: entries posted (0/N), allocations calculated (yes/no), reconciliation status (pending/balanced), with links to each step.

### 4.3 Alert Triage

**Flow**: Dashboard alert badge -> Alerts page -> Filter -> Acknowledge/resolve -> Evidence

| Step | Page(s) | Action | Friction |
|------|---------|--------|----------|
| 1. Notice alert | `/` (Dashboard) | Stat card shows count; "What Needs Doing" shows alert banner | -- |
| 2. Navigate | Click "Review" button | Navigates to `/alerts` | -- |
| 3. Filter | `/alerts` | Severity filters + acknowledged toggle | Filters not in URL (not bookmarkable) |
| 4. Review | `/alerts` | ComplianceAlert shows rule, severity, evidence, remediation | -- |
| 5. Acknowledge | `/alerts` | "Acknowledge" button with reason text input | Alert disappears from list after acknowledging (default hides acknowledged) |
| 6. Navigate to evidence | Not directly linked | Must manually navigate to Evidence page | No direct "Create evidence" or "View related period" link from an alert |

**Overall flow rating: 7/10.** Alert discovery on Dashboard is excellent. The main gap is lack of forward navigation from an alert to related entities.

**Key Recommendation:** Add contextual links to each alert: "View Period", "View Ledger Entries", or "Generate Evidence Pack" based on the alert's `entityType` and `entityId`.

### 4.4 Agent Multi-Client Workflow

**Flow**: Login -> Switch org -> Review compliance -> Generate evidence -> Switch next

| Step | Page(s) | Action | Friction |
|------|---------|--------|----------|
| 1. Login | `/login` | Standard JWT auth | -- |
| 2. View clients | `/clients` | Agent Clients page shows all accessible orgs with stats | -- |
| 3. Switch org | Navbar `OrganisationSwitcher` | Dropdown shows orgs with ABN, access level | Switching reloads data but does not change URL. Contextual confusion if on /clients. |
| 4. Review compliance | `/` (Dashboard) | Dashboard shows that client's data | -- |
| 5. Generate evidence | `/evidence` | Generate evidence pack | -- |
| 6. Switch to next | Navbar `OrganisationSwitcher` | Repeat from step 3 | No "batch" view across all clients. Must switch one by one. |

**Overall flow rating: 6/10.** The OrganisationSwitcher is well-designed for individual client access. The major gap is no cross-client compliance dashboard for agents managing 20+ clients.

**Key Recommendation:** Add an "Agent Dashboard" showing a table of all client organisations with compliance status (next deadline, alert count, open periods), sortable and filterable. Should be the landing page for AGENT role users.

### 4.5 Mobile Check-In

**Flow**: Dashboard -> Check alerts -> Review obligations

| Step | Page(s) | Action | Friction |
|------|---------|--------|----------|
| 1. Open app | `/` | Dashboard loads | Charts may render poorly on narrow screens |
| 2. Check alerts | Comply > Alerts | Alerts page renders fully on mobile | Works well |
| 3. Review obligations | Comply > Obligations | Renders fully on mobile | -- |
| 4. Check BAS status | Comply > BAS | DesktopOnlyBanner | Core page flagged as not mobile-friendly |
| 5. Check ledger | Finance > Ledger | DesktopOnlyBanner | Desktop Only |
| 6. Navigate workflow | No mobile tab | Must use Dashboard CTA | Workflow absent from mobile nav |

**Overall flow rating: 5/10.** Mobile check-in works for alert triage, but any actual compliance work hits the DesktopOnlyBanner wall. The mobile experience is effectively read-only for the most important features.

### 4.6 Onboarding & First-Time Experience

**Eight-Step Wizard:**

| Step | Title | Required? | Assessment |
|------|-------|-----------|------------|
| 0 | Welcome | No | "Load Sample Data" option provides instant time-to-first-value |
| 1 | Business Identity | ABN required | ABN checksum validation using official ATO algorithm |
| 2 | Connect Your Software | No | Groups by category; ConnectorConnectModal handles OAuth2/API Key |
| 3 | Automated Ingestion | No | Frequency + tax type selection |
| 4 | PayTo Setup | No | Provider selection; BSB/Account validation |
| 5 | Terms & Consent | Required | ToS + Privacy Policy with scrollable text + checkboxes |
| 6 | Education | No | ClearLearn toggle with course preview badges |
| 7 | Ready | No | Summary card with contextual next-step buttons |

The minimum path requires 3 screens (Welcome, Business Identity, Terms). Steps 3 (Auto-Ingest) and 4 (PayTo) are advanced features that most new users will not understand yet.

**Time to First Value:**

| Path | Steps | Time Estimate |
|------|-------|---------------|
| Demo mode (auto-login) | Open app -> Dashboard with sample data | ~3 seconds |
| Demo mode (wizard path) | Signup -> Wizard -> "Load Sample Data" -> Skip to Terms -> Dashboard | ~60 seconds |
| Production (fast path) | Signup -> ABN -> Terms -> Dashboard -> Create period -> Post entry | ~3-5 minutes |
| Production (full setup) | All 8 wizard steps -> Connect integration -> Pull data | ~10-15 minutes |

**Post-Wizard Flow:**
1. MFA prompt (modal recommending MFA setup)
2. Dashboard landing with "What Needs Doing" panel
3. Guided tour (22 steps, auto-starts in demo mode)

**Friction Points:**
- The DemoGuide and Guided Tour are demo-mode only. Production users who complete the wizard get no onboarding guidance beyond the MFA prompt. Consider a lighter-weight "Getting Started" checklist for production users.
- Three overlapping onboarding mechanisms in demo mode (MFA prompt, DemoGuide, Tour) can be confusing.
- Step progress indicator uses 9px text for step labels, which is likely too small.

### 4.7 Mobile Gap Analysis

| Page | Current Banner | Remove Banner? | Mobile Effort | Business Impact |
|------|---------------|----------------|---------------|-----------------|
| BAS | Yes | **Yes** | Low (already works -- vertical field list) | **High** (core workflow) |
| Period Detail | Yes | **Yes** | Low (status page) | **High** (period lifecycle) |
| Reconciliation | Yes | **Yes** | Medium (needs card layout) | **Medium** (pre-BAS check) |
| Allocations | Yes | No (reduce to "tip") | Medium (needs card layout) | **Medium** (pre-BAS step) |
| Ledger | Yes | No (reduce to "tip") | High (needs card view) | **Medium** (data entry) |

BAS, Period Detail, and Reconciliation pages should have their DesktopOnlyBanner removed. The BAS page is already mobile-functional (vertical field list, horizontal scroll on history table, grid collapses to 1 column). Period Detail is a status page that works well as summary cards. Reconciliation needs a card-based mobile layout but is fundamentally a read-heavy page.

---

## 5. Visual Design & Components

### 5.1 Design System Inventory

**Current Components:**

| Component | Variants | Status |
|-----------|----------|--------|
| Button | 6 (default, destructive, outline, secondary, ghost, link) x 4 sizes | Complete |
| Card | 5 sub-components (Card, Header, Title, Description, Content, Footer) | Complete |
| Badge | 6 generic + 4 domain-specific status badges | Complete |
| Breadcrumb | Auto-generated from route | Complete |
| Pagination | Previous/Next with page indicator | Complete |
| AccessibleChart | Recharts wrapper | Complete |
| Toast | 4 types (success, error, warning, info) | Complete |

**Missing Components:**

| Component | Impact | Pages Affected |
|-----------|--------|----------------|
| Input (CVA-based) | High | Settings, BAS, Wizard, all forms |
| Select (CVA-based) | High | Settings, BAS, Integrations |
| Textarea (CVA-based) | Medium | AI chat, notes |
| DataTable (shared) | Medium | Ledger, Audit, Evidence, BAS |
| EmptyState (unified) | Medium | All pages |
| Tabs | Medium | Settings (critical for refactor) |

### 5.2 Brand Identity

The platform uses raw Tailwind defaults -- navy primary (`hsl(222.2 84% 11.2%)`), gray secondary. Every shadcn/ui starter template looks identical. For a financial compliance product, brand identity is trust. BAS agents evaluating this will unconsciously compare it to Xero (distinctive teal), MYOB (purple), and QuickBooks (green). ClearCompliance currently has no visual signature.

**Recommendation:** Define 1-2 brand colours beyond defaults. Apply to navbar, primary buttons, and stat card icons. The logo exists -- extend its palette into the UI.

### 5.3 Typography

Page titles are `text-3xl font-bold` (~30px). Card titles are `text-2xl font-semibold` (~26px). Body text is `text-sm` (~14px). There is a significant jump from headings to body text with very little in between. Section headers within cards, labels, and supporting text all blur together at `text-sm`.

**Recommendation:** Add a `text-base font-medium` tier for section headers within cards. Use `text-sm text-muted-foreground` for metadata/timestamps. Consider a slightly larger base font (15px) -- compliance content is dense and readability matters.

### 5.4 Form Inputs

Settings and BAS pages use raw `<select>` and `<input>` elements with minimal styling. These look noticeably different from the polished Button/Card components, undermining perceived quality.

**Recommendation:** Create `Input`, `Select`, and `Textarea` UI primitives with the same CVA pattern as Button. Consistent focus rings, hover states, error states, and disabled states.

### 5.5 Charts

Recharts tooltips, legends, and axes use default styling. Custom `ChartTooltip` exists but charts do not feel integrated into the design system. Axis labels, gridlines, and legend positioning look generic.

**Recommendation:** Muted gridlines (`stroke: var(--border)`), rounded bar corners, branded colour ramp instead of rainbow palette. Consistent tooltip card styling. Extract `ChartTooltip` and `COLORS` to shared modules.

### 5.6 Empty States

Some pages show "No data yet" text, others show dashed border boxes, others show nothing. Inconsistent first impressions for new users.

**Recommendation:** Design a single `EmptyState` component with icon + heading + description + CTA button. Apply consistently across all pages. Dashboard should have a dedicated "Welcome" state before wizard completion.

### 5.7 Settings Page

15+ cards in a single vertical scroll: Organisation details, user profile, data mode toggle, MFA, feature toggles, ingestion config, financial year rules, payments, desktop settings, navigation, appearance, app info, and demo data management. No user can find what they need without excessive scrolling.

**Recommendation:** Tab-based Settings page with 4-5 groups: Organisation, Account & Security, Features & Automation, Appearance, Developer/Demo.

### 5.8 Status Communication

Badges for every domain state (period, BAS, integration, obligation, reconciliation). Colour-coded severity (critical/error/warning/info). Contextual banners for mode (demo, offline, read-only, re-engagement, session expiry). This is well-designed.

The `VarianceStatusBadge` colour semantics are particularly well-designed: UNDER uses `destructive` (red) correctly signalling financial risk (ATO penalties); OVER uses `warning` (amber) for lower-risk attention; MATCHED uses `success` (green) for compliance.

### 5.9 Dark Mode

Full class-based dark mode with proper HSL colour token inversion. System preference detection with user override (Light/Dark/System). Not just "add opacity" -- actual design tokens for dark. This is a strength.

---

## 6. Accessibility

### 6.1 Keyboard Navigation

**Strengths:**
- All interactive elements use native HTML elements, reachable via Tab key.
- Sidebar uses `<Link>` elements with `aria-current="page"` on active item.
- Sidebar collapse toggle has `aria-label` ("Expand sidebar" / "Collapse sidebar").
- Sidebar group headers use `<button>` with `aria-expanded`.
- Skip-to-content link provided.
- Keyboard navigation with visible focus rings on `Button` component.
- 44px minimum touch targets on mobile (WCAG 2.5.5).
- `useFocusTrap` hook available for modals.

**Gaps:**

| ID | Severity | Issue |
|----|----------|-------|
| G1.1 | P0 | `IrreversibleActionModal` lacks focus trapping. Tab can escape to elements behind overlay. No Escape key handler. |
| G1.2 | P0 | `ConfirmAtoModal` has `autoFocus` but no Escape handler and no focus trap. |
| G1.3 | P1 | `HelpPanel` overlay has no Escape key handler and no focus trap. |
| G1.4 | P1 | `TourOverlay` sets `aria-hidden="true"` on entire container, hiding content from screen readers. Click handler not keyboard-accessible. |
| G1.5 | P2 | Chart elements (Recharts pie segments with `cursor="pointer"` and `onClick`) are SVG elements not focusable via keyboard. |
| G1.6 | P2 | Table rows with `onClick` handlers are `<tr>` elements not natively focusable. No `tabIndex`, `role="button"`, or `onKeyDown`. |

### 6.2 Screen Reader Support

**Strengths:**
- Dashboard uses `role="main"` with `aria-label="Dashboard"`.
- Sidebar has `role="navigation"` with `aria-label="Main navigation"`.
- Mobile sidebar has `role="dialog"`, `aria-modal="true"`, `aria-label="Navigation menu"`.
- Mobile tab bar has `role="tablist"` with `aria-label`, each tab has `role="tab"` with `aria-selected`.
- `StatCard` uses `role="region"` with dynamic `aria-label` including loading state.
- Loading states use `role="status"` with `aria-busy="true"` in multiple pages.
- Decorative icons use `aria-hidden="true"`.
- Audit chain verification uses `aria-live="polite"`.
- AI chat area uses `aria-live="polite"`.
- Tables use `aria-label` for identification.
- Error messages use `role="alert"` across 14+ instances.
- Workflow step cards have `aria-label="Step N: Title -- Complete/In progress/Pending"`.
- Progress bar has `role="progressbar"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax`.
- Overdue banner has `role="alert"`.

**Gaps:**

| ID | Severity | Issue |
|----|----------|-------|
| G1.7 | P0 | Tables lack `<caption>` elements. Several tables in regulator portal and evidence page lack any label. |
| G1.8 | P1 | Badge components use `<div>` with no ARIA role. Most status badges lack `role="status"`. |
| G1.9 | P1 | Toast notifications lack `role="alert"` or `aria-live="assertive"`. Screen readers not notified of transient feedback. |
| G1.10 | P2 | Pagination component lacks announcement of current page state. |
| G1.11 | P2 | `ComplianceAlert` expand/collapse button has no `aria-expanded`. |

### 6.3 Colour Contrast

**Strengths:**
- Light mode: `--foreground` near-black on white -- exceeds 4.5:1 AA ratio.
- Dark mode: light foreground on dark background -- exceeds 4.5:1.

**Gaps:**

| ID | Severity | Issue |
|----|----------|-------|
| G1.12 | P1 | `--muted-foreground` in light mode (~#6b7280 on white) yields ~4.48:1, failing AA for normal text (14px). Used extensively. |
| G1.13 | P1 | Warning badge variant (yellow-800 on yellow-100) yields ~3.8:1, failing AA for small text. |
| G1.14 | P2 | Chart green (#22c55e) vs amber (#f59e0b) difficult to distinguish for deuteranopic users. No pattern fills supplement colour. |
| G1.15 | P2 | Dark mode badge variants not separately defined. |

### 6.4 Focus Indicators

**Gaps:**

| ID | Severity | Issue |
|----|----------|-------|
| G1.16 | P1 | Sidebar `<Link>` elements have no explicit `focus-visible` ring styles. |
| G1.17 | P1 | Mobile tab bar `<button>` elements have no focus indicator styles. |
| G1.18 | P2 | Clickable table rows have no focus indicator (not even focusable). |

### 6.5 Form Accessibility

**Strengths:**
- Login page uses `htmlFor`/`id` associations.
- Ledger post-entry modal uses `htmlFor`/`id` on all fields.
- Required fields marked with `<span className="text-destructive">*</span>`.
- `aria-required="true"` on select elements.
- Validation error messages use `role="alert"`.

**Gaps:**

| ID | Severity | Issue |
|----|----------|-------|
| G1.20 | P1 | BAS manual adjustments form fields use implicit label association (wrapping) without `id`/`htmlFor`. |
| G1.21 | P1 | Wizard PayTo step labels not formally linked to inputs. |
| G1.22 | P2 | Evidence page download format toggle lacks `role="radiogroup"`/`role="radio"` semantics. |
| G1.23 | P2 | CSV import file input has no explicit label. |

### 6.6 Motion and `prefers-reduced-motion`

| ID | Severity | Issue |
|----|----------|-------|
| G1.24 | P0 | No `prefers-reduced-motion` media query anywhere in the codebase. Animations include `animate-pulse`, `animate-spin`, `animate-in`, `transition-all`, and Recharts SVG animations. WCAG 2.3.1 failure. |

**Recommendation:** Add `@media (prefers-reduced-motion: reduce)` in `index.css` that disables all animations and sets `transition-duration: 0.01ms`.

---

## 7. Performance

### 7.1 Loading States

**Strengths:**
- Rich skeleton component library: `Skeleton`, `SkeletonText`, `SkeletonCard`, `SkeletonTable`, `SkeletonStatCard`, `DashboardSkeleton`, `TablePageSkeleton`.
- Dashboard uses inline `animate-pulse` skeleton elements for stat card values.
- `Button` component has built-in `loading` prop with `Loader2` spinner.
- CSV import shows progress bar with percentage.

**Gaps:**
- The `DashboardSkeleton` and `TablePageSkeleton` components exist but are not actually used in rendered pages. The rich skeleton library is underutilised.
- No optimistic updates. All mutations wait for server response before updating UI.
- No intermediate "Processing..." state for long-running operations between button click and toast.

### 7.2 React Query Configuration

- `staleTime: 60s` -- queries remain fresh for 1 minute. Appropriate for compliance data.
- `retry: 1` for queries, `retry: 0` for mutations. Correct for write operations.
- `refetchOnWindowFocus: false` -- prevents unexpected data flickering. Appropriate.
- No `gcTime` configured (default 5 minutes). For large datasets, stale cached data consumes memory unnecessarily.
- Query invalidation cascade not systematically applied. Manual `queryClient.invalidateQueries` used in some places but not consistently.

### 7.3 Heavy Pages

| Page | Lines | Concern |
|------|-------|---------|
| BAS | ~1,943 | Multiple independent sections could be lazy-loaded sub-components. Inline modals. |
| Dashboard | ~1,048 | 5 Recharts components rendered simultaneously. Charts render even when data empty. |
| Ledger | ~1,304 | CSV import modal with validation logic. Client-side sorting on full array every render. |

### 7.4 Bundle Size & Code Splitting

- Vite production build: 1,330 kB JS, 63 kB CSS.
- **No code splitting or lazy loading is used for any route.** All 50+ page components are imported synchronously in `App.tsx`. `React.lazy()` with `Suspense` should be used for route-level splitting.
- Recharts is imported in at least 3 pages. Without tree-shaking verification, the full library may be included in the bundle.
- `BasWorkflowPage` itself is ~470 lines (~8 kB unminified), <2 kB gzipped after tree-shaking. Negligible impact. It reuses existing hooks so React Query deduplicates and caches requests.

### 7.5 Chart Re-render Performance

Chart data is computed with `useMemo` on Dashboard and BAS pages (good). `ResponsiveContainer` handles resize events internally. However, `ChartTooltip` is defined as an inline function creating new references on every render. Should be extracted to a module-level component or wrapped in `React.memo`.

### 7.6 Data Visualisation Considerations

**Chart Types & Appropriateness:**

| Chart | Location | Type | Assessment |
|-------|----------|------|------------|
| Period Status | Dashboard | Donut (Pie) | Appropriate. Small category count suits a donut. |
| Alert Severity | Dashboard | Horizontal Bar | Appropriate. Enables precise value comparison. |
| Obligation Status | Dashboard | Donut (Pie) | Appropriate. Shows proportional distribution. |
| Tax Account Balances | Dashboard | Vertical Bar | Appropriate. Compares distinct account balances. |
| BAS Payment Trend | Dashboard + BAS | Area | Good. Shows trend with gradient fills. Dual series. |
| Entries by Type | Ledger | Donut (Pie) | Acceptable for 3-5 types; consider horizontal bar for more. |
| Debits vs Credits | Ledger | Vertical Bar | Appropriate. Simple two-value comparison. |

**Colour Encoding:**

The COLORS palette maps semantic meaning within individual charts (blue=OPEN, green=LOCKED, amber=WARNING, red=OVERDUE, etc.), but "blue" means different things across charts (OPEN periods, PENDING obligations, INFO alerts). This semantic overloading reduces interpretive value. No pattern fills or texture differentiation is used, violating WCAG 1.4.1.

**Mobile Chart Rendering:**

Fixed chart heights (200-280px) are not responsive to viewport height. On 360px-wide phones, charts occupy nearly the full viewport width. Pie chart labels (`fontSize: 10`) can overlap with 3+ segments. All 5 dashboard charts in single-column on mobile create ~1,400px of charts requiring extensive scrolling.

---

## 8. Recommendations & Roadmap

### 8.1 P0 -- Fix Immediately (Compliance/Legal Risk)

| ID | Issue | Component | Effort |
|----|-------|-----------|--------|
| G1.1 | Focus trapping in IrreversibleActionModal | `IrreversibleActionModal.tsx` | 2h |
| G1.2 | Focus trapping + Escape in ConfirmAtoModal | `BasPage.tsx` | 1h |
| G1.24 | Add `prefers-reduced-motion` CSS (WCAG 2.3.1) | `index.css` | 30m |
| G1.12 | Fix `--muted-foreground` contrast ratio to >= 4.5:1 | `index.css` | 30m |

**Total P0 effort: ~4 hours**

### 8.2 P1 -- Next Sprint (Usability & Accessibility)

| ID | Issue | Effort |
|----|-------|--------|
| H3-1 | Unsaved-changes warning (`useBlocker`) on BAS adjustments, ledger entry, settings | 4h |
| H5-2 | BAS manual adjustment field validation (min/max, required, inline errors) | 3h |
| H8-1 | Dashboard collapsible sections with user preference persistence | 4h |
| H3-4 | BAS delete should use IrreversibleActionModal, not basic dialog | 2h |
| G1.3 | Focus trap + Escape for HelpPanel | 1h |
| G1.4 | Make TourOverlay accessible | 3h |
| G1.6 | Keyboard support for clickable table rows | 4h |
| G1.9 | Add `aria-live` to ToastContainer | 30m |
| G1.13 | Fix warning badge contrast | 30m |
| G1.16 | Focus-visible ring on Sidebar links | 1h |
| G1.17 | Focus-visible ring on MobileTabBar buttons | 30m |
| G1.20 | Explicit htmlFor/id on BAS adjustment form fields | 1h |
| G3.1 | Dashboard section collapse/minimise | 4h |
| G3.5 | Colour-blind-friendly patterns in charts | 3h |
| G5.1 | Use DashboardSkeleton/TablePageSkeleton in actual pages | 2h |
| F7 | Add "Workflow" to mobile Comply tab | 30m |
| F36 | Remove DesktopOnlyBanner from BAS page | 30m |
| F10 | Context Bar period change filters current page in-place | 2h |

**Total P1 effort: ~37 hours (1 sprint)**

### 8.3 P2 -- Next Quarter (Enhancement)

**Navigation & Flows:**
- Persistent mini-stepper widget on workflow-linked pages (F15)
- Remove DesktopOnlyBanner from Period Detail (F28)
- Cross-client compliance dashboard for agents (F34)
- Forward links from alerts to related entities (F32)
- Alert severity filters in URL (F18)
- Period Setup Checklist on PeriodDetailPage

**Visual Design (Phase 1 -- Highest Impact, 4-6 hours):**
- Define brand colour palette (1-2 accent colours from logo)
- Create Input/Select/Textarea CVA primitives
- Create Tabs component
- Refactor Settings into 5 tabs

**Visual Design (Phase 2 -- Medium-High Impact, 3-4 hours):**
- Create unified EmptyState component
- Dashboard focus mode (collapse charts, elevate "What Needs Doing")
- Apply EmptyState to key pages

**Visual Design (Phase 3 -- Polish, 3-4 hours):**
- Chart theming (muted gridlines, brand colours, rounded corners)
- Standardise modal sizes (sm/md/lg)
- Card interaction states (clickable vs static)
- Success micro-animations on state changes

**Accessibility (P2):**
- Keyboard-accessible chart interactions (G1.5)
- `<caption>` on all data tables (G1.7)
- ARIA roles on Badge components (G1.8)
- `aria-live` on Pagination (G1.10)
- Dark mode badge variants (G1.15)
- Responsive chart heights for landscape (G2.12)
- Pattern fills for WCAG 1.4.1 compliance (G3.7)
- Chart skeleton placeholders during loading (G3.8)

**Performance (P2):**
- Route-level code splitting with `React.lazy` (G5.6)
- Optimistic updates for low-risk mutations (G5.2)
- Verify Recharts tree-shaking (G5.7)
- Configure `gcTime` for large query caches (G5.4)
- Extract ChartTooltip as memo'd shared component (G5.8)
- Shared DataTable component for Ledger, Audit, Evidence pages

**Trust & Compliance:**
- Inline re-verify button for evidence packs (G4.1)
- "Copy full hash" button for evidence/audit hashes (G4.2)
- Regulator portal data export (G4.3)
- Terms re-acceptance flow on version change (G4.6)

**Total P2 effort: ~90 hours (approximately 1 quarter)**

### 8.4 P3 -- Backlog (Polish)

- Session expiry soft warning at 15 minutes (H1)
- Logout confirmation when unsaved work exists (H3)
- Remove dead hamburger button code (H4)
- Audit date formatting for Australian convention (H4)
- Keyboard shortcuts beyond Cmd+K (H7)
- Customisable dashboard widgets (H7)
- Table column visibility toggle (H7)
- Password strength indicator on signup
- Per-integration sync state tracking
- BAS "jump to section" navigation (H6)
- "What's New" changelog in app (H10)
- In-field tooltips on BAS fields (H10)
- Tour replay for authenticated users (H10)
- Haptic feedback on mobile tab interactions (G2.7)
- Landscape-optimised wizard layout (G2.13)
- Consolidate colour semantics across chart types (G3.6)
- Consistent empty state design for charts (G3.9)
- Sidebar badge counts for alerts/obligations
- Footer enhancement (version, last sync, support link)
- Consolidated compliance snapshot for regulator (G4.4)
- Systematic query invalidation cascade (G5.5)

**Total P3 effort: ~45 hours**

### 8.5 Previously Fixed Issues

The following issues from earlier audits have been resolved:

| # | Issue | Status |
|---|-------|--------|
| 1 | Dashboard "All Clear" flash during loading | FIXED |
| 2 | Pie chart click navigation bug (index-based lookup) | FIXED |
| 3 | No error states on most pages | FIXED |
| 4 | Login/Signup labels missing `htmlFor` | FIXED |
| 5 | "View Transactions" shows fake data without upfront disclosure | FIXED |
| 6 | Team, Settings, Help not in Sidebar | FIXED |
| 7 | `window.confirm()` on two pages | FIXED |
| 8 | Role change fires immediately with no confirmation | FIXED |
| 9 | Team invite form is not a `<form>` element | FIXED |
| R1 | BasWorkflowPage lacked unit tests | FIXED (24 tests) |
| R2 | filteredGroups logic duplicated in Sidebar/MobileSidebar | FIXED (useFilteredNavGroups hook) |
| R3 | Progress bar inaccessible to screen readers | FIXED (role="progressbar" + ARIA) |

**Remaining lower-priority polish items (from earlier audit):**
- Billing "Coming Soon" buttons not touch-accessible (add visible text)
- Per-integration sync state tracking
- RegulatorTokensPage has no sidebar entry
- Dashboard stats flash "0" while loading (use skeleton placeholders)

---

## Appendix A: Competitive Benchmarking

### Where ClearCompliance Differentiates

Unique value propositions that no competitor matches:
1. **Cryptographic audit trail** with hash chain verification UI
2. **Evidence packs** with downloadable, verifiable compliance bundles
3. **Regulator portal** with read-only access tokens
4. **AI compliance tools** (anomaly detection, chatbot, forecasting) integrated into the workflow
5. **Tax trust accounts** with one-way withdrawal rules enforced at the database level
6. **ClearLearn** embedded compliance education with certificates
7. **Variance badges** communicating financial risk in colour-coded, semantically appropriate language

### Competitor Comparison Summary

| Dimension | vs Xero | vs MYOB | vs QuickBooks | vs Rounded | vs TaxLab |
|-----------|---------|---------|---------------|-----------|-----------|
| BAS Preparation | CC wins on audit trail; Xero wins on SBR lodgment | CC wins on auditability; MYOB wins on lodgment | QBO wins on SBR | CC wins on completeness | TaxLab wins on ATO integration |
| Dashboard | Xero wins on simplicity | -- | QBO wins on customisation | -- | -- |
| Mobile | Xero wins significantly (native app) | -- | -- | Rounded wins (mobile-first) | -- |
| Accessibility | Xero wins (certified) | -- | QBO wins (D3 charts) | -- | -- |
| Tax Calc | -- | CC wins (full NAT 1004) | -- | CC wins (compliance depth) | -- |
| AI Tools | -- | -- | CC wins (more diverse) | -- | -- |
| Education | -- | CC wins (ClearLearn) | -- | -- | -- |

**What ClearCompliance can learn from competitors:**
- Xero: Simplify dashboard to "3 things that matter"; build native mobile; invest in WCAG certification
- MYOB: Stepped BAS wizard with section-by-section validation; bank feed match suggestions
- QuickBooks: Customisable widget-based dashboard; comprehensive keyboard nav
- Rounded: Single-page BAS summary as "Quick BAS View"; mobile-first IA
- TaxLab: Document management for source documents; ATO pre-fill import

---

## Appendix B: Navigation Structure

### Before Wizard Completion (8 items, 2 groups)

```
DO NOW
  Dashboard          /
  Workflow           /workflow
  Alerts             /alerts
  Obligations        /obligations

SETUP
  Integrations       /integrations
  Settings           /settings
  Team               /team
  Billing            /billing
```

### After Wizard Completion (24+ items, 4 groups)

```
DO NOW
  Dashboard          /
  Workflow           /workflow
  Alerts             /alerts
  Obligations        /obligations

MANAGE
  Periods            /periods
  BAS                /bas
  Ledger             /ledger
  Accounts           /accounts
  Allocations        /allocations
  Reconciliation     /reconciliation
  Tax Calc           /tax

REVIEW
  Evidence           /evidence
  Audit Log          /audit
  AI Insights        /ai
  Learn              /learn        (hidden if learnModuleEnabled=false)
  Incidents          /incidents

SETUP
  [Clients]          /clients      (AGENT role only)
  Integrations       /integrations
  Settings           /settings
  Team               /team
  Billing            /billing
  PayTo              /payto
  Trust Accounts     /trust
  Regulator          /regulator
  Reg. Tokens        /regulator/tokens
```

---

## Appendix C: Issue Registry (Full)

### Severity Definitions
- **P0 (Critical):** Blocks core workflow, causes data loss, or creates compliance/legal risk
- **P1 (High):** Significant usability friction on primary workflows
- **P2 (Medium):** Noticeable usability issue affecting efficiency or comprehension
- **P3 (Low):** Minor polish item or enhancement opportunity

| # | Sev | Category | Issue | Recommended Fix |
|---|-----|----------|-------|-----------------|
| 1 | P0 | A11y | Focus trapping missing in IrreversibleActionModal | Implement `useFocusTrap` + Escape handler |
| 2 | P0 | A11y | Focus trapping + Escape missing in ConfirmAtoModal | Apply `useFocusTrap` + Escape handler |
| 3 | P0 | A11y | No `prefers-reduced-motion` CSS anywhere | Add `@media (prefers-reduced-motion: reduce)` to `index.css` |
| 4 | P0 | A11y | `--muted-foreground` fails AA contrast for normal text | Darken to >= 4.5:1 ratio |
| 5 | P1 | Control | No unsaved-changes warning on forms | Implement `useBlocker()` / `beforeunload` |
| 6 | P1 | Prevention | BAS adjustment fields lack validation | Add min/max, required indicators, `onBlur` validation |
| 7 | P1 | Design | Dashboard 12 sections, no visual hierarchy | Collapsible sections with preference persistence |
| 8 | P1 | Control | No undo for any mutation | Draft/pending state with brief undo window |
| 9 | P1 | Prevention | BAS delete uses basic dialog, not IrreversibleActionModal | Replace with IrreversibleActionModal |
| 10 | P1 | A11y | Warning badge contrast fails AA | Darken yellow-800 or lighten yellow-100 |
| 11 | P1 | A11y | Toast notifications lack ARIA live region | Add `role="status" aria-live="polite"` to ToastContainer |
| 12 | P1 | A11y | Sidebar links lack focus-visible ring | Add `focus-visible:ring-2` |
| 13 | P1 | Mobile | BAS Workflow absent from mobile tab bar | Add "Workflow" to Comply tab |
| 14 | P1 | Mobile | BAS page flagged as Desktop Only | Remove DesktopOnlyBanner (already mobile-functional) |
| 15 | P1 | Nav | Context Bar period change navigates away | Filter current page in-place |
| 16 | P2 | Consistency | COLORS + ChartTooltip duplicated across 4 files | Extract to shared modules |
| 17 | P2 | Consistency | Three modal patterns in use | Standardise on 2 patterns |
| 18 | P2 | Design | Settings page is single-scroll wall | Tab-based layout with 5 groups |
| 19 | P2 | Design | No brand colour identity | Define 1-2 accent colours from logo |
| 20 | P2 | Design | Native HTML form inputs inconsistent with component system | Create CVA-based Input/Select/Textarea |
| 21 | P2 | Visibility | Loading states inconsistent across pages | Apply existing skeleton components |
| 22 | P2 | Recognition | BAS 30+ fields, no jump-to-section navigation | Sticky sidebar or tab navigation |
| 23 | P2 | Efficiency | No bulk actions on tables | Multi-select with floating action bar |
| 24 | P2 | Recovery | Error toasts auto-dismiss, no error history | Notification centre or sticky error toasts |
| 25 | P2 | A11y | Charts not keyboard-accessible | tabIndex container with accessible table alternative |
| 26 | P2 | A11y | Chart colours not colourblind-safe | Pattern fills + colourblind-safe palette |
| 27 | P2 | Perf | No code splitting or lazy loading | `React.lazy()` for route-level splitting |
| 28 | P2 | Nav | Workflow context lost after multi-page nav | Persistent mini-stepper widget |
| 29 | P2 | Nav | No cross-client dashboard for agents | Agent Dashboard with compliance table |
| 30 | P2 | Nav | No forward links from alerts to related entities | Contextual "View Period" / "View Ledger" links |
| 31 | P2 | Nav | Alert filters not in URL | Reflect filters in URL search params |
| 32 | P2 | Mobile | Period Detail flagged as Desktop Only | Remove DesktopOnlyBanner |
| 33 | P3 | Design | Typography lacks hierarchy depth | Add `text-base font-medium` tier |
| 34 | P3 | Design | Chart styling generic Recharts defaults | Brand colour ramp, muted gridlines |
| 35 | P3 | Design | Empty states inconsistent | Unified EmptyState component |
| 36 | P3 | Design | No micro-interactions on state changes | CSS keyframe animations on key actions |
| 37 | P3 | Efficiency | No keyboard shortcuts beyond Cmd+K | Common action shortcuts |
| 38 | P3 | Efficiency | Dashboard not customisable | Widget visibility toggle with localStorage |
| 39 | P3 | Help | No "What's New" changelog | Accessible from Help page |
| 40 | P3 | Help | BAS fields lack in-field tooltips | Info-circle icons with tooltip |
| 41 | P3 | Help | Tour replay limited to demo mode | Triggerable from Help page |
| 42 | P3 | Perf | ChartTooltip inline function causes re-renders | Extract as memo'd module component |

---

## Appendix D: Workflow Step Status Derivation

```
Step 1 (Connect & Ingest):
  complete  = integrations connected AND synced
  current   = integrations connected, sync pending
  pending   = no integrations

Step 2 (Review & Allocate):
  complete  = Step 1 complete AND current period exists AND BAS prepared
  current   = Step 1 complete AND current period exists
  pending   = Step 1 not complete

Step 3 (Reconcile):
  complete  = Step 2 complete AND BAS prepared
  current   = Step 2 complete AND BAS not prepared
  pending   = Step 2 not complete

Step 4 (Prepare BAS):
  complete  = Step 3 complete AND BAS lodged
  current   = Step 3 complete AND BAS prepared (not lodged)
  pending   = Step 3 not complete

Step 5 (Lodge & Pay):
  complete  = Step 4 complete AND BAS lodged
  current   = Step 4 complete AND BAS not lodged
  pending   = Step 4 not complete
```

Each step depends on the prior step being complete. This enforces a linear progression through the BAS lifecycle while allowing the user to see their position in the overall process. Step statuses are derived from live data via a pure function (`deriveStepStatuses`), preventing false progress indicators.

---

*This audit consolidates findings from six independent assessments conducted between 18-28 February 2026. It covers 50+ page components, 244 API endpoints, and cross-cutting patterns across the `apps/webapp/src/` directory. Total identified gaps: 42 open items. Estimated total remediation effort: ~176 hours across P0-P3 priorities.*
