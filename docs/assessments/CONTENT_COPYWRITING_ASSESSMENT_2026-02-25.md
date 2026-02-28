# Content & UX Copywriting Assessment

**ClearCompliance APGMS v1.43.0**
**Assessment Date:** 25 February 2026
**Assessor Role:** Content & UX Copywriting Specialist
**Target User:** BAS agents (35-55, uses Xero/MYOB, not a developer, risk-averse)

---

## Executive Summary

**Overall Copy Quality Grade: B+**

ClearCompliance's UI copy is substantially better than most developer-written compliance software. The tone is generally professional and appropriate for the domain. Legal disclaimers are thorough and well-positioned. ATO-specific guidance banners are a genuine standout -- they educate users with direct links to official ATO resources, which builds trust.

However, the copy has several consistent weaknesses:

1. **Technical jargon leaks** -- terms like "tenant", "connector", "ingest sweep", "z-score analysis", "immutable snapshot", and "cryptographic" appear in user-facing contexts where simpler language would serve the audience better.
2. **Empty states are passive** -- most say what is missing ("No data", "No obligations found") rather than guiding the user toward the next step.
3. **Toggle button labels are ambiguous** -- "Enabled"/"Disabled" on feature toggles describe the current state but do not tell the user what clicking will do.
4. **Error messages mix generic and specific patterns** -- some are excellent ("Please provide a reason for waiving this obligation. This is required for audit purposes.") while others are unhelpfully vague ("Failed to update").
5. **Confirmation copy before irreversible actions** is generally strong, with the exception of some missing consequence statements.

The copy reads at approximately a Year 10 reading level (Flesch-Kincaid ~55-65), which is appropriate for professionals but could be simplified in some longer passages, particularly the ATO legal banners.

---

## 1. Tone of Voice Assessment

### Current Tone Profile

The application uses three distinct tonal registers:

| Register | Where Used | Assessment |
|----------|-----------|------------|
| **Professional/Formal** | Legal disclaimers, ATO banners, obligation warnings | Appropriate and well-executed |
| **Functional/Neutral** | Page headers, form labels, table headers | Correct but occasionally dry |
| **Developer/Technical** | Help panel definitions, some settings descriptions, AI insights | Needs rewriting for BAS agent audience |

### Tone Strengths

- The tagline "Tax obligations. Clearly handled." is excellent -- professional, reassuring, and memorable.
- ATO penalty warnings use concrete dollar amounts and percentages, which is exactly what a BAS agent needs.
- The BAS page correctly clarifies that the system "records" BAS internally but does not "lodge" with the ATO. This distinction matters enormously for compliance professionals.
- Overdue obligation warnings include GIC rate, daily compounding explanation, and direct ATO links. Outstanding.

### Tone Weaknesses

- The AI Insights section uses language like "Z-score analysis found unusual patterns" -- a BAS agent does not know what a z-score is and should not need to.
- Help panel definitions use developer vocabulary: "Cryptographic record", "immutable cryptographic snapshot", "hash-linked sequence".
- The settings page exposes "Organisation ID", "Tenant", "User ID", and "API Endpoint" -- internal system identifiers that serve no purpose for the target user.

### Recommended Tone of Voice Guidelines

**ClearCompliance speaks like a trusted senior accountant who happens to be good with technology.** We are direct, specific, and never vague. We explain consequences in dollar terms, not abstract warnings. We use Australian English, ATO terminology where appropriate, and avoid software jargon -- our users deal with BAS, not databases.

---

## 2. Jargon Inventory

Every term below appears in user-facing UI and would likely confuse or concern a typical BAS agent:

| Term | Location | Risk Level | Suggested Replacement |
|------|----------|------------|----------------------|
| **Tenant** | Settings page ("Tenant" field label) | Critical | "Practice" or remove entirely |
| **Organisation ID** | Settings page (displayed as raw UUID) | Major | Remove from default view or label as "Account reference" |
| **User ID** | Settings page (displayed as raw UUID) | Major | Remove from default view |
| **API Endpoint** | Settings page (full URL displayed) | Critical | Remove entirely -- no BAS agent needs this |
| **Connector** | Integrations page ("Available Connectors") | Major | "Available Integrations" or "Software Connections" |
| **Connector ID** | Integration detail panel | Major | Remove from default view |
| **Tenant ID** | Integration detail panel | Major | "External Organisation ID" at minimum, or remove |
| **Sync Count** | Integration detail panel | Minor | "Times synchronised" or remove |
| **Auto-Ingest** | Settings, Wizard, Dashboard | Major | "Automatic data import" or "Auto-import" |
| **Ingest Sweep** | Dashboard "Automated Ingestion" section | Critical | "Automatic import and tax allocation" |
| **Sweep** / **Tax Sweep** | Multiple locations | Major | "Tax allocation" or "automatic tax set-aside" |
| **Z-score analysis** | Dashboard AI Insights | Critical | "Statistical analysis" or simply "Our analysis" |
| **Immutable snapshot** | Help panel, period locking | Major | "Permanent record" or "sealed record" |
| **Cryptographic** | Help panel, evidence packs | Major | "Tamper-proof" or "verified" |
| **Hash** / **Root Hash** | Evidence packs, IrreversibleActionModal | Major | "Verification code" or "integrity check" |
| **SHA-256 checksums** | Help panel | Critical | "Verification codes" |
| **Delta preview** | IrreversibleActionModal | Major | "Summary of changes" |
| **OAuth** | Help panel | Major | "Secure sign-in" |
| **DSP registration** | BAS page (SBR description) | Minor | "Digital service provider registration" (already niche) |
| **XBRL-based API** | BAS page (SBR description) | Critical | Remove -- meaningless to audience |
| **Prototype Mode** | Settings page | Major | "Demo Mode" or "Sample Data Mode" |
| **Period ID** | New Obligation dialog | Critical | Replace with period selector dropdown |
| **Version** (on obligation) | Obligation detail | Minor | Remove from user view (internal optimistic locking field) |
| **Push** (capability badge) | Integrations page | Major | "Write-back" or "Export to [software name]" |
| **Real-time** (capability badge) | Integrations page | Minor | Acceptable but could be "Live updates" |
| **Snapshot Hash Preview** | IrreversibleActionModal scope | Critical | Remove or replace with "Record verification" |
| **Audit Event ID** | Post-action confirmation | Minor | "Audit reference" |

