# UX Heuristic Evaluation: ClearCompliance Webapp

**Evaluator:** Claude (AI-assisted heuristic review)
**Date:** 2026-02-24
**Platform:** React 18 + Vite + Tailwind CSS + Recharts
**Scope:** All pages in `apps/webapp/src/pages/` and components in `apps/webapp/src/components/`
**Method:** Source-code inspection against Nielsen's 10 Usability Heuristics
**Files reviewed:** 28+ source files across pages, layout, shared components, and UI primitives

---

## 1. Executive Summary

### Overall UX Maturity Score: 7.4 / 10

ClearCompliance demonstrates strong UX fundamentals for a domain-specific compliance SaaS product. The application invests heavily in contextual help, progressive disclosure, and guided workflows -- critical requirements for a tax compliance tool where errors have real financial and legal consequences. The component library is well-structured with consistent variants (CVA-based Button/Badge), and the application provides multiple layers of user assistance (contextual HelpPanel, 22-step guided tour, ATO reference banners, keyboard-accessible global search).

The primary risks centre on information density in core workflows (the BAS page alone spans ~1,943 lines with 30+ tax fields), limited undo/reversibility for destructive actions, and inconsistent loading-state patterns across pages. The mobile experience, while functional via bottom tab bar and safe-area support, intentionally gates complex pages behind "Desktop Only" banners rather than adapting them.

### Top 5 Wins

1. **Contextual Help System (HelpPanel)** -- 25+ page-specific help definitions covering purpose, required inputs, definitions, common mistakes, and acceptance conditions. This is rare in SaaS products and directly addresses the complexity of Australian tax compliance.

2. **IrreversibleActionModal** -- Best-in-class destructive action confirmation with scope display (period, entry count, debit/credit totals, snapshot hash), delta preview, warning severity levels, mandatory checkbox, and post-success audit event ID with link. This pattern prevents costly mistakes.

3. **BAS Workflow Stepper (BasWorkflowPage)** -- Five-step guided workflow (Ingest > Review > Reconcile > Prepare > Lodge) with progress bar, deadline countdown, overdue warnings, and auto-prepare. Transforms a complex multi-page process into a linear, trackable flow.

4. **Global Search with AI Mode** -- Cmd+K/Ctrl+K shortcut, 300ms debounce, keyboard navigation (arrow keys + Enter), searches across 9 entity types, and an AI interpretation mode. Provides power-user efficiency without sacrificing discoverability.

5. **Progressive Disclosure in Sidebar** -- Navigation groups marked `advanced` (Manage, Review) are hidden until the startup wizard is completed. New users see only essential items ("Do Now" and "Setup"), preventing cognitive overload during onboarding.

### Top 5 Risks

1. **BAS Page Information Overload** -- 30+ tax fields (W1-W5, G1-G20, T1-T9, F1-F4, 5A-6B, 7A-7D) displayed on a single page. While progressive disclosure via `<details>` elements helps, the page is the most complex screen in the application and lacks inline field-level validation messages for manual adjustments.

2. **Limited Undo / Reversibility** -- Most mutations (reconciliation, BAS lodgment, period locking) are one-way. The IrreversibleActionModal mitigates this for deletions, but there is no general undo pattern, draft auto-save, or "revert to previous state" capability.

3. **Inconsistent Loading States** -- Dashboard and table pages use rich skeleton components (SkeletonStatCard, SkeletonTable, DashboardSkeleton), but several pages fall back to plain text strings like `"Loading periods..."` or `"Loading reconciliation..."` without skeleton structure, creating an uneven perceived-performance experience.

4. **Dashboard Chart Density** -- Five charts (Period Status Pie, Alert Severity Bar, Obligation Status Pie, Tax Account Balances Bar, BAS Trend Area) plus stat cards, action items, AI insights, and ingestion status on one page. No user customisation, filtering, or collapsing of chart sections. Risk of "dashboard fatigue."

5. **Mobile Feature Gating** -- Complex pages (Ledger, BAS, Reconciliation, Allocations, Period Detail) show a `DesktopOnlyBanner` and are not adapted for mobile. While this is a pragmatic choice, it means the mobile app is incomplete for core workflows, and the banner text does not explain *when* mobile support is expected.

---

## 2. Nielsen's 10 Usability Heuristics

### H1. Visibility of System Status — 8 / 10

