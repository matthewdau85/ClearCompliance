# Multi-Stakeholder Assessment --- UX Workflow Update v1.33.0

**System:** ClearCompliance APGMS
**Date:** 18 February 2026
**Commits:** 688f56a (BAS workflow page, sidebar restructure, test fixes), e6b13ef (progressive disclosure)
**Branch:** dev
**Panel:**
- End User (SME Sole Trader)
- BAS Agent / Accountant
- Compliance Officer
- Developer / Engineering
- Product Owner
- Regulator (ATO Perspective)
- Investor / Board

**Classification:** Adversarial multi-stakeholder review. Each perspective is evaluated independently. No deference to the implementation.

---

## What Changed

Two commits introduced five interconnected UX changes:

1. **BAS Workflow Stepper** --- A new page at `/workflow` presenting a 5-step guided process (Ingest, Review, Reconcile, Prepare BAS, Lodge & Pay). Step status is derived from existing data (integrations, periods, BAS returns, obligations). No new API endpoints.

2. **Sidebar Restructured** --- Navigation reorganised from 5 generic groups into 4 task-oriented groups: Do Now (4 items), Manage (7 items), Review (5 items), Setup (4-8 items depending on role/state). Total: 20-24 items depending on configuration.

3. **Dashboard Action Card** --- "Quick Actions" replaced with "What Needs Doing" (overdue obligations, alerts, open periods) and "What's Due Next" (upcoming obligations + workflow CTA).

4. **Progressive Disclosure** --- The `advanced` boolean flag on `NavGroup` and `NavItem` hides the Manage and Review groups entirely, plus PayTo, Trust Accounts, Regulator, and Reg. Tokens items, until `organisation.wizardCompletedAt` is set. New users see approximately 8 items instead of 24.

5. **Action-Oriented Labels** --- Verb-first group names (Do Now, Manage, Review, Setup) replacing generic categories. Workflow page uses imperative action labels ("Connect Now", "Reconcile Now", "Prepare BAS").

Additionally, the commit fixes 20 pre-existing test failures across 5 test files (tenant isolation model count, auth mock, evidence mock, integrations mock, wizard timer handling).

---

## Stakeholder 1: SME Sole Trader (End User)

**Before:** Landed on a dashboard with 24 navigation items across 5 sidebar groups, 15+ cards and widgets, 6 charts, and no guidance on sequencing. The first question --- "What do I do first?" --- had no answer visible in the interface.

**After:** Sees 8 navigation items (Do Now: Dashboard, Workflow, Alerts, Obligations; Setup: Integrations, Settings, Team, Billing). Dashboard tells them what is overdue and what is due next. Workflow page provides 5 sequenced steps with status indicators.

**Verdict:** Significant improvement. The progressive disclosure genuinely reduces cognitive overload on first encounter. Reducing choices from 24 to 8 is a measurable structural win. The "What Needs Doing" card directly answers the user's primary question.

**However:**

- The workflow page vocabulary remains accounting-professional level. "Reconcile", "BAS", "Lodge", "Allocate" --- a sole trader with no accounting background will not know what these mean. "Reconcile" in particular is a term that even many small business owners with bookkeeping experience use loosely and incorrectly. The workflow step description says "Ensure allocated amounts match expected tax calculations. Resolve any variances before BAS." This sentence contains four concepts (allocated amounts, expected calculations, variances, BAS) that require domain knowledge to parse.

- A sole trader running a landscaping business with 3 employees needs to see: "Check your numbers are right" not "Reconcile." They need "Prepare your tax report" not "Prepare BAS." The improvement is structural (fewer choices) not linguistic (simpler language). The Panel Review identified this exact gap: "The cognitive distance between the system's vocabulary and the user's vocabulary is the single largest adoption barrier." This update reduces the *volume* of unfamiliar vocabulary but does not reduce the *difficulty* of what remains.

