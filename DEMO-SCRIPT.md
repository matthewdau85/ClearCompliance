# ClearCompliance — Demo Recording Script

## Recording Setup

### Tools Required

| Tool | Purpose | Recommended |
|------|---------|-------------|
| Screen recorder | Capture video + audio | OBS Studio (free) or Loom |
| Screenshot tool | Capture stills per scene | ShareX (Windows), Snipping Tool, or OBS screenshot hotkey |
| Microphone | Voiceover narration | Any USB condenser mic |
| Browser | Run the webapp | Chrome (for consistent rendering) |

### Recording Settings

| Setting | Value |
|---------|-------|
| Resolution | 1920x1080 (Full HD) |
| Frame rate | 30 fps |
| Format | MP4 (H.264) |
| Audio | 48 kHz, mono or stereo |
| Browser zoom | 100% (default) |
| Browser DevTools | Closed |
| Browser bookmarks bar | Hidden (`Ctrl+Shift+B`) |
| Browser tabs | Single tab only |
| OS notifications | Disabled (Focus Assist / Do Not Disturb) |
| Desktop | Clean wallpaper, no icons visible |

### Screenshot Convention

For each scene below, take a screenshot when the screen matches the description. Name files:

```
XX-scene-name.png
```

Examples: `01-login-page.png`, `07-dashboard-overview.png`, `15-bas-detail.png`

Use **ShareX** or **Snipping Tool** (`Win+Shift+S`) to capture the browser window only (not the taskbar). Alternatively, configure OBS with a screenshot hotkey (`F12`).

### Pre-Recording Checklist

1. Start the app in demo mode:
   - **Desktop app**: Launch `APGMS.exe` (demo mode is default)
   - **Local dev**: Run `./scripts/demo-up.sh` or set `VITE_DEMO_MODE=true`
2. Load the **full-compliance** dataset:
   - Navigate to Settings > Demo Data Management
   - Click "Load Dataset" next to "Full Compliance"
   - Wait for confirmation
3. Set browser to **light mode** (Settings > Theme > Light)
4. Collapse the sidebar so it shows icons only (click the collapse arrow at bottom)
5. Expand the sidebar back to full width
6. Clear any localStorage tour/guide state so the DemoGuide banner appears fresh
7. Resize browser window to exactly 1920x1080 (or use OBS window capture)

### Recording Workflow

For each scene:
1. **Read the narration** aloud (or record silently and add voiceover later)
2. **Perform the action** described in the "On Screen" column
3. **Pause 2 seconds** on each key screen for the viewer to absorb
4. **Take a screenshot** at the moment described in the "Screenshot" column

Estimated total recording time: **12-15 minutes** (final edit: 8-10 minutes).

---

## Demo Script

### Act 1: First Impressions (Login, Signup, Wizard)

---

#### Scene 01 — Login Page

| | |
|---|---|
| **Screenshot** | `01-login-page.png` — Full login page with logo visible |
| **On Screen** | Browser showing `/login`. ClearCompliance logo (large), tagline "Tax obligations. Clearly handled.", email and password fields, "Sign In" button. |
| **Narration** | "This is ClearCompliance — an automated PAYGW and GST management system built for Australian businesses. The platform handles tax withholding, BAS preparation, evidence packs, and compliance monitoring, all in one place. Let's start by creating an account." |
| **Action** | Click "Create one" link at the bottom to navigate to Signup. |

---

#### Scene 02 — Signup Page

| | |
|---|---|
| **Screenshot** | `02-signup-page.png` — Signup form with all fields visible |
| **On Screen** | `/signup` page. Organisation Name, Email, Password, Confirm Password fields. |
| **Narration** | "Signing up creates both your user account and your organisation in one step. Each organisation is fully isolated — multi-tenant from day one, with its own data, users, and compliance history." |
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
| **On Screen** | "Automated Ingestion" heading with RefreshCw icon. Toggle button showing "Enabled". Frequency dropdown set to "Monthly". Three checkboxes: PAYGW (checked), GST (checked), SUPER (unchecked). Note text: "Leave all unchecked to sweep all tax types." |
| **Narration** | "Step three configures automated data ingestion. When enabled, ClearCompliance automatically syncs data from your connected integrations on a schedule — weekly, fortnightly, or monthly. It then calculates tax obligations from the ingested transactions and allocates funds to your designated tax holding accounts. You can choose which tax types to sweep, or leave all unchecked to sweep everything." |
| **Action** | Toggle to "Enabled", select "Monthly" frequency, check PAYGW and GST. Click "Continue". |

---

#### Scene 06 — Wizard Step 4: PayTo Setup