**What the system does well:**
- **Toast notifications** provide immediate feedback for all mutations (success, error, warning, info) with auto-dismiss (5s default, 8s for errors) and manual close. Fixed bottom-right positioning ensures visibility without blocking content.
- **Skeleton loading components** (Skeleton, SkeletonText, SkeletonCard, SkeletonTable, SkeletonStatCard, DashboardSkeleton, TablePageSkeleton) give structural previews during data fetches on key pages.
- **Session expiry warning** in the Navbar shows an amber banner when `tokenExpiryMinutes <= 5`, with countdown text ("Session expires in N minutes. Save your work.").
- **BAS Workflow progress bar** shows percentage completion and step status (complete/current/pending) with colour coding.
- **Deadline countdown** on BasWorkflowPage shows days remaining with overdue state (red text, "OVERDUE" prefix).
- **CSV import progress** in LedgerPage displays a progress bar with percentage during file processing.
- **Loading states** on buttons via `loading` prop (Loader2 spinner replaces content, button disabled).
- **ContextBar** persistently displays the current Tenant > Organisation > Period context.
- **Period status badges** (OPEN, LOCKED, ARCHIVED) shown inline with colour-coded variants.
- **Automated ingestion status** on Dashboard shows last sync time and success/failure per connector.
- **`aria-busy="true"`** on loading text elements for screen reader users.

**What could improve:**
- Some pages use plain `"Loading..."` text instead of skeleton components (ReconciliationPage, parts of BasPage), creating inconsistency in perceived loading behaviour.
- No progress indicator for long-running API operations beyond button spinners (e.g., reconciliation computation, BAS auto-prepare).
- The `DemoBanner` and `ReadOnlyBanner` in Layout.tsx are always-visible persistent banners but do not animate or draw attention on first appearance.
- No websocket or polling for real-time updates -- status changes from other tabs/sessions require manual refresh.

---

### H2. Match Between System and the Real World — 9 / 10

**What the system does well:**
- **ATO field labels** are used verbatim throughout BAS preparation: G1 ("Total Sales"), G2 ("Export Sales"), W1 ("Total Salary/Wages"), W2 ("Amounts withheld"), etc. This matches the paper BAS form and ATO online portal exactly.
- **ATOBanner component** provides educational context on every compliance page with direct links to ATO guidance (e.g., `ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/how-to-complete-your-activity-statement`).
- **ATO_PAGE_CONTEXT** object contains page-specific compliance messaging for dashboard, periods, ledger, BAS, reconciliation, allocations, obligations, alerts, evidence, audit, and tax accounts.
- **Australian currency formatting** via `formatCurrency()` used consistently (dollar sign, comma separators, two decimal places).
- **ABN/ACN validation** in the Startup Wizard checks format on blur with appropriate error messages ("ABN must be exactly 11 digits").
- **Tax terminology** is correct throughout: PAYGW, GST, Super Guarantee, FBT, PAYG Instalments, Fuel Tax Credits, WET, LCT, Medicare Levy.
- **Period types** match ATO lodgment cycles: QUARTERLY, MONTHLY.
- **BAS lifecycle steps** mirror the real-world process: Prepare > Record > Lodge with ATO > Payment.
- **HelpPanel definitions** include Australian-specific tax terms explained in plain English for each page context.

**What could improve:**
- Some internal enum values leak into the UI without formatting (e.g., `PAYGW`, `PAYGI`, `FTC`, `WET`, `LCT` in status badges). While tax professionals recognise these abbreviations, plain-English labels with abbreviations in parentheses would be more accessible to new users.
- The `formatLabel()` utility converts SNAKE_CASE to Title Case, but some tax-specific terms benefit from custom labels rather than mechanical conversion (e.g., "Paygi" from `PAYGI` is meaningless -- should be "PAYG Instalments").
- The guided tour text uses developer-oriented language in places ("data-tour" selectors are visible in source but not UI -- this is fine).

---

### H3. User Control and Freedom — 6 / 10

**What the system does well:**
- **IrreversibleActionModal** with mandatory checkbox prevents accidental destructive actions. Post-action success state shows audit event ID for traceability.
- **Startup Wizard** allows back navigation and skip (if ABN + Terms completed), so users are not trapped in onboarding.
- **DetailPanel** supports Escape key to close, plus backdrop click dismiss and explicit close button.
- **GlobalSearch** modal supports Escape to close.
- **NotFound page** provides both "Go Home" and "Go Back" buttons, giving users two exit paths.
- **BAS Workflow** "Back to BAS Workflow" link appears when navigating to sub-pages from the workflow.
- **Sidebar** is collapsible to icon-only mode, giving users control over layout density.
- **CSV import** in LedgerPage has a cancel button and shows a preview before committing.

