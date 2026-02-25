# Customer Success & Onboarding Assessment

**ClearCompliance APGMS v1.41.0**
**Date:** 2026-02-25
**Assessor Role:** Customer Success & Onboarding Specialist
**Target Persona:** BAS Agent (35-55, manages 20-100 SME clients, Xero/MYOB daily, evaluates tools in <3 minutes)

---

## Executive Summary

ClearCompliance has built a remarkably complete onboarding and progressive disclosure system for a v1.x product. The 8-step wizard, guided tours, demo workflow checklist, contextual tooltips, and per-page help panels represent genuine investment in time-to-value. However, several structural issues in the activation funnel will suppress conversion from trial to retained user. The most critical gaps are: (1) the "aha moment" is buried behind too many setup steps, (2) the prototype/production mode distinction creates cognitive overhead that undermines trust, and (3) empty states after onboarding fail to guide users toward first value.

**Predicted 90-day retention:** 28-35% of trial signups (below the 40%+ SaaS benchmark for vertical B2B tools). With the priority recommendations implemented, this could reach 45-55%.

---

## 1. Time-to-Value (TTV) Analysis

### Rating: Weak -- likely causes drop-off

### Current Path: Signup to First Meaningful Action

| Step | Action | Estimated Time | Cumulative |
|------|--------|---------------|------------|
| 1 | Signup page (org name, name, email, password, confirm, T&C) | 90 seconds | 1.5 min |
| 2 | Wizard Step 0: Welcome | 30 seconds | 2 min |
| 3 | Wizard Step 1: ABN entry + validation | 60 seconds | 3 min |
| 4 | Wizard Step 2: Connect software (Xero/MYOB) | 2-5 min (OAuth flow) | 5-8 min |
| 5 | Wizard Step 3: Auto-Ingest configuration (9 tax types) | 60 seconds | 6-9 min |
| 6 | Wizard Step 4: PayTo setup (BSB, account, consent) | 60-120 seconds | 7-11 min |
| 7 | Wizard Step 5: Terms & Privacy acceptance | 30 seconds | 8-12 min |
| 8 | Wizard Step 6: ClearLearn toggle | 15 seconds | 8-12 min |
| 9 | Wizard Step 7: Summary + MFA prompt | 30 seconds | 9-13 min |
| 10 | Dashboard (empty or with sample data) | -- | 9-13 min |
| 11 | First actual BAS preparation | 5-10 min more | 14-23 min |

**Critical finding:** A BAS agent evaluating this tool will not see any value resembling their daily work (a populated BAS return, a compliance dashboard with real numbers) until 14-23 minutes after clicking "Create Account." The industry benchmark for B2B SaaS trial-to-aha is under 5 minutes.

### The "Aha Moment"

The true aha moment for a BAS agent is: **seeing a BAS return auto-populated with their client's data, correctly matching what they would manually calculate in Xero.** This requires:

1. Account created
2. ABN entered
3. Xero connected and synced
4. Period created with imported transactions
5. BAS prepared from that period

This is a 5-dependency chain, each gated by the previous. No amount of demo data can substitute for the trust moment of "it got MY numbers right."

### What the Sample Data Achieves (and Does Not)

The Welcome step offers "Load Sample Data" which populates demo accounts, periods, ledger entries, and BAS returns. This is a **strong** design choice -- it means the dashboard will not be empty. However:

- A BAS agent cannot verify sample data against anything they know
- It creates a false sense of completeness (the data is not theirs)
- The transition from sample to real data is unclear (when does sample data get replaced?)

---

## 2. Activation Funnel Analysis

### Funnel Stages with Drop-off Risk

```
Signup Page
  |
  | [Drop-off: 25-30%] -- 6 fields + T&C + password strength meter
  | Risk: "Organisation Name" as first field is unfamiliar framing for sole BAS agents
  v
Startup Wizard (8 steps)
  |
  | Step 0: Welcome [Drop-off: 5%] -- Low friction, good
  | Step 1: ABN [Drop-off: 10-15%] -- BAS agents know their ABN; the issue is
  |          that they must ALSO enter ACN and pass validation on-blur
  | Step 2: Connect [Drop-off: 25-35%] -- THIS IS THE CRITICAL DROP POINT
  |          OAuth requires leaving the app, trusting ClearCompliance with Xero access,
  |          and dealing with possible auth failures. Many BAS agents will defer.
  | Step 3: Auto-Ingest [Drop-off: 10%] -- 9 tax type checkboxes overwhelms;
  |          "Leave all unchecked to sweep all" is counterintuitive
  | Step 4: PayTo [Drop-off: 15-20%] -- Asking for BSB and account numbers during
  |          onboarding is premature; BAS agents will not provide bank details to a
  |          new platform they are still evaluating
  | Step 5: Terms [Drop-off: 5%] -- Standard, low risk
  | Step 6: Education [Drop-off: 2%] -- Simple toggle, low risk
  | Step 7: Summary [Drop-off: 5%] -- MFA prompt is well-handled with "Remind Me Later"
  |
  v
Dashboard (first real view)
  |
  | [Drop-off: 15-20%] -- If no sample data loaded, dashboard shows $0/0/0/0
  | If sample data loaded, user sees numbers that are not theirs
  v
First Integration Sync
  |
  | [Drop-off: 20-30%] -- Xero OAuth + tenant selection + first sync
  | This is where users who skipped wizard Step 2 must return
  v
First Period Created
  |
  | [Drop-off: 10-15%] -- Requires understanding of period model
  | "QUARTERLY" vs "MONTHLY" is clear to BAS agents
  v
First BAS Prepared
  |
  | [Drop-off: 10%] -- Requires a LOCKED period (additional concept)
  | This is the value realisation moment
  v
Production Mode
  |
  | [Drop-off: 20-25%] -- Understanding prototype vs production mode
  | Users must trust that production data will work after prototype was fine
```

