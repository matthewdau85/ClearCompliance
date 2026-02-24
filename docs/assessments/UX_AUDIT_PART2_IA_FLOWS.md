# UX Audit Part 2: Information Architecture & Task Flows

**Product**: ClearCompliance (APGMS) -- Australian Tax Compliance SaaS
**Date**: 2026-02-24
**Scope**: Information architecture, navigation, task flows, onboarding, mobile gaps
**Methodology**: Static code review of React + Vite + Tailwind CSS webapp sources

---

## 1. Information Architecture & Navigation

### 1.1 Sidebar Grouping: Do Now / Manage / Review / Setup

**Structure** (from `apps/webapp/src/components/layout/Sidebar.tsx`):

| Group | Items | Advanced-gated? |
|-------|-------|----------------|
| **Do Now** | Dashboard, Workflow, Alerts, Obligations | No |
| **Manage** | Periods, BAS, Ledger, Accounts, Allocations, Reconciliation, Tax Calc | Yes (entire group) |
| **Review** | Evidence, Audit Log, AI Insights, Learn, Incidents | Yes (entire group) |
| **Setup** | Integrations, Settings*, Team, Billing*, PayTo**, Trust Accounts**, Regulator**, Reg. Tokens***, ATO Monitor*** | Mixed |

_\* ownerOnly; \*\* advanced; \*\*\* ownerOnly + advanced_

**Assessment**:

The four-group model (Do Now / Manage / Review / Setup) maps well to a compliance practitioner's mental model, which naturally splits into urgency-driven triage, core data work, audit/oversight, and configuration. This is stronger than a flat alphabetical list or a purely object-oriented grouping (Periods / Ledger / BAS as siblings).

**Strengths**:
- "Do Now" as the top group encodes urgency prioritization -- the user sees Alerts and Obligations before they see Ledger or BAS. This matches the real-world pattern where a bookkeeper or BAS agent checks "what's on fire" before doing data entry.
- "Workflow" in Do Now (not Manage) is correct -- it is a cross-cutting orchestration page, not a data management page.
- The grouping supports the quarterly BAS cadence: the user starts in Do Now (check deadlines), moves to Manage (enter data, reconcile), then Review (generate evidence), then occasionally Setup (connect new software).

**Friction points**:
- **F1**: "Manage" is the largest group at 7 items. For a small-business user who only cares about BAS and Ledger, seeing Tax Calc, Allocations, and Reconciliation as equal peers may cause cognitive overload. Consider a sub-group or progressive disclosure within Manage (e.g., "Core" vs. "Advanced" sub-sections).
- **F2**: "Setup" has 9 items (for an OWNER+AGENT user with wizard complete), making it the longest group. PayTo, Trust Accounts, Regulator, Reg. Tokens, and ATO Monitor are all advanced/niche features that most users will never touch. These could be nested under a single "Advanced" item or placed behind a "More..." expander within Setup.
- **F3**: "Incidents" in the Review group may confuse users who expect it near "Alerts" (both are compliance event types). An Alert that escalates to an Incident requires navigating from Do Now to Review. Consider moving Incidents to Do Now, or at minimum providing a deep link from Alert detail to Incident creation.

**Recommendation**: The grouping is fundamentally sound. Address F1 by adding visual sub-dividers within Manage (e.g., a thin separator between {Periods, BAS, Ledger} and {Accounts, Allocations, Reconciliation, Tax Calc}). Address F2 by collapsing niche Setup items behind a single "Advanced Setup" expander.

---

### 1.2 Progressive Disclosure -- Wizard-Gated Feature Hiding

**Mechanism** (from `apps/webapp/src/components/layout/useFilteredNavGroups.ts`):

```typescript
const wizardDone = !!organisation.wizardCompletedAt;
// Group-level: entire Manage and Review groups hidden until wizard done
.filter((group) => wizardDone || !group.advanced)
// Item-level: advanced items within non-advanced groups also hidden
if (!wizardDone) items = items.filter((item) => !item.advanced);
```

Pre-wizard, the user sees only:
- **Do Now**: Dashboard, Workflow, Alerts, Obligations (4 items)
- **Setup**: Integrations, Settings*, Team, Billing* (2-4 items depending on role)

Post-wizard, the full 25+ items are revealed.

**Assessment**:

This is a strong progressive disclosure pattern. Before the wizard, the user has a minimal navigation surface that avoids overwhelming them with features they have not configured yet. The jump from ~6 items to ~25 items after wizard completion is large but acceptable because the wizard itself educates the user about what those features do (Connect, Auto-Ingest, PayTo, Education steps all preview the features they unlock).

**Friction points**:
- **F4**: There is no intermediate disclosure state. A user who completes the wizard but has not yet connected any integrations or created any periods sees all 25+ nav items immediately, including features like Reconciliation and Evidence that are meaningless without data. Consider a progressive unlock based on data availability (e.g., show Reconciliation only after the first period exists).
- **F5**: The "Learn" module is gated by `learnModuleEnabled`, not by `wizardDone`. This means a user who disables ClearLearn in the wizard still sees the rest of the Review group. Conversely, a user who enables it but has not completed the wizard will not see Learn. The interaction between these two gates is correct but non-obvious.