**What could improve:**
- **No undo for mutations.** Reconciliation, BAS lodgment, period locking, ledger entry posting, and evidence uploads are all irreversible. There is no "undo last action" pattern, no draft auto-save, and no ability to revert a reconciliation.
- **No confirmation on navigation away** from forms with unsaved changes. The BAS adjustments form, ledger entry modal, and settings pages do not warn users about losing in-progress edits.
- **Delete confirmation** on BAS page uses a simple `window.confirm()`-style dialog (basic `<dialog>` element) rather than the more robust IrreversibleActionModal pattern used elsewhere. Inconsistent protection levels.
- **Tour is one-directional.** The 22-step guided tour does not appear to support going back to previous steps or replaying individual steps.
- **No "recently viewed" or "history" feature** to help users return to previously accessed periods, entries, or pages.
- **BAS manual adjustments** have no reset/clear button to revert individual field changes back to calculated values.
- **Logout is immediate** -- no confirmation dialog, even though it may cause loss of unsaved work (especially with the session expiry warning visible).

---

### H4. Consistency and Standards — 8 / 10

**What the system does well:**
- **CVA-based component library** ensures consistent Button variants (default, destructive, outline, secondary, ghost, link) and sizes (default, sm, lg, icon) across all pages.
- **Badge component** provides standardised status variants (default, secondary, success, warning, destructive, outline) plus specialised badges (PeriodStatusBadge, ReconciliationStatusBadge, VarianceStatusBadge, IntegrationStatusBadge) that map domain states to visual treatments consistently.
- **Card/CardHeader/CardContent/CardTitle** layout pattern used uniformly across all content pages.
- **Page header pattern** is consistent: `<h1>` title + `<p>` subtitle + HelpPanel button, right-aligned.
- **Table styling** uses consistent `className` patterns: `"w-full text-sm"`, `"border-b"` rows, `"py-3"` cells, `"text-right font-medium"` for numeric columns.
- **Toast notification API** is consistent: `showSuccess(title, message)`, `showError(title, message)`.
- **Icon library** is exclusively Lucide React throughout -- no mixed icon sets.
- **Colour system** uses Tailwind semantic tokens: `text-muted-foreground`, `bg-accent`, `text-primary`, `border-destructive`.
- **RBAC gating** consistently uses `useIsReadOnly()` hook to conditionally render action buttons.
- **`aria-label`** attributes on icon-only buttons throughout (Navbar, Sidebar, modals).

**What could improve:**
- **COLORS object duplication.** A `COLORS` constant with hex values for charts is duplicated across Dashboard.tsx, BasPage.tsx, LedgerPage.tsx, and ReconciliationPage.tsx. Should be extracted to a shared `chartColors` constant.
- **ChartTooltip component duplication.** The custom Recharts tooltip component is copy-pasted across Dashboard, BasPage, LedgerPage, and ReconciliationPage with minor variations. Should be a shared component.
- **Loading state inconsistency.** Dashboard uses `DashboardSkeleton`, table pages use `TablePageSkeleton`, but ReconciliationPage uses `"Loading reconciliation..."` text and BasPage mixes skeleton and text approaches.
- **Navbar height discrepancy.** `h-14 lg:h-28` means the navbar is 56px on mobile but 112px on desktop -- an unusually large jump. The desktop height accommodates the full logo, but the 2x difference is visually jarring when resizing.
- **Date formatting** uses a `formatDate()` utility, but the actual format (AU dd/MM/yyyy vs ISO vs US) is not immediately clear from the component code and may vary.
- **Modal patterns.** The app uses at least three modal approaches: IrreversibleActionModal (custom), DetailPanel (slide-out drawer), and inline `<dialog>` elements (BAS delete, CSV import). Standardising on fewer patterns would improve consistency.

---

### H5. Error Prevention — 7 / 10

**What the system does well:**
- **IrreversibleActionModal** is the gold standard for error prevention: scope display showing exactly what will be affected (period name, entry count, account count, total debits/credits, snapshot hash), delta preview, warning levels (warning/critical), mandatory checkbox ("I understand this action is permanent"), and loading state to prevent double-clicks.
- **ABN/ACN validation** in the Startup Wizard validates on blur with format checking (11 digits for ABN, 9 for ACN).
- **CSV import validation** in LedgerPage shows a preview table with per-row error highlighting before committing the import. Users can review and cancel.
- **Button loading state** disables the button and shows a spinner during mutations, preventing double-submission.
- **Read-only mode** (REGULATOR_READONLY role) hides all mutation buttons entirely, preventing any accidental changes.
- **Period status gating** -- BAS preparation and lodgment actions are conditionally rendered based on period status (OPEN vs LOCKED).
- **Email validation** on the login form prevents submission of invalid email formats.
- **Destructive button variant** uses red styling (`bg-destructive text-destructive-foreground`) to signal danger before clicking.