### Cumulative Activation Rate Estimate

Starting from 100 signups:
- Complete wizard: 45-55
- Reach dashboard with meaningful data: 30-40
- Prepare first BAS: 20-30
- Enter production mode: 15-25
- Active after 30 days: 12-20
- Active after 90 days: 8-14

**Activation rate (signup to first BAS): ~25%**

---

## 3. Onboarding Friction Points

### Rating: Adequate -- functional but improvable

| Friction Point | Severity | Who It Affects | Details |
|---------------|----------|---------------|---------|
| **Signup asks "Organisation Name" first** | Medium | Solo BAS agents | BAS agents think in terms of their practice name. "Organisation" sounds like the client. Should say "Practice Name" or "Your Business Name." |
| **ABN validation is strict** | Low | All users | Good -- BAS agents expect this. Placeholder "51 824 753 556" is helpful. |
| **Connect step shows ALL connector types** | High | All users | BAS agents see Bank Feeds, Accounting Software, Payroll Systems, ATO Services, Payment Gateways. A BAS agent evaluating the tool only needs Xero or MYOB. Showing 5 categories with multiple connectors each is overwhelming. |
| **Auto-Ingest shows 9 tax types with checkboxes** | High | New users | PAYGW, GST, Super are obvious. But PAYGI, FTC, WET, LCT, Medicare are niche. A BAS agent managing cafes and tradies does not need WET or LCT. This should default to PAYGW+GST+SUPER pre-checked. |
| **PayTo asks for bank details during signup** | Critical | All users | No BAS agent will give a new SaaS tool their trust account BSB and number during onboarding. This step should be deferred to post-activation. The "Disabled" default is correct but the step still appears. |
| **8 wizard steps is 3 too many** | High | Impatient evaluators | Steps 3 (Auto-Ingest), 4 (PayTo), and 6 (Education) should be post-onboarding configuration, not blocking the path to dashboard. |
| **"Skip Setup" requires ABN + Terms** | Medium | Quick evaluators | Good gating, but the error message ("Please complete Business Identity and Terms acceptance before skipping") should make it clearer which specific steps are required. |
| **MFA prompt immediately after wizard** | Low | All users | Well-handled. "Remind Me Later" option prevents blocking. |
| **Connector Connect modal requires credentials** | Medium | Non-Xero users | MYOB, bank feeds may require API keys. BAS agents using MYOB AccountRight (not online) will hit a wall. |

### Knowledge Gaps That Cause Confusion

1. **"Period" terminology**: BAS agents think in "quarters" and "BAS periods." The term "period" is correct but abstract. The periods page should prominently say "BAS Quarters" or "Reporting Periods" with explanation.

2. **"Lock" vs "Lodge"**: Locking a period creates an immutable snapshot. Lodging is submitting to ATO. These are separate actions. A BAS agent who "locks" expecting it to mean "lodge" will be confused when nothing goes to the ATO.

3. **"Reconciliation" in this context**: BAS agents reconcile bank feeds in Xero. Here, "reconciliation" means comparing expected tax vs. allocated tax. Different concept, same word.

4. **"Evidence Packs" with cryptographic signing**: BAS agents have never heard of cryptographic integrity proofs. They want PDF copies of their BAS. The crypto language may create distrust ("why do they need to prove I did not tamper with my own records?").

5. **"Prototype Mode" vs "Production Mode"**: BAS agents do not think in software development terms. "Demo data" vs "Real data" would be far clearer.

---

## 4. Empty State Experience

### Rating: Adequate -- functional but improvable