| | |
|---|---|
| **Screenshot** | `06-wizard-payto.png` — PayTo toggle enabled, BSB and account fields |
| **On Screen** | "PayTo Automatic Payments" heading. Toggle "Enabled". Provider dropdown, BSB field ("063021"), Account Number field ("12345678"). |
| **Narration** | "Step four sets up PayTo — Australia's New Payments Platform for real-time direct debits. When enabled, BAS payment amounts are automatically transferred from your trust account to the ATO via PayTo mandates. You enter your trust account BSB and account number here." |
| **Action** | Toggle to "Enabled", enter BSB and account number. Click "Continue". |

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
| **On Screen** | "You're All Set!" heading. Summary showing: Organisation name, PayTo Payments (enabled badge), ClearLearn (enabled badge), Auto-Ingest (enabled, Monthly badge), Tax Types (PAYGW, GST badges). "Go to Dashboard" button. |
| **Narration** | "The final step summarises everything you've configured. You can see your organisation name, which modules are enabled, your ingestion frequency, and selected tax types. Click 'Go to Dashboard' to enter the main application." |
| **Action** | Click "Go to Dashboard". |

---

### Act 2: The Dashboard (Central Hub)

---

#### Scene 09 — Dashboard Overview (Top)

| | |
|---|---|
| **Screenshot** | `09-dashboard-top.png` — Stats cards and "What Needs Doing" card |
| **On Screen** | Dashboard page. Four stat cards across the top: "Open Periods" (2), "Locked Periods" (3), "Tax Holdings" ($XX,XXX.XX), "Alerts" (count with badge). Below: "What Needs Doing" card with overdue obligations (red, pulsing), unacknowledged alerts, and open periods needing lock. |
| **Narration** | "The dashboard is your central compliance hub. At the top, four cards show your current status at a glance: open and locked periods, total tax holdings across designated accounts, and outstanding alerts. Below that, the 'What Needs Doing' card highlights everything requiring your attention — overdue obligations appear in red with a pulsing indicator, unacknowledged compliance alerts are listed with review buttons, and open periods past their end date prompt you to lock them." |
| **Action** | Hover over each stat card briefly. Do not click. Scroll down slowly. |

---

#### Scene 10 — Dashboard AI & Ingestion Cards

| | |
|---|---|
| **Screenshot** | `10-dashboard-ai-ingest.png` — AI Insights card and Automated Ingestion card |
| **On Screen** | "AI Insights" card (indigo border, Sparkles icon) showing anomalies detected count and BAS forecast with confidence level and trend arrows. "Automated Ingestion" card (cyan border, RefreshCw icon) showing enabled badge, frequency, last/next ingest dates, tax type badges, "Run Now" button. |
| **Narration** | "The AI Insights card shows real-time anomaly detection — our Z-score analysis flags unusual PAYGW rates or GST amounts — and a linear regression forecast for your next BAS period. The Automated Ingestion card shows when your connectors last synced, when the next sync is scheduled, and lets you trigger a manual run with the 'Run Now' button." |
| **Action** | Scroll down past these cards. |

---

#### Scene 11 — Dashboard Charts

| | |
|---|---|
| **Screenshot** | `11-dashboard-charts.png` — Period Status donut, Alert Severity bars, Obligation Status donut |
| **On Screen** | Three chart cards in a row: Period Status (donut showing Open/Locked/Archived), Alert Severity (horizontal bars for CRITICAL/ERROR/WARNING/INFO), Obligation Status (donut showing PENDING/OVERDUE/SATISFIED/WAIVED). |
| **Narration** | "Three charts visualise your compliance posture. Period status shows the lifecycle distribution of your accounting periods. Alert severity breaks down compliance alerts by criticality. Obligation status tracks your tax obligations from pending through to satisfied or waived. All charts are clickable — they navigate directly to the relevant page." |
| **Action** | Scroll down to reveal the second chart row. |

---

#### Scene 12 — Dashboard Bottom Section

| | |
|---|---|
| **Screenshot** | `12-dashboard-bottom.png` — Tax balances bar chart, BAS trend area chart, Recent Periods list, Quick Actions grid |
| **On Screen** | Tax Account Balances (bar chart with account codes), BAS Payment Trend (stacked area chart showing PAYGW blue and GST green over 8 periods). Below: Recent Periods (table with type, dates, status badges) and Quick Actions (2x3 grid of buttons: Manage Periods, View Ledger, Reconcile, Prepare BAS, Evidence Packs, AI Insights). |
| **Narration** | "Tax Account Balances shows the current balance in each designated holding account. The BAS Payment Trend tracks your PAYGW and GST payments over the last eight periods as a stacked area chart. At the bottom, Recent Periods gives quick access to your latest periods, and the Quick Actions grid provides one-click shortcuts to the most common workflows." |
| **Action** | Click "Manage Periods" in Quick Actions. |

---

### Act 3: Period Lifecycle

---

#### Scene 13 — Periods List