---

## 3. Top 20 Copy Rewrites (Ranked by Impact)

### 1. Error Boundary -- Generic Error Message
**Priority:** Critical
**File:** `/apps/webapp/src/components/shared/ErrorBoundary.tsx`

- **Current:** `"Something went wrong"` (title) / `"An unexpected error occurred. Please try again or contact support if the problem persists."` (body)
- **Problem:** Generic, tells the user nothing about what failed or what they can do. "Contact support" with no contact details is unhelpful.
- **Recommended:**
  - Title: `"This page couldn't load"`
  - Body: `"There was a problem displaying this page. Your data is safe -- nothing has been changed. Try refreshing, or if this keeps happening, contact support at support@clearcompliance.com.au."`

### 2. Settings Page -- Exposed Technical Identifiers
**Priority:** Critical
**File:** `/apps/webapp/src/pages/settings/SettingsPage.tsx`

- **Current:** Displays "Organisation ID" (UUID), "Tenant" (name), "User ID" (UUID), and "API Endpoint" (URL) in the main settings view.
- **Problem:** These are internal system identifiers. A BAS agent seeing a UUID like `a3f7c891-2b4e-4d8f-...` will think something is broken. "API Endpoint" is developer-only information.
- **Recommended:** Remove "Organisation ID", "User ID", and "API Endpoint" from the default view. If needed for support troubleshooting, place them behind a "Technical Details" disclosure toggle. Rename "Tenant" to "Practice" or remove it.

### 3. Obligation Creation -- "Period ID" Text Input
**Priority:** Critical
**File:** `/apps/webapp/src/pages/obligations/ObligationsPage.tsx`

- **Current:** `"Period ID"` with a text input and placeholder `"Enter period ID"`
- **Problem:** No BAS agent knows what a "Period ID" is, let alone can type one in. This should be a dropdown selector showing human-readable period labels.
- **Recommended:** Replace with a dropdown: `"Period"` label, options showing `"Q3 2025-26 (1 Jan -- 31 Mar 2026)"` format. If no periods exist, show: `"No periods available. Create a period first to add obligations."`

### 4. AI Insights -- "Z-score analysis" Language
**Priority:** Critical
**File:** `/apps/webapp/src/pages/dashboard/Dashboard.tsx`

- **Current:** `"Z-score analysis found {N} unusual pattern(s) in your tax data."`
- **Problem:** "Z-score" is statistical jargon. A BAS agent will either ignore this or worry about it.
- **Recommended:** `"We found {N} amount(s) that look unusual compared to your recent history. Review these to check for errors or changes in your business."`

### 5. Toggle Buttons -- "Enabled" / "Disabled" Labels
**Priority:** Major
**File:** Multiple (SettingsPage, StartupWizard)

- **Current:** Buttons labelled `"Enabled"` or `"Disabled"` for features like ClearLearn, PayTo, Auto-Ingest, Simplified Navigation.
- **Problem:** These describe the current state, not the action. Users do not know whether clicking "Enabled" will enable or disable the feature. This is a well-documented UX antipattern.
- **Recommended:** Use a proper toggle switch component, or change button labels to action verbs: `"Turn On"` / `"Turn Off"`. Alternatively, use `"On"` / `"Off"` with a clear visual state indicator (filled = on, outline = off).

### 6. Dashboard Empty State -- "No periods yet"
**Priority:** Major
**File:** `/apps/webapp/src/pages/dashboard/Dashboard.tsx`

- **Current:** `"No periods yet"` (Period Status chart), `"No obligations"` (Obligation Status chart), `"No tax accounts"` (Tax Account Balances chart), `"No BAS history yet"` (BAS Payment Trend chart)
- **Problem:** These are dead-end messages. The user does not know how to create periods, obligations, or tax accounts.
- **Recommended:**
  - Periods: `"No periods created yet. Go to the BAS Workflow to set up your first reporting period."`
  - Obligations: `"No obligations tracked yet. Obligations are created when you prepare a BAS return."`
  - Tax accounts: `"No tax accounts set up yet. Connect your accounting software to get started."`
  - BAS: `"No BAS returns prepared yet. Prepare your first BAS from a locked period."`