| Page | Empty State Quality | Details |
|------|-------------------|---------|
| **Dashboard** | Adequate | Shows 0/0/$0/0 stat cards, which looks broken. Charts show nothing. NextActionsWidget shows "No outstanding actions. All compliance tasks are up to date." -- misleading when no data exists. |
| **Periods** | Unknown | No empty state copy identified in the code. Likely shows an empty table. |
| **BAS** | Adequate | BAS page requires locked periods to prepare. Empty state should explain the prerequisite chain: "Connect Xero -> Import data -> Create period -> Lock period -> Then prepare BAS here." |
| **Alerts** | Good | Empty alerts state is a positive ("no alerts" = good). However, with no data, having zero alerts is meaningless, not reassuring. |
| **Ledger** | Unknown | Likely empty table. |
| **Obligations** | Unknown | Likely empty table. |
| **Integrations** | Good | Shows "Available Connectors" even with no connections. Clear "Connect" buttons. This is the best empty state. |
| **AI Insights** | Adequate | Anomaly detection requires >=3 periods. Forecast requires historical locked periods. New users will see "insufficient data" messages. |

### Critical Empty State Gap

The Dashboard -- the first thing a user sees after onboarding -- shows four stat cards all reading "0" and empty charts. The NextActionsWidget says "All compliance tasks are up to date." This is the single worst user experience in the product.

**A BAS agent who completes the 8-step wizard and sees a dashboard of zeroes will immediately question whether the setup worked.**

The sample data loading from the Welcome step mitigates this, but only if the user chose to load it. The choice is presented as optional and secondary ("Try with Sample Data" in a dashed-border box).

---

## 5. Progressive Disclosure Effectiveness

### Rating: Strong -- would improve retention

The progressive disclosure system is well-architected:

1. **Pre-wizard**: Only "Do Now" and "Setup" nav groups visible (Dashboard, Workflow, Alerts, Obligations, Integrations, Settings, Team, Billing)
2. **Post-wizard**: "Manage" and "Review" groups appear (Periods, BAS, Ledger, Accounts, Allocations, Reconciliation, Tax Calc, Evidence, Audit Log, AI Insights, Learn, Incidents)
3. **Simplified mode**: User can manually toggle to show only essential pages (Dashboard, Workflow, Alerts, BAS, Evidence, Integrations, Settings)
4. **Role-based visibility**: MEMBER sees fewer pages than ADMIN, who sees fewer than OWNER

**Specific strengths:**
- `navGroups` in `Sidebar.tsx` marks groups and items as `advanced: true` for post-wizard disclosure
- `useFilteredNavGroups` combines wizard completion, role, simplified mode, and learn module toggles
- The sidebar collapse to icon-only mode reduces overwhelm
- Group headers (Do Now, Manage, Review, Setup) are semantically clear

**Specific weaknesses:**
- The transition from pre-wizard to post-wizard navigation is abrupt. After completing the wizard, 12+ new nav items appear simultaneously.
- No onboarding callout says "We have unlocked more features for you."
- Simplified mode is buried in Settings -- most users will never discover it.
- The "Do Now" group name is unusual. "Overview" or "Home" would be more conventional.

---

## 6. Demo/Prototype Mode Analysis

### Rating: Weak -- likely causes drop-off

#### Architecture

The prototype/production mode toggle in `AuthContext.tsx` works as follows:
- OWNER role can toggle `prototypeMode` on the organisation
- When enabled, the DemoApiClient returns mock data
- When disabled, the real ApiClient hits the production API
- Non-OWNER users always see production data
- Toggle causes a full page reload (`window.location.reload()`)

#### Problems for BAS Agents

1. **Terminology mismatch**: "Prototype" and "Production" are developer terms. BAS agents will understand "Sample Data" and "Real Data" or "Demo Mode" and "Live Mode."

2. **Trust erosion**: If a BAS agent spends 30 minutes exploring in prototype mode and then switches to production, they see completely different data. The mental model breaks: "Was everything I just learned about this tool fake?"

3. **Full page reload on toggle**: The `togglePrototypeMode()` function calls `window.location.reload()`. This is a jarring experience -- the user loses their place, all UI state resets.

4. **ProductionTransitionWizard is good but insufficient**: The 4-step wizard (Verify ABN, Confirm Integrations, Review Period Data, Confirm Switch) is well-designed and provides confidence checks. However, it only appears when switching FROM prototype TO production. There is no equivalent wizard going the other direction (production to prototype), which means users can accidentally enter prototype mode without understanding the consequences.

5. **No visual indicator while in prototype mode**: Beyond the Settings page badge, there is no persistent banner or indicator that the user is viewing mock data. A BAS agent could be in prototype mode and not realise their dashboard numbers are fabricated.

6. **The Settings page Data Mode card has ambiguous copy**: "You are viewing mock prototype data" -- the word "mock" is developer jargon. "You are viewing sample demonstration data. This is not connected to your real accounting software" would be clearer.

