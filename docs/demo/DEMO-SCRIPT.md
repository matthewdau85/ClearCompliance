# ClearCompliance — Demo Recording Script (v1.42.0)

## Recording Setup

### Tools Required

| Tool | Purpose | Recommended |
|------|---------|-------------|
| Screen recorder | Capture video + audio | OBS Studio (free) |
| Screenshot tool | Capture stills per scene | OBS screenshot hotkey (F12) or ShareX |
| Microphone | Voiceover narration | Any USB condenser mic |
| Browser | Run the webapp | Chrome (for consistent rendering) |

### OBS Studio Settings

| Setting | Value |
|---------|-------|
| Output Resolution | 1920x1080 (Full HD) |
| Frame rate | 30 fps |
| Recording format | MP4 (H.264) |
| Audio | 48 kHz, mono or stereo |
| Source | Window Capture (browser only) or Display Capture |
| Screenshot hotkey | F12 (Settings > Hotkeys > Screenshot Output) |
| Screenshot format | PNG |
| Screenshot path | `~/Desktop/demo-screenshots/` |

### Browser Preparation

| Setting | Value |
|---------|-------|
| Browser zoom | 100% (default) |
| DevTools | Closed |
| Bookmarks bar | Hidden (`Ctrl+Shift+B`) |
| Tabs | Single tab only |
| Address bar | Visible (shows route for context) |

### System Preparation

| Setting | Value |
|---------|-------|
| OS notifications | Disabled (Focus Assist / Do Not Disturb) |
| Desktop | Clean wallpaper, no icons visible |
| Taskbar | Auto-hide (Windows) or hidden (macOS) |

### Screenshot Convention

For each scene, take a screenshot when the screen matches the description. Name files:

```
XX-scene-name.png
```

Examples: `01-login-page.png`, `09-dashboard-overview.png`, `20-mfa-setup.png`

### Pre-Recording Checklist

1. Start the app in demo mode:
   - **Desktop app**: Launch `APGMS.exe` (demo mode is default)
   - **Mobile app**: Install via Capacitor build (iOS/Android) — demo mode is default
   - **Local dev**: Run `./scripts/demo-up.sh` or set `VITE_DEMO_MODE=true` then `pnpm --filter webapp dev`
2. Load the **full-compliance** dataset:
   - Navigate to Settings > Demo Data Management
   - Click "Load Dataset" next to "Full Compliance"
   - Wait for confirmation
3. Set browser to **light mode** (Settings > Theme > Light)
4. Collapse then expand the sidebar (tests the collapse/expand animation and progressive disclosure — advanced items like Reconciliation, Allocations, and Outbound Payments appear only after the wizard is complete)
5. Resize browser window to exactly 1920x1080 (or use OBS window capture)
6. Open OBS, verify window capture is clean, set screenshot hotkey

### Recording Workflow

For each scene:
1. **Read the narration** aloud (or record silently and add voiceover later)
2. **Perform the action** described in the "On Screen" column
3. **Pause 2 seconds** on each key screen for the viewer to absorb
4. **Press F12** to take a screenshot at the moment described

Estimated total recording time: **15-18 minutes** (final edit: 10-12 minutes).

---

## Demo Script

### Act 1: First Impressions (Login, Signup, MFA)

---

#### Scene 01 — Login Page

| | |
|---|---|
| **Screenshot** | `01-login-page.png` — Full login page with logo visible |
| **On Screen** | Browser at `/login`. Logo, tagline, email/password fields, "Sign In" button. |
| **Narration** | "This is ClearCompliance — an automated tax compliance platform for Australian businesses." |
| **Action** | Click "Create one" link at the bottom to navigate to Signup. |

Full narration: "This is ClearCompliance — an automated tax compliance platform built for Australian businesses. The platform handles all 9 tax types — PAYGW, GST, Super, FBT, PAYGI, FTC, WET, LCT, and Medicare Levy — with real-time tax set-aside, BAS preparation, evidence packs, AI-powered compliance monitoring, PayTo payments, and multi-factor authentication, all in one place. Available on desktop and mobile. Let's start by creating an account."

---

#### Scene 02 — Signup Page

| | |
|---|---|
| **Screenshot** | `02-signup-page.png` — Signup form with all fields visible |
| **On Screen** | `/signup` page. Org Name, Email, Password, Confirm Password fields. |
| **Narration** | "Signing up creates both your user account and your organisation in one step." |
| **Action** | Type org name, email, passwords. Click "Create Account". |

Full narration: "Signing up creates both your user account and your organisation in one step. Each organisation is fully isolated — multi-tenant from day one, with its own data, users, compliance history, and row-level security enforced at the PostgreSQL level."

---

#### Scene 03 — Wizard Step 1: Welcome

| | |
|---|---|
| **Screenshot** | `03-wizard-welcome.png` — Welcome step with org name and step indicators |
| **On Screen** | `/wizard` showing "Welcome to ClearCompliance", org name, step indicators 1-6. |
| **Narration** | "After signup, a six-step setup wizard guides you through initial configuration." |
| **Action** | Click "Get Started". |

---

#### Scene 04 — Wizard Step 2: Connect Your Software

| | |
|---|---|
| **Screenshot** | `04-wizard-connect.png` — Connectors grouped by category with auth badges |
| **On Screen** | "Connect Your Software" heading. Connector cards grouped by category with auth badges. |
| **Narration** | "Step two connects your existing business software. We support all major Australian accounting packages." |
| **Action** | Scroll through connector list. Click "Continue". |