| | |
|---|---|
| **Screenshot** | `13-periods-list.png` — Periods table with ATO banner and status badges |
| **On Screen** | "Periods" page. Blue ATO compliance banner at top. Table showing 6 periods: Q1 FY25 (ARCHIVED, grey), Q2-Q4 FY25 (LOCKED, green), Q1-Q2 FY26 (OPEN, blue). Each row shows type, start/end dates, status badge, version number. "Create Period" button in header. |
| **Narration** | "The Periods page manages your accounting cycles. Each period progresses through a strict lifecycle: Open, Locked, then Archived. Open periods accept new ledger entries. Locking a period freezes it for compliance — this action is audited and creates an immutable snapshot. Archived periods are historical records. The ATO compliance banner reminds you that period locking creates a tamper-evident audit trail." |
| **Action** | Click on the Q1 FY26 (OPEN) period row to open the detail page. |

---

#### Scene 14 — Period Detail (Open Period)

| | |
|---|---|
| **Screenshot** | `14-period-detail-open.png` — Open period with actions card, reconciliation summary, and state machine |
| **On Screen** | Period detail for Q1 FY26 OPEN. Actions card with "Lock Period" button. Reconciliation card showing Expected, Actual, and Variance amounts with status badges (BALANCED/OVER/UNDER). Related Quick Links: "View Ledger Entries", "Generate Evidence Pack". |
| **Narration** | "Opening a period shows its full detail. The Actions card lets you lock the period when ready — it checks reconciliation status first and warns you about any variances. The reconciliation summary shows expected versus actual tax allocations broken down by tax type, with colour-coded variance indicators. You can also navigate directly to the ledger entries for this period or generate an evidence pack once it's locked." |
| **Action** | Click browser back button to return to Periods. Click on a LOCKED period (Q3 FY25). |

---

#### Scene 15 — Period Detail (Locked Period)

| | |
|---|---|
| **Screenshot** | `15-period-detail-locked.png` — Locked period with green checkmark and reopen controls |
| **On Screen** | Period detail for Q3 FY25 LOCKED. Green checkmark "Period is locked" with lock date. "Reopen Period" button with textarea for reopen reason. Reconciliation card showing all balanced. |
| **Narration** | "A locked period shows a green confirmation with the exact lock timestamp. Reopening requires a documented reason — this is logged in the immutable audit trail. You can see the reconciliation is fully balanced for this period." |
| **Action** | Navigate to the Ledger page via sidebar. |

---

### Act 4: Ledger & Accounts

---

#### Scene 16 — Ledger Page

| | |
|---|---|
| **Screenshot** | `16-ledger-overview.png` — Ledger page with period selector, summary cards, entry type charts |
| **On Screen** | "Ledger" page. Period selector buttons across the top (one highlighted). Four summary cards: Total Debits (green), Total Credits (red), Net, Entry Count. Two charts: Entries by Type (donut) and Total Debits vs Credits (bar). Filter buttons for entry types. Search input. |
| **Narration** | "The Ledger is your append-only financial record. Select a period at the top to view its entries. Summary cards show total debits and credits, with a net balance and entry count. The donut chart breaks down entries by type — payroll gross, PAYGW withheld, GST collected, and so on — while the bar chart compares total debits against credits. You can filter by entry type or search by description." |
| **Action** | Scroll down to show the entries table. |

---

#### Scene 17 — Ledger Entries Table

| | |
|---|---|
| **Screenshot** | `17-ledger-entries.png` — Entries table with type badges and colour-coded amounts |
| **On Screen** | Table with columns: Date, Type (coloured badge), Account, Description, Amount (green for debits, red for credits). Several rows showing PAYROLL_GROSS, PAYGW_WITHHELD, GST_COLLECTED, FUNDING_ALLOCATED entries. |
| **Narration** | "Each ledger entry shows its date, type badge, account, description, and amount. Debits appear in green, credits in red. The ledger is immutable — entries cannot be modified or deleted once posted. This is enforced at both the application layer and the database layer with PostgreSQL triggers." |
| **Action** | Click "Post Entry" button in the header. |

---

#### Scene 18 — Post Ledger Entry Modal

| | |
|---|---|
| **Screenshot** | `18-post-entry-modal.png` — Post entry modal with AI suggestion |
| **On Screen** | Modal: Account dropdown, Entry Type dropdown, Amount field, Description field. "AI Suggest Entry Type" button. AI Suggestion box showing: Sparkles icon, "AI Suggestion" label, confidence badge (85%), suggested type "PAYROLL_GROSS", reasoning text, "Accept Suggestion" button. |
| **Narration** | "When posting a new entry, you select the account and entry type, enter the amount, and add a description. The 'AI Suggest Entry Type' button sends the description to our AI categorisation engine, which returns a suggested entry type with a confidence score and reasoning. You can accept the suggestion with one click, or choose manually. This feature gracefully degrades to rule-based matching when no AI API key is configured." |
| **Action** | Close the modal. Click "Import CSV" button. |

---

#### Scene 19 — CSV Import