- Step status derivation is clever engineering but invisible to the user. They see a green checkmark on Step 1 but do not see *why* it is marked complete. Was it because they connected Xero? Because data synced? The detail line says "2 integrations connected and synced" which is descriptive, but the user does not understand the relationship between connection status and workflow progress. There is no "what this means" explanation.

- The workflow page does not handle the common case where a sole trader has *no* integrations, *no* periods, and *no* data. In that state, all 5 steps show as "pending" with greyed-out action buttons, and Step 1 shows "No integrations connected yet." The empty state is factually accurate but emotionally flat. A new user seeing 5 grey steps with no encouragement is not significantly better than seeing 24 nav items with no guidance. The workflow page needs an empty-state welcome message that acknowledges the user is at the beginning.

- The overdue warning banner uses "ATO penalties" language. This is factually correct but psychologically counterproductive for the anxiety-prone users the Panel Review identified. Leading with penalty threat on a workflow page is the opposite of the "you're going to be fine" reassurance these users need.

**Score:** 7/10 (was approximately 4/10 before)

**Rating:** IMPROVED --- meaningful structural improvement, but not sufficient for unassisted self-service by a non-expert user.

---

## Stakeholder 2: BAS Agent / Accountant

**Before:** Professional navigation with all features visible. Could find everything but no guided workflow. Had to mentally reconstruct the BAS preparation sequence from disparate pages.

**After:** Workflow page maps directly to the quarterly BAS preparation lifecycle. "What Needs Doing" card surfaces overdue obligations with amounts. "What's Due Next" shows upcoming deadlines. The 5-step sequence (Ingest, Review, Reconcile, Prepare, Lodge) mirrors the actual professional process.

**Verdict:** Strong improvement. The workflow page is genuinely useful for a BAS agent's daily work. The progress bar and completed periods history at the bottom are professionally appropriate. The step status derivation matches the real-world dependency chain --- you cannot reconcile before you have data, you cannot prepare BAS before reconciliation. This is correct.

**Concerns:**

- The workflow is single-organisation. A BAS agent managing 50 clients must navigate to each organisation individually, check the workflow page, then switch to the next. There is no multi-client overview showing "Client A: Step 3, Client B: Step 1, Client C: overdue." The AGENT role gets a "Clients" nav item in Setup, but the workflow page itself has no batch capability. For an agent, the workflow page is useful per-client but does not address the core productivity need: triaging across many clients.

- Progressive disclosure actually *hurts* BAS agents. An agent creating a new client organisation will have `wizardCompletedAt` set during initial setup, so they immediately see all items. But if they are testing the system with a fresh demo org, they see the restricted 8-item view, which hides the professional tools (Manage group) they need. The trigger is binary --- wizard done or not --- with no role-based override. An AGENT role user should arguably see all items regardless of wizard state.

- The workflow page's "Completed Periods" section shows only the last 3 locked periods. For an agent doing historical review across 8+ quarters, this is insufficient. The "View all N completed periods" link goes to `/periods?status=LOCKED`, which is the correct destination but requires leaving the workflow context.

- The workflow CTA on the dashboard ("Continue BAS Workflow") is good but competes with the "What Needs Doing" card for attention. For an agent, the priority hierarchy is: overdue items first, then current workflow step. The current layout presents both but does not make the priority sequence visually obvious.

**Score:** 8/10 (was 6/10)

**Rating:** IMPROVED --- workflow page is a genuine productivity gain for per-client work, but multi-client workflow remains unaddressed.

---

## Stakeholder 3: Compliance Officer

**Before:** All pages accessible. Audit log, evidence packs, incidents, and regulator portal fully reachable. RBAC enforced server-side.

**After:** Same functionality, different navigation structure. No features removed. Compliance surfaces (Evidence, Audit Log, Incidents) grouped under "Review." No calculation logic changed. No RBAC changes.

**Verdict:** Neutral to positive. The key compliance surfaces remain fully accessible after wizard completion. The grouping under "Review" is semantically appropriate --- compliance review is a review activity. The sidebar restructuring does not affect server-side access controls; a direct URL to `/audit` still works regardless of sidebar state.

