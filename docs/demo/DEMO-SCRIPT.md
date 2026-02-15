# ClearCompliance — Demo Recording Script (v1.19.2)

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
   - **Local dev**: Run `./scripts/demo-up.sh` or set `VITE_DEMO_MODE=true` then `pnpm --filter webapp dev`
2. Load the **full-compliance** dataset:
   - Navigate to Settings > Demo Data Management
   - Click "Load Dataset" next to "Full Compliance"
   - Wait for confirmation
3. Set browser to **light mode** (Settings > Theme > Light)
4. Collapse then expand the sidebar (tests the collapse/expand animation)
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
| **On Screen** | Browser showing `/login`. ClearCompliance logo (large), tagline "Tax obligations. Clearly handled.", email and password fields, "Sign In" button. |
| **Narration** | "This is ClearCompliance — an automated PAYGW and GST management system built for Australian businesses. The platform handles tax withholding, BAS preparation, evidence packs, compliance monitoring, and multi-factor authentication, all in one place. Let's start by creating an account." |
| **Action** | Click "Create one" link at the bottom to navigate to Signup. |

---

#### Scene 02 — Signup Page

| | |
|---|---|
| **Screenshot** | `02-signup-page.png` — Signup form with all fields visible |
| **On Screen** | `/signup` page. Organisation Name, Email, Password, Confirm Password fields. |
| **Narration** | "Signing up creates both your user account and your organisation in one step. Each organisation is fully isolated — multi-tenant from day one, with its own data, users, compliance history, and row-level security enforced at the PostgreSQL level." |
| **Action** | Type "Greenfield Consulting Pty Ltd" in Organisation Name, "admin@greenfield.com.au" in Email, fill passwords. Click "Create Account". |

---

#### Scene 03 — Wizard Step 1: Welcome

| | |
|---|---|
| **Screenshot** | `03-wizard-welcome.png` — Welcome step with org name and step indicators |
| **On Screen** | `/wizard` showing "Welcome to ClearCompliance", organisation name "Greenfield Consulting Pty Ltd", step indicators 1 through 6 across the top. |
| **Narration** | "After signup, a six-step setup wizard guides you through initial configuration. Step one is a welcome screen confirming your organisation." |
| **Action** | Click "Get Started". |

---

#### Scene 04 — Wizard Step 2: Connect Your Software

| | |
|---|---|
| **Screenshot** | `04-wizard-connect.png` — Connectors grouped by category with auth badges |
| **On Screen** | "Connect Your Software" heading. Connector cards grouped under "Accounting Software" (Xero, MYOB, QuickBooks, Reckon), "Payroll Systems" (KeyPay, Employment Hero), "Bank Feeds" (ANZ, CBA, Westpac, NAB via Basiq). Each card shows name, description, and auth method badge (OAuth or API Key). |
| **Narration** | "Step two connects your existing business software. We support all major Australian accounting packages — Xero, MYOB, QuickBooks, Reckon — plus payroll systems like KeyPay and Employment Hero, and direct bank feeds from the Big Four banks through Basiq. Each connector shows its authentication method: OAuth for redirect-based login, or API Key for token-based access." |
| **Action** | Scroll slowly through the connector list so all categories are visible. Click "Continue". |

---

#### Scene 05 — Wizard Step 3: Automated Ingestion

| | |
|---|---|
| **Screenshot** | `05-wizard-autoingest.png` — Auto-ingest toggle, frequency dropdown, tax type checkboxes |
| **On Screen** | "Automated Ingestion" heading with RefreshCw icon. Toggle button showing "Enabled". Frequency dropdown set to "Monthly". Three checkboxes: PAYGW (checked), GST (checked), SUPER (checked). Note text. |
| **Narration** | "Step three configures automated data ingestion. When enabled, ClearCompliance automatically syncs data from your connected integrations on a schedule — weekly, fortnightly, or monthly. It calculates tax obligations from the ingested transactions and allocates funds to your designated tax holding accounts. You choose which tax types to sweep." |
| **Action** | Toggle to "Enabled", select "Monthly" frequency, check all three tax types. Click "Continue". |

---

#### Scene 06 — Wizard Step 4: PayTo Setup

| | |
|---|---|
| **Screenshot** | `06-wizard-payto.png` — PayTo toggle enabled, BSB and account fields |
| **On Screen** | "PayTo Automatic Payments" heading. Toggle "Enabled". Provider dropdown, BSB field ("062-000"), Account Number field ("10987654"), Account Name ("Greenfield Tax Trust Account"). |
| **Narration** | "Step four sets up PayTo — Australia's New Payments Platform for real-time direct debits. When enabled, BAS payment amounts are automatically transferred from your trust account to the ATO via PayTo mandates. You enter your trust account BSB, account number, and account name here." |
| **Action** | Toggle to "Enabled", enter trust account details. Click "Continue". |

---