Full narration: "Step two connects your existing business software. All 17 connectors are displayed with their SVG logos, grouped by category: Accounting Software — Xero, MYOB, QuickBooks, Reckon; Bank Feeds — ANZ, CBA, Westpac, NAB, Basiq; Payroll — KeyPay, Employment Hero; POS — Square, Lightspeed; ATO Services — ATO STP, ATO BAS; and Payment Gateways — PayTo. Each connector shows its authentication method badge: OAuth 2.0 for redirect-based login, API Key for token-based access, or Machine Credential for X.509 certificate authentication."

---

#### Scene 05 — Wizard Step 3: Automated Ingestion

| | |
|---|---|
| **Screenshot** | `05-wizard-autoingest.png` — Auto-ingest toggle, frequency, tax types |
| **On Screen** | "Automated Ingestion" heading. Toggle, frequency dropdown, tax type checkboxes for all 9 types. |
| **Narration** | "Step three configures automated data ingestion with real-time tax set-aside." |
| **Action** | Toggle "Enabled", select "Monthly", check the desired tax types. Click "Continue". |

Full narration: "Step three configures automated data ingestion. When enabled, ClearCompliance automatically syncs data from your connected integrations on a schedule — weekly, fortnightly, or monthly. Real-time tax set-aside runs on every transaction import, automatically sweeping the correct tax amounts to your designated trust accounts as transactions arrive. It calculates obligations across all 9 tax types — PAYGW, GST, Super, FBT, PAYGI, FTC, WET, LCT, and Medicare Levy — and allocates funds to your designated tax holding accounts. You choose which tax types to sweep."

---

#### Scene 06 — Wizard Step 4: PayTo Setup

| | |
|---|---|
| **Screenshot** | `06-wizard-payto.png` — PayTo toggle enabled, BSB and account fields |
| **On Screen** | "PayTo Automatic Payments" heading. Toggle, BSB, account number, account name fields. |
| **Narration** | "Step four sets up PayTo — Australia's New Payments Platform for real-time direct debits." |
| **Action** | Toggle to "Enabled", enter trust account details. Click "Continue". |

Full narration: "Step four sets up PayTo — Australia's New Payments Platform for real-time direct debits. When enabled, BAS payment amounts are automatically transferred from your trust account to the ATO via PayTo mandates. You enter your trust account BSB, account number, and account name here."

---

#### Scene 07 — Wizard Step 5: ClearLearn Education

| | |
|---|---|
| **Screenshot** | `07-wizard-learn.png` — ClearLearn toggle and course module badges |
| **On Screen** | "ClearLearn Education Module" heading. Toggle "Enabled". Four module badges (ATO Debt Prevention, Tax Fundamentals, Compliance Operations, Advanced Topics). |
| **Narration** | "Step five enables ClearLearn, our built-in compliance education module with 20 courses across four modules." |
| **Action** | Leave enabled. Click "Continue". |

Full narration: "Step five enables ClearLearn, our built-in compliance education module. It includes 20 courses with 62 lessons across four modules. ATO Debt Prevention courses are featured prominently at the top — covering payment plans, hardship provisions, director penalty notices, and early warning systems. The remaining modules cover Tax Fundamentals (PAYGW, GST, Super, FBT), Compliance Operations (evidence packs, BAS workflow, reconciliation), and Advanced Topics (FTC, WET, LCT, Medicare Levy). Each course has interactive lessons with quizzes and completion certificates."

---

#### Scene 08 — Wizard Step 6: Summary

| | |
|---|---|
| **Screenshot** | `08-wizard-ready.png` — "You're All Set!" summary with config badges |
| **On Screen** | "You're All Set!" heading. Summary of org, modules, frequency, tax types. |
| **Narration** | "The final step summarises everything you've configured. Click 'Go to Dashboard' to enter." |
| **Action** | Click "Go to Dashboard". |

---

### Act 2: The Dashboard (Central Hub)

---

#### Scene 09 — Dashboard Overview (Top)

| | |
|---|---|
| **Screenshot** | `09-dashboard-top.png` — Stats cards and "What Needs Doing" card |
| **On Screen** | Dashboard page. Four stat cards + "What Needs Doing" card below. |
| **Narration** | "The dashboard is your central compliance hub. Four cards show current status at a glance." |
| **Action** | Hover over each stat card briefly. Scroll down slowly. |

Full narration: "The dashboard is your central compliance hub. Four cards show your current status at a glance: open and locked periods, total tax holdings across designated accounts, and outstanding alerts. The 'What's Due Next' card highlights everything requiring your attention — overdue obligations appear in red with a pulsing indicator, unacknowledged compliance alerts are listed, and open periods past their end date prompt you to lock them. New users see a welcome banner with a 'Get started' link to the BAS Workflow page."

---

#### Scene 10 — Dashboard AI & Ingestion Cards

| | |
|---|---|
| **Screenshot** | `10-dashboard-ai-ingest.png` — AI Insights card and Automated Ingestion card |
| **On Screen** | AI Insights card with anomalies + forecast. Automated Ingestion card with status. |
| **Narration** | "The AI Insights card shows real-time anomaly detection and a BAS forecast for your next period." |
| **Action** | Scroll down past these cards. |