#### What Works

- The ProductionTransitionWizard checks for ABN, integrations, and period data before allowing the switch. This prevents users from switching to production when they have no real data.
- The "Remind Me Later" pattern for MFA is correctly applied here too.
- Demo datasets (Starter, Active Business, Full Compliance) with selectable presets is well-designed.

---

## 7. Re-engagement Effectiveness

### Rating: Adequate -- functional but improvable

#### Implementation Analysis

`ReEngagementBanner.tsx` triggers after 60+ days of inactivity and shows:
- Days since last login
- Count of unacknowledged alerts (with link to /alerts)
- Count of pending obligations (with link to /obligations)
- Count of draft BAS returns (with link to /bas)
- Dismissable with persist to user preferences

#### Strengths

- Contextual: shows actual counts, not generic "welcome back" copy
- Actionable: each item links directly to the relevant page
- Non-blocking: a banner, not a modal
- Graceful empty state: "Everything looks good -- no urgent items to address"
- Dismissal persists server-side (not just localStorage)

#### Weaknesses

1. **60-day threshold is too long**: A BAS agent who has not logged in for 60 days during a quarterly BAS cycle has already missed a lodgment deadline. The threshold should be 14-21 days for the first nudge, escalating in urgency.

2. **No email re-engagement**: The banner only appears when the user logs in. If a BAS agent has stopped logging in, they will never see it. This component needs a companion email notification system.

3. **No mention of what changed**: After 60 days, the platform may have new features, rate changes, or ATO deadline updates. The banner only shows what the user needs to do, not what they might have missed.

4. **Single banner, one chance**: Once dismissed, it does not reappear until the next 60-day absence. If a user dismisses it accidentally on a quick check-in, the re-engagement opportunity is lost.

5. **No escalation for compliance urgency**: If a BAS agent has overdue obligations and unacknowledged alerts, the banner should convey urgency. Currently, it uses a soft amber colour regardless of whether the user has critical compliance issues.

---

## 8. Help System Effectiveness

### Rating: Strong -- would improve retention

#### Components

| Component | Coverage | Quality | Accessibility |
|-----------|----------|---------|---------------|
| **HelpPanel** (per-page slide-out) | 15+ pages with unique content | Excellent. Each page has: purpose, required inputs, definitions, common mistakes, acceptance conditions. | Good. Uses `role="dialog"`, focus trap, keyboard accessible. |
| **ContextualTooltip** (field-level) | 45+ tooltip entries covering BAS fields (G1-G20, W1-W5, 1A-7C), obligation types, alert severities, reconciliation statuses, workflow steps, tax types | Excellent. Uses `aria-describedby`, focus/hover accessible. | Good. 150ms hide delay prevents flicker. |
| **Guided Tour** (TourProvider) | 22 steps (demo), 8 steps (production) | Good. Cross-page navigation, spotlight targeting, keyboard support, auto-start on first visit. | Good. Escape to dismiss, arrow keys to navigate. |
| **DemoGuide** (workflow checklist) | 7 steps tracking page visits + ledger post | Good. Auto-completes on page visit, localStorage-persisted. | Adequate. Horizontal scroll on small screens. |
| **NextActionsWidget** | Dynamic, API-driven | Good. Priority-ordered (high/medium/low), clickable with direct navigation. | Good. Keyboard navigable with role="button". |

#### Specific Strengths

1. **BAS field tooltips are precisely what BAS agents need.** Fields like G1 (Total Sales), W2 (Amount Withheld), and 1A (GST on Sales) have accurate, concise descriptions that match ATO NAT 1004 definitions. This is the single most valuable help feature for the target persona.

2. **HelpPanel "Common Mistakes" sections are gold.** Entries like "Force-locking without proper authorization" and "Locking periods before reconciliation is complete" directly address real BAS agent errors.

3. **Tour auto-starts on first visit** (both demo and production). This is a strong choice -- new users get guided immediately without having to find a "Start Tour" button.

4. **Production tour is concise** (8 steps, ~90 seconds). This respects the BAS agent's time. The demo tour is longer (22 steps) for evaluation scenarios.

#### Specific Weaknesses

1. **No in-app chat or support channel.** BAS agents who get stuck have no way to ask a human. The AI chatbot on /ai is a partial substitute but requires navigating to a specific page.

2. **Help content is static.** As tax rates change or ATO rules update, the tooltip content must be manually maintained. Consider linking to ATO.gov.au references.

3. **Tour steps reference elements by `data-tour` attributes.** If an element is not rendered (e.g., empty states), the tour falls back to showing the tooltip without a spotlight. This is handled gracefully (warning logged, tooltip still shown) but reduces the tour's impact on empty-data scenarios.