| | |
|---|---|
| **Screenshot** | `19-csv-import.png` — CSV import modal with preview table |
| **On Screen** | CSV Import modal. File picker, expected columns listed (date, entryType, description, amount, accountCode). Preview table with coloured status rows: green (posted), ready (default), red (invalid). "Post All" button with count. |
| **Narration** | "Bulk imports are supported via CSV. Upload a file with date, entry type, description, amount, and account code columns. The preview table validates each row — green rows were posted successfully, red rows have validation errors. Click 'Post All' to import everything at once." |
| **Action** | Close the modal. Navigate to Accounts via sidebar. |

---

#### Scene 20 — Accounts Page

| | |
|---|---|
| **Screenshot** | `20-accounts-page.png` — Accounts table with tax account summary cards and type badges |
| **On Screen** | "Accounts" page. Tax Account Summary grid at top: PAYGW Holding, GST Holding, Super Guarantee Holding — each with "Tax Account" badge. Filter buttons: All Types, REVENUE, EXPENSE, ASSET, LIABILITY, TAX_PAYGW, TAX_GST. Table with columns: Code (mono), Name, Type (badge), Designation. |
| **Narration** | "The Accounts page is your chart of accounts. Tax holding accounts are highlighted at the top — these are the designated accounts where tax obligations are allocated. You can filter by account type and see at a glance which accounts are designated for tax holding. Account codes follow a standard numbering convention." |
| **Action** | Navigate to Tax Calculator via sidebar. |

---

### Act 5: Tax Calculations

---

#### Scene 21 — Tax Calculator

| | |
|---|---|
| **Screenshot** | `21-tax-calculator.png` — PAYGW calculator with result showing |
| **On Screen** | "Tax Calculator" page. PAYGW Calculator section: Gross salary input field, tax scale selector, calculate button. Result showing: tax amount, effective rate. Additional sections visible: GST Calculator, Super Calculator, FBT Calculator. |
| **Narration** | "The Tax Calculator provides ATO-certified calculations for all four tax types. The PAYGW calculator implements the NAT 1004 Schedule 1 coefficient formula exactly as specified by the ATO — enter a gross salary amount, select the tax scale, and get the precise withholding amount. The GST calculator handles both inclusive and exclusive calculations at the standard 10% rate. The Super calculator applies the current Superannuation Guarantee rate with quarterly cap. And the FBT calculator supports both Type 1 and Type 2 gross-up at the 47% rate." |
| **Action** | Enter a gross salary (e.g. $75,000), click Calculate. Then navigate to BAS via sidebar. |

---

### Act 6: BAS Lifecycle

---

#### Scene 22 — BAS Page Overview

| | |
|---|---|
| **Screenshot** | `22-bas-overview.png` — BAS page with prepare card, AI forecast banner, and FTL penalty warning |
| **On Screen** | "Business Activity Statements" page. Blue info banner: "ClearCompliance doesn't submit to ATO — lodge separately." AI Forecast banner with TrendingUp icon showing estimated next period amount, confidence badge, trend arrows. FTL Penalty Warning (if drafts pending). "Prepare BAS" card with locked period selector dropdown and "Prepare BAS" button. |
| **Narration** | "The BAS page manages the full lifecycle of your Business Activity Statements. The blue banner clarifies that ClearCompliance prepares your BAS internally — you lodge it with the ATO separately through the ATO Business Portal. The AI forecast shows a linear regression estimate for your next period's total payable, with confidence level and trend indicators for PAYGW and GST. If you have draft BAS returns pending, a failure-to-lodge penalty warning appears with the current ATO penalty rates." |
| **Action** | Scroll down to the BAS History table. Click "View" on a LODGED BAS return. |

---

#### Scene 23 — BAS Return Detail (Lodged)

| | |
|---|---|
| **Screenshot** | `23-bas-detail-lodged.png` — BAS detail with lifecycle stepper, ATO lodgement status, and PAYGW/GST sections |
| **On Screen** | BAS Return Detail card. Status badge: LODGED. Lifecycle Stepper showing 4 steps with progress: Prepare (check), Record Internally (check), Lodge with ATO (check), Payment Tracked. Green ATO Lodgment Status alert: "Lodged with ATO", ATO reference number in mono bold. PAYGW section (W1-W4 values). GST on Sales section (G1, 1A values). |
| **Narration** | "A lodged BAS return shows the complete ATO form with all field mappings. The lifecycle stepper tracks progress from preparation through to payment. The green alert confirms ATO lodgement with the reference number. Below, every BAS field is displayed: W1 through W5 for PAYGW withholding, G1 through G20 for GST on sales and purchases, with derived calculations shown in italics. This mirrors exactly what you submit to the ATO." |
| **Action** | Scroll down to show more BAS fields. |

---

#### Scene 24 — BAS Fields and Label 9