Full narration: "The AI Insights card shows real-time anomaly detection — our Z-score analysis flags unusual PAYGW rates or GST amounts — and a linear regression forecast for your next BAS period. The Automated Ingestion card shows when your connectors last synced, the next scheduled run, and lets you trigger a manual run. Real-time tax set-aside automatically sweeps the correct amounts to trust accounts as transactions are imported. Notice the active tax types: PAYGW, GST, Super, and more — the platform supports all 9 Australian tax types."

---

#### Scene 11 — Dashboard Charts

| | |
|---|---|
| **Screenshot** | `11-dashboard-charts.png` — Period Status, Alert Severity, Obligation Status charts |
| **On Screen** | Three chart cards: Period Status donut, Alert Severity bars, Obligation Status donut. |
| **Narration** | "Three charts visualise your compliance posture. All charts are interactive." |
| **Action** | Scroll down to reveal the second chart row. |

Full narration: "Three charts visualise your compliance posture. Period status shows lifecycle distribution. Alert severity breaks down compliance alerts by criticality. Obligation status tracks tax obligations from pending through to satisfied or waived. All charts are interactive — clicking navigates directly to the relevant page."

---

#### Scene 12 — Dashboard Bottom Section

| | |
|---|---|
| **Screenshot** | `12-dashboard-bottom.png` — Tax balances, BAS trend, Recent Periods, Quick Actions |
| **On Screen** | Tax balances bar chart, BAS trend area chart, Recent Periods table, Quick Actions grid. |
| **Narration** | "Tax Account Balances shows holdings. BAS Payment Trend tracks payments over eight periods." |
| **Action** | Click "Manage Periods" in Quick Actions. |

Full narration: "Tax Account Balances shows the current balance in each designated holding account. The BAS Payment Trend tracks PAYGW and GST payments over the last eight periods as a stacked area chart. Recent Periods gives quick access to your latest periods, and Quick Actions provides one-click shortcuts to common workflows."

---

### Act 2b: BAS Workflow (Guided Process)

---

#### Scene 12b — BAS Workflow Page

| | |
|---|---|
| **Screenshot** | `12b-bas-workflow.png` — 5-step BAS workflow with progress indicators |
| **On Screen** | "BAS Workflow" page. Five vertical steps: Review Periods, Check Ledger, Prepare BAS, Lodge with ATO, Confirm Payment. Each step has status indicator and subtitle. |
| **Narration** | "The BAS Workflow page guides users through the complete BAS lodgment process in five clear steps." |
| **Action** | Click through each step to show expanded guidance. Navigate to Periods via sidebar. |

Full narration: "The BAS Workflow page provides a guided, step-by-step process for BAS lodgment. Five steps lead you from reviewing periods through to confirming payment. Each step shows its status — completed steps get a green checkmark, the current step is highlighted in blue, and future steps remain grey. The welcome banner introduces the workflow to first-time users. Step subtitles explain what each phase involves. This page is the recommended starting point for new users and is linked from the dashboard's 'Get started' prompt."

---

### Act 3: Period Lifecycle

---

#### Scene 13 — Periods List

| | |
|---|---|
| **Screenshot** | `13-periods-list.png` — Periods table with ATO banner and status badges |
| **On Screen** | "Periods" page. ATO banner, 6 periods with status badges, "Create Period" button. |
| **Narration** | "The Periods page manages your accounting cycles through a strict lifecycle: Open, Locked, Archived." |
| **Action** | Click on the Q1 FY26 (OPEN) period row to open detail. |

Full narration: "The Periods page manages your accounting cycles. Each period progresses through a strict lifecycle: Open, Locked, then Archived. Open periods accept new ledger entries. Locking a period freezes it for compliance — this action is audited and creates an immutable snapshot. The version number enables optimistic concurrency control — if two users try to update the same period simultaneously, the system detects the conflict and prevents data loss."

---

#### Scene 14 — Period Detail (Open Period)

| | |
|---|---|
| **Screenshot** | `14-period-detail-open.png` — Open period with actions, reconciliation summary |
| **On Screen** | Period detail Q1 FY26 OPEN. Lock button, reconciliation summary, quick links. |
| **Narration** | "Opening a period shows its full detail. The Actions card lets you lock the period." |
| **Action** | Click browser back. Click on a LOCKED period (Q3 FY25). |

Full narration: "Opening a period shows its full detail. The Actions card lets you lock the period — it checks reconciliation status first and warns about any variances. The reconciliation summary shows expected versus actual tax allocations broken down by tax type, with colour-coded variance indicators."

---

#### Scene 15 — Period Detail (Locked Period)

| | |
|---|---|
| **Screenshot** | `15-period-detail-locked.png` — Locked period with green checkmark |
| **On Screen** | Q3 FY25 LOCKED. Green checkmark, lock date, "Reopen Period" button, balanced reconciliation. |
| **Narration** | "A locked period shows a green confirmation. Reopening requires a documented reason." |
| **Action** | Navigate to the Ledger page via sidebar. |

Full narration: "A locked period shows a green confirmation with the exact lock timestamp. Reopening requires a documented reason — this is logged in the immutable audit trail. The period snapshot created at lock time can be independently verified using our CLI verification tools."

---

### Act 4: Ledger & Accounts

---

#### Scene 16 — Ledger Page

| | |
|---|---|
| **Screenshot** | `16-ledger-overview.png` — Ledger page with period selector, summary cards, charts |
| **On Screen** | "Ledger" page. Period selector, summary cards, donut + bar charts, filters, search. |
| **Narration** | "The Ledger is your append-only financial record. Select a period to view its entries." |
| **Action** | Scroll down to show the entries table. |