#### Scene 07 — Wizard Step 5: ClearLearn Education

| | |
|---|---|
| **Screenshot** | `07-wizard-learn.png` — ClearLearn toggle and 5 course badges |
| **On Screen** | "ClearLearn Education Module" heading. Toggle "Enabled". Five course badges: PAYGW Fundamentals, GST Compliance, Super Guarantee, Evidence Packs, FBT Overview. |
| **Narration** | "Step five enables ClearLearn, our built-in compliance education module. It includes five courses covering PAYGW withholding fundamentals, GST compliance, superannuation guarantee, evidence pack generation, and fringe benefits tax. Each course has interactive lessons with quizzes and completion certificates." |
| **Action** | Leave enabled. Click "Continue". |

---

#### Scene 08 — Wizard Step 6: Summary

| | |
|---|---|
| **Screenshot** | `08-wizard-ready.png` — "You're All Set!" summary with all config badges |
| **On Screen** | "You're All Set!" heading. Summary: Organisation name, PayTo Payments (enabled), ClearLearn (enabled), Auto-Ingest (enabled, Monthly), Tax Types (PAYGW, GST, SUPER badges). "Go to Dashboard" button. |
| **Narration** | "The final step summarises everything you've configured. You can see your organisation name, which modules are enabled, your ingestion frequency, and all three selected tax types. Click 'Go to Dashboard' to enter the main application." |
| **Action** | Click "Go to Dashboard". |

---

### Act 2: The Dashboard (Central Hub)

---

#### Scene 09 — Dashboard Overview (Top)

| | |
|---|---|
| **Screenshot** | `09-dashboard-top.png` — Stats cards and "What Needs Doing" card |
| **On Screen** | Dashboard page. Four stat cards: "Open Periods" (2), "Locked Periods" (3), "Tax Holdings" ($XX,XXX.XX), "Alerts" (count with badge). Below: "What Needs Doing" card with overdue obligations (red, pulsing), unacknowledged alerts, and open periods needing lock. |
| **Narration** | "The dashboard is your central compliance hub. Four cards show your current status at a glance: open and locked periods, total tax holdings across designated accounts, and outstanding alerts. The 'What Needs Doing' card highlights everything requiring your attention — overdue obligations appear in red with a pulsing indicator, unacknowledged compliance alerts are listed, and open periods past their end date prompt you to lock them." |
| **Action** | Hover over each stat card briefly. Scroll down slowly. |

---

#### Scene 10 — Dashboard AI & Ingestion Cards

| | |
|---|---|
| **Screenshot** | `10-dashboard-ai-ingest.png` — AI Insights card and Automated Ingestion card |
| **On Screen** | "AI Insights" card (indigo border, Sparkles icon) showing anomalies detected and BAS forecast with confidence level and trend arrows. "Automated Ingestion" card (cyan border, RefreshCw icon) showing enabled badge, frequency "Monthly", last ingest "1 Feb 2026", next run "1 Mar 2026", tax type badges (PAYGW, GST, SUPER), "Run Now" button. |
| **Narration** | "The AI Insights card shows real-time anomaly detection — our Z-score analysis flags unusual PAYGW rates or GST amounts — and a linear regression forecast for your next BAS period. The Automated Ingestion card shows when your connectors last synced, the next scheduled run, and lets you trigger a manual run. Notice all three tax types are active: PAYGW, GST, and Super." |
| **Action** | Scroll down past these cards. |

---

#### Scene 11 — Dashboard Charts

| | |
|---|---|
| **Screenshot** | `11-dashboard-charts.png` — Period Status donut, Alert Severity bars, Obligation Status donut |
| **On Screen** | Three chart cards: Period Status (donut: Open/Locked/Archived), Alert Severity (bars: CRITICAL/ERROR/WARNING/INFO), Obligation Status (donut: PENDING/OVERDUE/SATISFIED/WAIVED). |
| **Narration** | "Three charts visualise your compliance posture. Period status shows lifecycle distribution. Alert severity breaks down compliance alerts by criticality. Obligation status tracks tax obligations from pending through to satisfied or waived. All charts are interactive — clicking navigates directly to the relevant page." |
| **Action** | Scroll down to reveal the second chart row. |

---

#### Scene 12 — Dashboard Bottom Section

| | |
|---|---|
| **Screenshot** | `12-dashboard-bottom.png` — Tax balances bar chart, BAS trend area chart, Recent Periods, Quick Actions |
| **On Screen** | Tax Account Balances (bar chart), BAS Payment Trend (stacked area: PAYGW blue, GST green). Below: Recent Periods (table with type, dates, status badges) and Quick Actions (2x3 grid: Manage Periods, View Ledger, Reconcile, Prepare BAS, Evidence Packs, AI Insights). |
| **Narration** | "Tax Account Balances shows the current balance in each designated holding account. The BAS Payment Trend tracks PAYGW and GST payments over the last eight periods as a stacked area chart. Recent Periods gives quick access to your latest periods, and Quick Actions provides one-click shortcuts to common workflows." |
| **Action** | Click "Manage Periods" in Quick Actions. |