### 7. BAS Page -- "SBR" and "XBRL-based API" Description
**Priority:** Major
**File:** `/apps/webapp/src/pages/bas/BasPage.tsx`

- **Current:** `"ATO's official XBRL-based API for direct BAS lodgment. Requires DSP registration and SBR2 certification."`
- **Problem:** "XBRL-based API", "DSP registration", and "SBR2 certification" are unintelligible to the target user. This is developer documentation leaking into the UI.
- **Recommended:** `"Direct electronic lodgment with the ATO. This option is coming soon and will allow you to lodge BAS directly from ClearCompliance without visiting the ATO portal."`

### 8. Help Panel -- Developer-Oriented Definitions
**Priority:** Major
**File:** `/apps/webapp/src/components/shared/HelpPanel.tsx`

- **Current definitions include:**
  - `"Periods that have been finalized with an immutable snapshot."`
  - `"Cryptographic record of all period data at the time of locking."`
  - `"Hash-linked sequence of audit events proving data integrity."`
  - `"Bundle of files containing period data with cryptographic verification."`
  - `"Index file listing all pack contents with SHA-256 checksums."`
- **Problem:** These definitions would work in a security whitepaper but are meaningless to a BAS agent trying to understand what a "Locked Period" is.
- **Recommended rewrites:**
  - Locked Periods: `"Periods that have been finalised and sealed. No further changes can be made, and a permanent record is created for audit purposes."`
  - Snapshot: `"A permanent, tamper-proof record of everything in the period at the moment it was locked."`
  - Audit Chain: `"A linked series of records that proves no data has been altered after the fact."`
  - Evidence Pack: `"A downloadable bundle of your compliance records for a period, ready for audit."`
  - Manifest: `"A summary file that lists everything in the evidence pack with verification codes to prove nothing has been altered."`

### 9. Integrations Page -- "Connectors" Terminology
**Priority:** Major
**File:** `/apps/webapp/src/pages/integrations/IntegrationsPage.tsx`

- **Current:** Section header reads `"Available Connectors"` and description says `"Custom Connector"`.
- **Problem:** "Connector" is a developer/engineering term. BAS agents connect to Xero, MYOB, and their bank -- they do not think in terms of "connectors".
- **Recommended:** Rename to `"Available Integrations"` and `"Custom Integration"`. The page description `"Connect your accounting software, bank feeds, and ATO services."` is excellent and should remain.

### 10. Wizard Step 3 -- "Automated Ingestion" Title
**Priority:** Major
**File:** `/apps/webapp/src/pages/wizard/StartupWizard.tsx`

- **Current:** Step title `"Automated Ingestion"`, description `"Automatically fetch transactions from connected software and sweep calculated tax obligations into designated trust accounts on a schedule."`
- **Problem:** "Ingestion" is a data engineering term. "Sweep" is financial jargon that many BAS agents would not recognise in this context. "Designated trust accounts" adds unnecessary complexity.
- **Recommended:**
  - Title: `"Automatic Data Import"`
  - Description: `"Automatically pull transactions from your connected accounting software and set aside the right amounts for each tax type. This runs on a schedule you choose."`

### 11. Alerts Page -- Empty State Copy
**Priority:** Major
**File:** `/apps/webapp/src/pages/alerts/AlertsPage.tsx`

- **Current:** `"No compliance alerts"` (empty state), `"No alert data to chart"` (chart empty state)
- **Problem:** Passive statements that do not reassure the user. In compliance software, "no alerts" should feel like good news, not an empty page.
- **Recommended:**
  - List empty state: `"All clear -- no compliance issues need your attention right now."`
  - Chart empty state: `"No alert data to display. Alerts appear when the system detects potential compliance issues."`

### 12. Obligations Page -- "Waive" Button Without Context
**Priority:** Major
**File:** `/apps/webapp/src/pages/obligations/ObligationsPage.tsx`

- **Current:** `"Waive"` button appears next to `"Paid / Fulfilled"` on each obligation row.
- **Problem:** "Waive" is ambiguous -- a BAS agent may not understand that waiving means permanently dismissing the obligation. The button is too easy to click accidentally.
- **Recommended:** Rename to `"Waive Obligation"` and ensure the confirmation dialog (which is well-written) always appears before the action proceeds.

### 13. Dashboard -- "Period needs finalizing" Phrasing
**Priority:** Major
**File:** `/apps/webapp/src/pages/dashboard/Dashboard.tsx`

- **Current:** `"Period needs finalizing: {periodType}"`
- **Problem:** "Finalizing" is vague. The user needs to know what "finalizing" means in practical terms.
- **Recommended:** `"Period ready to lock: {periodType} ({startDate} -- {endDate})"` with subtext `"Review and lock this period to prepare your BAS."`

### 14. Compliance Alert -- "Required Remediation" Heading
**Priority:** Major
**File:** `/apps/webapp/src/components/shared/ComplianceAlert.tsx`

- **Current:** Section heading `"Required Remediation"`
- **Problem:** "Remediation" is a formal/technical term. BAS agents say "fix" or "action needed".
- **Recommended:** `"What you need to do"` or `"Action required"`