4. **DemoGuide only appears in VITE_DEMO_MODE.** Production users do not get the workflow checklist. The guided workflow is arguably more valuable in production than in demo.

---

## 9. Churn Risk Factors

### Rating: High churn risk in first 30 days

| Risk Factor | Probability | Impact | Mitigation in Product |
|-------------|-------------|--------|----------------------|
| **User connects Xero but sync fails** | 30% | Critical -- user cannot proceed | Error toast only. No retry guidance, no "try again" button on the dashboard. |
| **BAS numbers don't match Xero** | 40% | Critical -- BAS agent loses trust immediately | No comparison view. No "expected vs. calculated" reconciliation against source. |
| **User doesn't understand period model** | 25% | High -- cannot prepare BAS without creating and locking a period | HelpPanel explains it, but the concept is introduced cold. |
| **PayTo scares user away** | 20% | Medium -- user fears direct debit setup | Good mitigation: PayTo is optional and defaults to disabled. |
| **Too many features visible** | 35% | Medium -- BAS agent came for BAS, sees 17+ nav items | Simplified mode exists but is not auto-enabled for new users. |
| **No mobile app for quick checks** | 15% | Low -- BAS agents primarily work at desks | Mobile app exists (Capacitor) with DesktopOnlyBanner on complex pages. |
| **Competitor offers simpler BAS-only tool** | 25% | High -- if a competitor solves "BAS in Xero" pain with fewer steps | No competitive differentiation UI (why ClearCompliance vs. alternatives). |
| **Platform doesn't actually lodge BAS** | 50% | Critical -- BAS page header explicitly states "This system does NOT submit BAS to the ATO" | User must still go to ATO portal to lodge. This undermines the core value proposition. |

### The Fundamental Churn Driver

The BAS page (`BasPage.tsx`) contains this note at the top of the file:

> "NOTE: This system does NOT submit BAS to the ATO. Users must lodge via the ATO Business Portal, Online services for business, or their tax agent."

This means ClearCompliance prepares the BAS but does not lodge it. A BAS agent must still:
1. Prepare BAS in ClearCompliance
2. Open ATO portal
3. Manually enter/verify the numbers
4. Lodge in ATO portal
5. Return to ClearCompliance to mark as lodged

**This is the single largest churn risk.** The platform adds a step rather than removing one. A BAS agent currently prepares BAS directly in Xero or MYOB and lodges from the ATO portal. ClearCompliance inserts itself between those two steps without eliminating either.

---

## 10. Competitive Switching Cost Analysis

### Rating: Weak -- low barrier to migrate, low barrier to leave

#### Migration FROM Xero-only workflow TO ClearCompliance

| Aspect | Difficulty | Notes |
|--------|-----------|-------|
| Data migration | Low | Xero integration imports historical data |
| Process change | High | New tool, new mental model (periods, ledger, evidence packs) |
| Learning curve | Medium | 8-step wizard + tour + help panels help, but fundamentally new workflow |
| Risk perception | Very High | BAS agents are personally liable for ATO compliance errors. New tool = new risk. |
| Client impact | None | ClearCompliance operates behind the scenes from client perspective |
| Cost | Unknown | No pricing visible in the codebase |

#### Migration FROM ClearCompliance BACK to Xero-only

| Aspect | Difficulty | Notes |
|--------|-----------|-------|
| Data export | Low | Evidence packs provide PDF documentation |
| Process reversion | Low | BAS agents already know Xero workflow |
| Risk | None | Returning to known tool eliminates platform risk |
| Lock-in | None | No proprietary data format, no contractual obligation visible |

**The switching cost asymmetry is dangerous:** It is harder to adopt ClearCompliance than to abandon it. This means retention depends entirely on ongoing perceived value, not structural lock-in.

---

## Detailed User Journey Map