Full narration: "The Ledger is your append-only financial record. Select a period to view its entries. Summary cards show total debits and credits with a net balance. The donut chart breaks down entries by type — payroll gross, PAYGW withheld, GST collected — while the bar chart compares debits against credits. You can filter by entry type or search by description."

---

#### Scene 17 — Ledger Entries Table

| | |
|---|---|
| **Screenshot** | `17-ledger-entries.png` — Entries table with type badges and coloured amounts |
| **On Screen** | Table: Date, Type badge, Account, Description, Amount (green debits, red credits). |
| **Narration** | "Each entry shows date, type, account, description, and amount. The ledger is immutable." |
| **Action** | Click "Post Entry" button. |

Full narration: "Each ledger entry shows its date, type badge, account, description, and amount. Debits appear in green, credits in red. The ledger is immutable — entries cannot be modified or deleted once posted. This is enforced at the application layer with Prisma middleware and at the database layer with PostgreSQL triggers."

---

#### Scene 18 — Post Ledger Entry Modal

| | |
|---|---|
| **Screenshot** | `18-post-entry-modal.png` — Post entry modal with AI suggestion |
| **On Screen** | Modal: Account, Type, Amount, Description fields. AI suggestion box with confidence badge. |
| **Narration** | "The 'AI Suggest Entry Type' button returns a suggested type with confidence score and reasoning." |
| **Action** | Close the modal. Click "Import CSV" button. |

Full narration: "When posting a new entry, the 'AI Suggest Entry Type' button sends the description to our AI categorisation engine, which returns a suggested entry type with a confidence score and reasoning. You can accept the suggestion with one click, or choose manually. This feature gracefully degrades to rule-based matching when no AI API key is configured."

---

#### Scene 19 — CSV Import

| | |
|---|---|
| **Screenshot** | `19-csv-import.png` — CSV import modal with preview table |
| **On Screen** | CSV Import modal. File picker, preview table with colour-coded status rows. |
| **Narration** | "Bulk imports are supported via CSV. The preview validates each row before posting." |
| **Action** | Close the modal. Navigate to Accounts via sidebar. |

---

#### Scene 20 — Accounts Page

| | |
|---|---|
| **Screenshot** | `20-accounts-page.png` — Accounts table with tax account summary and type badges |
| **On Screen** | "Accounts" page. Tax account summary grid, type filters, accounts table. |
| **Narration** | "The Accounts page is your chart of accounts. Tax holding accounts are highlighted at the top." |
| **Action** | Navigate to Tax Calculator via sidebar. |

Full narration: "The Accounts page is your chart of accounts. Tax holding accounts are highlighted at the top — these are the designated accounts where tax obligations are allocated. Accounts use optimistic concurrency control with version numbers, so concurrent edits are detected and prevented."

---

### Act 5: Tax Calculations

---

#### Scene 21 — Tax Calculator

| | |
|---|---|
| **Screenshot** | `21-tax-calculator.png` — PAYGW calculator with result |
| **On Screen** | "Tax Calculator" page. Calculators for all 9 tax types: PAYGW, GST, Super, FBT, PAYGI, FTC, WET, LCT, Medicare Levy. |
| **Narration** | "The Tax Calculator provides ATO-published NAT 1004 Schedule 1 calculations for all 9 tax types." |
| **Action** | Enter a gross salary (e.g. $75,000), click Calculate. Navigate to BAS via sidebar. |

Full narration: "The Tax Calculator provides ATO-published NAT 1004 Schedule 1 calculations for all 9 tax types. The PAYGW calculator implements the coefficient formula exactly as specified — enter a gross salary amount, select the tax scale, and get the precise withholding amount. The GST calculator handles inclusive and exclusive calculations at 10%. The Super calculator applies the current 12% SG rate with quarterly cap. The FBT calculator supports both Type 1 and Type 2 gross-up at the 47% rate. Additional calculators cover PAYG Instalments, Fuel Tax Credits, Wine Equalisation Tax, Luxury Car Tax, and Medicare Levy — all based on current ATO-published rates."

---

### Act 6: BAS Lifecycle

---

#### Scene 22 — BAS Page Overview

| | |
|---|---|
| **Screenshot** | `22-bas-overview.png` — BAS page with prepare card, AI forecast, FTL penalty |
| **On Screen** | "Business Activity Statements" page. Info banner, AI forecast, prepare card. |
| **Narration** | "The BAS page manages the full lifecycle of your Business Activity Statements." |
| **Action** | Scroll down to BAS History. Click "View" on a LODGED return. |

Full narration: "The BAS page manages the full lifecycle of your Business Activity Statements. The blue banner clarifies that ClearCompliance prepares your BAS internally — you lodge separately through the ATO Business Portal. The AI forecast shows a regression estimate for your next period's total payable. Draft BAS returns show failure-to-lodge penalty warnings with current ATO penalty rates."

---

#### Scene 23 — BAS Return Detail (Lodged)

| | |
|---|---|
| **Screenshot** | `23-bas-detail-lodged.png` — BAS detail with lifecycle stepper, ATO status |
| **On Screen** | BAS Return Detail (LODGED). Lifecycle stepper, PAYGW/GST sections, adjustments. |
| **Narration** | "A lodged BAS return shows the complete ATO form with all field mappings." |
| **Action** | Scroll down to show more BAS fields and the trend chart. |