| | |
|---|---|
| **Screenshot** | `24-bas-label9.png` — GST Payable box, Label 9 Total Payable (large bold amount), and BAS trend chart |
| **On Screen** | GST Payable highlighted box showing "1A minus 1B" formula and amount. Label 9 — Total Payable in large bold text with 2xl font. Formula explanation. Payment due date. BAS Trend area chart below showing PAYGW (blue) and GST (green) stacked over 8 periods. |
| **Narration** | "The GST Payable box shows the net GST calculation — 1A minus 1B. Label 9 is the total amount payable to the ATO, displayed prominently. The BAS Trend chart at the bottom tracks your PAYGW and GST payments over the last eight periods, making it easy to spot trends or anomalies. The payment due date for the period is also shown." |
| **Action** | Scroll down to the BAS History table. |

---

#### Scene 25 — BAS History Table

| | |
|---|---|
| **Screenshot** | `25-bas-history.png` — BAS History table with status badges and ATO status column |
| **On Screen** | Table with columns: Period, Type, Status (badge), ATO Status (badge), PAYGW amount, GST amount, Total, Actions. Rows showing DRAFT, LODGED, and PAID statuses. ATO Status column: "ATO Lodged" (green) or "Awaiting ATO" (amber). |
| **Narration** | "The BAS History table gives you a complete record of every BAS return. Status badges track the internal lifecycle — Draft, Lodged, Paid — while the ATO Status column separately tracks whether you've confirmed lodgement with the ATO. This dual-tracking ensures nothing falls through the cracks." |
| **Action** | Navigate to Evidence via sidebar. |

---

### Act 7: Evidence & Compliance

---

#### Scene 26 — Evidence Packs

| | |
|---|---|
| **Screenshot** | `26-evidence-packs.png` — Evidence page with generated pack, verification badges, and download controls |
| **On Screen** | "Evidence Packs" page. Period selector with a locked period selected. Generated pack card: green checkmark "Evidence Pack Generated", generation timestamp. Manifest Summary grid: Period Type, Entry Count, Snapshot Hash (truncated), Chain Hash (truncated). Three verification badges: "Hash Chain Verified" (green), "Snapshot Verified" (green), "Ready for Download" (grey). Download format selector: ZIP / JSON. |
| **Narration** | "Evidence packs are cryptographically signed compliance packages that satisfy ATO record-keeping requirements. Select a locked period, click Generate, and the system creates a tamper-evident package containing every ledger entry, the period snapshot, the hash chain, and an audit trail. Three verification badges confirm integrity: the hash chain is verified using SHA-256 chained hashes, the snapshot matches the period's state at lock time, and the pack is signed with Ed25519 digital signatures. You can download as a ZIP archive for ATO submission or as raw JSON." |
| **Action** | Navigate to Obligations via sidebar. |

---

#### Scene 27 — Obligations Page

| | |
|---|---|
| **Screenshot** | `27-obligations.png` — Obligations page with summary stats, status chart, and table |
| **On Screen** | "Obligations" page. Four stat cards: Total Obligations, Pending, Overdue (red if > 0), Satisfied. Pie chart showing obligation status distribution. Filter buttons. Table with columns: Type, Amount, Due Date, Status (badge), Actions. Status badges in different colours: PENDING (blue), OVERDUE (red with warning), SATISFIED (green), WAIVED (grey). |
| **Narration** | "The Obligations page tracks every tax obligation against ATO lodgement deadlines. Summary cards show counts at a glance, with overdue obligations highlighted in red. The status chart visualises the distribution. Each obligation shows its type, amount, due date, and current status. You can satisfy obligations when payment is confirmed, or waive them with a documented reason — both actions are recorded in the audit trail." |
| **Action** | Navigate to Alerts via sidebar. |

---

#### Scene 28 — Alerts Page

| | |
|---|---|
| **Screenshot** | `28-alerts.png` — Alerts page with severity chart and compliance alert cards |
| **On Screen** | "Alerts" page. Unacknowledged count card. Severity bar chart (CRITICAL red, ERROR pink, WARNING orange, INFO blue). Alert cards showing: severity badge, title, description, evidence table (key/value), "Acknowledge" button. Example alerts: "PAYGW rate variance", "Missing evidence pack", "Reconciliation mismatch". |
| **Narration** | "Compliance alerts are generated by rule-based monitoring across your data. Each alert has a severity level — Critical, Error, Warning, or Info — and includes the evidence that triggered it, shown as a key-value table. Acknowledging an alert requires a reason, which is permanently recorded. This creates a defensible compliance record showing you identified, reviewed, and responded to every issue." |
| **Action** | Navigate to Incidents via sidebar. |

---

#### Scene 29 — Incidents Page

| | |
|---|---|
| **Screenshot** | `29-incidents.png` — Incidents table with security events |
| **On Screen** | "Incidents" page. Table showing security events: hash chain verification failures, rate limit exceeded, unauthorised access attempts. Severity levels and timestamps. |
| **Narration** | "The Incidents page tracks security events — hash chain verification failures, rate limiting triggers, unauthorised access attempts, and other system integrity events. This provides a complete security audit trail alongside your compliance records." |
| **Action** | Navigate to Reconciliation via sidebar. |