**What could improve:**
- **BAS adjustments form lacks field-level validation.** Manual override fields (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C) accept free-form numeric input without min/max constraints, required-field indicators, or real-time validation feedback. A user could enter a negative value or nonsensical amount without warning.
- **No unsaved-changes warning.** Navigating away from a form with in-progress edits (BAS adjustments, ledger entry, settings) does not trigger a confirmation prompt.
- **BAS delete uses basic confirmation** (simple dialog with text input) rather than the IrreversibleActionModal with scope/delta display. Deleting a BAS record is arguably more consequential than many actions that do use the stronger modal.
- **Ledger entry posting** does not show a preview of the accounting impact (debit/credit effect on account balances) before committing.
- **No duplicate detection** for ledger entries -- the CSV import validates row format but does not check for duplicate entries already in the system.
- **GlobalSearch AI mode** sends queries to an AI endpoint without rate limiting or input sanitisation visible in the frontend.

---

### H6. Recognition Rather Than Recall — 8 / 10

**What the system does well:**
- **ContextBar** persistently displays Tenant > Organisation > Period with chevron separators, so users always know their current working context without having to recall or navigate to find it.
- **PeriodSelector** in ContextBar shows a dropdown with period labels, status badges, and version numbers -- all the information needed to select the right period.
- **Sidebar navigation** with descriptive labels and Lucide icons provides visual recognition cues. Tooltip labels appear when the sidebar is collapsed to icon-only mode.
- **BAS Workflow stepper** shows all five steps with their current status (complete/current/pending), so users can see where they are in the process and what remains.
- **BAS LifecycleStepper** shows the four lifecycle stages with status indicators.
- **Badge components** use colour coding to convey status at a glance: green for success/matched, amber for warning/under, red for destructive/over.
- **Dashboard "What Needs Doing" panel** surfaces actionable items so users do not have to remember what tasks are pending.
- **ATOBanner** on each compliance page reminds users of the ATO context for that specific workflow.
- **HelpPanel** is accessible from every page, so users can look up definitions without leaving the current context.
- **GlobalSearch results** are categorised by entity type (pages, periods, entries, accounts, etc.) with icons, so users can visually scan result types.

**What could improve:**
- **No breadcrumb navigation** beyond the ContextBar. Nested pages (e.g., Period Detail > BAS > Adjustments) do not show a breadcrumb trail.
- **No "recently viewed" list** for quick access to previously visited periods, entries, or pages.
- **BAS field labels** on the form are ATO codes (G1, G2, W1) with descriptions, but the sheer number requires users to recall which section they need. A visual grouping or "jump to section" navigation within the BAS page would help.
- **Chart legends** rely on colour alone without pattern differentiation, which may challenge colourblind users.

---

### H7. Flexibility and Efficiency of Use — 7 / 10

**What the system does well:**
- **Global Search (Cmd+K / Ctrl+K)** provides a power-user shortcut for fast navigation across 9 entity types. AI mode adds natural-language query capability.
- **Keyboard shortcuts** documented on the Help page (Cmd+K search, Escape to close modals/panels).
- **CSV import** in LedgerPage allows bulk data entry for power users, with preview and validation.
- **AI Suggest** in LedgerPage provides one-click AI categorisation for entry types, showing confidence score and reasoning.
- **Sidebar collapse** to icon-only mode gives experienced users more content space.
- **Progressive disclosure** in Sidebar (advanced groups hidden until wizard complete) and BAS page (`<details>` for optional sections) reduces noise for casual users.
- **Quick Actions** on Dashboard provide direct links to common tasks (Post Entry, Upload Evidence, Create Period, Connect Bank).
- **Auto-prepare BAS** in the workflow stepper automates the preparation step for users who have completed data ingestion and reconciliation.
- **Period auto-selection** defaults to the most recent period, saving users from manual selection on first load.