Full narration: "A lodged BAS return shows the complete ATO form with all field mappings. The lifecycle stepper tracks progress from preparation through to payment. Every BAS field is displayed: W1 through W5 for PAYGW, G1 through G20 for GST. The manual adjustments section supports 14 override fields — G2 through G4, G7, G9, G10, G13, G15, G18, 5A, 5B, 6A, 6B, and 7C — for situations where calculated values need manual correction."

---

#### Scene 24 — BAS Label 9 and Trend

| | |
|---|---|
| **Screenshot** | `24-bas-label9.png` — Label 9 total, trend chart |
| **On Screen** | GST Payable, Label 9 total (bold), payment due date, BAS Trend chart. |
| **Narration** | "Label 9 is the total amount payable to the ATO. The BAS Trend chart tracks eight periods." |
| **Action** | Navigate to Evidence via sidebar. |

---

### Act 7: Evidence & Compliance

---

#### Scene 25 — Evidence Packs

| | |
|---|---|
| **Screenshot** | `25-evidence-packs.png` — Evidence page with verification badges |
| **On Screen** | "Evidence Packs" page. Period selector, manifest summary, three verification badges. |
| **Narration** | "Evidence packs are cryptographically signed compliance packages for ATO record-keeping." |
| **Action** | Navigate to Obligations via sidebar. |

Full narration: "Evidence packs are cryptographically signed compliance packages for ATO record-keeping. Select a locked period, generate, and the system creates a tamper-evident package containing every ledger entry, the period snapshot, the hash chain, and an audit trail. Three verification badges confirm integrity: SHA-256 chained hashes, snapshot matching, and Ed25519 digital signatures. These can also be independently verified using our command-line tools — `verify:chain` and `verify:snapshots`."

---

#### Scene 26 — Obligations Page

| | |
|---|---|
| **Screenshot** | `26-obligations.png` — Obligations with summary stats, chart, and table |
| **On Screen** | "Obligations" page. Four stat cards, pie chart, obligations table. |
| **Narration** | "The Obligations page tracks every tax obligation against ATO lodgment deadlines." |
| **Action** | Navigate to Alerts via sidebar. |

Full narration: "The Obligations page tracks every tax obligation against ATO lodgment deadlines. Overdue obligations are highlighted in red. You can satisfy obligations when payment is confirmed, or waive them with a documented reason — both actions are recorded in the immutable audit trail. Obligations also use optimistic concurrency control to prevent conflicting updates."

---

#### Scene 27 — Alerts Page

| | |
|---|---|
| **Screenshot** | `27-alerts.png` — Alerts with severity chart and alert cards |
| **On Screen** | "Alerts" page. Severity chart, alert cards with evidence, "Acknowledge" button. |
| **Narration** | "Compliance alerts are generated by rule-based monitoring. Each has severity and evidence." |
| **Action** | Navigate to Incidents via sidebar. |

Full narration: "Compliance alerts are generated by rule-based monitoring across your data. Each alert has a severity level and includes evidence that triggered it. Acknowledging requires a reason, permanently recorded in the audit trail. This creates a defensible compliance record showing you identified, reviewed, and responded to every issue."

---

#### Scene 28 — Incidents Page

| | |
|---|---|
| **Screenshot** | `28-incidents.png` — Incidents table with security events |
| **On Screen** | "Incidents" page. Table of security events with severity and timestamps. |
| **Narration** | "The Incidents page tracks security events and provides a complete security audit trail." |
| **Action** | Navigate to Reconciliation via sidebar. |

---

### Act 8: Reconciliation & Allocations

---

#### Scene 29 — Reconciliation Page

| | |
|---|---|
| **Screenshot** | `29-reconciliation.png` — Reconciliation summary with variance table |
| **On Screen** | "Reconciliation" page. Period selector, summary, variance table by tax type. |
| **Narration** | "Reconciliation compares expected tax obligations against actual allocations for each period." |
| **Action** | Navigate to Allocations via sidebar. |

---

#### Scene 30 — Allocations Page

| | |
|---|---|
| **Screenshot** | `30-allocations.png` — Allocation summary and table |
| **On Screen** | "Allocations" page. Summary cards by tax type, allocations table. |
| **Narration** | "The Allocations page shows fund distribution across tax holding accounts." |
| **Action** | Navigate to Integrations via sidebar. |

---

### Act 9: Integrations, Ingestion & Payments

---

#### Scene 31 — Integrations Page

| | |
|---|---|
| **Screenshot** | `31-integrations.png` — 17 connectors with SVG logos grouped by 6 categories |
| **On Screen** | "Integrations" page. 17 connectors with logos grouped by category, connected integrations with sync status, sync history. |
| **Narration** | "The Integrations page shows all 17 connectors with logos, grouped by six categories." |
| **Action** | Scroll through the connector categories. Click "Connect" on a connector to show the modal with provider-specific help text. Click "Sync Now" on Xero integration to show sync in progress. |