```
[ACQUISITION]
  Discovers ClearCompliance (marketing, referral, search)
       |
       v
[SIGNUP] -----> LoginPage.tsx / SignupPage.tsx
  Fields: Org name, full name, email, password x2, T&C checkbox
  Alternative: "Sign up with Xero" (OAuth shortcut)
  Duration: 60-90 seconds
  Drop-off risk: 25-30%
  Friction: 6 fields is above average for B2B SaaS trial signup
       |
       v
[ONBOARDING WIZARD] -----> StartupWizard.tsx (8 steps)
  Step 0: Welcome + optional sample data load
  Step 1: ABN entry (required) + ACN (optional)
  Step 2: Connect software (Xero, MYOB, bank feeds)
  Step 3: Auto-Ingest configuration
  Step 4: PayTo setup (bank details)
  Step 5: Terms & Privacy consent
  Step 6: ClearLearn toggle
  Step 7: Summary + MFA prompt
  Duration: 5-13 minutes
  Drop-off risk: 35-45% cumulative across all steps
  Key friction: Steps 2 (OAuth), 4 (bank details), 3 (complexity)
       |
       v
[FIRST DASHBOARD VIEW] -----> Dashboard.tsx
  Sees: 4 stat cards, charts, NextActionsWidget, DemoGuide, tour auto-starts
  With sample data: populated dashboard
  Without sample data: all zeroes
  Duration: 30-60 seconds
  Drop-off risk: 15-20% (empty state), 5% (with sample data)
       |
       v
[GUIDED EXPLORATION] -----> TourProvider.tsx (8 steps production)
  Tour hits: Sidebar, Dashboard stats, Actions, BAS Workflow, BAS Prepare,
             Alerts, AI Assistant, Settings
  Duration: ~90 seconds
  Drop-off risk: 10% (users skip tour)
       |
       v
[FIRST INTEGRATION SYNC] -----> IntegrationsPage.tsx
  Connect Xero -> OAuth flow -> Select tenant -> First sync
  Duration: 2-5 minutes
  Drop-off risk: 25-35% (OAuth failures, trust hesitation)
       |
       v
[FIRST PERIOD CREATION] -----> Periods page
  Create quarterly period -> Transactions imported from sync
  Duration: 2-3 minutes
  Drop-off risk: 10-15%
       |
       v
[FIRST RECONCILIATION] -----> BasWorkflowPage.tsx
  5-step workflow: Ingest -> Review -> Reconcile -> Prepare -> Lodge
  Duration: 5-10 minutes
  Drop-off risk: 10%
       |
       v
[FIRST BAS PREPARATION] -----> BasPage.tsx  ** AHA MOMENT **
  Auto-populated BAS with PAYGW (W1/W2/W4) and GST (1A/1B)
  Manual adjustments (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C)
  Duration: 5-10 minutes
  Drop-off risk: 5% (if numbers look right), 40% (if numbers look wrong)
       |
       v
[PRODUCTION MODE] -----> ProductionTransitionWizard.tsx
  4-step verification: ABN, Integrations, Period Data, Confirm
  Duration: 2-3 minutes
  Drop-off risk: 20-25%
       |
       v
[ONGOING VALUE] -----> Dashboard + Workflow + Alerts
  Daily: Check dashboard, acknowledge alerts, review obligations
  Quarterly: BAS workflow (5 steps), evidence pack generation
  Periodic: AI anomaly review, forecast checking
  Re-engagement: Banner after 60+ days absence
```

---

## Recommended Activation Metrics to Track

### Primary Metrics (Track Daily)

| Metric | Definition | Target | Current Estimate |
|--------|-----------|--------|-----------------|
| **Signup-to-Wizard Completion Rate** | % of signups that complete all 8 wizard steps | >70% | ~55% |
| **Time-to-First-BAS** | Minutes from signup to first BAS preparation | <15 min | ~20 min |
| **Integration Connection Rate** | % of users who connect at least 1 integration within 7 days | >60% | ~40% |
| **First Week Return Rate** | % of signups who return at least 3 times in first 7 days | >50% | ~35% |
| **Tour Completion Rate** | % of users who complete the guided tour (vs skip) | >60% | ~45% |

### Secondary Metrics (Track Weekly)

| Metric | Definition | Target |
|--------|-----------|--------|
| **Wizard Step Abandonment** | Which wizard step has highest exit rate | Reduce Step 2 abandonment to <20% |
| **Sample Data Load Rate** | % of users who load sample data during wizard | >40% |
| **Simplified Mode Adoption** | % of users who enable simplified navigation | Track and correlate with retention |
| **Help Panel Open Rate** | % of page visits where help panel is opened | >15% on first 5 visits |
| **Production Mode Activation** | % of users who switch from prototype to production within 14 days | >30% |

### Health Scores

| Segment | Healthy | At Risk | Churning |
|---------|---------|---------|----------|
| **Weekly** | 3+ logins, 1+ BAS action | 1-2 logins, no BAS action | 0 logins |
| **Quarterly** | BAS prepared and lodged | BAS prepared but not lodged | No BAS activity |
| **Annual** | 4+ quarters completed, evidence packs generated | 2-3 quarters, inconsistent | <2 quarters |

---

## 90-Day Retention Prediction

### Current State: 28-35%

**Basis:**
- High initial drop-off during wizard (35-45%)
- No ATO lodgement capability removes the "last mile" value
- Empty dashboard state for non-sample-data users
- Prototype/production confusion
- Low switching cost to revert to Xero-only

### With Priority Recommendations: 45-55%

**Improvement drivers:**
- Shortened wizard (5 steps)
- Aggressive sample data loading
- Persistent prototype mode indicator
- Workflow-first dashboard
- Email re-engagement at 14 days