---

### Act 3: Period Lifecycle

---

#### Scene 13 — Periods List

| | |
|---|---|
| **Screenshot** | `13-periods-list.png` — Periods table with ATO banner and status badges |
| **On Screen** | "Periods" page. Blue ATO compliance banner at top. Table showing 6 periods: Q1 FY25 (ARCHIVED, grey), Q2-Q4 FY25 (LOCKED, green), Q1-Q2 FY26 (OPEN, blue). Each row shows type, start/end dates, status badge, version number. "Create Period" button in header. |
| **Narration** | "The Periods page manages your accounting cycles. Each period progresses through a strict lifecycle: Open, Locked, then Archived. Open periods accept new ledger entries. Locking a period freezes it for compliance — this action is audited and creates an immutable snapshot. The version number enables optimistic concurrency control — if two users try to update the same period simultaneously, the system detects the conflict and prevents data loss." |
| **Action** | Click on the Q1 FY26 (OPEN) period row to open the detail page. |

---

#### Scene 14 — Period Detail (Open Period)

| | |
|---|---|
| **Screenshot** | `14-period-detail-open.png` — Open period with actions, reconciliation summary |
| **On Screen** | Period detail for Q1 FY26 OPEN. Actions card with "Lock Period" button. Reconciliation card showing Expected, Actual, Variance amounts with status badges. Quick Links: "View Ledger Entries", "Generate Evidence Pack". |
| **Narration** | "Opening a period shows its full detail. The Actions card lets you lock the period — it checks reconciliation status first and warns about any variances. The reconciliation summary shows expected versus actual tax allocations broken down by tax type, with colour-coded variance indicators." |
| **Action** | Click browser back. Click on a LOCKED period (Q3 FY25). |

---

#### Scene 15 — Period Detail (Locked Period)

| | |
|---|---|
| **Screenshot** | `15-period-detail-locked.png` — Locked period with green checkmark |
| **On Screen** | Period detail for Q3 FY25 LOCKED. Green checkmark "Period is locked" with lock date. "Reopen Period" button with reason textarea. Reconciliation card showing all balanced. |
| **Narration** | "A locked period shows a green confirmation with the exact lock timestamp. Reopening requires a documented reason — this is logged in the immutable audit trail. The period snapshot created at lock time can be independently verified using our CLI verification tools." |
| **Action** | Navigate to the Ledger page via sidebar. |

---

### Act 4: Ledger & Accounts

---

#### Scene 16 — Ledger Page

| | |
|---|---|
| **Screenshot** | `16-ledger-overview.png` — Ledger page with period selector, summary cards, charts |
| **On Screen** | "Ledger" page. Period selector buttons. Four summary cards: Total Debits (green), Total Credits (red), Net, Entry Count. Two charts: Entries by Type (donut) and Debits vs Credits (bar). Filter buttons. Search input. |
| **Narration** | "The Ledger is your append-only financial record. Select a period to view its entries. Summary cards show total debits and credits with a net balance. The donut chart breaks down entries by type — payroll gross, PAYGW withheld, GST collected — while the bar chart compares debits against credits. You can filter by entry type or search by description." |
| **Action** | Scroll down to show the entries table. |

---

#### Scene 17 — Ledger Entries Table

| | |
|---|---|
| **Screenshot** | `17-ledger-entries.png` — Entries table with type badges and coloured amounts |
| **On Screen** | Table: Date, Type (coloured badge), Account, Description, Amount (green debits, red credits). Rows showing PAYROLL_GROSS, PAYGW_WITHHELD, GST_COLLECTED, FUNDING_ALLOCATED entries. |
| **Narration** | "Each ledger entry shows its date, type badge, account, description, and amount. Debits appear in green, credits in red. The ledger is immutable — entries cannot be modified or deleted once posted. This is enforced at the application layer with Prisma middleware and at the database layer with PostgreSQL triggers." |
| **Action** | Click "Post Entry" button. |

---

#### Scene 18 — Post Ledger Entry Modal

| | |
|---|---|
| **Screenshot** | `18-post-entry-modal.png` — Post entry modal with AI suggestion |
| **On Screen** | Modal: Account dropdown, Entry Type dropdown, Amount field, Description field. "AI Suggest Entry Type" button. AI Suggestion box: Sparkles icon, confidence badge (85%), suggested type, reasoning, "Accept Suggestion" button. |
| **Narration** | "When posting a new entry, the 'AI Suggest Entry Type' button sends the description to our AI categorisation engine, which returns a suggested entry type with a confidence score and reasoning. You can accept the suggestion with one click, or choose manually. This feature gracefully degrades to rule-based matching when no AI API key is configured." |
| **Action** | Close the modal. Click "Import CSV" button. |