Full narration: "The Integrations page shows all 17 connectors with SVG logos, grouped by six categories: Accounting Software — Xero, MYOB, QuickBooks, Reckon; Bank Feeds — ANZ, CBA, Westpac, NAB, Basiq; Payroll Systems — KeyPay, Employment Hero; POS — Square, Lightspeed; ATO Services — ATO STP, ATO BAS; and Payment Gateways — PayTo. Each connector card displays its logo and authentication method. Clicking Connect opens a modal with provider-specific help text explaining the auth flow and where to find credentials. The system supports three auth methods: OAuth 2.0, API Key, and Machine Credential with X.509 certificates. Connected integrations show their status and last sync time — clicking any connected integration opens a detail panel where you can view and edit its display name, active status, sync history, account mappings, and Xero multi-tenant selection. Toast notifications confirm connect, sync, disconnect, and settings changes."

---

#### Scene 32 — Ingest Sweep History

| | |
|---|---|
| **Screenshot** | `32-ingest-sweep.png` — Ingest sweep status and history |
| **On Screen** | Ingest sweep section. Status card, "Run Now" button, 5 sweep history rows. |
| **Narration** | "The Ingest Sweep History shows every automated and manual data ingestion run." |
| **Action** | Navigate to PayTo via sidebar. |

Full narration: "The Ingest Sweep History shows every automated and manual data ingestion run. Each sweep syncs connected integrations, imports transactions, and triggers real-time tax set-aside — automatically calculating tax obligations and sweeping the correct amounts to designated trust accounts as transactions arrive. The history shows mixed results — most succeed, but you can see a partial sweep where one bank feed timed out, and a failed sweep where OAuth tokens expired. The system tracks integrations synced, transaction counts, and total swept amounts for full auditability."

---

#### Scene 33 — PayTo Agreements

| | |
|---|---|
| **Screenshot** | `33-payto.png` — PayTo agreements, payments, trust account config |
| **On Screen** | "PayTo Agreements" page. Agreement cards, payments history, trust account setup. |
| **Narration** | "PayTo integrates with Australia's New Payments Platform for automatic BAS payments." |
| **Action** | Navigate to Trust Accounts via sidebar. |

Full narration: "PayTo integrates with Australia's New Payments Platform for automatic BAS payments. You create PayTo mandates that authorise direct debits from your trust account when BAS amounts are due. The payments history shows every transaction with full audit trail. Trust account details are configured and linked to your PayTo agreements."

---

#### Scene 34 — Trust Accounts

| | |
|---|---|
| **Screenshot** | `34-trust-accounts.png` — Trust account balance, funding, transactions |
| **On Screen** | "Trust Accounts" page. Account card, funding buttons, transaction history. |
| **Narration** | "Trust Accounts shows your designated trust account balance and transaction history." |
| **Action** | Navigate to AI Insights via sidebar. |

---

### Act 10: AI Features

---

#### Scene 35 — AI Insights: Chatbot Tab

| | |
|---|---|
| **Screenshot** | `35-ai-chatbot.png` — AI chatbot with compliance Q&A |
| **On Screen** | "AI Insights" page. Four tabs: Chatbot (active), Anomaly Detection, BAS Forecast, Search. |
| **Narration** | "AI Insights provides four intelligent features. The Chatbot is a context-aware compliance assistant." |
| **Action** | Type a GST question, then a PAYGW question. Click "Anomaly Detection" tab. |

Full narration: "AI Insights provides four intelligent features. The Chatbot is a context-aware compliance assistant — it gathers information about your organisation's data before responding. Ask about PAYGW calculations, GST obligations, super guarantee, BAS deadlines, or FBT. In demo mode, it responds with realistic, topic-specific answers. In production, it uses the Claude API with your actual organisation data for personalised guidance."

---

#### Scene 36 — AI Insights: Anomaly Detection Tab

| | |
|---|---|
| **Screenshot** | `36-ai-anomalies.png` — Anomaly detection with Z-scores |
| **On Screen** | Anomaly Detection tab. Anomaly cards with Z-scores and "Acknowledge" buttons. |
| **Narration** | "Anomaly Detection uses Z-score analysis to flag unusual patterns against your historical baseline." |
| **Action** | Click "BAS Forecast" tab. |

Full narration: "Anomaly Detection uses Z-score statistical analysis to flag unusual patterns. It compares each period's data against your historical baseline. A Z-score above 2.0 indicates significant deviation — here we see a GST spike at 2.4 standard deviations that warrants investigation. The algorithm requires at least three historical periods for reliable detection."

---

#### Scene 37 — AI Insights: BAS Forecast Tab

| | |
|---|---|
| **Screenshot** | `37-ai-forecast.png` — BAS forecast with confidence and trend chart |
| **On Screen** | BAS Forecast tab. Forecast amount, confidence badge, trend arrows, historical chart. |
| **Narration** | "The BAS Forecast uses linear regression on historical locked periods to predict the next total." |
| **Action** | Click "Search" tab. |

---

#### Scene 38 — AI Insights: NL Search Tab

| | |
|---|---|
| **Screenshot** | `38-ai-search.png` — Natural language search with results |
| **On Screen** | Search tab. Search input, matched records with relevance scores. |
| **Narration** | "Natural language search lets you query compliance records in plain English." |
| **Action** | Navigate to Learn via sidebar. |

---

### Act 11: Education & Audit

---

#### Scene 39 — ClearLearn Page

| | |
|---|---|
| **Screenshot** | `39-clearlearn.png` — ClearLearn course cards with progress bars across 4 modules |
| **On Screen** | "ClearLearn" page. 20 course cards organised by module (ATO Debt Prevention at top), progress bars. |
| **Narration** | "ClearLearn is the built-in compliance education module with 20 courses and 62 lessons across four modules." |
| **Action** | Navigate to Audit via sidebar. |