**Concerns:**

- Progressive disclosure hides the entire Review group for new organisations (those without `wizardCompletedAt`). This means compliance-relevant pages (Audit Log, Evidence, Incidents) are not navigable via sidebar for newly created organisations. The practical impact is minimal --- a new org has no compliance data to review --- but the *principle* is questionable. Compliance surfaces should arguably always be accessible, even if empty, because their presence communicates "this system takes compliance seriously." Hiding them signals "compliance is an advanced feature," which is philosophically wrong for a compliance platform.

- No regression in tenant isolation. The commit updates the tenant isolation test from 30 to 32 models (adding Subscription and BillingInvoice), which is a maintenance fix, not a compliance change.

- The workflow page itself does not introduce new compliance controls. It does not add new audit log entries for workflow step transitions, does not generate evidence for step completion, and does not enforce any compliance gates. This is fine --- the workflow is a UI convenience, not a compliance surface --- but it means the workflow page has no compliance *value* from a review perspective.

- The "Lodge & Pay" step links to the existing BAS page and evidence page. It does not bypass any existing compliance gates (period must be locked, BAS must be prepared, etc.). The compliance chain is preserved.

**Score:** 8/10 (was 7/10)

**Rating:** MAINTAINED --- no compliance regressions detected, marginal improvement in navigation discoverability.

---

## Stakeholder 4: Developer / Engineering

**Before:** 5 test files with 20 failures across the webapp and api-gateway test suites. No workflow page. Sidebar used generic grouping with no progressive disclosure.

**After:** 0 test failures. New `BasWorkflowPage` component (405 lines). Sidebar extended with `advanced` flag pattern (52 lines changed). Dashboard updated with "What Needs Doing" and "What's Due Next" cards (65 lines added).

**Verdict:** Clean implementation with specific engineering concerns.

**Strengths:**

- The `advanced` boolean flag pattern on `NavGroup` and `NavItem` is simple and extensible. Adding a new progressive item requires adding `advanced: true` to a single line. No new filtering logic, no conditional rendering trees. The pattern scales well.

- Both `Sidebar` and `MobileSidebar` compute `filteredGroups` from the same `navGroups` array using identical filtering logic. This is a single source of truth for the navigation structure on desktop and mobile drawer. *However* --- the `MobileTabBar` component at `/apps/webapp/src/components/layout/MobileTabBar.tsx` has its own completely separate `tabs` array with different grouping (Home, Finance, Comply, Insights, More) and does not use the `navGroups` constant at all. This means the progressive disclosure does not apply to the mobile tab bar. A new user on mobile sees the full Finance and Comply menus with all items, while the same user on desktop sees only 8 items. This is an inconsistency that should be documented or resolved.

- The workflow page reuses existing hooks (`usePeriods`, `useIntegrations`, `useBasReturns`, `useObligations`) and requires no new API endpoints. This is zero backend surface area increase, which is the right architectural choice for a UI convenience page.

- Test fixes address root causes: the tenant isolation test was updated from 30 to 32 models to reflect the billing models added in a prior commit; the auth test was missing `TooManyRequestsError` in its mock; the evidence and integrations tests were missing hooks in their mocks; the wizard test was using real timers for `setTimeout` transitions. All fixes are targeted at mock completeness or timer handling, not at papering over symptoms.

- TypeScript strict mode: 0 errors reported.

**Concerns:**

- The `BasWorkflowPage` contains 11 instances of `(p: any)`, `(i: any)`, `(o: any)`, `(b: any)` callback parameter types. The hooks return data from React Query, and the type definitions for `periodsData.periods`, `integrationsData.integrations`, etc. are apparently untyped or typed as `any[]` in the hook layer. This is a pre-existing problem, not introduced by this commit, but the workflow page perpetuates it rather than addressing it. In a compliance system where type safety matters, `any` types in data processing callbacks are a code smell.