---

#### Scene 19 — CSV Import

| | |
|---|---|
| **Screenshot** | `19-csv-import.png` — CSV import modal with preview table |
| **On Screen** | CSV Import modal. File picker. Preview table with coloured status rows: green (posted), ready (default), red (invalid). "Post All" button. |
| **Narration** | "Bulk imports are supported via CSV. Upload a file with date, entry type, description, amount, and account code columns. The preview validates each row — green rows were posted successfully, red rows have validation errors." |
| **Action** | Close the modal. Navigate to Accounts via sidebar. |

---

#### Scene 20 — Accounts Page

| | |
|---|---|
| **Screenshot** | `20-accounts-page.png` — Accounts table with tax account summary and type badges |
| **On Screen** | "Accounts" page. Tax Account Summary grid: PAYGW Holding, GST Holding, Super Guarantee Holding — each with "Tax Account" badge. Filter buttons: All Types, REVENUE, EXPENSE, ASSET, LIABILITY. Table: Code, Name, Type badge, Designation. |
| **Narration** | "The Accounts page is your chart of accounts. Tax holding accounts are highlighted at the top — these are the designated accounts where tax obligations are allocated. Accounts use optimistic concurrency control with version numbers, so concurrent edits are detected and prevented." |
| **Action** | Navigate to Tax Calculator via sidebar. |

---

### Act 5: Tax Calculations

---

#### Scene 21 — Tax Calculator

| | |
|---|---|
| **Screenshot** | `21-tax-calculator.png` — PAYGW calculator with result |
| **On Screen** | "Tax Calculator" page. PAYGW Calculator: Gross salary input, tax scale selector, calculate button, result showing tax amount and effective rate. Additional sections: GST Calculator, Super Calculator, FBT Calculator. |
| **Narration** | "The Tax Calculator provides ATO-published NAT 1004 Schedule 1 calculations for all four tax types. The PAYGW calculator implements the coefficient formula exactly as specified — enter a gross salary amount, select the tax scale, and get the precise withholding amount. The GST calculator handles inclusive and exclusive calculations at 10%. The Super calculator applies the current 12% SG rate with quarterly cap. And the FBT calculator supports both Type 1 and Type 2 gross-up at the 47% rate." |
| **Action** | Enter a gross salary (e.g. $75,000), click Calculate. Navigate to BAS via sidebar. |

---

### Act 6: BAS Lifecycle

---

#### Scene 22 — BAS Page Overview

| | |
|---|---|
| **Screenshot** | `22-bas-overview.png` — BAS page with prepare card, AI forecast, FTL penalty warning |
| **On Screen** | "Business Activity Statements" page. Blue info banner. AI Forecast banner with trend arrows. FTL Penalty Warning (if drafts pending). "Prepare BAS" card with locked period selector and "Prepare BAS" button. |
| **Narration** | "The BAS page manages the full lifecycle of your Business Activity Statements. The blue banner clarifies that ClearCompliance prepares your BAS internally — you lodge separately through the ATO Business Portal. The AI forecast shows a regression estimate for your next period's total payable. Draft BAS returns show failure-to-lodge penalty warnings with current ATO penalty rates." |
| **Action** | Scroll down to BAS History. Click "View" on a LODGED return. |

---

#### Scene 23 — BAS Return Detail (Lodged)

| | |
|---|---|
| **Screenshot** | `23-bas-detail-lodged.png` — BAS detail with lifecycle stepper, ATO status, PAYGW/GST sections |
| **On Screen** | BAS Return Detail. Status: LODGED. Lifecycle stepper (4 steps). Green ATO Lodgement Status with reference number. PAYGW section (W1-W4). GST section (G1, 1A). Manual adjustments section (collapsible). |
| **Narration** | "A lodged BAS return shows the complete ATO form with all field mappings. The lifecycle stepper tracks progress from preparation through to payment. Every BAS field is displayed: W1 through W5 for PAYGW, G1 through G20 for GST. The manual adjustments section supports 14 override fields — G2 through G4, G7, G9, G10, G13, G15, G18, 5A, 5B, 6A, 6B, and 7C — for situations where calculated values need manual correction." |
| **Action** | Scroll down to show more BAS fields and the trend chart. |

---

#### Scene 24 — BAS Label 9 and Trend

| | |
|---|---|
| **Screenshot** | `24-bas-label9.png` — Label 9 total, trend chart |
| **On Screen** | GST Payable box. Label 9 — Total Payable (large bold). Payment due date. BAS Trend area chart (PAYGW blue, GST green, 8 periods). |
| **Narration** | "Label 9 is the total amount payable to the ATO, displayed prominently. The BAS Trend chart tracks PAYGW and GST payments over the last eight periods, making it easy to spot trends or anomalies." |
| **Action** | Navigate to Evidence via sidebar. |

---

### Act 7: Evidence & Compliance