**What could improve:**
- **No customisable dashboard.** Users cannot rearrange, hide, or add dashboard widgets. All five charts and panels are fixed.
- **No table column customisation.** Ledger, reconciliation, and other table views have fixed columns with no ability to show/hide, reorder, or resize.
- **No saved searches or filters.** GlobalSearch does not support saving frequent searches. Ledger filters (type, date range) are not persistable.
- **No bulk actions on tables.** Ledger entries, periods, and other list views do not support multi-select for bulk delete, export, or status change.
- **No keyboard shortcuts for common actions** beyond Cmd+K. Power users cannot post entries, navigate between periods, or trigger reconciliation via keyboard.
- **No personalised defaults** for currency display, date format, or theme preference (beyond system dark mode detection).
- **BAS page has no "jump to section" navigation** for its 30+ fields. A sticky table-of-contents or tab interface would help experienced users navigate quickly.

---

### H8. Aesthetic and Minimalist Design — 7 / 10

**What the system does well:**
- **Clean Tailwind design system** with consistent spacing (`space-y-8` between sections, `gap-4` in grids), border radius (`rounded-lg`, `rounded-md`), and muted colour palette.
- **Card-based layout** provides clear visual grouping with `CardHeader` / `CardContent` separation.
- **Progressive disclosure** via `<details>` on BAS page hides optional tax sections (FBT, Credits, WET, LCT, Fuel Tax) behind collapsible elements, reducing default visual noise.
- **Sidebar advanced groups** hidden until needed, keeping initial navigation minimal (just "Do Now" and "Setup").
- **Badge sizing** is compact and appropriate -- status indicators do not dominate the visual hierarchy.
- **Icon usage** is restrained -- Lucide icons used for navigation and actions but not decoratively overused.
- **Footer with LegalDisclaimer** is present but minimal, not competing with content.
- **White background** with border-based card separation provides a professional, uncluttered appearance.

**What could improve:**
- **Dashboard information density.** Five charts + four stat cards + action items + AI insights + ingestion status + ATO banner on one page. No visual hierarchy to guide the eye -- all sections compete equally for attention.
- **BAS page length (~1,943 lines).** Even with `<details>` elements, the page renders a large DOM. Consider a tabbed or multi-step interface for the field groups.
- **Navbar height on desktop (h-28 = 112px)** consumes significant vertical space for just a logo, search bar, and icons. This is ~15% of a 768px viewport.
- **ReconciliationPage** shows both a bar chart AND a full variance table for the same data, creating redundancy. Users must scroll past the chart to reach the table, or vice versa.
- **Login page** has a `min-h-screen` background gradient with centered card -- clean for desktop but the gradient and card widths may not scale optimally on all viewports.
- **Some pages have very dense tables** (ledger with 8+ columns) without horizontal scroll indicators or responsive column prioritisation.

---

### H9. Help Users Recognise, Diagnose, and Recover from Errors — 7 / 10

**What the system does well:**
- **ErrorBoundary** catches React rendering errors and displays a user-friendly message with "Try Again" (resets error state) and "Reload Page" buttons. Error message text is shown for debugging.
- **Toast error notifications** provide immediate feedback with title and descriptive message for failed mutations. Auto-dismiss after 8 seconds (longer than success toasts at 5s).
- **CSV import validation** highlights per-row errors in the preview table before committing, allowing users to fix their data file.
- **IrreversibleActionModal** shows error messages inline when the action fails, keeping the user in context to retry.
- **Login page** displays error messages for invalid credentials, network errors, and Xero OAuth failures.
- **Reconciliation variance display** helps users identify discrepancies between expected and actual amounts, with percentage variance and status classification (MATCHED, UNDER, OVER).
- **BAS Workflow** shows step-level status and identifies which steps are blocking progress.
- **ABN validation** on Startup Wizard shows specific error text ("ABN must be exactly 11 digits").

**What could improve:**
- **Generic error messages.** The API error handler converts Prisma P2002 to "Resource already exists" and generic 404 to "Resource not found", but many API errors may still surface as "Something went wrong" without actionable guidance.
- **No error log accessible to users.** Failed operations are shown via toasts that auto-dismiss. If a user misses the toast, there is no error history or notification centre to review.
- **Network error handling** relies on the API client's retry mechanism (3 retries with exponential backoff), but the user is not informed that retries are happening or given the option to cancel.
- **BAS lodgment failure** shows a toast error but does not guide users on what to check or fix (e.g., which fields might be causing the ATO rejection).
- **ErrorBoundary** displays the raw error message, which may contain technical details unhelpful to end users (e.g., "Cannot read properties of undefined").
- **No "copy error details" button** for users to share error information with support.