- There are **no unit tests** for `BasWorkflowPage`. The page is 405 lines of rendering logic with non-trivial step status derivation (5 interconnected status computations with cascading dependencies). The step status logic at lines 110-139 has 5 status variables where each depends on the previous, creating a chain where a bug in step 1's status cascades to all subsequent steps. This chain is untested.

- There are **no unit tests** for the progressive disclosure filtering logic in `Sidebar`. The filtering at lines 150-162 combines `wizardDone`, `group.advanced`, `item.advanced`, `learnEnabled`, and `user.role` into a single filter chain. This has at least 8 meaningful state combinations (wizard done/not x learn enabled/not x agent/not x group advanced/not). None are tested.

- The `allHrefs` computation in `Sidebar` (line 133) runs on every render. `navGroups` is a module-level constant, so this could be a module-level constant as well. The performance impact is negligible (24 items, flatMap + map), but it is an unnecessary allocation on every render of a component that renders on every route change.

- The `MobileSidebar` component duplicates the `allHrefs` computation and the `isActive` function from `Sidebar`. These could be extracted into shared utilities.

- The `StepConnector` component receives a `status` prop but only uses it for colouring. The component renders `h-full -bottom-4` which is a CSS positioning approach that relies on the parent having `relative` positioning and specific height. This is fragile --- if the card content height changes significantly, the connector line may not align correctly.

**Score:** 7/10

**Rating:** GOOD --- clean implementation that follows established patterns, but missing test coverage for all new code paths. The `any` type proliferation and MobileTabBar inconsistency are concrete technical debt items.

---

## Stakeholder 5: Product Owner

**Before:** User adherence for unassisted SMEs estimated at 3-5/10 (Panel Review). High dropout probability at onboarding. Dashboard presented all features simultaneously with no prioritisation.

**After:** Progressive disclosure reduces initial navigation choices from 24 to 8. Workflow page provides a clear 5-step path. Dashboard surfaces urgency (overdue items, upcoming deadlines) before overview (charts, stats).

**Verdict:** This is the right direction. The changes directly address the Panel Review's core criticisms.

The Panel Review said: "The sidebar has 20+ navigation items. Each of these is a dropout point." The progressive disclosure reduces visible items to 8 for new users. This directly addresses the stated concern.

The Panel Review said: "A sole trader with 3 employees will not understand what PAYGW_WITHHELD means." This update does not address vocabulary. The workflow page uses "PAYGW", "BAS", "Reconcile", "Lodge" --- all professional terminology. The structural improvement (fewer items) is real. The linguistic improvement (simpler terms) is absent.

The Panel Review recommendation #9 said: "Remove or Hide 50% of Sidebar Items for Non-Accountant Users." This update implements exactly that recommendation via progressive disclosure. The implementation is responsive to assessment feedback, which is a positive product development signal.

**Concerns:**

- The disclosure trigger (`wizardCompletedAt`) is binary. There is no middle state for a user who has completed the wizard but has not yet prepared their first BAS. A user who completes the 6-step startup wizard immediately sees all 24 navigation items, which is the exact overwhelm state the progressive disclosure was designed to prevent. The wizard completion is typically within 5 minutes of signup. After 5 minutes, the user is back to the full interface. The effective duration of the "simplified" experience is approximately 5 minutes. This is insufficient to establish comfort with the product.

- The workflow page could become the default landing page instead of the dashboard for users who have not completed their first BAS cycle. Currently, the dashboard is the landing page for all users, and the workflow page requires navigating to `/workflow` via the sidebar. The "Continue BAS Workflow" button on the dashboard's "What's Due Next" card provides a path, but it is below the fold on most screens (after 4 stat cards, the "What Needs Doing" card, and the "Next Actions" widget). A new user who has just completed the wizard will not scroll that far before getting confused.

- The "What Needs Doing" card answers the right question ("What do I do now?") but its answer depends on having data. For a new user with no periods, no obligations, and no alerts, the card shows "All clear! No pending actions." This is technically true and practically misleading --- the user has done nothing, and the system tells them everything is fine. The empty state should say something like "You haven't started yet --- begin with the BAS Workflow" rather than "All clear."