---

### Act 8: Reconciliation & Allocations

---

#### Scene 30 — Reconciliation Page

| | |
|---|---|
| **Screenshot** | `30-reconciliation.png` — Reconciliation summary with variance table and status badges |
| **On Screen** | "Reconciliation" page. Period selector. Summary: Expected total, Actual allocated, Variance (coloured). Variance Detail Table: Tax Type, Expected, Actual, Variance, Status (BALANCED/OVER/UNDER badges). |
| **Narration** | "Reconciliation compares expected tax obligations against actual allocations for each period. The variance table breaks this down by tax type — PAYGW, GST, and Super — with colour-coded status badges. A period should be fully balanced before locking. If variances exist, the system recommends corrective allocations." |
| **Action** | Navigate to Allocations via sidebar. |

---

#### Scene 31 — Allocations Page

| | |
|---|---|
| **Screenshot** | `31-allocations.png` — Allocation summary cards and allocations table |
| **On Screen** | "Allocations" page. Summary cards: Total Allocated, PAYGW Allocated, GST Allocated, Super Allocated (all currency amounts). Allocations table with columns: Period, Tax Type, Account, Amount, Status. |
| **Narration** | "The Allocations page shows how funds have been distributed across your tax holding accounts. Summary cards show totals by tax type. Each allocation record traces back to a specific period and account. The automated ingestion system creates these allocations automatically when it sweeps — or you can create manual allocations from here." |
| **Action** | Navigate to Integrations via sidebar. |

---

### Act 9: Integrations & Payments

---

#### Scene 32 — Integrations Page

| | |
|---|---|
| **Screenshot** | `32-integrations.png` — Connected integrations with sync status, available connectors by category |
| **On Screen** | "Integrations" page. Connected Integrations section: Xero (ACTIVE, last synced timestamp, "Sync Now" button), ANZ Bank via Basiq (ACTIVE). Available Connectors grouped by category: Bank Feeds, Accounting Software, Payroll Systems, ATO Services, Payment Gateways. Each with auth method badge and "Connect" button. |
| **Narration** | "The Integrations page manages all your external connections. Connected integrations show their current status and last sync time — you can trigger a manual sync at any time. Below, available connectors are grouped by category. We support OAuth-based connections for Xero, MYOB, QuickBooks, Employment Hero, and Square, plus API key-based connections for KeyPay, Reckon, and Basiq bank feeds. All credentials are encrypted with AES-256-GCM and stored securely." |
| **Action** | Navigate to PayTo via sidebar. |

---

#### Scene 33 — PayTo Agreements

| | |
|---|---|
| **Screenshot** | `33-payto.png` — PayTo agreements list, payments history, trust account config |
| **On Screen** | "PayTo Agreements" page. Introduction to PayTo and NPP. Agreement cards showing: Agreement ID, status badge (ACTIVE), financial institution, account details. Payments History table: Date, Status (SETTLED green), Amount, Reference. Trust Account Setup: BSB, Account Number, Account Name fields. |
| **Narration** | "PayTo integrates with Australia's New Payments Platform for automatic BAS payments. You create PayTo mandates that authorise direct debits from your trust account when BAS amounts are due. The payments history shows every transaction — settled, pending, or failed — with full audit trail. Trust account details are configured here and linked to your PayTo agreements." |
| **Action** | Navigate to Trust Accounts via sidebar. |

---

#### Scene 34 — Trust Accounts

| | |
|---|---|
| **Screenshot** | `34-trust-accounts.png` — Trust account balance card, funding actions, transaction history |
| **On Screen** | "Trust Accounts" page. Account summary card: BSB, Account Number, Name, Current Balance (large, bold). Funding action buttons: "Add Funds", "Sweep Funds". Transaction History table: Date, Type (Funding/Sweep/Payment), Amount, Status. |
| **Narration** | "The Trust Accounts page shows your designated trust account balance and transaction history. Funds flow in through manual deposits or automated sweeps, and flow out through PayTo payments to the ATO. Every movement is recorded and traceable back to the originating BAS return or allocation." |
| **Action** | Navigate to AI Insights via sidebar. |

---

### Act 10: AI Features

---

#### Scene 35 — AI Insights: Chatbot Tab

| | |
|---|---|
| **Screenshot** | `35-ai-chatbot.png` — AI chatbot conversation with compliance Q&A |
| **On Screen** | "AI Insights" page (gradient header with Sparkles icon). Blue advisory banner: "Advisory only — does not constitute tax/financial/legal advice." Four tabs: Chatbot (active), Anomaly Detection, BAS Forecast, Search. Chat conversation showing user question about PAYGW and AI response with context-aware compliance guidance. Input field: "Ask about your compliance..." |
| **Narration** | "AI Insights provides four intelligent features. The Chatbot is a context-aware compliance assistant — it gathers information about your organisation's data before responding, so answers are specific to your situation. It can answer questions about PAYGW calculations, GST obligations, BAS deadlines, and compliance requirements. The advisory banner makes clear this is guidance, not tax advice. All AI features gracefully degrade to rule-based fallbacks when no API key is configured." |
| **Action** | Click the "Anomaly Detection" tab. |