---

### 1.3 Mobile Navigation -- 5-Tab Bottom Bar

**Structure** (from `apps/webapp/src/components/layout/MobileTabBar.tsx`):

| Tab | Type | Children |
|-----|------|----------|
| **Home** | Direct link to `/` | None |
| **Finance** | Sub-menu | Periods, Ledger, Tax Calc, Accounts, Allocations, Reconciliation, Trust, PayTo |
| **Comply** | Sub-menu | BAS, Evidence, Obligations, Alerts, Incidents |
| **Insights** | Sub-menu | AI Chat, Learn |
| **More** | Sub-menu | Settings, Integrations, Audit Log, Regulator, Profile, Help, Sign Out |

Sub-menus render as a 4-column grid sliding up from the bottom.

**Assessment**:

The 5-tab model follows iOS/Android conventions. The tab labels (Home, Finance, Comply, Insights, More) are short and scan-friendly. The mapping from desktop sidebar groups to mobile tabs is not 1:1 (desktop's "Do Now" splits across Home + Comply; desktop's "Setup" becomes "More"), which is appropriate because mobile users need different grouping priorities.

**Strengths**:
- Home is a direct link (no sub-menu tap), which provides instant access to the Dashboard -- the most frequently visited page.
- The sub-menu overlay uses a 4-column grid which fits 8 items well on mobile.
- Progressive disclosure is respected: `wizardDone` gates Trust/PayTo in Finance, Incidents in Comply, Regulator/Audit in More.

**Friction points**:
- **F6**: "Finance" has 8 children. This is the maximum that fits in a 4x2 grid without scrolling, but it is a lot of choices for a single tap. Ledger and Reconciliation are marked "Desktop Only" (see Section 4), creating frustration when a mobile user taps them and gets a banner instead of useful content.
- **F7**: "Workflow" from the desktop sidebar (Do Now group) is absent from the mobile tab bar entirely. This is the guided BAS stepper -- arguably the most important page for a quarterly BAS lodgment flow. A mobile user must use the hamburger sidebar (which is hidden by default since `className="hidden"` on the hamburger button) or navigate via the Dashboard's "Continue BAS Workflow" button. The Workflow page should be accessible from the Comply tab.
- **F8**: The sub-menu overlay has no scroll indicator. If a tab had more than 8 children (which could happen with future features), the user would not know to scroll.

**Recommendation**: Add "Workflow" to the Comply tab (before BAS). Consider splitting Finance into "Periods" (Periods, Accounts) and "Compliance" (Ledger, Allocations, Reconciliation, BAS) if the list grows further.

---

### 1.4 Context Bar -- Org > Period Hierarchy

**Implementation** (from `apps/webapp/src/components/layout/ContextBar.tsx`):

```
[Tenant Name] > [Organisation Name] > [Period Selector dropdown]
```

The Context Bar renders as a persistent dark (`bg-slate-800`) strip below the demo/read-only banners and above the Navbar. The PeriodSelector is a dropdown with status badges (OPEN/LOCKED/ARCHIVED). Selecting a period navigates to `/periods?periodId=X`.

**Assessment**:

This is a well-designed hierarchy indicator. The Tenant > Org > Period breadcrumb tells the user their exact operational context at all times. The dark background distinguishes it from the Navbar and provides visual anchoring.

**Strengths**:
- The PeriodSelector persists across all pages via `PeriodContext`, stored in `localStorage`. This means navigating away from Periods and back preserves the selection.
- The version number (`v{selectedPeriod.version}`) displayed on the right is a subtle but important detail for audit purposes.

**Friction points**:
- **F9**: The Context Bar is always visible, even on pages where "period" has no meaning (Settings, Profile, Help, Team, Billing). This consumes vertical space without providing value. Consider hiding the Period Selector on non-period-scoped pages, or dimming it.
- **F10**: Selecting a period in the Context Bar navigates to `/periods?periodId=X`, which is useful but potentially disruptive. If a user is on the Ledger page and changes the period in the Context Bar, they are navigated away from the Ledger. The period change should filter the current page in-place, not navigate away.
- **F11**: On mobile, the Tenant > Org > Period chain is likely to overflow horizontally on narrow screens. There is no explicit truncation or responsive handling in the ContextBar component.

---

### 1.5 Breadcrumbs -- Auto-Generated from Route Path

**Implementation** (from `apps/webapp/src/components/ui/Breadcrumb.tsx`):

The Breadcrumb component splits `location.pathname` on `/` and maps each segment to a label via `ROUTE_LABELS`. It includes a "Back" button (browser history `navigate(-1)`) and a Home icon.

**Assessment**:

This is a standard breadcrumb implementation that serves its purpose for flat navigation (e.g., Home > Periods > Detail). It provides consistent wayfinding across all pages.