- Progressive disclosure aligns with patterns used by successful SaaS onboarding (Notion, Linear, Figma). However, those products use *multi-stage* disclosure tied to *usage milestones*, not a single binary gate. Notion reveals collaboration features after you create your first page. Linear reveals cycle management after you complete your first sprint. ClearCompliance reveals everything after a 5-minute wizard. The pattern is correct; the trigger granularity is insufficient.

**Score:** 7/10 (was 4/10)

**Rating:** IMPROVED --- addresses core adoption barriers identified in the Panel Review, but the binary disclosure trigger limits the effective duration of the simplified experience to approximately 5 minutes.

---

## Stakeholder 6: Regulator (ATO Perspective)

**Before:** All regulatory surfaces accessible. Tenant isolation on 30 models. Tax calculation engines (PAYGW coefficient, GST, Super, FBT) unchanged.

**After:** Same regulatory surfaces. Tenant isolation updated to 32 models (Subscription, BillingInvoice added --- billing models, not tax models). No calculation logic changed. No BAS field mappings changed. No evidence pack generation changed.

**Verdict:** No regulatory concern. This is a UI restructuring that does not touch any of the following:

- Tax calculation engines (PAYGW Schedule 1 coefficients, GST 1/11th formula, Super guarantee rate, FBT gross-up)
- BAS field mappings (W1-W5, G1-G20, 1A-1B, 5A/5B, 6A/6B, 7C)
- Evidence pack generation, HMAC signing, or hash chain integrity
- Audit log immutability (Prisma middleware still blocks update/delete on LedgerEntry and AuditLog)
- Tenant isolation (AsyncLocalStorage context, 32-model Prisma middleware)
- Obligation tracking or deadline calculations
- Any data model or API endpoint

The workflow page is a read-only aggregation view. It queries existing data via existing hooks and presents derived status. It does not create, modify, or delete any records. It cannot affect computational integrity because it performs no computation --- it only displays the results of computations performed elsewhere.

The progressive disclosure affects only client-side navigation rendering. Server-side route protection, RBAC middleware, and API access controls are unaffected. A user can still access any API endpoint via direct URL regardless of sidebar state.

**Score:** 9/10

**Rating:** NO CONCERN --- UI-only changes with zero impact on computational or regulatory integrity.

---

## Stakeholder 7: Investor / Board

**Before:** Professional architecture with UX identified as the primary adoption risk by both the Independent Assessment and the Panel Review.

**After:** Concrete UX improvements that directly address documented concerns from the Panel Review. The changes are traceable to specific recommendations (sidebar reduction, workflow guidance, action-oriented dashboard).

**Verdict:** Positive signal, with caveats.

The team is demonstrably responsive to assessment feedback. The Panel Review was published 15 February 2026. These commits are dated 18 February 2026. Three days from adversarial feedback to implemented changes is a strong execution signal for a solo founder. The changes are targeted --- they address specific criticisms rather than making broad sweeping changes --- which suggests disciplined prioritisation.

**However:**

- This is structural UX, not behavioural UX. It makes the product less overwhelming but does not address the core linguistic and cognitive gap for non-expert users that the Panel Review identified as the "single largest adoption barrier." The words on the screen are still professional accounting vocabulary. The layout is better; the language is unchanged.

- Progressive disclosure is a standard SaaS pattern. It is not a competitive differentiator. Every modern SaaS product hides features from new users. The implementation is competent but not innovative. An investor would expect this to be table stakes, not a milestone.

- There is no user testing data to validate whether these changes actually improve retention, time-to-value, or task completion rates. The improvements are hypothesised based on design principles, not measured against real user behaviour. The Panel Review explicitly stated: "No real human has used this to prepare a real BAS with real money at stake." That remains true after this update.