---

#### Scene 36 — AI Insights: Anomaly Detection Tab

| | |
|---|---|
| **Screenshot** | `36-ai-anomalies.png` — Anomaly detection results with Z-scores |
| **On Screen** | Anomaly Detection tab. "Anomalies Detected" card with unacknowledged count badge. Anomaly list: PAYGW rate deviation (1.3 std devs), GST collected spike (2.4 std devs), Payroll gross increase (15% YoY). Each showing period, tax type, Z-score, reason, and "Acknowledge" button. |
| **Narration** | "Anomaly Detection uses Z-score statistical analysis to flag unusual patterns in your tax data. It compares each period's PAYGW rates and GST amounts against your historical baseline. A Z-score above 2.0 indicates a significant deviation — here we can see a GST spike at 2.4 standard deviations that warrants investigation. The payroll increase is explained by headcount growth, so you'd acknowledge it with that reason." |
| **Action** | Click the "BAS Forecast" tab. |

---

#### Scene 37 — AI Insights: BAS Forecast Tab

| | |
|---|---|
| **Screenshot** | `37-ai-forecast.png` — BAS forecast with confidence level and trend chart |
| **On Screen** | BAS Forecast tab. Forecast card: Next period estimated amount (large, bold), confidence badge, trend indicators (PAYGW arrow, GST arrow). Historical trend chart. |
| **Narration** | "The BAS Forecast uses linear regression on your historical locked periods to predict the next BAS total payable. The confidence level reflects the quality of the prediction based on data volume and consistency. Trend arrows show whether PAYGW and GST are trending up or down compared to recent periods. This helps with cash flow planning and early identification of compliance issues." |
| **Action** | Click the "Search" tab. |

---

#### Scene 38 — AI Insights: NL Search Tab

| | |
|---|---|
| **Screenshot** | `38-ai-search.png` — Natural language search with results |
| **On Screen** | Search tab. Search input: "Search compliance records..." Results list showing matched ledger entries with relevance scores and description snippets. |
| **Narration** | "Natural language search lets you query your compliance records in plain English. Ask something like 'show me all payroll entries over ten thousand dollars' and the system uses AI to interpret your query and return matching records with relevance scores. When the AI API isn't available, it falls back to keyword-based search." |
| **Action** | Navigate to Learn via sidebar. |

---

### Act 11: Education & Audit

---

#### Scene 39 — ClearLearn Page

| | |
|---|---|
| **Screenshot** | `39-clearlearn.png` — ClearLearn course cards with progress bars |
| **On Screen** | "ClearLearn" page. Five course cards: PAYGW Fundamentals (progress bar 66%, 2/3 lessons), GST Compliance (progress bar 100%, completed badge), Super Guarantee, Evidence Packs (progress bar 50%), FBT Overview. Each card shows: course name, description, duration, lesson count, progress bar, "Start" or "Continue" button. |
| **Narration** | "ClearLearn is the built-in compliance education module. Five courses cover the key areas of Australian tax compliance. Each course has interactive lessons with quizzes — the progress bar tracks completion. When a course is fully completed with passing scores, you earn a downloadable certificate. This helps demonstrate to the ATO that your team maintains ongoing compliance knowledge." |
| **Action** | Navigate to Audit via sidebar. |

---

#### Scene 40 — Audit Log

| | |
|---|---|
| **Screenshot** | `40-audit-log.png` — Audit log with filter controls and events table |
| **On Screen** | "Audit Log" page. Filter controls: date range picker, Entity Type dropdown, Action dropdown, search by entity ID. Events table: Timestamp, Action (CREATE/UPDATE/ACCESS), Entity Type, Entity ID, User, Details. Multiple rows showing actions across different users and entity types. |
| **Narration** | "The Audit Log provides a complete, immutable record of every action in the system. Each event is hash-chained — the hash of each entry includes the previous entry's hash, creating a tamper-evident chain that can be cryptographically verified. You can filter by date range, entity type, action, or search by entity ID. This log is enforced at both the Prisma middleware layer and with PostgreSQL database triggers — entries cannot be modified or deleted, even by administrators." |
| **Action** | Navigate to Settings via sidebar. |

---

### Act 12: Settings & Help

---

#### Scene 41 — Settings Page