---

#### Scene 25 — Evidence Packs

| | |
|---|---|
| **Screenshot** | `25-evidence-packs.png` — Evidence page with verification badges and download controls |
| **On Screen** | "Evidence Packs" page. Period selector. Generated pack card: green checkmark, timestamp. Manifest Summary: Period Type, Entry Count, Snapshot Hash, Chain Hash. Three verification badges: "Hash Chain Verified" (green), "Snapshot Verified" (green), "Ready for Download" (grey). Download format: ZIP / JSON. |
| **Narration** | "Evidence packs are cryptographically signed compliance packages for ATO record-keeping. Select a locked period, generate, and the system creates a tamper-evident package containing every ledger entry, the period snapshot, the hash chain, and an audit trail. Three verification badges confirm integrity: SHA-256 chained hashes, snapshot matching, and Ed25519 digital signatures. These can also be independently verified using our command-line tools — `verify:chain` and `verify:snapshots`." |
| **Action** | Navigate to Obligations via sidebar. |

---

#### Scene 26 — Obligations Page

| | |
|---|---|
| **Screenshot** | `26-obligations.png` — Obligations with summary stats, chart, and table |
| **On Screen** | "Obligations" page. Four stat cards: Total, Pending, Overdue (red), Satisfied. Pie chart. Table: Type, Amount, Due Date, Status badge, Actions. |
| **Narration** | "The Obligations page tracks every tax obligation against ATO lodgement deadlines. Overdue obligations are highlighted in red. You can satisfy obligations when payment is confirmed, or waive them with a documented reason — both actions are recorded in the immutable audit trail. Obligations also use optimistic concurrency control to prevent conflicting updates." |
| **Action** | Navigate to Alerts via sidebar. |

---

#### Scene 27 — Alerts Page

| | |
|---|---|
| **Screenshot** | `27-alerts.png` — Alerts with severity chart and alert cards |
| **On Screen** | "Alerts" page. Unacknowledged count. Severity bar chart. Alert cards: severity badge, title, description, evidence table, "Acknowledge" button. Example alerts: "PAYGW rate variance", "Missing evidence pack". |
| **Narration** | "Compliance alerts are generated by rule-based monitoring across your data. Each alert has a severity level and includes evidence that triggered it. Acknowledging requires a reason, permanently recorded in the audit trail. This creates a defensible compliance record showing you identified, reviewed, and responded to every issue." |
| **Action** | Navigate to Incidents via sidebar. |

---

#### Scene 28 — Incidents Page

| | |
|---|---|
| **Screenshot** | `28-incidents.png` — Incidents table with security events |
| **On Screen** | "Incidents" page. Table: hash chain verification failures, rate limiting, unauthorised access attempts. Severity levels, timestamps. |
| **Narration** | "The Incidents page tracks security events — hash chain verification failures, rate limiting triggers, unauthorised access attempts, and system integrity events. This provides a complete security audit trail alongside your compliance records." |
| **Action** | Navigate to Reconciliation via sidebar. |

---

### Act 8: Reconciliation & Allocations

---

#### Scene 29 — Reconciliation Page

| | |
|---|---|
| **Screenshot** | `29-reconciliation.png` — Reconciliation summary with variance table |
| **On Screen** | "Reconciliation" page. Period selector. Summary: Expected, Actual, Variance. Table: Tax Type, Expected, Actual, Variance, Status (BALANCED/OVER/UNDER). |
| **Narration** | "Reconciliation compares expected tax obligations against actual allocations for each period. The variance table breaks this down by tax type — PAYGW, GST, and Super — with colour-coded status badges. Periods should be fully balanced before locking." |
| **Action** | Navigate to Allocations via sidebar. |

---

#### Scene 30 — Allocations Page

| | |
|---|---|
| **Screenshot** | `30-allocations.png` — Allocation summary and table |
| **On Screen** | "Allocations" page. Summary cards: Total Allocated, PAYGW, GST, Super. Table: Period, Tax Type, Account, Amount, Status. |
| **Narration** | "The Allocations page shows how funds have been distributed across tax holding accounts. The automated ingestion system creates allocations automatically when it sweeps, or you can create manual allocations." |
| **Action** | Navigate to Integrations via sidebar. |

---

### Act 9: Integrations, Ingestion & Payments

---

#### Scene 31 — Integrations Page

| | |
|---|---|
| **Screenshot** | `31-integrations.png` — Connected integrations with sync status, available connectors |
| **On Screen** | "Integrations" page. Connected: Xero (ACTIVE, last synced), ANZ Bank via Basiq (ACTIVE). Available connectors grouped by category. Sync history showing recent logs with status badges (SUCCESS green, FAILED red). |
| **Narration** | "The Integrations page manages all your external connections. Connected integrations show their status and last sync time — you can trigger a manual sync at any time. The sync history table shows recent synchronisation results with timestamps, record counts, and error details for failed syncs. We support OAuth-based connections for Xero, MYOB, QuickBooks, and API key-based connections for KeyPay, Reckon, and Basiq bank feeds." |
| **Action** | Click "Sync Now" on Xero integration to show sync in progress. |