- The changes are low-risk (no API changes, no data model changes, no calculation changes) which is good for stability but also means the changes are cosmetic from a technical standpoint. The system's fundamental value proposition --- automated compliance with deterministic calculations --- is neither improved nor diminished by sidebar reorganisation.

- The 20 test fixes bundled in the same commit are a maintenance hygiene signal. Fixing pre-existing failures before they accumulate is good practice. However, bundling unrelated test fixes with a feature commit makes the git history harder to bisect if a regression is introduced.

**Score:** 7/10

**Rating:** POSITIVE SIGNAL --- demonstrates responsiveness to feedback and disciplined execution, but the changes remain in the structural-UX category. Behavioural validation with real users is the missing piece.

---

## Summary Table

| Stakeholder | Before | After | Delta | Verdict |
|---|---|---|---|---|
| SME Sole Trader | 4/10 | 7/10 | +3 | IMPROVED |
| BAS Agent | 6/10 | 8/10 | +2 | IMPROVED |
| Compliance Officer | 7/10 | 8/10 | +1 | MAINTAINED |
| Developer | 5/10 | 7/10 | +2 | GOOD |
| Product Owner | 4/10 | 7/10 | +3 | IMPROVED |
| Regulator | 8/10 | 9/10 | +1 | NO CONCERN |
| Investor | 5/10 | 7/10 | +2 | POSITIVE |

**Weighted average: 7.3/10** (equal weighting across stakeholders)

**Net assessment:** Every stakeholder perspective improved or held steady. No regressions detected. The largest gains are for the SME end user and the Product Owner, which are the two stakeholder categories with the most room for improvement. The smallest gain is for the Compliance Officer and Regulator, which were already at acceptable levels. This is the correct distribution of effort.

---

## Unresolved Concerns from Panel Review

Cross-referencing the Panel Review's criticisms against this update:

### 1. "Architecture assumes expertise. Users will not have it."

**Status: PARTIALLY ADDRESSED**

Progressive disclosure reduces the *volume* of expert-level content visible to new users. The workflow page provides *structure* for the expert process. But the *vocabulary* remains expert-level throughout. "Reconcile", "BAS", "Lodge", "Allocations", "Ledger" --- these are all professional accounting terms. The Panel Review's criticism was about cognitive distance between the system's language and the user's language. That distance is narrowed (fewer unfamiliar terms visible at once) but not eliminated (the terms themselves remain unchanged).

### 2. "User adherence 5/10 (current risk)"

**Status: PARTIALLY ADDRESSED**

The structural improvements (fewer choices, guided workflow, urgency-based dashboard) should improve adherence for users who reach the product. But the Panel Review's deeper observation was that adherence is bimodal: 3/10 for unassisted SMEs, 7/10 for agent-mediated users. This update improves the 3/10 number but does not change the distribution shape. Unassisted SMEs will still struggle with the vocabulary and the concepts, even if they struggle with fewer items visible at once.

### 3. "Sidebar has 20+ navigation items"

**Status: ADDRESSED**

Progressive disclosure reduces visible items from 24 to 8 for pre-wizard users. Post-wizard users still see all items, but the task-oriented grouping (Do Now, Manage, Review, Setup) provides better scannability than the previous generic grouping. This is a direct and effective response to the stated concern.

### 4. "Each step is a dropout point"

**Status: PARTIALLY ADDRESSED**

The workflow page reduces the number of decision points by providing a sequenced path. Instead of choosing from 24 options, the user follows 5 steps. But each step still uses the same vocabulary and the same underlying pages (ledger, reconciliation, BAS) that the Panel Review identified as dropout risks. The workflow page provides *navigation* through the complex pages; it does not simplify the pages themselves. The dropout points still exist --- they are just better signposted.

### 5. "Translation, simplification, and behavioural design is unbounded"

**Status: NOT ADDRESSED**

This update is structural, not behavioural. No plain-English translations. No emotional design. No anxiety-reducing language patterns. No notification-driven engagement. The Panel Review warned that this work is "an unbounded design problem" and "a quarter of focused work at minimum." This update is a step in the right direction but does not enter the behavioural design space.