---

### H10. Help and Documentation — 9 / 10

**What the system does well:**
- **HelpPanel** provides contextual help for 25+ pages, accessible via a button in the page header. Each page's help content includes: purpose, required inputs, key definitions, common mistakes, and acceptance conditions. This is exceptionally thorough.
- **22-step guided tour** (tourSteps.ts) covers Dashboard (6 steps), Periods (2), Ledger (1), BAS (3), Alerts (2), Obligations (1), Evidence (1), AI (3), Learn (1), and Settings (2). Tour steps reference specific `data-tour` attributes on UI elements.
- **HelpPage** serves as a comprehensive help centre with searchable topics, a "Getting Started" guide (4 steps: Connect, Review, Reconcile, Lodge), keyboard shortcuts section, and expandable feature documentation that reuses HelpPanel content.
- **ATOBanner** on every compliance page provides contextual ATO guidance with direct links to official ATO pages.
- **Startup Wizard** (8 steps) provides onboarding guidance: Welcome, Business Identity, Connect Data Sources, Auto-Ingest, PayTo Setup, Terms & Consent, Education (ClearLearn), and Ready.
- **BAS Workflow** acts as procedural documentation, guiding users through the five-step BAS preparation process with contextual instructions at each step.
- **ATO Resources card** on BasPage links to official ATO BAS guidance, activity statement help, GST reporting, and PAYGW resources.
- **Keyboard Shortcuts** section on HelpPage documents available shortcuts.
- **ClearLearn module** provides 5 built-in educational courses on tax compliance topics.

**What could improve:**
- **Tour availability.** The guided tour appears to be available primarily in demo mode. It should be triggerable on-demand for any user, with the option to replay specific sections.
- **No in-field tooltips.** BAS form fields show ATO codes and descriptions as labels, but hovering over a field does not provide a tooltip with additional context or ATO reference number.
- **No video or animated tutorials.** All help content is text-based. Short animated walkthroughs for complex workflows (BAS preparation, reconciliation) would improve comprehension.
- **Search within HelpPage** is available but the search behaviour (whether it searches within help content bodies or just titles) is not immediately apparent.
- **No "What's New" changelog** for users to discover new features after updates.

---

## 3. Issue Registry

### Severity Definitions
- **P0 (Critical):** Blocks core workflow, causes data loss, or creates compliance risk
- **P1 (High):** Significant usability friction on primary workflows
- **P2 (Medium):** Noticeable usability issue affecting efficiency or comprehension
- **P3 (Low):** Minor polish item or enhancement opportunity