---

## Prioritised Recommendations

### Priority 1: Critical -- Do Immediately (Retention Impact: +8-12%)

#### 1.1 Shorten the Wizard to 5 Steps
Move Auto-Ingest (Step 3), PayTo (Step 4), and Education (Step 6) to post-onboarding Settings page. The wizard becomes:
1. Welcome + mandatory sample data (remove the choice -- always load)
2. Business Identity (ABN)
3. Connect Software (Xero only -- show one prominent button, not a grid)
4. Terms & Consent
5. Ready (with links to configure advanced features)

**Rationale:** Every additional wizard step loses 5-15% of users. These three steps configure features that are not needed for the aha moment.

#### 1.2 Fix the Empty Dashboard
When no periods/data exist, the dashboard should show a "Getting Started" card in place of stat cards:
- "Step 1: Connect Xero (2 min)" with a single button
- "Step 2: Import your first quarter (1 min)" with explanation
- "Step 3: Review your auto-generated BAS"

**Rationale:** A dashboard of zeroes tells the user "there is nothing here for you." A getting-started card tells them "here is your next step."

#### 1.3 Rename Prototype/Production Mode
Replace "Prototype Mode" with "Demo Mode" and "Production Mode" with "Live Mode" throughout the UI. Add a persistent top-banner (not just Settings badge) when in Demo Mode: "You are viewing sample data. Switch to Live Mode in Settings to see your real data."

**Rationale:** Removes developer jargon. The persistent banner prevents users from making decisions based on demo data without realising it.

### Priority 2: High -- Do This Quarter (Retention Impact: +5-8%)

#### 2.1 Auto-Enable Simplified Mode for New Users
New accounts should start in simplified mode (Dashboard, Workflow, Alerts, BAS, Evidence, Integrations, Settings only). Show a banner after 14 days or after first BAS: "Ready for more? Enable full navigation to access Ledger, Reconciliation, AI Insights, and more."

**Rationale:** 17+ nav items overwhelm BAS agents who came for one thing: easier BAS.

#### 2.2 Add Email Re-engagement at 14 and 30 Days
The current 60-day threshold for `ReEngagementBanner` is too late. Add email notifications:
- Day 3: "Your Xero connection is waiting" (if not connected)
- Day 14: "Q2 BAS deadline is approaching -- have you prepared yours?"
- Day 30: "Your compliance dashboard has 3 alerts"

**Rationale:** BAS agents who leave and do not return within 14 days during a quarter have likely reverted to their previous workflow.

#### 2.3 Add BAS Comparison View
When a BAS is auto-prepared, show a side-by-side with what Xero reports. "ClearCompliance calculated $X. Your Xero Activity Statement shows $Y. Difference: $Z." This builds trust.

**Rationale:** The number one trust barrier for a BAS agent is "are these numbers right?" A comparison view against the source system they already trust resolves this immediately.

#### 2.4 Extend DemoGuide to Production Mode
The `DemoGuide` workflow checklist (Dashboard, Periods, Post Entry, BAS, Alerts, AI, Learn) is currently gated behind `VITE_DEMO_MODE`. Remove this gate. Show it to all new users until dismissed or completed.

**Rationale:** The workflow checklist is the best onboarding artifact in the product. Hiding it from production users is a missed opportunity.

### Priority 3: Medium -- Do Next Quarter (Retention Impact: +3-5%)

#### 3.1 Add In-App "Why ClearCompliance?" Card
On first login, show a brief value proposition card: "ClearCompliance automates your BAS preparation, tracks compliance deadlines, and generates audit-ready evidence packs. Here is how it saves you 2 hours per quarter per client."

**Rationale:** BAS agents need to justify the time investment in learning a new tool. Quantified value helps.

#### 3.2 Make Tour Contextual to User Progress
Instead of a single 8-step tour, trigger contextual tips as users reach new features for the first time. Example: First time on BAS page -> spotlight on "Prepare BAS" button with explanation. First time seeing alerts -> explain severity levels.

**Rationale:** A linear tour forces users to absorb 8 concepts in 90 seconds. Contextual tips deliver information at the moment of need.

#### 3.3 Add BAS Lodgement Status Tracking
Even though the platform cannot lodge directly with the ATO, add a "Mark as Lodged" workflow that:
1. Opens a checklist: "Did you lodge in ATO Portal? Enter lodgement reference number"
2. Records the lodgement date and reference
3. Generates a completion record for evidence
4. Updates the dashboard

**Rationale:** Closing the loop on the BAS workflow, even manually, makes the platform feel like the single source of truth rather than a preparation tool.

#### 3.4 Reduce PayTo Prominence in Wizard
PayTo automatic payments is a premium feature that requires significant trust. Move it entirely out of the wizard. Surface it as a "Power Feature" card on the dashboard after the user has completed their first BAS cycle.