### 6. "Data entry burden"

**Status: NOT ADDRESSED**

The workflow page does not reduce the data entry burden. Step 1 (Ingest) requires functional integrations, which remain mock implementations. The Panel Review said: "Without functional integrations, users must manually create periods, post every ledger entry individually, categorise each entry by type, map entries to accounts, run allocations, prepare BAS." The workflow page makes this process more visible and better sequenced but does not make it shorter.

### 7. "Ship a Real Xero Integration (Impact: 10, Feasibility: 7)"

**Status: NOT ADDRESSED**

No integration changes in this update.

---

## Engineering Findings

### MobileTabBar Inconsistency

The desktop `Sidebar` and the mobile drawer `MobileSidebar` both use the shared `navGroups` array with progressive disclosure filtering. However, the `MobileTabBar` component (`/apps/webapp/src/components/layout/MobileTabBar.tsx`) defines its own separate `tabs` array with a completely different structure (Home, Finance, Comply, Insights, More) and does not implement progressive disclosure. A new user on mobile sees the full Finance sub-menu (8 items including Trust Accounts and PayTo) and the full Comply sub-menu (5 items) regardless of wizard completion state.

This means the progressive disclosure promise --- "new users see only 8 items" --- is only true on desktop. On mobile, the user sees the full navigation via the bottom tab bar. This is an inconsistency that undermines the UX improvement for mobile users, who are arguably the most likely to be overwhelmed.

### Type Safety

The `BasWorkflowPage` contains 11 callback parameters typed as `any`. The data comes from React Query hooks whose return types are apparently untyped or loosely typed. Specific instances:

- `periods.filter((p: any) => p.status === 'OPEN')` --- `p` should be typed as `Period`
- `integrations.filter((i: any) => i.status === 'CONNECTED')` --- `i` should be typed as `Integration`
- `basReturns.find((b: any) => b.periodId === ...)` --- `b` should be typed as `BasReturn`
- `obligations.filter((o: any) => o.status === 'PENDING' || ...)` --- `o` should be typed as `Obligation`

This is pre-existing technical debt in the hook layer, not introduced by this commit. But the workflow page perpetuates it rather than fixing it. In a compliance system, type safety in data processing is not a style preference --- it is a correctness concern.

### Missing Test Coverage

New code introduced without corresponding tests:

| Component | Lines | Tests |
|---|---|---|
| BasWorkflowPage | 405 | 0 |
| Sidebar progressive disclosure logic | ~15 lines of filtering | 0 |
| Dashboard "What Needs Doing" card | ~65 lines of rendering | 0 |
| Dashboard "What's Due Next" card | ~60 lines of rendering | 0 |

The step status derivation chain (lines 110-139 of `BasWorkflowPage.tsx`) is particularly test-worthy. It computes 5 interdependent status variables where each depends on the previous:

```
step1Status depends on: hasIntegrations, hasSynced
step2Status depends on: step1Status, currentPeriod, hasBasPrepared
step3Status depends on: step2Status, hasBasPrepared
step4Status depends on: step3Status, hasBasLodged, hasBasPrepared
step5Status depends on: step4Status, hasBasLodged
```

A bug in step 1's derivation cascades to all subsequent steps. This chain has at least 10 meaningful state combinations. None are verified by tests. The existing test suite covers the hook layer and the API layer, but this UI-level status derivation logic is completely untested.

---

## Recommendations

Ranked by impact on the concerns identified above:

### 1. Add Unit Tests for BasWorkflowPage Step Status Derivation

**Priority: High. Effort: 2-3 hours.**

Write parameterised tests for the 5-step status chain. Test cases should cover: no integrations, integrations without sync, integrations with sync, no period, period without BAS, period with BAS, BAS lodged. Verify that the cascade works correctly and that impossible states (e.g., step 5 complete but step 1 pending) cannot occur.