| # | Severity | Heuristic | Page / Component | Issue | Recommended Fix |
|---|----------|-----------|------------------|-------|-----------------|
| 1 | P1 | H3 - User Control | BAS adjustments form | No unsaved-changes warning when navigating away from in-progress BAS adjustments | Implement `beforeunload` event listener and React Router `useBlocker()` / `unstable_usePrompt()` to warn users of unsaved changes |
| 2 | P1 | H5 - Error Prevention | BasPage.tsx | BAS manual adjustment fields lack field-level validation (no min/max, no required indicators, no real-time feedback) | Add `min={0}` constraints, required-field indicators, and `onBlur` validation with inline error messages per field |
| 3 | P1 | H8 - Aesthetic/Minimal | Dashboard.tsx | Five charts + stat cards + action items + AI insights + ingestion status on one page with no visual hierarchy or collapsibility | Add collapsible sections with user preference persistence, or implement a customisable dashboard layout with drag-and-drop widget arrangement |
| 4 | P1 | H3 - User Control | Multiple pages | No undo capability for any mutation (reconciliation, BAS lodgment, period lock, ledger entry post) | Implement a draft/pending state for major actions with a brief undo window (e.g., 10-second undo toast for non-destructive actions) |
| 5 | P1 | H5 - Error Prevention | BasPage.tsx | BAS delete uses a basic `<dialog>` confirmation instead of the IrreversibleActionModal pattern. Deleting a BAS is a high-consequence action. | Replace the basic dialog with `IrreversibleActionModal` showing scope (period, field count, amounts), delta, and mandatory checkbox |
| 6 | P2 | H1 - Visibility | ReconciliationPage.tsx | Loading state uses plain text `"Loading reconciliation..."` and `"Loading periods..."` without skeleton components | Replace text loading indicators with `SkeletonTable` and `SkeletonCard` components for consistent perceived performance |
| 7 | P2 | H1 - Visibility | Multiple pages | No progress indicator for long-running operations (reconciliation computation, BAS auto-prepare) beyond button spinner | Add an indeterminate progress bar or step-based progress indicator for operations that may take >2 seconds |
| 8 | P2 | H2 - Real World Match | Badge displays, BasPage.tsx | Internal enum values (PAYGW, PAYGI, FTC, WET, LCT) displayed without expansion. `formatLabel()` produces "Paygi" from PAYGI which is meaningless | Create a `TAX_TYPE_LABELS` map with human-readable names: `PAYGI` -> "PAYG Instalments", `FTC` -> "Fuel Tax Credits", `WET` -> "Wine Equalisation Tax", `LCT` -> "Luxury Car Tax" |
| 9 | P2 | H4 - Consistency | Dashboard, BasPage, LedgerPage, ReconciliationPage | `COLORS` constant (chart hex colours) copy-pasted across 4 files | Extract to a shared `apps/webapp/src/lib/chartColors.ts` module and import in all chart-using pages |
| 10 | P2 | H4 - Consistency | Dashboard, BasPage, LedgerPage, ReconciliationPage | `ChartTooltip` component duplicated across 4 files with minor variations | Extract to `apps/webapp/src/components/shared/ChartTooltip.tsx` with props for value formatting (currency vs percentage vs count) |
| 11 | P2 | H4 - Consistency | Multiple pages | Three modal patterns in use: `IrreversibleActionModal` (custom), `DetailPanel` (slide-out), inline `<dialog>` elements | Standardise on two patterns: `IrreversibleActionModal` for destructive confirmations, `DetailPanel` for non-destructive detail views. Replace inline `<dialog>` usage. |
| 12 | P2 | H6 - Recognition | BasPage.tsx | 30+ BAS fields on a single page with no "jump to section" navigation or sticky table of contents | Add a sticky sidebar or tab navigation within the BAS page for field groups (GST, PAYGW, Instalments, FBT, Credits, Summary) |
| 13 | P2 | H7 - Efficiency | LedgerPage.tsx, ReconciliationPage.tsx | No bulk actions on table views (multi-select for delete, export, status change) | Add row checkboxes with a floating action bar for bulk operations (export selected, delete selected) |
| 14 | P2 | H7 - Efficiency | GlobalSearch.tsx | No saved searches or recent search history | Add a "Recent Searches" section to the GlobalSearch dropdown (persist in localStorage), and optionally a "Saved Searches" feature |
| 15 | P2 | H8 - Aesthetic/Minimal | Navbar.tsx | Desktop navbar height is `h-28` (112px), consuming ~15% of a 768px viewport for just logo + search + icons | Reduce desktop navbar to `h-16` or `h-20` and constrain logo height to `h-12 max-h-12`. Use the reclaimed vertical space for content. |
| 16 | P2 | H8 - Aesthetic/Minimal | ReconciliationPage.tsx | Both a bar chart AND a full variance table display the same data (expected vs actual vs variance), creating visual redundancy | Make the chart collapsible or provide a toggle between chart view and table view. Default to the table for data-oriented users, with an "Show Chart" toggle. |
| 17 | P2 | H9 - Error Recovery | Toast.tsx | Error toasts auto-dismiss after 8 seconds. If user misses the toast, there is no error history or notification centre | Add a notification centre (bell icon in Navbar) that persists recent toasts/errors, or make error toasts sticky (require manual dismiss) |
| 18 | P2 | H9 - Error Recovery | ErrorBoundary.tsx | ErrorBoundary displays raw error `.message` which may contain technical jargon ("Cannot read properties of undefined") | Map common error patterns to user-friendly messages. Add a "Copy Error Details" button for support tickets. Show technical details in an expandable `<details>` element. |
| 19 | P2 | H10 - Help/Docs | tourSteps.ts | Guided tour appears limited to demo mode. No on-demand replay for authenticated users. | Make the tour triggerable from the Help page or a "Take a Tour" button in Settings. Allow replaying individual sections (e.g., "BAS Tour", "Dashboard Tour"). |
| 20 | P2 | H10 - Help/Docs | BasPage.tsx | BAS form fields lack in-field tooltips with ATO context | Add info-circle icons next to each BAS field label that show a tooltip with the ATO definition, reference number, and common mistakes for that specific field |
| 21 | P3 | H1 - Visibility | Navbar.tsx | Session expiry warning appears at `<= 5 minutes` but the exact threshold is hard-coded. No earlier "soft" warning at 15 or 10 minutes. | Add a soft warning at 15 minutes ("Session expires soon -- consider refreshing") and escalate to the current amber banner at 5 minutes |
| 22 | P3 | H3 - User Control | Navbar.tsx | Logout is immediate with no confirmation, even when unsaved work may exist | Add a lightweight confirmation dialog ("You have unsaved changes. Are you sure you want to sign out?") when there are dirty forms |
| 23 | P3 | H4 - Consistency | Navbar.tsx, Layout.tsx | Hamburger menu button has `className="hidden"` (permanently hidden) with a comment "mobile uses bottom tab bar instead". Dead code. | Remove the hamburger button entirely since it is never displayed. Clean up `onMobileMenuToggle` prop if unused. |
| 24 | P3 | H4 - Consistency | Multiple pages | Date formatting via `formatDate()` -- the actual display format (dd/MM/yyyy vs other) is not enforced to match Australian convention in all contexts | Audit all date displays to confirm Australian format (dd/MM/yyyy or d MMM yyyy). Add unit tests for `formatDate()` with Australian locale expectations. |
| 25 | P3 | H6 - Recognition | Chart components | Chart legends use colour only without pattern differentiation for colourblind accessibility | Add pattern fills (stripes, dots, crosshatch) to chart bars/segments via SVG patterns, or use colourblind-safe palettes (e.g., Okabe-Ito) |
| 26 | P3 | H7 - Efficiency | Multiple pages | No keyboard shortcuts beyond Cmd+K for search | Add keyboard shortcuts for common actions: `N` for new entry, `R` for reconcile, `P` for periods, `S` for settings. Show shortcuts in tooltips. |
| 27 | P3 | H7 - Efficiency | Dashboard.tsx | Dashboard is not customisable -- all widgets are fixed with no user preference for layout | Allow users to toggle widget visibility (stored in localStorage), or implement a widget grid with drag-and-drop reordering |
| 28 | P3 | H7 - Efficiency | LedgerPage.tsx, ReconciliationPage.tsx | Table columns are fixed with no ability to show/hide, reorder, or resize | Add a "Columns" dropdown allowing users to toggle column visibility. Persist preference in localStorage. |
| 29 | P3 | H8 - Aesthetic/Minimal | LoginPage.tsx | `min-h-screen` background gradient may render awkwardly on ultra-wide monitors or very small viewports | Add `max-w-screen-2xl mx-auto` container constraint and test on 320px-wide viewports |
| 30 | P3 | H9 - Error Recovery | API client | API client performs 3 retries with exponential backoff but does not inform the user that retries are occurring | Show a subtle "Retrying..." indicator (e.g., toast or inline message) when the API client is retrying a failed request |
| 31 | P3 | H9 - Error Recovery | BasPage.tsx | BAS lodgment failure toast does not guide users on what to check or fix | Enhance error messages for BAS operations to include actionable guidance (e.g., "Check that all required fields are completed" or "Verify your GST amounts match your records") |
| 32 | P3 | H10 - Help/Docs | General | No "What's New" changelog or release notes accessible within the app | Add a "What's New" section accessible from Help page or a notification dot on the Help icon when new features are released |
| 33 | P3 | H10 - Help/Docs | HelpPage.tsx | Help page search behaviour (title-only vs full-text) is not visually indicated | Add placeholder text in the search input: "Search help topics and content..." and highlight matched terms in results |
| 34 | P2 | H5 - Error Prevention | LedgerPage.tsx | CSV import validates row format but does not check for duplicate entries already in the system | Add duplicate detection during CSV preview (match on date + amount + description) and flag potential duplicates with a warning badge |
| 35 | P3 | H1 - Visibility | Multiple pages | No real-time updates -- changes from other tabs/sessions require manual page refresh | Consider adding polling (every 30-60s) for key status fields (period status, BAS status, connector sync status) or a "Refresh" button with last-updated timestamp |
| 36 | P2 | H3 - User Control | DesktopOnlyBanner | Mobile-gated pages show a "Desktop Only" banner without indicating when mobile support is expected or providing a workaround | Update banner text to include: "For the best experience, use a desktop browser. Mobile support for [feature] is planned for a future release." Add a "Continue Anyway" option for users who want to try. |

---

## Appendix: Heuristic Score Summary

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

*This evaluation was conducted via source-code inspection. Production testing with real user flows, accessibility tooling (axe-core, Lighthouse), and usability testing with representative users would complement these findings.*