**Strengths**:
- The ROUTE_LABELS map covers all 25+ routes with human-readable labels.
- Dynamic params (like `periodId`) are displayed as "Detail" rather than raw UUIDs.
- The "Back" button uses browser history, which respects the user's actual navigation path.

**Friction points**:
- **F12**: For pages that receive `?from=workflow` query parameters (Ledger, Allocations, Reconciliation, BAS, Evidence), the breadcrumb does not reflect the workflow context. A user who arrives at Ledger from the BAS Workflow sees "Home > Ledger", not "Home > Workflow > Ledger". The `from=workflow` parameter is used by individual pages to render a "Back to BAS Workflow" link, but this creates inconsistency -- some pages have two "back" mechanisms (breadcrumb Back + explicit "Back to Workflow" link).
- **F13**: The "Detail" label for dynamic params is generic. When viewing `/periods/abc-123`, the breadcrumb shows "Home > Periods > Detail". It would be more useful to show "Home > Periods > Q4 FY2025" by resolving the period name from query cache.
- **F14**: Breadcrumbs do not render on the root page (`segments.length === 0`), which is correct. But they also do not render on single-segment pages like `/alerts`, which show "Home > Alerts" -- a 2-item breadcrumb that adds visual noise without much navigational value. Consider a minimum depth of 3 to trigger breadcrumb rendering.

---

### 1.6 Cross-Page Flows -- BAS Workflow Stepper

**Implementation** (from `apps/webapp/src/pages/workflow/BasWorkflowPage.tsx`):

The BAS Workflow is a 5-step stepper:
1. **Connect & Ingest Data** -> links to `/integrations?from=workflow`
2. **Review & Allocate** -> links to `/ledger?periodId=X&from=workflow` + `/allocations?periodId=X&from=workflow`
3. **Reconcile** -> links to `/reconciliation?periodId=X&from=workflow`
4. **Prepare BAS** -> links to `/bas?basId=X&from=workflow` or `/bas?periodId=X&from=workflow`
5. **Lodge & Pay** -> links to `/evidence?periodId=X&from=workflow` or `/bas?basId=X&from=workflow`

Step status is derived from a pure function `deriveStepStatuses()` that examines real data (integrations, entries, reconciliation, BAS status). Steps cascade: a step cannot be "current" unless all preceding steps are "complete".

**Assessment**:

This is the crown jewel of the IA. The BAS Workflow transforms a complex multi-page, multi-step compliance process into a linear guided experience. The `from=workflow` parameter creates a lightweight workflow context without requiring a dedicated workflow engine.

**Delight moments**:
- **D1**: Auto-prepare BAS: when a user has ledger entries but no BAS, the workflow page automatically triggers `prepareBas.mutateAsync()`. This removes a manual step and feels magical.
- **D2**: Deadline awareness: the progress summary shows days until the BAS obligation deadline, with color-coded urgency (red for overdue, amber for <14 days).
- **D3**: Period selector: the workflow has its own period selector that auto-selects the period most needing work (no BAS or DRAFT BAS), independent of the global Context Bar period.
- **D4**: Overdue warning with GIC/FTL penalty information educates the user about real financial consequences.

**Friction points**:
- **F15**: The `from=workflow` back-link pattern is fragile. If a user navigates Workflow -> Ledger (from=workflow) -> Period Detail (no from param) -> back, they end up on Ledger without the workflow context. The "Back to BAS Workflow" link is gone.
- **F16**: Step 2 has two action buttons ("View Ledger" + "Allocate Taxes") which may confuse users about ordering -- should they review the ledger first, then allocate, or can they do either?
- **F17**: The workflow is BAS-specific. There is no equivalent guided flow for Super lodgment, PAYG instalment, or FBT. These other tax types exist in the system but lack workflow orchestration.

---

### 1.7 Deep Linking -- Bookmarkable States

**Assessment**:

URL-based deep linking is partially supported:

| Feature | Deep Link Support | Notes |
|---------|------------------|-------|
| Period detail | `/periods/:periodId` | Full support |
| BAS by ID | `/bas?basId=X` | Via search params |
| BAS by period | `/bas?periodId=X` | Via search params |
| Ledger filtered by period | `/ledger?periodId=X` | Via search params |
| Ledger filtered by entry | `/ledger?entryId=X&periodId=X` | Via search params |
| Workflow by period | `/workflow?periodId=X` | Via search params |
| Periods by status | `/periods?status=OPEN` | Via Dashboard stat card links |
| Alerts (filtered) | No URL params for filters | Severity/acknowledged filters are state-only |
| Reconciliation by period | `/reconciliation?periodId=X` | Via search params |

**Friction points**:
- **F18**: Alert severity filters (`severityFilter`, `showAcknowledged`) are component state only, not reflected in the URL. A user cannot bookmark "show all CRITICAL alerts" or share that view with a colleague.
- **F19**: The BAS history detail panel (slide-out `DetailPanel`) is triggered by `selectedHistoryBasId` state, not a URL param. A user cannot deep link to a specific BAS history entry's detail view.
- **F20**: The global search modal is stateless -- there is no `/search?q=GST` URL. This prevents linking to search results.