---

#### Scene 32 — Ingest Sweep History

| | |
|---|---|
| **Screenshot** | `32-ingest-sweep.png` — Ingest sweep status, history table with sweep details |
| **On Screen** | Ingest sweep section (or dedicated page). Status card: Auto-Ingest Enabled, Frequency Monthly, Tax Types (PAYGW, GST, SUPER), Last Ingest (1 Feb 2026), Next Run (1 Mar 2026), "Run Now" button. History table showing 5 sweep logs: 3 SUCCESS (green), 1 PARTIAL (amber), 1 FAILED (red). Each row: date, triggered by (SCHEDULED/MANUAL), status, integrations synced, transactions fetched/imported, allocations created, sweep amount, duration. |
| **Narration** | "The Ingest Sweep History shows every automated and manual data ingestion run. Each sweep syncs connected integrations, imports transactions, creates tax allocations, and sweeps funds to holding accounts. The history shows mixed results — most succeed, but you can see a partial sweep where one bank feed timed out, and a failed sweep where OAuth tokens expired. The system tracks integrations synced, transaction counts, and total swept amounts for full auditability." |
| **Action** | Navigate to PayTo via sidebar. |

---

#### Scene 33 — PayTo Agreements

| | |
|---|---|
| **Screenshot** | `33-payto.png` — PayTo agreements, payments history, trust account config |
| **On Screen** | "PayTo Agreements" page. Agreement cards: Agreement ID, status (ACTIVE), financial institution, account details. Payments History: Date, Status (SETTLED green), Amount, Reference. Trust Account Setup: BSB (062-000), Account Number (10987654), Name (Greenfield Tax Trust Account). |
| **Narration** | "PayTo integrates with Australia's New Payments Platform for automatic BAS payments. You create PayTo mandates that authorise direct debits from your trust account when BAS amounts are due. The payments history shows every transaction with full audit trail. Trust account details are configured and linked to your PayTo agreements." |
| **Action** | Navigate to Trust Accounts via sidebar. |

---

#### Scene 34 — Trust Accounts

| | |
|---|---|
| **Screenshot** | `34-trust-accounts.png` — Trust account balance, funding actions, transaction history |
| **On Screen** | "Trust Accounts" page. Account card: BSB, Account Number, Name, Current Balance (large, bold). Funding buttons: "Add Funds", "Sweep Funds". Transaction History table. |
| **Narration** | "Trust Accounts shows your designated trust account balance and transaction history. Funds flow in through manual deposits or automated sweeps, and flow out through PayTo payments to the ATO. Every movement is recorded and traceable." |
| **Action** | Navigate to AI Insights via sidebar. |

---

### Act 10: AI Features

---

#### Scene 35 — AI Insights: Chatbot Tab

| | |
|---|---|
| **Screenshot** | `35-ai-chatbot.png` — AI chatbot with compliance Q&A |
| **On Screen** | "AI Insights" page (gradient header, Sparkles icon). Blue advisory banner. Four tabs: Chatbot (active), Anomaly Detection, BAS Forecast, Search. Chat conversation with context-aware compliance Q&A. |
| **Narration** | "AI Insights provides four intelligent features. The Chatbot is a context-aware compliance assistant — it gathers information about your organisation's data before responding. Ask about PAYGW calculations, GST obligations, super guarantee, BAS deadlines, or FBT. In demo mode, it responds with realistic, topic-specific answers. In production, it uses the Claude API with your actual organisation data for personalised guidance." |
| **Action** | Type "What is my current GST liability?" and press Enter. Read the response. Then type "How does PAYGW withholding work?" and press Enter. Click the "Anomaly Detection" tab. |

---

#### Scene 36 — AI Insights: Anomaly Detection Tab

| | |
|---|---|
| **Screenshot** | `36-ai-anomalies.png` — Anomaly detection with Z-scores |
| **On Screen** | Anomaly Detection tab. Anomaly cards: PAYGW rate deviation (Z-score), GST spike, Payroll increase. Each showing period, Z-score, reason, "Acknowledge" button. |
| **Narration** | "Anomaly Detection uses Z-score statistical analysis to flag unusual patterns. It compares each period's data against your historical baseline. A Z-score above 2.0 indicates significant deviation — here we see a GST spike at 2.4 standard deviations that warrants investigation. The algorithm requires at least three historical periods for reliable detection." |
| **Action** | Click "BAS Forecast" tab. |

---

#### Scene 37 — AI Insights: BAS Forecast Tab