Full narration: "ClearLearn is the built-in compliance education module with 20 courses and 62 lessons across four modules. ATO Debt Prevention courses are featured at the top — these cover payment plans, hardship provisions, director penalty notices, and early warning systems, helping businesses avoid ATO enforcement action. The remaining modules cover Tax Fundamentals, Compliance Operations, and Advanced Topics spanning all 9 tax types. Progress bars track completion — when a course is fully completed with passing scores, you earn a downloadable certificate. This demonstrates ongoing compliance knowledge to the ATO."

---

#### Scene 40 — Audit Log

| | |
|---|---|
| **Screenshot** | `40-audit-log.png` — Audit log with filters and events table |
| **On Screen** | "Audit Log" page. Filters, events table with timestamps and details. |
| **Narration** | "The Audit Log provides a complete, immutable, hash-chained record of every action." |
| **Action** | Navigate to Settings via sidebar. |

Full narration: "The Audit Log provides a complete, immutable record of every action. Each event is hash-chained — the hash of each entry includes the previous entry's hash, creating a tamper-evident chain that can be cryptographically verified. This log is enforced at the Prisma middleware layer and with PostgreSQL triggers — entries cannot be modified or deleted, even by administrators. The chain can be independently verified using the `verify:chain` CLI tool."

---

### Act 12: Settings, MFA & Multi-Org

---

#### Scene 41 — Settings Page

| | |
|---|---|
| **Screenshot** | `41-settings.png` — Settings page with org info, tax specs, toggles |
| **On Screen** | "Settings" page. Org info, user profile with MFA, tax specs, feature toggles, theme. |
| **Narration** | "Settings gives you control over your organisation. Notice the MFA status is enabled." |
| **Action** | Scroll down to the MFA Setup section. |

Full narration: "Settings gives you control over your organisation. Notice the user profile shows MFA status — this account has TOTP multi-factor authentication enabled. Tax Specifications show active rates. Feature modules can be toggled independently. The theme switcher supports light, dark, and system-preference modes."

---

#### Scene 42 — MFA Setup

| | |
|---|---|
| **Screenshot** | `42-mfa-setup.png` — MFA setup with TOTP QR code and recovery codes |
| **On Screen** | MFA Setup. TOTP and WebAuthn options, QR code, verification input, recovery codes. |
| **Narration** | "MFA supports TOTP with any authenticator app and WebAuthn for hardware security keys." |
| **Action** | Navigate to the Agent/Organisations section. |

Full narration: "Multi-factor authentication supports two methods: TOTP with any authenticator app — Google Authenticator, Authy, 1Password — and WebAuthn for hardware security keys like YubiKey. When setting up TOTP, scan the QR code, enter the 6-digit code to verify, and you receive 8 one-time recovery codes. These recovery codes are bcrypt-hashed and stored securely. TOTP secrets are encrypted with AES-256-GCM at rest. Organisation owners can enforce MFA for all users."

---

#### Scene 43 — Agent Client Management

| | |
|---|---|
| **Screenshot** | `43-agent-clients.png` — Agent client access list with 3 clients |
| **On Screen** | Agent Client Management. Three client cards with access levels, ABNs, expiry dates. |
| **Narration** | "For tax agents, the Client Management page shows all client organisations with access levels." |
| **Action** | Show the organisation switcher. |

Full narration: "For tax agents managing multiple clients, the Agent Client Management page shows all client organisations with their access levels. Three levels are supported: Full access for complete BAS preparation and lodgment, Read-Only for audit reviews, and Limited for restricted operations. Access can be time-limited — notice Summit Engineering's access has expired. You can grant, modify, or revoke access at any time, with every change recorded in the audit trail."

---

#### Scene 44 — Organisation Switching

| | |
|---|---|
| **Screenshot** | `44-org-switching.png` — Organisation switcher showing 4 organisations |
| **On Screen** | Org switcher with 4 organisations, access levels, ABNs/ACNs. |
| **Narration** | "Tax agents switch between organisations using the org switcher with scoped JWT tokens." |
| **Action** | Select Northside Plumbing, observe dashboard updates. Switch back. |

Full narration: "Tax agents can switch between organisations using the org switcher. The home organisation — Greenfield Consulting — is marked as the Agent. Client organisations show their access level. Read-Only access restricts the user to viewing data without making changes. Switching generates a scoped JWT token for the target organisation, maintaining full tenant isolation — the agent sees only that client's data, enforced by both application middleware and PostgreSQL row-level security."

---

#### Scene 45 — Regulator Access

| | |
|---|---|
| **Screenshot** | `45-regulator.png` — Regulator token management |
| **On Screen** | Regulator page. Token list with expiry dates and usage tracking. |
| **Narration** | "ClearCompliance supports secure regulator access with time-limited, hashed tokens." |
| **Action** | Navigate to Team via sidebar. |

Full narration: "ClearCompliance supports secure regulator access. Administrators issue time-limited, SHA-256 hashed tokens that grant read-only access to evidence packs and audit logs. Tokens expire automatically, usage is tracked, and they can be revoked at any time. This gives the ATO or auditors controlled access without exposing operational data."

---

#### Scene 45b — Team Management