### 15. Re-engagement Banner -- "Here's what needs your attention"
**Priority:** Minor
**File:** `/apps/webapp/src/components/shared/ReEngagementBanner.tsx`

- **Current:** `"Welcome back! It's been {N} days since your last visit."` followed by `"Here's what needs your attention:"`
- **Problem:** The copy is good but could be warmer and more specific about potential consequences of the absence.
- **Recommended:** `"Welcome back! It's been {N} days since you last signed in."` followed by `"Here's a summary of what may need action:"` -- and for 90+ day absences, add: `"If you have upcoming BAS deadlines, check your obligations first."`

### 16. BAS Lifecycle -- "Record Internally" Step Label
**Priority:** Major
**File:** `/apps/webapp/src/pages/bas/BasPage.tsx`

- **Current:** Step 2 in the BAS lifecycle is labelled `"Record Internally"` with description `"Create ledger entries"`.
- **Problem:** "Record Internally" is unclear about what it means for the user's ATO obligations. "Create ledger entries" is a system action, not a user benefit.
- **Recommended:**
  - Label: `"Save to Ledger"`
  - Description: `"Record BAS amounts in your books"`

### 17. Wizard PayTo Step -- "NPP (New Payments Platform)" Explanation
**Priority:** Minor
**File:** `/apps/webapp/src/pages/wizard/StartupWizard.tsx`

- **Current:** `"PayTo uses the NPP (New Payments Platform) to automatically pay your BAS obligations when they're due."`
- **Problem:** While "NPP" is the correct name, many BAS agents will not know what it is. The parenthetical expansion helps but adds complexity.
- **Recommended:** `"PayTo lets you set up automatic payments for your BAS obligations straight from your bank account. Payments are processed through Australia's real-time payment system (NPP)."`

### 18. Signup Page -- Terms Checkbox Lacks Links
**Priority:** Major
**File:** `/apps/webapp/src/pages/auth/SignupPage.tsx`