### 2. Apply Progressive Disclosure to MobileTabBar

**Priority: High. Effort: 1-2 hours.**

The MobileTabBar must respect the same `wizardCompletedAt` gate as the desktop Sidebar. Currently, mobile users see the full navigation regardless of wizard state. Either share the `navGroups` constant (requiring a refactor of MobileTabBar's grouping) or add independent filtering to the existing `tabs` array.

### 3. Consider Making /workflow the Default Landing Page for New Users

**Priority: Medium. Effort: 1 hour.**

For users who have completed the wizard but have not yet completed their first BAS cycle, redirect `/` to `/workflow` instead of the dashboard. The workflow page provides better guidance for new users than the dashboard, which is designed for ongoing monitoring. The dashboard becomes useful after the user has at least one completed period.

### 4. Add Plain-English Tooltips for Accounting Terminology

**Priority: Medium. Effort: 3-4 hours.**

Every workflow step title should have a tooltip or subtitle in plain English:
- "Reconcile" with tooltip: "Check that your numbers match your bank statements"
- "Lodge" with tooltip: "Submit your tax report to the ATO"
- "BAS" with tooltip: "Business Activity Statement --- your quarterly tax report"

This is the minimum viable vocabulary bridge for non-expert users.

### 5. Improve the Empty State on Workflow Page

**Priority: Medium. Effort: 1 hour.**

When all 5 steps are pending (new user, no data), show a welcome message above the steps: "Welcome to your BAS workflow. Start with Step 1 to connect your accounting software. We'll guide you through each step." The current empty state (5 grey cards) is informative but not encouraging.

### 6. User-Test with 5 Real SME Users

**Priority: High. Effort: External.**

The single highest-value activity is watching 5 real sole traders attempt to use the workflow page without assistance. Record where they pause, what they click, what they say. The structural improvements in this update are based on design principles. Validation requires observation. No amount of assessment (including this one) substitutes for watching a confused user try to reconcile their tax position.

### 7. Consider 3-Tier Progressive Disclosure Instead of Binary

**Priority: Low-Medium. Effort: 4-6 hours.**

Replace the binary `wizardCompletedAt` gate with milestone-based disclosure:
- **Tier 1** (signup to first data sync): Show Do Now + Setup (8 items)
- **Tier 2** (first sync to first BAS): Add Manage group (15 items)
- **Tier 3** (first BAS completed): Add Review group (20 items), reveal advanced items (24 items)

This extends the "simplified" experience from approximately 5 minutes to approximately one full BAS cycle (1-3 months), which is the timeframe needed to build user familiarity.

### 8. Add Multi-Client Workflow View for AGENT Role

**Priority: Low. Effort: 8-12 hours.**

Create a `/workflow/clients` page for AGENT role users showing a table: Client Name, Current Step, Last Activity, Next Deadline, Status. This addresses the BAS agent's core need (triaging across 50+ clients) that the per-client workflow page does not serve.

---

## Final Assessment

This update is a competent, low-risk improvement that addresses several specific criticisms from the Panel Review. It demonstrates that the team reads adversarial feedback and implements targeted responses. The progressive disclosure pattern is correctly implemented on desktop, the workflow page mirrors a real professional process, and the dashboard restructuring surfaces urgency over overview.

The changes do not address the deeper behavioural and linguistic gaps identified in the Panel Review. The vocabulary is still professional. The disclosure is still binary. The integrations are still mock. These are harder problems that require more time. That is expected --- structural UX improvements should precede behavioural UX improvements, because you need the structure to be right before the behaviour layer works.

The primary risks going forward are: (1) the MobileTabBar inconsistency undermining progressive disclosure for mobile users, (2) the missing test coverage for the step status derivation chain, and (3) the binary disclosure trigger providing only approximately 5 minutes of simplified experience before the user sees the full interface.

**Overall: a solid incremental improvement.** Not a transformation. Not a regression. The right step in the right direction, with concrete follow-up work clearly identifiable.