| | |
|---|---|
| **Screenshot** | `37-ai-forecast.png` — BAS forecast with confidence and trend chart |
| **On Screen** | BAS Forecast tab. Forecast card: Next period amount (large, bold), confidence badge, trend arrows. Historical chart. |
| **Narration** | "The BAS Forecast uses linear regression on your historical locked periods to predict the next BAS total payable. The confidence level reflects prediction quality based on data volume and consistency. Trend arrows show PAYGW and GST direction." |
| **Action** | Click "Search" tab. |

---

#### Scene 38 — AI Insights: NL Search Tab

| | |
|---|---|
| **Screenshot** | `38-ai-search.png` — Natural language search with results |
| **On Screen** | Search tab. Search input. Results showing matched records with relevance scores. |
| **Narration** | "Natural language search lets you query compliance records in plain English. Ask 'show me all payroll entries over ten thousand dollars' and the system interprets your query using AI, falling back to keyword search when the API isn't available." |
| **Action** | Navigate to Learn via sidebar. |

---

### Act 11: Education & Audit

---

#### Scene 39 — ClearLearn Page

| | |
|---|---|
| **Screenshot** | `39-clearlearn.png` — ClearLearn course cards with progress bars |
| **On Screen** | "ClearLearn" page. Five course cards with progress bars: PAYGW Fundamentals (66%), GST Compliance (100%, completed), Super Guarantee, Evidence Packs (50%), FBT Overview. |
| **Narration** | "ClearLearn is the built-in compliance education module. Five courses cover key areas of Australian tax compliance. Progress bars track completion — when a course is fully completed with passing scores, you earn a downloadable certificate. This demonstrates ongoing compliance knowledge to the ATO." |
| **Action** | Navigate to Audit via sidebar. |

---

#### Scene 40 — Audit Log

| | |
|---|---|
| **Screenshot** | `40-audit-log.png` — Audit log with filters and events table |
| **On Screen** | "Audit Log" page. Filters: date range, Entity Type, Action, search. Events table: Timestamp, Action, Entity Type, Entity ID, User, Details. Multiple rows across different users. |
| **Narration** | "The Audit Log provides a complete, immutable record of every action. Each event is hash-chained — the hash of each entry includes the previous entry's hash, creating a tamper-evident chain that can be cryptographically verified. This log is enforced at the Prisma middleware layer and with PostgreSQL triggers — entries cannot be modified or deleted, even by administrators. The chain can be independently verified using the `verify:chain` CLI tool." |
| **Action** | Navigate to Settings via sidebar. |

---

### Act 12: Settings, MFA & Multi-Org

---

#### Scene 41 — Settings Page

| | |
|---|---|
| **Screenshot** | `41-settings.png` — Settings page with org info, tax specs, feature toggles |
| **On Screen** | "Settings" page. Organisation: name, ID. User Profile: email, role badge (OWNER), MFA status (Enabled, TOTP). Tax Specifications: GST 10%, Super 12%, FBT 47%. Feature Modules: ClearLearn, AI Features. Theme: Light/Dark/System. Demo Data Management: dataset list, "Reset Demo Data" button. |
| **Narration** | "Settings gives you control over your organisation. Notice the user profile shows MFA status — this account has TOTP multi-factor authentication enabled. Tax Specifications show active rates. Feature modules can be toggled independently. The theme switcher supports light, dark, and system-preference modes." |
| **Action** | Scroll down to the MFA Setup section. |

---

#### Scene 42 — MFA Setup

| | |
|---|---|
| **Screenshot** | `42-mfa-setup.png` — MFA setup section with TOTP QR code and recovery codes |
| **On Screen** | MFA Setup section in Settings. Two options: TOTP (authenticator app) and WebAuthn (security key). TOTP selected: QR code displayed, manual entry key, 6-digit verification input. After verification: 8 recovery codes displayed with "Copy" and "Download" buttons. |
| **Narration** | "Multi-factor authentication supports two methods: TOTP with any authenticator app — Google Authenticator, Authy, 1Password — and WebAuthn for hardware security keys like YubiKey. When setting up TOTP, scan the QR code, enter the 6-digit code to verify, and you receive 8 one-time recovery codes. These recovery codes are bcrypt-hashed and stored securely. TOTP secrets are encrypted with AES-256-GCM at rest. Organisation owners can enforce MFA for all users." |
| **Action** | Navigate to the Agent/Organisations section. |

---

#### Scene 43 — Agent Client Management

| | |
|---|---|
| **Screenshot** | `43-agent-clients.png` — Agent client access list with 3 clients |
| **On Screen** | Agent Client Management page (or section). Three client cards: Northside Plumbing Services (FULL access, expires Aug 2026), Coastal Café & Catering (READ_ONLY, no expiry), Summit Engineering Group (LIMITED, EXPIRED, was June 2025). Each showing: client name, ABN, access level badge, granted date, expiry, notes. Actions: "Edit", "Revoke". "Grant New Access" button at top. |
| **Narration** | "For tax agents managing multiple clients, the Agent Client Management page shows all client organisations with their access levels. Three levels are supported: Full access for complete BAS preparation and lodgement, Read-Only for audit reviews, and Limited for restricted operations. Access can be time-limited — notice Summit Engineering's access has expired. You can grant, modify, or revoke access at any time, with every change recorded in the audit trail." |
| **Action** | Show the organisation switcher. |