- **Current:** `"I agree to the Terms of Service and Privacy Policy"` (plain text, no links)
- **Problem:** Users cannot read what they are agreeing to. This is both a usability issue and a legal concern.
- **Recommended:** `"I agree to the "` [Terms of Service](/legal) `" and "` [Privacy Policy](/legal#privacy) `"."` -- with actual hyperlinks to the legal page sections.

### 19. Disconnect Confirmation -- Missing Consequence Statement
**Priority:** Major
**File:** `/apps/webapp/src/pages/integrations/IntegrationsPage.tsx`

- **Current:** `"This will disconnect the integration. You can reconnect it later."`
- **Problem:** Does not explain what happens to existing data, scheduled syncs, or in-progress imports. For a risk-averse user, this uncertainty is a blocker.
- **Recommended:** `"Disconnecting will stop all automatic data imports from this integration. Your existing data will not be deleted. You can reconnect at any time."`

### 20. Settings -- "Prototype" / "Production" Mode Labels
**Priority:** Major
**File:** `/apps/webapp/src/pages/settings/SettingsPage.tsx`

- **Current:** `"Prototype"` and `"Production"` mode labels with `"Switch to Production"` / `"Switch to Prototype"` buttons.
- **Problem:** "Prototype" and "Production" are software development terms. A BAS agent does not think in these terms.
- **Recommended:** Use `"Demo Mode"` and `"Live Mode"` (or `"Live Data"`). Button labels: `"Switch to Live Data"` / `"Switch to Demo Mode"`. The existing description text is good: `"You are viewing mock prototype data..."` should become `"You are viewing sample demo data. Switch to live mode to see real data from your connected systems."`

---

## 4. Button Label Clarity Audit

| Current Label | Location | Issue | Recommended |
|---------------|----------|-------|-------------|
| `"Enabled"` / `"Disabled"` | Feature toggles (Settings, Wizard) | Describes state, not action | Use toggle switch, or `"Turn On"` / `"Turn Off"` |
| `"Action"` | Dashboard overdue obligation | Too vague | `"View & Pay"` |
| `"Review"` | Dashboard alerts | Acceptable but could be more specific | `"Review Alerts"` |
| `"View"` | Dashboard open periods | Too vague | `"View Period"` |
| `"Mappings"` | Integration card | Jargon | `"Account Mapping"` or `"Map Accounts"` |
| `"Docs"` | Connector card | Too informal | `"Documentation"` or `"Learn More"` |
| `"Add Custom"` | Custom connector | Vague | `"Add Custom Integration"` |
| `"Prepare BAS"` | BAS page | Good -- clear and specific | Keep |
| `"Confirm Lodgment"` | BAS ATO confirmation | Good -- clear and specific | Keep |
| `"Export / Print"` | BAS detail | Good | Keep |
| `"Paid / Fulfilled"` | Obligation table | Slightly ambiguous | `"Mark as Paid"` |
| `"Confirm Waiver"` | Waive dialog | Good -- clear | Keep |
| `"Confirm Reset"` | Demo data | Good | Keep |
| `"Try Again"` | Error states | Good -- clear and actionable | Keep |
| `"Submit Acknowledgement"` | Compliance alert | Slightly formal | `"Confirm Acknowledgement"` |
| `"Acknowledge Alert"` | Compliance alert | Good | Keep |
| `"Get Started"` | Wizard welcome | Good | Keep |
| `"Go to Dashboard"` | Wizard final step | Good -- tells user where they are going | Keep |
| `"Skip Setup"` | Wizard | Good | Keep |
| `"Confirm Switch to Production"` | Production transition wizard | Change to match new terminology | `"Switch to Live Data"` |
| `"Sync Now"` | Integrations | Good | Keep |
| `"Run Now"` | Automated Ingestion | Good | Keep |
| `"Fill Demo Credentials"` | Login page (demo mode) | Good -- clear | Keep |
| `"Set Up MFA Now"` | Post-wizard MFA prompt | Good | Keep |
| `"Remind Me Later"` | Post-wizard MFA prompt | Good | Keep |
| `"Create"` | New obligation dialog | Too generic | `"Create Obligation"` |
| `"Save"` | Edit obligation dialog | Too generic | `"Save Changes"` |

---

## 5. Error Message Quality Assessment

### Strong Error Messages (Keep As-Is)

| Message | Location | Why It Works |
|---------|----------|-------------|
| `"Please provide a reason for waiving this obligation. This is required for audit purposes."` | Obligation waive dialog | Explains both what and why |
| `"Please enter the ATO reference number from your lodgment confirmation."` | BAS ATO confirm | Specific about what is needed and where to find it |
| `"Please enter a valid email address (e.g. you@company.com)."` | Login/Signup | Includes example |
| `"Passwords do not match. Please re-enter your confirmation password."` | Signup | Specific and actionable |
| `"You must accept the Terms of Service to create an account."` | Signup | Clear consequence |
| `"Password must be at least 8 characters."` | Signup | Specific requirement |

### Weak Error Messages (Need Improvement)

| Current | Location | Problem | Recommended |
|---------|----------|---------|-------------|
| `"Failed to update"` | Settings generic catch | No context about what failed | `"We couldn't save that change. Please try again, or check your internet connection."` |
| `"Failed to connect"` | Integration connect | No guidance | `"We couldn't connect to {connectorName}. Check your credentials and try again."` |
| `"Failed to sync"` | Integration sync | No guidance | `"The sync with {displayName} didn't complete. This can happen if the connection has expired -- try reconnecting."` |
| `"Failed to disconnect"` | Integration disconnect | No context | `"We couldn't disconnect this integration right now. Please try again."` |
| `"An error occurred"` | IrreversibleActionModal catch-all | Worst-case generic | `"Something didn't work as expected. Your data has not been changed. Please try again."` |
| `"Failed to create account"` | Signup | Generic | `"We couldn't create your account. If you already have one, try signing in instead."` |
| `"Failed to start Xero sign-in"` | Login Xero OAuth | No guidance | `"We couldn't connect to Xero. Please check your internet connection and try again."` |
| `"Failed to satisfy obligation"` | Obligations page | Internal terminology | `"We couldn't mark this obligation as paid. Please try again."` |
| `"Failed to waive obligation"` | Obligations page | Internal terminology | `"We couldn't record the waiver. Please try again."` |
| `"Failed to load alerts"` / `"Failed to load integrations"` | Multiple | Acceptable but could add guidance | Add: `"This is usually temporary. Check your internet connection and click Try Again."` |

---

## 6. Onboarding Wizard Copy Assessment

### Strengths

- The 8-step structure is well-paced and logical.
- The Welcome step personalises with the organisation name: "Let's set up your compliance workspace for **{name}**."
- The "Try with Sample Data" option is clearly explained.
- Tax type selection in Auto-Ingest uses full names ("PAYG Withholding", "Super Guarantee") not just codes.
- The "You can change this setting anytime from Settings" reassurances are well-placed and reduce anxiety.
- The final summary screen is excellent -- it confirms what was configured.
- The MFA prompt after completion is a good security practice with a respectful "Remind Me Later" option.

### Weaknesses

| Step | Current Copy | Problem | Recommended |
|------|-------------|---------|-------------|
| Step 0 (Welcome) | `"This wizard will guide you through verifying your business identity, connecting your accounting software, setting up automatic tax payments, and getting your compliance dashboard ready."` | Front-loads technical steps. Does not explain WHY each step matters. | `"We'll help you: verify your business details for ATO reporting, connect your accounting software so data flows automatically, set up how your tax obligations get paid, and get your compliance dashboard ready to use."` |
| Step 1 (Business Identity) | `"Your ABN is required for all ATO interactions and tax reporting."` | Good but could be warmer. | `"We need your ABN to match your records with the ATO. This is used for all tax reporting and BAS preparation."` |
| Step 3 title | `"Automated Ingestion"` | Technical jargon (covered above). | `"Automatic Data Import"` |
| Step 3 description | `"Sync connectors and sweep tax obligations automatically"` | Triple jargon. | `"Import transactions and set aside tax automatically"` |
| Step 4 description | `"Automatic BAS payments via NPP mandate"` | Technical. | `"Set up automatic bank payments for your BAS obligations"` |
| Step 6 (Education) | `"ClearLearn provides compliance training courses for your team covering PAYGW, GST, Superannuation, Evidence Packs, and FBT."` | Could explain the benefit more. | `"Help your team stay up to date with compliance training. ClearLearn includes short courses on PAYGW, GST, Super, evidence packs, and FBT -- each with quizzes and a certificate on completion."` |
| Step 7 (Ready) | Button: `"Go to Dashboard"` | Good, but the summary could include a "what to do next" suggestion. | Add below summary: `"Your next step: Head to the BAS Workflow from the dashboard to set up your first reporting period."` |
| Skip Setup | Warning: `"Please complete Business Identity and Terms acceptance before skipping."` | Good -- prevents premature skip. | Keep. |

---

## 7. Confirmation Copy Assessment (Irreversible Actions)

The `IrreversibleActionModal` component is well-designed with:
- Scope display (period, entry count, amounts)
- Delta/changes preview
- Warning banner with colour-coded severity
- Optional "I understand this action cannot be undone" checkbox
- Post-action audit event link

### Issues

| Element | Current | Problem | Recommended |
|---------|---------|---------|-------------|
| Default checkbox label | `"I understand this action cannot be undone"` | Good but could be more specific to context | Make dynamic: `"I understand that locking this period cannot be undone without a documented reopen request"` |
| Success title | `"Action Completed"` | Generic | Make contextual: `"Period Locked Successfully"` or `"BAS Recorded Successfully"` |
| Success description | `"The action has been recorded"` | Generic | `"A permanent audit record has been created."` |
| Success body | `"An immutable audit record has been created for this action."` | "Immutable" is jargon | `"A permanent, tamper-proof record of this action has been saved."` |
| Audit Event ID label | `"Audit Event ID:"` | Technical | `"Audit Reference:"` |
| Error display | Shows raw error message | Could include a stack trace from the API | Wrap in user-friendly language: `"This didn't work as expected: {message}. Your data has not been changed."` |

---

## 8. Help Content Quality Assessment

The help panel content is extensive and covers purpose, required inputs, definitions, common mistakes, and acceptance conditions for each page. This is commendable.

### For a BAS Agent Audience

**Rewrite priorities (definitions section):**

| Current Definition | Plain English Alternative |
|-------------------|--------------------------|
| `"Period accepts new ledger entries and can be modified."` | `"This period is open -- you can still add and change transactions."` |
| `"Period is sealed with an immutable cryptographic snapshot."` | `"This period is locked. A permanent, tamper-proof record has been created. No further changes allowed."` |
| `"Cryptographic record of all period data at the time of locking."` | `"A permanent record of everything in the period, saved at the moment it was locked."` |
| `"Increments each time a period is reopened, creating an audit trail."` | `"Tracks how many times a period has been reopened. Each reopen is recorded for audit purposes."` |
| `"Integration adapter for an external system."` | `"A connection to your external software (e.g. Xero, bank feeds)."` |
| `"Secure authorization protocol for third-party access."` | `"A secure sign-in method that lets ClearCompliance access your other software without storing your password."` |
| `"Links external account IDs to internal ClearCompliance accounts."` | `"Tells ClearCompliance which of your external accounts match which accounts in the system."` |
| `"Widget showing anomaly detection alerts and BAS forecast predictions powered by statistical analysis and Claude AI."` | `"A dashboard panel that highlights unusual patterns in your tax data and predicts your next BAS amount based on your history."` |
| `"Clickable summary cards that navigate to the relevant page"` | `"Summary tiles showing key numbers. Click any tile to see more detail."` |

### Common Mistakes Section

The common mistakes content is well-targeted and practical:
- "Ignoring alerts for extended periods" -- relevant
- "Not reviewing reconciliation status before quarter end" -- directly actionable
- "Missing BAS payment deadlines" -- high consequence

This section should remain largely as-is, as it demonstrates genuine domain understanding.

---

## 9. Status Message Assessment

| State | Current Copy | Quality | Notes |
|-------|-------------|---------|-------|
| Loading periods | `"Loading periods..."` | Good | Clear what is being loaded |
| Loading alerts | `"Loading alerts..."` | Good | |
| Loading connectors | `"Loading connectors..."` | Minor issue | Should be `"Loading integrations..."` |
| Loading integrations | `"Loading..."` (in Production Wizard) | Weak | Should say what is loading |
| Sync in progress | `"Syncing..."` | Good | |
| BAS preparing | Loading state via button | Good | Button shows spinner + "Preparing..." |
| BAS prepared success | `"BAS Prepared"` / `"BAS statement prepared from period ledger data."` | Good | |
| BAS recorded success | `"BAS Recorded"` / `"BAS recorded and payment entries created in ledger."` | Good -- specific about what happened | |
| ATO lodgment confirmed | `"ATO Lodgment Confirmed"` / `"Reference {ref} recorded successfully."` | Excellent | |
| Alert acknowledged | `"Alert acknowledged"` / `"Acknowledgement was recorded in the audit trail."` | Good | |
| Integration connected | `"Connection Successful"` / `"{name} has been connected and is ready to use."` | Excellent | |
| Integration disconnected | `"Disconnected"` / `"Integration has been disconnected."` | Minimal | Add: `"Your existing data has been kept."` |
| Demo data reset | `'Loaded "{name}" with {total} records across all modules.'` | Good but exposes "records" and "modules" | Consider: `'Demo data has been reset using the "{name}" dataset.'` |
| Obligation satisfied | `"Obligation fulfilled -- status updated to Satisfied"` | Good | |
| Obligation waived | `"Obligation waived -- no longer required"` | Good -- clear consequence | |
| Toggle success | `"ClearLearn has been enabled."` / `"PayTo has been disabled."` | Good | |
| Feature updated generic | `"Feature Updated"` | Weak title | Use the specific feature name |

---

## 10. Australian English Consistency Check

### Correct Usage (Well Done)

- `"Organisation"` -- used consistently (not "Organization")
- `"Authorise"` / `"authorised"` -- correct Australian spelling
- `"Recognise"` -- not found but would be correct if used
- `"Colour"` -- used in code comment (colour palette), correct
- `"Endeavour"` -- used in legal text, correct
- `"Favour"` -- not found but would be correct if used
- `"Licence"` (noun) -- used correctly in legal text
- ATO terminology (BAS, PAYGW, GST, GIC, SGC, FBT) -- correct and consistent
- Dollar amounts use `$` without specifying AUD in most contexts -- appropriate for an Australian-only product

### Issues Found

| Instance | Location | Problem | Fix |
|----------|----------|---------|-----|
| `"categorization"` | Help panel (integrations) | American spelling | `"categorisation"` |
| `"authorization"` | Help panel (integrations acceptance conditions) | American spelling | `"authorisation"` |
| `"finalized"` | Help panel (periods definition for LOCKED) | American spelling | `"finalised"` |
| `"Organization"` | Not found in UI -- good | N/A | N/A |
| `"color"` | Not found in user-facing text -- CSS classes use American convention which is standard | Acceptable | N/A |
| `"authorization"` | Integration status `"PENDING_AUTHORIZATION"` | This is a system enum displayed to users | Display as `"Awaiting Authorisation"` |
| `"customize"` | Legal page: `"customised"` is correctly used | Good | N/A |

### Terminology Consistency

| Term | Usage | Assessment |
|------|-------|------------|
| BAS | Used as acronym throughout after full name on legal page | Correct |
| PAYGW | Used as acronym; full name in help/learning content | Correct |
| GST | Used consistently | Correct |
| ATO | Used consistently | Correct |
| ABN | Used consistently with full expansion on first use in wizard | Correct |
| Super / Superannuation | Both used; `"Super"` in badges, `"Super Guarantee"` in full form | Correct -- matches ATO usage |
| GIC | Expanded on first use with link | Correct |
| "Quarter"/"Quarterly" | Used correctly for period types | Correct |
| "Lodgment" vs "Lodgement" | `"Lodgment"` used (without 'e') | Both spellings are accepted in Australia; ATO uses "lodgment" -- consistent |

---

## 11. Accessibility of Language Assessment

### Reading Level Estimate

The majority of UI copy reads at approximately **Flesch-Kincaid Grade 8-10** (Year 8-10), which is appropriate for professional users. The legal disclaimers and ATO banner content read at Grade 12-14, which is acceptable for legal/regulatory content.

### Plain English Highlights

- Form labels are concise and clear: "Email", "Password", "Due Date", "Amount ($)"
- Password strength indicator uses simple labels: "Too short", "Weak", "Fair", "Good", "Strong"
- Status labels are human-readable: "Draft", "Recorded", "Recorded + Payment Tracked"

### Areas for Improvement

- Long sentences in ATO banners (some exceed 40 words). Break into shorter sentences.
- Legal disclaimer paragraphs in the wizard Terms section are dense. Consider bullet points.
- The BAS page ATO Information Banner is a 45-word single sentence that should be broken up.

---

## 12. Legal Copy Assessment

### Strengths

- The legal page (`LegalPage.tsx`) is thoroughly structured with appropriate sections: Disclaimer, Responsibility, Data Sources, Limitation of Liability, Lodgment Guarantee, Privacy, Terms, Contact.
- The "Placeholder Document -- Legal Review Required" banner is prominent and clearly states this is not final legal text.
- Specific legislation references (Tax Agent Services Act 2009, Corporations Act 2001, Tax Administration Act 1953, Competition and Consumer Act 2010) demonstrate legal awareness.
- The in-page `LegalDisclaimer` component is well-written and appropriately positioned on tax-sensitive pages.
- Direct links to relevant ATO resources on each page build credibility.

### Issues

| Issue | Location | Severity | Recommendation |
|-------|----------|----------|----------------|
| Privacy and Terms sections are `[PLACEHOLDER]` | Legal page | Critical (for production) | Must be completed by solicitor before launch -- already noted in UI |
| Contact section has placeholder ABN `"XX XXX XXX XXX"` | Legal page | Critical (for production) | Must be completed before launch |
| Signup terms checkbox has no links | Signup page | Major | Add hyperlinks to legal page sections |
| Wizard terms text is abbreviated | Startup wizard | Minor | Acceptable as summary, but should link to full legal page |
| Footer disclaimer text reads `"ClearCompliance is not a registered tax agent"` | LegalDisclaimer compact | Good | Exactly right -- this is the most important statement |

### Legal Disclaimer Placement

The `LegalDisclaimer` component appears on:
- Obligations page (full version) -- Correct
- BAS page (via ATOBanner) -- Correct

It should also appear on:
- Ledger page (if not already via ATOBanner)
- Tax Calculator page
- Allocations page
- Evidence page

The compact version should appear in the global footer for all pages.

---

## Summary of Priorities

### Critical (Blocks understanding, must fix before user testing)
1. Remove/hide technical identifiers from Settings page (Organisation ID, User ID, API Endpoint)
2. Replace "Period ID" text input with dropdown selector on Obligation creation
3. Replace "Z-score analysis" with plain English in AI Insights
4. Remove "XBRL-based API" and "DSP registration" from BAS integration options description
5. Replace "Automated Ingestion" with "Automatic Data Import" throughout
6. Rewrite Error Boundary generic message

### Major (Causes confusion, fix before public release)
7. Replace all "Enabled"/"Disabled" toggle buttons with proper toggle switches or action verbs
8. Rewrite empty states to guide users toward action
9. Rewrite Help Panel definitions in plain English
10. Rename "Connectors" to "Integrations" throughout
11. Fix Australian English spelling inconsistencies (categorization, authorization, finalized)
12. Add hyperlinks to Terms of Service checkbox on Signup page
13. Add consequence statement to integration disconnect confirmation
14. Replace "Prototype"/"Production" with "Demo Mode"/"Live Mode"
15. Improve generic error messages ("Failed to update", "Failed to connect")
16. Rename "Required Remediation" to "What you need to do"
17. Improve BAS lifecycle step labels ("Record Internally" -> "Save to Ledger")

### Minor (Could be better, address in polish pass)
18. Warm up re-engagement banner copy for long absences
19. Add "what to do next" suggestion to wizard completion screen
20. Break long sentences in ATO banners into shorter segments
21. Rename "Waive" button to "Waive Obligation" for clarity
22. Rename "Docs" button to "Documentation" or "Learn More"
23. Improve loading state messages to specify what is loading

### Polish (Nice to have)
24. Add compact LegalDisclaimer to global footer
25. Make IrreversibleActionModal success messages contextual rather than generic
26. Replace "Audit Event ID" with "Audit Reference"
27. Refine demo data reset success message
28. Add reassurance text to disconnection success toast

---

## Appendix: Files Reviewed

| File | Type | Key Copy Elements |
|------|------|-------------------|
| `/apps/webapp/src/pages/dashboard/Dashboard.tsx` | Page | Stat cards, What Needs Doing, AI Insights, chart labels, empty states |
| `/apps/webapp/src/pages/bas/BasPage.tsx` | Page | BAS lifecycle steps, ATO lodgment status, field labels (W1-W5, GST), ATO resources |
| `/apps/webapp/src/pages/wizard/StartupWizard.tsx` | Page | 8-step onboarding: titles, descriptions, form labels, MFA prompt |
| `/apps/webapp/src/pages/settings/SettingsPage.tsx` | Page | Organisation details, feature toggles, data mode, demo data management |
| `/apps/webapp/src/pages/integrations/IntegrationsPage.tsx` | Page | Connector categories, status text, disconnect confirmation, detail panel |
| `/apps/webapp/src/pages/alerts/AlertsPage.tsx` | Page | Severity filters, empty states, acknowledgement flow |
| `/apps/webapp/src/pages/obligations/ObligationsPage.tsx` | Page | Status labels, obligation actions (satisfy/waive), compliance warnings, GIC estimates |
| `/apps/webapp/src/pages/ledger/LedgerPage.tsx` | Page | Entry types, posting form, chart labels, search/filter labels |
| `/apps/webapp/src/components/shared/IrreversibleActionModal.tsx` | Component | Scope display, warning messages, confirmation checkbox, success state |
| `/apps/webapp/src/components/shared/ComplianceAlert.tsx` | Component | Alert structure, evidence display, acknowledgement form, remediation heading |
| `/apps/webapp/src/components/shared/HelpPanel.tsx` | Component | Per-page help content: purpose, definitions, common mistakes |
| `/apps/webapp/src/components/shared/Toast.tsx` | Component | Toast notification structure |
| `/apps/webapp/src/components/shared/ErrorBoundary.tsx` | Component | Generic error message, retry actions |
| `/apps/webapp/src/components/shared/ReEngagementBanner.tsx` | Component | Welcome-back copy, action item links |
| `/apps/webapp/src/components/shared/ProductionTransitionWizard.tsx` | Component | Transition checklist, step labels, confirmation copy |
| `/apps/webapp/src/components/shared/DemoGuide.tsx` | Component | Workflow step titles, completion tracking |
| `/apps/webapp/src/pages/auth/LoginPage.tsx` | Page | Sign-in form labels, tagline, error messages, Xero SSO |
| `/apps/webapp/src/pages/auth/SignupPage.tsx` | Page | Create account form, password strength, terms checkbox |
| `/apps/webapp/src/pages/legal/LegalPage.tsx` | Page | Full legal disclaimer, placeholder notices, section structure |
| `/apps/webapp/src/components/shared/LegalDisclaimer.tsx` | Component | Compact and full disclaimers, ATO page context banners |