---

## 2. Task Flow Analysis

### 2.1 Quarterly BAS Lodgment

**Flow**: Ingest -> Review Ledger -> Reconcile -> Prepare BAS -> Review Fields -> Lodge -> Track Payment

**Steps analyzed** (tracing through `BasWorkflowPage.tsx`, `LedgerPage.tsx`, `ReconciliationPage.tsx`, `BasPage.tsx`, `EvidencePage.tsx`):

| Step | Page(s) | Action | Friction | Delight |
|------|---------|--------|----------|---------|
| 1. Check deadline | `/workflow` | User sees deadline countdown in progress summary | -- | D2: Color-coded urgency with GIC/FTL penalty info |
| 2. Select period | `/workflow` | Period selector auto-selects most needing work | -- | D3: Smart auto-selection |
| 3. Pull data | `/workflow` Step 1 | "Pull Data" button triggers ingest sweep | F21: No progress indicator for how many transactions were imported | -- |
| 4. Review ledger | `/ledger?periodId=X&from=workflow` | Filter, search, sort entries | F22: DesktopOnlyBanner on mobile | -- |
| 5. Allocate taxes | `/allocations?periodId=X&from=workflow` | Calculate and execute allocations | F23: DesktopOnlyBanner on mobile | -- |
| 6. Reconcile | `/reconciliation?periodId=X&from=workflow` | Run reconciliation, review variances | F24: DesktopOnlyBanner on mobile | -- |
| 7. Prepare BAS | `/bas?periodId=X&from=workflow` | Auto-prepare from ledger data | -- | D1: Auto-prepare BAS |
| 8. Review fields | `/bas?basId=X&from=workflow` | Review W1-W5, G1-G20, 1A, 1B, Label 9 | F25: 1600+ line page; BAS field list is dense | -- |
| 9. Adjust fields | `/bas` | Manual adjustments collapsible form | F26: Adjustments form uses raw field names (g2ExportSalesCents) | -- |
| 10. Record BAS | `/bas` | "Record BAS" -> confirmation dialog | -- | D5: Clear warning that this does NOT submit to ATO |
| 11. Lodge with ATO | External (ATO Business Portal) | User opens ATO portal link, lodges manually | F27: Context switch to external site, no pre-fill | -- |
| 12. Confirm ATO ref | `/bas` | Enter ATO reference number in modal | -- | D6: Audit trail completion |
| 13. Track payment | `/evidence?periodId=X` | Evidence pack shows BAS + payment status | -- | -- |
| 14. Return to workflow | `/workflow?periodId=X` | "Back to BAS Workflow" link | F15: Back link can be lost | -- |

**Overall flow rating**: 7/10. The guided workflow stepper (Steps 1-3) and auto-prepare (Step 7) are excellent. The mid-flow friction is the ATO context switch (Step 11) which is unavoidable until SBR integration. The late-flow friction is returning to the workflow context after multi-page navigation.

**Key recommendation**: Add a persistent "Workflow Progress" floating widget or mini-stepper that appears on all pages when `?from=workflow` is present, showing which step the user is on and enabling one-click return to the workflow page.

---

### 2.2 New Period Setup

**Flow**: Create period -> Add/import ledger entries -> Allocate tax -> Lock period

**Steps analyzed** (tracing through `PeriodsPage.tsx`, `PeriodDetailPage.tsx`, `LedgerPage.tsx`, `AllocationsPage.tsx`):

| Step | Page(s) | Action | Friction | Delight |
|------|---------|--------|----------|---------|
| 1. Create period | `/periods` | Click "Create Period", select type + dates | -- | -- |
| 2. View period | `/periods/:periodId` | See period detail, reconciliation status | F28: DesktopOnlyBanner on mobile for PeriodDetail | -- |
| 3a. Post entry manually | `/ledger` | "Post Entry" form with account, type, amount | F29: Must select period in separate dropdown (not auto-populated from Context Bar) | -- |
| 3b. Import via CSV | `/ledger` | Upload CSV file | -- | -- |
| 3c. Auto-ingest from connectors | `/workflow` Step 1 or Dashboard "Run Now" | Trigger ingest sweep | -- | D7: One-click data import |
| 4. Allocate | `/allocations?periodId=X` | Calculate allocations, review gaps, execute | F30: Must navigate to Allocations separately; no CTA from period detail | -- |
| 5. Reconcile | `/reconciliation?periodId=X` | Verify balances match | -- | -- |
| 6. Lock period | `/periods/:periodId` | "Lock Period" button with irreversible action modal (UX-C3) | -- | D8: IrreversibleActionModal with scope summary (entries count, amounts) and type-to-confirm |
| 7. Reopen (if needed) | `/periods/:periodId` | "Reopen Period" with reason field | -- | D9: Reason field ensures audit trail |