---

#### Scene 44 — Organisation Switching

| | |
|---|---|
| **Screenshot** | `44-org-switching.png` — Organisation switcher showing 4 organisations |
| **On Screen** | Organisation switcher dropdown or modal. Four organisations listed: Greenfield Consulting Pty Ltd (Home, AGENT badge), Northside Plumbing Services (FULL access), Coastal Café & Catering (READ_ONLY), Summit Engineering Group (LIMITED, expired warning). ABNs and ACNs shown. |
| **Narration** | "Tax agents can switch between organisations using the org switcher. The home organisation — Greenfield Consulting — is marked as the Agent. Client organisations show their access level. Read-Only access restricts the user to viewing data without making changes. Switching generates a scoped JWT token for the target organisation, maintaining full tenant isolation — the agent sees only that client's data, enforced by both application middleware and PostgreSQL row-level security." |
| **Action** | Select Northside Plumbing, observe the dashboard updates. Switch back to Greenfield. |

---

#### Scene 45 — Regulator Access

| | |
|---|---|
| **Screenshot** | `45-regulator.png` — Regulator token management |
| **On Screen** | Regulator-related page. Token list with expiry dates and usage tracking. |
| **Narration** | "ClearCompliance supports secure regulator access. Administrators issue time-limited, SHA-256 hashed tokens that grant read-only access to evidence packs and audit logs. Tokens expire automatically, usage is tracked, and they can be revoked at any time. This gives the ATO or auditors controlled access without exposing operational data." |
| **Action** | Navigate to Help via sidebar. |

---

### Act 13: Help & Closing

---

#### Scene 46 — Help Page

| | |
|---|---|
| **Screenshot** | `46-help-page.png` — Help page with feature documentation grid |
| **On Screen** | "Help" page. Grid of feature cards with icons: Dashboard, Periods, Ledger, BAS, Evidence, Obligations, Alerts, Incidents, Integrations, AI Insights, ClearLearn, Audit Log, Regulator, Settings, Auto-Ingest, MFA, and more. |
| **Narration** | "The Help page provides comprehensive in-app documentation for every feature. Each card links to detailed guidance. Context-sensitive help is available on every page via the question mark icon, which opens a slide-out panel with page-specific information." |
| **Action** | Click the question mark icon to show the help panel. |

---

#### Scene 47 — Help Panel (Slide-out)

| | |
|---|---|
| **Screenshot** | `47-help-panel.png` — Slide-out help panel |
| **On Screen** | Help panel slid out from the right. Context-specific help: purpose, key concepts, definitions, related features. |
| **Narration** | "The contextual help panel appears on every page, providing targeted guidance for exactly what you're looking at — definitions, step-by-step instructions, and links to related features." |
| **Action** | Close the help panel. Return to Dashboard. |

---

#### Scene 48 — Final Dashboard Shot (Closing)

| | |
|---|---|
| **Screenshot** | `48-closing-dashboard.png` — Clean dashboard overview |
| **On Screen** | Dashboard page, scrolled to top. All four stat cards and "What Needs Doing" section. |
| **Narration** | "That's ClearCompliance version 1.19 — a complete, production-grade compliance platform for Australian businesses. From automated data ingestion and ATO-published tax calculations, through BAS preparation with 14 manual override fields and cryptographically signed evidence packs, to multi-factor authentication with TOTP and WebAuthn, AI-powered anomaly detection, multi-organisation agent access with row-level security, and built-in education. Every action is audited in a hash-chained immutable log. Every record is protected by optimistic concurrency control. Every organisation is fully isolated at the application and database layers. Tax obligations — clearly handled." |

---

## Post-Production

### Editing Checklist

1. **Trim dead air** — Remove pauses longer than 3 seconds
2. **Add transitions** — Use simple crossfade (0.5s) between scenes
3. **Add lower-third titles** — Show the page name and route at each scene change
4. **Add intro card** — ClearCompliance logo, tagline, version number (1.19.2)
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
3. Scene 11 — Dashboard charts (8s)
4. Scene 17 — Ledger entries (8s)
5. Scene 23 — BAS detail lodged (10s)
6. Scene 25 — Evidence packs (10s)
7. Scene 32 — Ingest sweep history (8s)
8. Scene 36 — AI anomaly detection (10s)
9. Scene 42 — MFA setup (8s)
10. Scene 43 — Agent client management (8s)
11. Scene 44 — Organisation switching (8s)
12. Scene 48 — Closing dashboard (10s)

Total: ~103 seconds, leaving room for intro/outro cards.