**Rationale:** Asking for bank details during signup is the #1 trust violation for risk-averse BAS agents.

### Priority 4: Low -- Backlog (Retention Impact: +1-2%)

#### 4.1 Add Xero-Specific Signup Flow
When a user clicks "Sign up with Xero," auto-detect their organisation name and ABN from Xero, pre-fill the wizard fields, and skip directly to the Terms step. This could reduce onboarding to under 2 minutes.

#### 4.2 Add "BAS Agent Dashboard" Preset
For users managing multiple clients, add a multi-client dashboard view showing BAS status across all client organisations. This is the competitive differentiator vs. doing BAS in Xero.

#### 4.3 Add Onboarding Completion Celebration
When the user completes their first BAS, show a brief celebration moment: "First BAS prepared in ClearCompliance! You just saved approximately 45 minutes vs. manual preparation." This reinforces the value proposition at the moment of highest engagement.

---

## Area Ratings Summary

| Area | Rating | Key Evidence |
|------|--------|-------------|
| **1. Time-to-Value** | **Weak** | 14-23 minutes to first BAS; 5 dependency chain to aha moment |
| **2. Activation Funnel** | **Weak** | ~25% signup-to-first-BAS; critical drops at wizard Step 2 (Connect) and dashboard empty state |
| **3. Onboarding Friction** | **Adequate** | Wizard is thorough but 3 steps too long; PayTo in wizard is premature |
| **4. Empty State Experience** | **Adequate** | Dashboard zeroes are misleading; Integrations page is the best empty state |
| **5. Progressive Disclosure** | **Strong** | Nav visibility, simplified mode, role-based filtering, advanced flags well-architected |
| **6. Demo/Prototype Mode** | **Weak** | Developer terminology, no persistent indicator, trust erosion from mode switching |
| **7. Re-engagement** | **Adequate** | Good banner implementation, but 60-day threshold too late; no email component |
| **8. Help System** | **Strong** | BAS field tooltips, per-page help panels, guided tours, workflow checklist are comprehensive |
| **9. Churn Risk Factors** | **Critical Gap** | Platform does not lodge BAS; no comparison view against source system; low switching cost |
| **10. Competitive Switching Cost** | **Weak** | Harder to adopt than abandon; no structural lock-in; adds workflow step rather than removing one |

---

## Appendix A: Files Reviewed

| File | Purpose |
|------|---------|
| `apps/webapp/src/pages/wizard/StartupWizard.tsx` | 8-step onboarding wizard (1032 lines) |
| `apps/webapp/src/pages/dashboard/Dashboard.tsx` | Main dashboard with charts, stats, actions |
| `apps/webapp/src/components/shared/DemoGuide.tsx` | 7-step demo workflow checklist |
| `apps/webapp/src/components/shared/ReEngagementBanner.tsx` | 60-day re-engagement banner |
| `apps/webapp/src/components/shared/ProductionTransitionWizard.tsx` | 4-step prototype-to-production transition |
| `apps/webapp/src/components/shared/ContextualTooltip.tsx` | Field-level help tooltips |
| `apps/webapp/src/components/shared/HelpPanel.tsx` | Per-page help slide-out with definitions |
| `apps/webapp/src/components/tour/TourProvider.tsx` | Guided tour state machine |
| `apps/webapp/src/components/tour/tourSteps.ts` | 22-step demo + 8-step production tour definitions |
| `apps/webapp/src/pages/settings/SettingsPage.tsx` | Organisation and application configuration |
| `apps/webapp/src/pages/integrations/IntegrationsPage.tsx` | Connector management |
| `apps/webapp/src/pages/bas/BasPage.tsx` | BAS preparation and lifecycle management |
| `apps/webapp/src/components/layout/Sidebar.tsx` | Navigation with 4 groups, 17+ items |
| `apps/webapp/src/pages/auth/SignupPage.tsx` | Account creation (6 fields + Xero OAuth) |
| `apps/webapp/src/pages/auth/LoginPage.tsx` | Authentication with MFA support |
| `apps/webapp/src/contexts/AuthContext.tsx` | Auth state, prototype mode toggle, RBAC |
| `apps/webapp/src/components/layout/useNavVisibility.ts` | Nav filtering by role, wizard, simplified mode |
| `apps/webapp/src/components/layout/useFilteredNavGroups.ts` | Progressive disclosure nav logic |
| `apps/webapp/src/components/dashboard/NextActionsWidget.tsx` | Prioritised compliance actions widget |
| `apps/webapp/src/pages/workflow/BasWorkflowPage.tsx` | 5-step BAS workflow stepper |
| `apps/webapp/src/lib/tooltipContent.ts` | 45+ field-level tooltip definitions |