**Overall flow rating**: 6/10. The flow works but lacks guidance. Unlike the BAS Workflow, there is no stepper for period setup. A new user must discover the sequence (create -> post -> allocate -> reconcile -> lock) through trial and error or documentation.

**Key recommendation**: Add a "Period Setup Checklist" to the PeriodDetailPage that shows: Entries posted (0/N), Allocations calculated (yes/no), Reconciliation status (pending/balanced), with links to each step. This would mirror the BAS Workflow stepper pattern for the period lifecycle.

---

### 2.3 Alert Triage

**Flow**: Dashboard alert badge -> Alerts page -> Filter -> Acknowledge/resolve -> Evidence

**Steps analyzed** (tracing through `Dashboard.tsx`, `AlertsPage.tsx`):

| Step | Page(s) | Action | Friction | Delight |
|------|---------|--------|----------|---------|
| 1. Notice alert | `/` (Dashboard) | Stat card shows count with red color; "What Needs Doing" section shows alert banner | -- | D10: Unacknowledged count is prominent; links directly to /alerts |
| 2. Navigate | Click "Review" button on alert banner | Navigates to `/alerts` | -- | -- |
| 3. Filter | `/alerts` | Severity button filters (ALL/CRITICAL/ERROR/WARNING/INFO); toggle acknowledged | F18: Filters not in URL (not bookmarkable/shareable) | -- |
| 4. Review alert | `/alerts` | ComplianceAlert component shows rule, severity, evidence, remediation | -- | D11: Alert evidence shows actual vs expected values inline |
| 5. Acknowledge | `/alerts` | "Acknowledge" button with reason text input | F31: After acknowledging, the alert disappears from the list (since default is hide acknowledged). No confirmation of success beyond toast. | D12: Acknowledgement recorded in audit trail with timestamp |
| 6. Navigate to evidence | Not directly linked | User must manually navigate to Evidence page and find the relevant period | F32: No direct "Create evidence" or "View related period" link from an alert | -- |

**Overall flow rating**: 7/10. Alert discovery on the Dashboard is excellent (D10). The triage flow is clean with severity-based filtering. The main gap is the lack of forward navigation from an alert to related entities (the period that triggered the alert, the evidence pack, the related BAS return).

**Key recommendation**: Add contextual links to each alert: "View Period", "View Ledger Entries", or "Generate Evidence Pack" based on the alert's `entityType` and `entityId`. This closes the loop from triage to resolution.

---

### 2.4 Agent Multi-Client Workflow

**Flow**: Login -> Switch org -> Review compliance -> Generate evidence -> Switch next

**Steps analyzed** (tracing through `OrganisationSwitcher.tsx`, `AgentClientsPage.tsx`, `Dashboard.tsx`):

| Step | Page(s) | Action | Friction | Delight |
|------|---------|--------|----------|---------|
| 1. Login | `/login` | Standard JWT auth | -- | -- |
| 2. View clients | `/clients` | Agent Clients page shows all accessible orgs with stats | -- | D13: Stats cards show total/active/read-only/expired client counts |
| 3. Switch org | Navbar `OrganisationSwitcher` | Dropdown shows all accessible orgs with ABN, access level, "Home" badge | F33: Switching org reloads all query data but does not change the URL. The user stays on the same page. If on /clients (agent-specific), switching to a client org leaves them on a page that may not make contextual sense. | D14: Toast confirms switch; org name + type ("Tax Practice" vs "Client") clearly labeled |
| 4. Review compliance | `/` (Dashboard) | Dashboard shows that client's periods, alerts, obligations | -- | D15: Dashboard is fully tenant-isolated; shows correct data for switched org |
| 5. Generate evidence | `/evidence` | Generate evidence pack for client period | -- | -- |
| 6. Switch to next client | Navbar `OrganisationSwitcher` | Repeat from step 3 | F34: No "batch" view across all clients. Agent must switch to each client one by one to review compliance status. | -- |

**Overall flow rating**: 6/10. The OrganisationSwitcher component is well-designed for individual client access. The major gap is the lack of a cross-client compliance dashboard. A tax agent managing 20+ clients needs to see "which clients have overdue obligations?" in a single view without switching contexts 20 times.

**Key recommendation**: Add an "Agent Dashboard" that shows a table of all accessible client organisations with their compliance status (next deadline, alert count, open periods), sortable and filterable. This should be the landing page for AGENT role users instead of the standard Dashboard.

---

### 2.5 Mobile Check-In

**Flow**: Dashboard -> Check alerts -> Review obligations (considering DesktopOnlyBanner)

**Steps analyzed** (tracing through `MobileTabBar.tsx`, `Dashboard.tsx`, `DesktopOnlyBanner.tsx`):