| | |
|---|---|
| **Screenshot** | `45b-team.png` — Team page with member list, roles, and invite |
| **On Screen** | "Team" page. Clickable member cards showing name, email, and role badge. Invite button. Click any member to open edit modal. |
| **Narration** | "The Team page manages organisation members with five-tier role-based access control." |
| **Action** | Navigate to Billing via sidebar. |

Full narration: "The Team page manages organisation members. Five roles provide tiered access: Owner is the locked account creator with full control including settings, billing, period deletion, and regulator token management — this role cannot be assigned to anyone else. Admin has broad operational access and can manage team members within their authority. Member can create entries and run calculations. Agent manages cross-client BAS work. Regulator has read-only evidence access. Each role has 49 granular permission actions enforced at every API endpoint. Admins and Owners can also toggle account active status and MFA requirements per user."

---

#### Scene 45c — Billing & Subscription

| | |
|---|---|
| **Screenshot** | `45c-billing.png` — Billing page with plan, invoices, payment method |
| **On Screen** | "Billing" page. Current plan card, invoice history, payment method. |
| **Narration** | "The Billing page manages subscriptions, invoices, and payment methods." |
| **Action** | Navigate to Help via sidebar. |

Full narration: "The Billing page shows your current subscription plan, invoice history, and payment method. Invoices track usage and are generated automatically. The billing system supports plan upgrades, downgrades, and cancellation with proration. All billing events are recorded in the audit trail."

---

### Act 13: Help & Closing

---

#### Scene 46 — Help Page

| | |
|---|---|
| **Screenshot** | `46-help-page.png` — Help page with feature documentation grid |
| **On Screen** | "Help" page. Grid of feature cards with icons covering all modules. |
| **Narration** | "The Help page provides comprehensive in-app documentation for every feature." |
| **Action** | Click the question mark icon to show the help panel. |

---

#### Scene 47 — Help Panel (Slide-out)

| | |
|---|---|
| **Screenshot** | `47-help-panel.png` — Slide-out help panel |
| **On Screen** | Help panel from the right. Context-specific purpose, concepts, definitions. |
| **Narration** | "The contextual help panel appears on every page with targeted guidance." |
| **Action** | Close the help panel. Return to Dashboard. |

---

#### Scene 48 — Final Dashboard Shot (Closing)

| | |
|---|---|
| **Screenshot** | `48-closing-dashboard.png` — Clean dashboard overview |
| **On Screen** | Dashboard page, scrolled to top. All four stat cards and "What Needs Doing" section. |
| **Narration** | "That's ClearCompliance version 1.0 — a complete compliance platform for Australian businesses." |

Full closing narration: "That's ClearCompliance version 1.0 — a complete, production-grade compliance platform for Australian businesses. From the guided BAS Workflow and automated data ingestion with real-time tax set-aside on every transaction, through ATO-published tax calculations across all 9 tax types and BAS preparation with 14 manual override fields, to cryptographically signed evidence packs and outbound payment automation. Multi-factor authentication with TOTP and WebAuthn, AI-powered anomaly detection and BAS forecasting, multi-organisation agent access with row-level security, team management, subscription billing, and 20 ClearLearn courses across four modules. Available on desktop — Windows, macOS, and Linux — and mobile via iOS and Android. Every action is audited in a hash-chained immutable log. Every record is protected by optimistic concurrency control. Every organisation is fully isolated at the application and database layers. Tax obligations — clearly handled."

---

## Post-Production

### Editing Checklist

1. **Trim dead air** — Remove pauses longer than 3 seconds
2. **Add transitions** — Use simple crossfade (0.5s) between scenes
3. **Add lower-third titles** — Show the page name and route at each scene change
4. **Add intro card** — ClearCompliance logo, tagline, version 1.0
5. **Add closing card** — Logo, website URL, contact email, "Built in Australia" tagline
6. **Background music** — Optional, subtle corporate/tech music at 10% volume under narration
7. **Captions** — Add closed captions matching the narration script

### OBS Studio Tips

- **Scene transitions**: Set up OBS scenes for intro/outro cards with fade transitions
- **Audio**: Use a noise gate filter on your mic source to reduce background noise
- **Screenshot**: F12 hotkey captures the current frame — check Settings > Output > Screenshot
- **Recording**: Start/stop with `Ctrl+Alt+R` (default hotkey)
- **Window capture**: Capture just the browser window (not full display) for cleaner output

### Deliverables

| Asset | Format | Purpose |
|-------|--------|---------|
| Full demo video | MP4, 1080p | Website, investor presentations |
| Screenshot set (48 images) | PNG, 1920x1080 | Documentation, pitch deck, marketing |
| Narration script | This document | Voiceover reference, subtitle source |
| Short teaser (2 min) | MP4, 1080p | Social media, email campaigns |

### Short Teaser Cut List

For a 2-minute teaser, use only these scenes:

1. Scene 01 — Login (5s)
2. Scene 09 — Dashboard top (10s)
3. Scene 12b — BAS Workflow (8s)
4. Scene 17 — Ledger entries (8s)
5. Scene 23 — BAS detail lodged (10s)
6. Scene 25 — Evidence packs (10s)
7. Scene 31 — Integrations with settings panel (10s)
8. Scene 36 — AI anomaly detection (10s)
9. Scene 42 — MFA setup (8s)
10. Scene 43 — Agent client management (8s)
11. Scene 44 — Organisation switching (8s)
12. Scene 48 — Closing dashboard (10s)

Total: ~105 seconds, leaving room for intro/outro cards.