| | |
|---|---|
| **Screenshot** | `41-settings.png` — Settings page with org info, tax specs, feature toggles, theme selector |
| **On Screen** | "Settings" page. Organisation Settings: name, ID. User Profile: email, role badge (OWNER). Tax Specifications: plugin list with active/inactive badges and rates (GST 10%, Super 12%, FBT 47%). Feature Modules: ClearLearn toggle, AI Features toggle. Theme: Light/Dark/System radio buttons. Demo Data Management: dataset list with "Load Dataset" buttons, "Reset Demo Data" button (red). |
| **Narration** | "Settings gives you control over your organisation's configuration. The Tax Specifications section shows active tax plugins with their current rates — GST at 10%, Superannuation Guarantee at 12%, FBT at 47%. Feature modules can be toggled independently. The theme switcher supports light, dark, and system-preference modes. In demo mode, you can load different demo datasets to explore various scenarios — from a minimal starter setup to a full compliance demonstration with all features populated." |
| **Action** | Navigate to Help via sidebar. |

---

#### Scene 42 — Help Page

| | |
|---|---|
| **Screenshot** | `42-help-page.png` — Help page with feature documentation grid |
| **On Screen** | "Help" page. Grid of feature cards with icons: Dashboard, Periods, Ledger, BAS, Evidence, Obligations, Alerts, Incidents, Integrations, AI Insights, ClearLearn, Audit Log, Regulator, Settings, Auto-Ingest, and more. Each card clickable for detailed help content. |
| **Narration** | "The Help page provides comprehensive in-app documentation for every feature. Each card links to detailed guidance including purpose, required inputs, definitions, and common mistakes. Context-sensitive help is also available on every page via the question mark icon in the header, which opens a slide-out help panel with page-specific information." |
| **Action** | Click the question mark icon in the header to show the help panel slide-out. |

---

#### Scene 43 — Help Panel (Slide-out)

| | |
|---|---|
| **Screenshot** | `43-help-panel.png` — Slide-out help panel with contextual help content |
| **On Screen** | Help panel slid out from the right side of the screen. Shows context-specific help for the current page: purpose, key concepts, definitions, common mistakes, related features. |
| **Narration** | "The contextual help panel appears on every page. It provides targeted guidance for exactly what you're looking at — definitions, step-by-step instructions, and links to related features. This means you never have to leave your workflow to find help." |
| **Action** | Close the help panel. |

---

### Act 13: Security & Architecture (Closing)

---

#### Scene 44 — Regulator Access

| | |
|---|---|
| **Screenshot** | `44-regulator.png` — Regulator portal or regulator token management |
| **On Screen** | Regulator-related page showing token management or read-only portal access. Token list with expiry dates and usage tracking. |
| **Narration** | "ClearCompliance supports secure regulator access. Administrators can issue time-limited, SHA-256 hashed tokens that grant read-only access to evidence packs and audit logs. Tokens expire automatically, usage is tracked, and they can be revoked at any time. This gives the ATO or auditors controlled access without exposing your operational data." |
| **Action** | Return to Dashboard. |

---

#### Scene 45 — Final Dashboard Shot (Closing)

| | |
|---|---|
| **Screenshot** | `45-closing-dashboard.png` — Clean dashboard overview for closing shot |
| **On Screen** | Dashboard page, scrolled to the top showing all four stat cards and the "What Needs Doing" section. |
| **Narration** | "That's ClearCompliance — a complete, production-grade compliance platform for Australian businesses. From automated data ingestion and ATO-certified tax calculations, through BAS preparation and cryptographically signed evidence packs, to AI-powered anomaly detection and built-in education. Every action is audited, every record is immutable, and every organisation is fully isolated. Tax obligations — clearly handled." |

---

## Post-Production

### Editing Checklist

1. **Trim dead air** — Remove pauses longer than 3 seconds
2. **Add transitions** — Use simple crossfade (0.5s) between scenes
3. **Add lower-third titles** — Show the page name and route at each scene change
4. **Add intro card** — ClearCompliance logo, tagline, version number (1.17.0)
5. **Add closing card** — Logo, website URL, contact email, "Built in Australia" tagline
6. **Background music** — Optional, subtle corporate/tech music at 10% volume under narration
7. **Captions** — Add closed captions matching the narration script

### Deliverables

| Asset | Format | Purpose |
|-------|--------|---------|
| Full demo video | MP4, 1080p | Website, investor presentations |
| Screenshot set (45 images) | PNG, 1920x1080 | Documentation, pitch deck, marketing |
| Narration script | This document | Voiceover reference, subtitle source |
| Short teaser (2 min) | MP4, 1080p | Social media, email campaigns |

### Short Teaser Cut List

For a 2-minute teaser, use only these scenes:

1. Scene 01 — Login (5s)
2. Scene 09 — Dashboard top (10s)
3. Scene 11 — Dashboard charts (8s)
4. Scene 17 — Ledger entries (8s)
5. Scene 23 — BAS detail lodged (12s)
6. Scene 26 — Evidence packs (10s)
7. Scene 32 — Integrations (8s)
8. Scene 36 — AI anomaly detection (10s)
9. Scene 39 — ClearLearn (8s)
10. Scene 40 — Audit log (8s)
11. Scene 45 — Closing dashboard (10s)

Total: ~97 seconds, leaving room for intro/outro cards.