| Step | Page(s) | Action | Friction | Delight |
|------|---------|--------|----------|---------|
| 1. Open app | `/` | Dashboard loads with stat cards, What Needs Doing, charts | F35: Charts may render poorly on narrow screens (Recharts ResponsiveContainer helps but 3-column chart grid collapses to stack) | D16: Stat cards are responsive (2-col on md, 4-col on lg) |
| 2. Check alerts | Tap "Comply" tab -> "Alerts" | Alerts page renders fully on mobile | -- | D17: Alerts page has no DesktopOnlyBanner -- works on mobile |
| 3. Review obligations | Tap "Comply" tab -> "Obligations" | Obligations page renders fully on mobile | -- | -- |
| 4. Check BAS status | Tap "Comply" tab -> "BAS" | DesktopOnlyBanner appears; page still renders below it | F36: BAS page is "Desktop Only" -- the most critical page in the app is flagged as not mobile-friendly | -- |
| 5. Check ledger | Tap "Finance" tab -> "Ledger" | DesktopOnlyBanner appears | F37: Ledger is Desktop Only | -- |
| 6. Navigate workflow | No mobile tab for Workflow | Must use Dashboard CTA "Continue BAS Workflow" | F7: Workflow absent from mobile nav | -- |

**Overall flow rating**: 5/10. Mobile check-in works for alert triage (Dashboard + Alerts), which is the most likely mobile use case. However, any attempt to do actual compliance work (BAS review, ledger review, reconciliation) hits the DesktopOnlyBanner wall. The mobile experience is read-only for the most important features.

---

## 3. Onboarding & First-Time Experience

### 3.1 Eight-Step Wizard Assessment

**Steps** (from `apps/webapp/src/pages/wizard/StartupWizard.tsx`):

| Step | Title | Required? | Assessment |
|------|-------|-----------|------------|
| 0 | Welcome | No | Sets tone; "Load Sample Data" option is D18 |
| 1 | Business Identity | ABN required | ABN validation with checksum is D19; ACN optional is correct |
| 2 | Connect Your Software | No | Groups by category (Bank Feed, Accounting, Payroll, ATO, Payment Gateway); ConnectorConnectModal handles OAuth2/API Key |
| 3 | Automated Ingestion | No | Frequency + tax type selection is comprehensive |
| 4 | PayTo Setup | No (consent required if enabled) | Provider selection (Monoova/Zepto/Mock); BSB/Account validation |
| 5 | Terms & Consent | Required | ToS + Privacy Policy with scrollable text + checkboxes |
| 6 | Education | No | ClearLearn toggle with course preview badges |
| 7 | Ready | No | Summary card with "Go to Dashboard" + secondary CTAs |

**Assessment**:

The 8-step wizard is thorough but long. With 8 steps plus numbered indicators, the progress bar feels like a significant commitment. The UI mitigates this with a "Skip Setup" button, but skip requires ABN + Terms completion -- meaning a minimum of 3 screens (Welcome, Business Identity, Terms) even for the fastest path.

**Delight moments**:
- **D18**: "Load Sample Data" on the Welcome screen lets new users explore with realistic data before committing to setup. This dramatically reduces time-to-first-value.
- **D19**: ABN validation uses the official ATO checksum algorithm, providing instant feedback on typos.
- **D20**: The Ready step (Step 7) shows a clean summary card and offers contextual next-step buttons ("Connect First Integration", "Complete PayTo Setup") based on what was configured.

**Friction points**:
- **F38**: Steps 3 (Auto-Ingest) and 4 (PayTo Setup) are advanced features that most new users will not understand yet. These steps should be skippable with a single "I'll set this up later" button, or deferred to a post-onboarding setup flow.
- **F39**: The wizard uses a Card component with `max-w-2xl`, which is appropriate for desktop but may require scrolling within steps on mobile, especially Step 2 (Connect) which lists all connectors in a grid.
- **F40**: The step progress indicator uses 9px text (`text-[9px]`) for step labels, which is likely too small for comfortable reading, especially for older users.

### 3.2 Post-Wizard Flow

After the wizard completes, the flow is:

1. **MFA Prompt** (`showMfaPrompt`): A modal recommends MFA setup with "Set Up MFA Now" -> `/settings#mfa` and "Remind Me Later" -> `/` (saves dismissal timestamp). This is a security best practice.

2. **Dashboard Landing**: The user arrives at the Dashboard which shows:
   - DemoGuide (if `VITE_DEMO_MODE=true`): A horizontal checklist of workflow steps to complete
   - "What Needs Doing" panel: Shows empty state with "Get started -- head to the BAS Workflow to begin"
   - Guided Tour: Auto-starts on first demo visit (22 steps across 6 pages)

3. **Guided Tour**: The TourProvider implements a state machine (`idle -> navigating -> seeking -> active -> idle`) that navigates across pages and spotlights specific elements via `data-tour` attributes. The 22-step tour covers: Sidebar, Settings, Dashboard stats/actions/charts, Periods, Ledger, BAS, Alerts, Obligations, Evidence, AI features, Learn, and Settings demo controls.

**Assessment**:

The post-wizard flow has three overlapping onboarding mechanisms (MFA prompt, DemoGuide checklist, Guided Tour) which is potentially confusing. In demo mode, all three fire: MFA prompt -> Dashboard with DemoGuide -> Tour auto-starts after 1.5s. In production mode, only the MFA prompt fires.

**Friction point**:
- **F41**: The DemoGuide and Guided Tour are demo-mode only (`VITE_DEMO_MODE=true`). Production users who complete the wizard get no onboarding guidance beyond the MFA prompt. Consider providing a lighter-weight "Getting Started" checklist for production users.

### 3.3 Empty States

Empty states are handled consistently across pages:

- **Dashboard "What Needs Doing"**: "Get started -- head to the BAS Workflow to begin" (link to /workflow). This is a strong empty state that directs action.
- **Periods**: "No periods found." -- Minimal. Should include a "Create your first period" CTA.
- **Ledger**: "No entries found for this period." -- Acceptable.
- **BAS**: "No BAS returns yet." -- Should include a "Prepare your first BAS" CTA linking to the workflow.
- **Alerts**: "No compliance alerts" -- Positive empty state (no alerts is good).
- **Charts**: "No periods yet" / "No BAS history yet" -- Acceptable placeholders.

### 3.4 Demo Mode

Demo mode is comprehensive:

- `VITE_DEMO_MODE=true` enables: DemoBanner (top strip), DemoWatermark (diagonal text), DemoGuide (checklist), Guided Tour (auto-start), and fallback data in the API client.
- Sample data can be loaded from the wizard ("full-compliance" dataset) or reset from Settings (Starter, Active Business, Full Compliance scenarios).
- The DemoApiClient in `apps/webapp/src/api/demoClient.ts` provides realistic mock data for all API endpoints.

### 3.5 Time to First Value

| Path | Steps to First Value | Time Estimate |
|------|---------------------|---------------|
| Demo mode (new user) | Open app -> auto-demo login -> Dashboard with sample data | ~3 seconds |
| Demo mode (wizard path) | Signup -> Wizard Step 0 -> "Load Sample Data" -> Skip to Step 5 (Terms) -> Accept -> Go to Dashboard | ~60 seconds |
| Production (fast path) | Signup -> Wizard Step 1 (ABN) -> Skip to Step 5 (Terms) -> Accept -> Dashboard -> Create period -> Post entry | ~3-5 minutes |
| Production (full setup) | Signup -> Complete all 8 wizard steps -> Dashboard -> Connect integration -> Pull data | ~10-15 minutes |

The demo mode time-to-first-value (~3 seconds with auto-login, ~60 seconds with wizard) is excellent. Production time-to-first-value is reasonable at 3-5 minutes for the minimum viable setup.

---

## 4. Mobile Gap Analysis -- "Desktop Only" Pages

### 4.1 Current DesktopOnlyBanner Behavior

**Implementation** (from `apps/webapp/src/components/shared/DesktopOnlyBanner.tsx`):

```tsx
<div className="lg:hidden mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg text-center">
  <Monitor className="h-8 w-8 mx-auto text-blue-500 mb-2" />
  <p className="text-sm font-medium text-blue-900">{feature} works best on a larger screen.</p>
  <p className="text-xs text-blue-700 mt-1">For full functionality, use APGMS on a tablet or desktop.</p>
</div>
```

The banner is informational only -- it does NOT block the page content. The full page renders below the banner. This means mobile users CAN use these pages, they are just warned that the experience is suboptimal.

### 4.2 Page-by-Page Mobile Recommendations

#### BAS Page (`/bas`)

**Current state**: DesktopOnlyBanner + full page renders. The BAS field list (W1-W5, G1-G20, 1A, 1B, Labels, Credits, FBT, Fuel Tax, PAYG Instalment) is a long vertical list of `<dl>` elements that actually works reasonably well on mobile because it is already a single-column layout. The BAS History table is horizontally scrollable (`overflow-x-auto`). The Manual Adjustments form uses a 2-column grid (`md:grid-cols-2`) that collapses to 1 column on mobile.

**Recommendation**: REMOVE the DesktopOnlyBanner from BAS. The page is already mobile-functional. The field list is inherently vertical and reads well on narrow screens. The history table scrolls horizontally. The only truly desktop-centric element is the trend chart, which already uses `ResponsiveContainer`. Instead of a banner, add a "BAS Summary" card at the top of the mobile view showing just Label 9 (Total Payable), status, and next action -- a mobile-first summary that lets users quickly check status without scrolling through all fields.

#### Ledger Page (`/ledger`)

**Current state**: DesktopOnlyBanner + full page renders. The ledger table has many columns (Date, Type, Account, Description, Amount, Period) and is the primary reason for the Desktop Only designation.

**Recommendation**: Create a mobile-specific ledger card view. Instead of a table, render each entry as a card:
```
[PAYGW_WITHHELD]  -$6,750.00
Tax Account | 15 Jan 2026
Payroll withholding for January
```
Add a summary bar at the top showing total debits/credits for the filtered period. Keep the full table for `lg:` breakpoint. This pattern is standard for mobile data tables in financial apps.

#### Reconciliation Page (`/reconciliation`)

**Current state**: DesktopOnlyBanner + full page renders. The reconciliation result is primarily a status (BALANCED/UNBALANCED) with a variance table showing expected vs actual per tax type.

**Recommendation**: REMOVE the DesktopOnlyBanner. Create a mobile reconciliation summary:
- Status badge (BALANCED in green, UNBALANCED in red)
- Total variance amount
- Collapsible list of tax types with expected/actual/variance
- "Run Reconciliation" button

This is a read-heavy page that works well in a card-based mobile layout.

#### Allocations Page (`/allocations`)

**Current state**: DesktopOnlyBanner + full page renders. Shows calculated allocations per tax type with a gap analysis and "Execute Allocations" button. Includes a bar chart.

**Recommendation**: Create a mobile allocations summary:
- Total allocation gap (with color coding: green for 0, red for non-zero)
- Scrollable list of tax types with allocated/required/gap amounts
- "Execute" button fixed at bottom
- Move the chart below the fold or make it collapsible

#### Period Detail Page (`/periods/:periodId`)

**Current state**: DesktopOnlyBanner + full page renders. Shows period metadata, reconciliation status, lock/reopen actions, and related data (entries count, allocation status).

**Recommendation**: REMOVE the DesktopOnlyBanner. The Period Detail page is primarily a status/action page, not a data-dense table. On mobile, render as a series of summary cards:
- Period info card (type, dates, status badge)
- Reconciliation status card
- Quick stats (entries count, total debits/credits)
- Lock/Reopen action buttons (fixed at bottom of viewport)

This page is one of the most important for mobile check-in ("is this period ready to lock?") and should work fully on mobile.

### 4.3 Priority Matrix for Mobile Improvements

| Page | Current Banner | Remove Banner? | Mobile Effort | Business Impact |
|------|---------------|----------------|---------------|-----------------|
| BAS | Yes | **Yes** | Low (already works) | **High** (core workflow) |
| Period Detail | Yes | **Yes** | Low (status page) | **High** (period lifecycle) |
| Reconciliation | Yes | **Yes** | Medium (needs card layout) | **Medium** (pre-BAS check) |
| Allocations | Yes | No (reduce to "tip") | Medium (needs card layout) | **Medium** (pre-BAS step) |
| Ledger | Yes | No (reduce to "tip") | High (needs card view) | **Medium** (data entry) |

---

## 5. Summary of Findings

### Critical Issues (address immediately)

| ID | Finding | Impact | Recommendation |
|----|---------|--------|---------------|
| F7 | BAS Workflow page absent from mobile tab bar | Mobile users cannot access the guided compliance workflow | Add "Workflow" to Comply tab |
| F36 | BAS page flagged as Desktop Only | Core BAS review/status checking is discouraged on mobile | Remove DesktopOnlyBanner from BAS |
| F10 | Context Bar period change navigates away from current page | Disrupts user flow when changing period context mid-task | Filter current page in-place instead of navigating |

### High-Priority Improvements

| ID | Finding | Impact | Recommendation |
|----|---------|--------|---------------|
| F15 | Workflow context (`from=workflow`) lost after multi-page navigation | Users lose their place in the BAS workflow | Add persistent mini-stepper widget on workflow-linked pages |
| F28 | Period Detail flagged as Desktop Only | Cannot check period status on mobile | Remove DesktopOnlyBanner from Period Detail |
| F34 | No cross-client compliance dashboard for agents | Agents must switch orgs one-by-one to check client status | Build Agent Dashboard with cross-client compliance summary |
| F32 | No forward links from alerts to related entities | Alert triage ends without resolution pathway | Add contextual "View Period" / "View Ledger" links on alerts |

### Delight Moments Worth Preserving

| ID | Feature | Why It Works |
|----|---------|-------------|
| D1 | Auto-prepare BAS from ledger data | Eliminates a manual step; feels like the system "knows" what to do next |
| D2 | Deadline countdown with GIC/FTL penalty info | Turns abstract compliance into concrete urgency with real dollar amounts |
| D8 | IrreversibleActionModal for period locking | Type-to-confirm + scope summary (entries, amounts) prevents accidental locks |
| D10 | Dashboard "What Needs Doing" panel | Prioritized, color-coded action items with direct links |
| D18 | "Load Sample Data" in wizard | Instant time-to-first-value for explorers who want to see the product before configuring |
| D19 | ABN checksum validation | Real-time feedback using the official ATO algorithm -- feels professional |

### Metrics to Track Post-Implementation

1. **Workflow completion rate**: % of users who complete all 5 BAS Workflow steps in a single session
2. **Mobile engagement depth**: Average pages viewed per mobile session (currently likely Dashboard-only)
3. **Alert-to-resolution time**: Time from alert creation to acknowledgement (currently not measured)
4. **Agent context-switch frequency**: Number of org switches per agent session (proxy for cross-client dashboard need)
5. **Wizard abandonment rate**: % of users who start the wizard but do not complete it, by step number

---

*End of UX Audit Part 2*
