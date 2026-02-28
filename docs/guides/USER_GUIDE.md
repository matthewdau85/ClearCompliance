# ClearCompliance User Guide

**Version 1.0 | February 2026**

This guide covers all major features of the ClearCompliance Australian PAYG Management System (APGMS). It is written for business owners, bookkeepers, and team members who use the platform to manage their Australian tax compliance obligations.

---

## Table of Contents

1. [Getting Started](#1-getting-started)
2. [Dashboard Overview](#2-dashboard-overview)
3. [Connecting Accounting Software](#3-connecting-accounting-software)
4. [Transaction Management](#4-transaction-management)
5. [Real-Time Tax Set-Aside](#5-real-time-tax-set-aside)
6. [Trust Accounts](#6-trust-accounts)
7. [BAS Workflow](#7-bas-workflow)
8. [Period Management](#8-period-management)
9. [Evidence Packs](#9-evidence-packs)
10. [ClearLearn](#10-clearlearn)
11. [PayTo Payments](#11-payto-payments)
12. [Team Management](#12-team-management)
13. [Settings](#13-settings)
14. [AI Features](#14-ai-features)
15. [Regulator Portal](#15-regulator-portal)
16. [Reports and Exports](#16-reports-and-exports)
17. [Troubleshooting](#17-troubleshooting)

---

## 1. Getting Started

### 1.1 Creating Your Account

1. Navigate to the ClearCompliance login page.
2. Click **Sign Up** to create a new account.
3. Enter your email address and choose a password.
4. You will receive an email confirmation. Click the link to verify your account.
5. Once verified, log in with your email and password.

The first user to sign up for an organisation is automatically assigned the **Owner** role, which provides full administrative access.

### 1.2 Logging In

1. Navigate to the login page.
2. Enter your email and password.
3. Click **Log In**.
4. If multi-factor authentication (MFA) is enabled on your account, you will be prompted to enter a verification code from your authenticator app.

### 1.3 First-Time Setup: The Startup Wizard

When you first log in, ClearCompliance presents an 8-step Startup Wizard that walks you through initial configuration. You can return to the wizard at any time from the Settings page.

The wizard steps are:

| Step | Name | What You Do |
|---|---|---|
| 1 | **Welcome** | Read an overview of the platform and what to expect. |
| 2 | **Business Identity** | Enter your ABN and (optionally) ACN. The platform validates both using check-digit algorithms and looks up your entity details from the Australian Business Register (ABR). |
| 3 | **Connect** | Connect your accounting software (Xero, MYOB, QuickBooks), bank feed, or payroll system. You can skip this and connect later from the Integrations page. |
| 4 | **Auto-Ingest** | Configure automatic data import. Choose how often transactions should be pulled from your connected systems (weekly, fortnightly, or monthly). |
| 5 | **PayTo Setup** | Optionally set up PayTo payment mandates for automated ATO payments. You can skip this step and enable PayTo later from Settings. |
| 6 | **Terms & Consent** | Review and accept the terms of use and data processing consent. |
| 7 | **Education** | Browse the built-in ClearLearn compliance training courses. |
| 8 | **Ready** | Confirmation that your setup is complete. Click **Go to Dashboard** to begin. |

### 1.4 Prototype Mode vs. Production Mode

ClearCompliance starts in **Prototype Mode**, which uses sample data so you can explore the platform without affecting real financial records. When you are ready to work with real data:

1. Go to the **Settings** page.
2. Find the **Data Mode** card (visible to Owners only).
3. Click **Switch to Production**. A Production Transition Wizard will guide you through a checklist to confirm your integrations and settings are ready.

Only the account Owner can toggle between Prototype and Production mode. All other users always see production data.

---

## 2. Dashboard Overview

The **Dashboard** is the main landing page after you log in. It provides a comprehensive overview of your compliance status.

### 2.1 Stat Cards

At the top of the Dashboard, you will see summary stat cards showing:

- **Tax Held** -- Total funds currently held in your trust accounts across all tax types.
- **Compliance Score** -- An overall percentage reflecting your compliance posture (based on period status, obligation status, and alert resolution).
- **Upcoming Deadlines** -- The number of upcoming BAS and other tax obligations due within the next 30 days.
- **Open Alerts** -- The count of unacknowledged alerts requiring your attention.

### 2.2 What Needs Doing

The central panel lists your most pressing action items, such as:

- Overdue BAS lodgements.
- Open periods that need review and locking.
- Unacknowledged compliance alerts.
- Reconciliation variances.

Click any item to navigate directly to the relevant page.

### 2.3 Next Actions Widget

The **Next Actions** widget provides a prioritised list of recommended steps based on your current state. For example, if you have a period ready for BAS preparation, it will suggest "Prepare BAS for Q3 FY2025".

### 2.4 Onboarding Progress

If you are still completing initial setup, an **Onboarding Progress** card shows your completion percentage across key milestones: connecting integrations, syncing data, preparing your first BAS, and generating your first evidence pack.

### 2.5 Charts and Visualisations

The Dashboard includes:

- **Tax Allocation Breakdown** -- A pie chart showing how your tax set-aside is distributed across PAYGW, GST, Super, FBT, and other tax types.
- **Compliance Trend** -- An area chart showing your compliance score over the last several periods.
- **BAS History** -- A bar chart showing BAS payable amounts over recent quarters.

### 2.6 Ingest & Sweep Status

A status indicator shows the last time transactions were imported from your connected systems and whether the automatic tax sweep ran successfully. Click the refresh button to trigger a manual import.

### 2.7 Re-Engagement Banner

If you have not logged in for a while, a Re-Engagement Banner appears at the top of the Dashboard highlighting what has changed since your last visit (new alerts, period status changes, etc.).

---

## 3. Connecting Accounting Software

### 3.1 Supported Integrations

ClearCompliance supports the following integration categories:

| Category | Examples |
|---|---|
| **Accounting Software** | Xero, MYOB, QuickBooks |
| **Bank Feeds** | Direct bank feed connectors |
| **Payroll Systems** | Payroll integration for PAYGW data |
| **ATO Portal** | ATO Standard Business Reporting (SBR) |
| **Payment Gateways** | PayTo providers (Monoova, Zepto) |

### 3.2 Connecting an Integration

1. Navigate to the **Integrations** page from the sidebar.
2. Browse the available connectors, organised by category (Bank Feeds, Accounting Software, Payroll Systems, ATO Services, Payment Gateways).
3. Click on the connector you want to add.
4. A **Connect** modal will appear. Enter the required credentials or authorisation details. For OAuth-based integrations (like Xero), you will be redirected to the provider's login page to grant access.
5. Once authorised, the integration appears in your **Connected Integrations** list with an "Active" status badge.

### 3.3 Syncing Data

After connecting an integration:

1. Click the **Sync** button next to the integration on the Integrations page, or
2. Use the **Pull Data** button on the BAS Workflow page (Step 1), or
3. Rely on automatic import if you have enabled it in Settings.

Synced transactions are imported into the ClearCompliance ledger and automatically classified by tax type.

### 3.4 Account Mapping

For accounting software integrations, you may need to map your chart of accounts to ClearCompliance tax categories:

1. On the Integrations page, click the connected integration.
2. Click **Account Mapping**.
3. Map each of your accounts to the appropriate ClearCompliance category (Revenue, Expense, Liability, Asset, Tax Collected, Tax Paid, etc.).
4. Click **Save Mapping**. Future syncs will use this mapping to classify transactions correctly.

### 3.5 Disconnecting an Integration

1. On the Integrations page, find the integration you want to remove.
2. Click the integration to open its detail panel.
3. Click **Disconnect**. This removes the connection but does not delete previously imported data.

---

## 4. Transaction Management

### 4.1 Automatic Import

When automatic import is enabled (see Section 13.2), ClearCompliance periodically pulls transactions from your connected integrations. The import frequency is configurable: weekly, fortnightly, or monthly.

Each import:
1. Fetches new transactions from your connected accounting software and bank feeds.
2. Classifies each transaction by type and tax relevance.
3. Creates ledger entries in the current open period.
4. Triggers the automatic tax set-aside (if enabled -- see Section 5).

### 4.2 Viewing the Ledger

Navigate to the **Ledger** page from the sidebar to view all imported transactions:

- **Filters:** Filter by date range, period, transaction type, account, or search by description.
- **Columns:** Date, description, account, debit amount, credit amount, tax type, and period.
- **Totals:** The page header shows total debits and credits for the current view.

### 4.3 Manual Entry

While ClearCompliance is designed for automated data flow, you can enter transactions manually if needed:

1. On the Ledger page, click **Add Entry**.
2. Fill in the date, description, account, amount, and tax type.
3. Click **Save**. The entry is added to the current open period.

### 4.4 Classification Review Queue

After an import, some transactions may need manual classification review:

1. Navigate to the **Allocations** page from the sidebar.
2. Review any unclassified or flagged transactions.
3. Assign or correct the tax type for each transaction.
4. Once all transactions in a period are classified, the allocation is marked as complete.

---

## 5. Real-Time Tax Set-Aside

ClearCompliance's core value proposition is real-time tax set-aside. Every time transactions are imported, the system automatically calculates and allocates the corresponding tax amounts into designated trust accounts.

### 5.1 How Auto-Sweep Works

1. **Import:** Transactions are pulled from your connected accounting software.
2. **Calculate:** For each transaction, ClearCompliance applies the relevant tax rules (based on your active financial year rule set) to calculate PAYGW, GST, Super, FBT, and other tax obligations.
3. **Allocate:** The calculated tax amounts are allocated to the corresponding tax trust accounts.
4. **Record:** All allocations are recorded as ledger entries with a full audit trail.

This happens automatically on every import, ensuring that tax funds are set aside in real time rather than being available for general spending.

### 5.2 Configuring Tax Types

To choose which tax types are included in the automatic set-aside:

1. Go to the **Settings** page.
2. Under **Automatic Import**, expand the settings panel.
3. Under **Tax Types**, check or uncheck the tax types you want to include:
   - PAYG Withholding (PAYGW)
   - GST
   - Super Guarantee
   - Fringe Benefits Tax (FBT)
   - Medicare Levy
   - PAYG Instalments
   - Fuel Tax Credits
   - Wine Equalisation Tax (WET)
   - Luxury Car Tax (LCT)

### 5.3 Checking Allocation Reports

1. Navigate to the **Allocations** page.
2. Select a period from the dropdown at the top.
3. The page shows the calculated allocation for each tax type, including:
   - Expected amount (based on transactions in the period).
   - Allocated amount (amount moved to trust accounts).
   - Gap amount (difference between expected and allocated).
4. A bar chart visualises the allocation breakdown by tax type.
5. When the allocation gap is zero across all tax types, the allocation is marked as **Complete**.

---

## 6. Trust Accounts

Trust accounts are designated accounts where tax funds are held separately from your operating funds. ClearCompliance provides full visibility into these accounts.

### 6.1 Viewing Balances

Navigate to the **Trust Accounts** page from the sidebar. You will see:

- **Stat Cards** at the top showing:
  - Total trust balance across all accounts.
  - Number of active trust accounts.
  - Total allocated this period.
  - Coverage ratio (trust balance vs. next BAS liability).
- **Individual Account Cards** for each tax type (PAYGW, GST, Super, etc.), showing the current balance.
- **Balance Trend Chart** showing how trust account balances have changed over time.

### 6.2 Funding Trust Accounts

You can manually fund a trust account:

1. On the Trust Accounts page, find the account you want to fund.
2. Click **Fund**.
3. Enter the amount to deposit.
4. Click **Confirm**. The deposit is recorded as a ledger entry.

### 6.3 The One-Way Deposit Rule

Trust accounts in ClearCompliance follow a one-way deposit rule: funds can be deposited into trust accounts but cannot be withdrawn through the platform. This ensures that tax funds set aside remain protected and available when tax obligations fall due.

Payments out of trust accounts only occur through the formal BAS lodgement and payment process (see Section 7) or through the PayTo automated payment system (see Section 11).

---

## 7. BAS Workflow

The **BAS Workflow** page provides a guided 5-step process for preparing and lodging your Business Activity Statement.

### 7.1 Overview

Navigate to the **BAS Workflow** page from the sidebar. At the top, you will see:

- A **period selector** dropdown to choose which period you are working on.
- A **progress bar** showing how many of the 5 steps are complete.
- The **BAS deadline** date and days remaining (or overdue warning with GIC interest accrual notice).

### 7.2 Step 1: Connect and Ingest Data

**Objective:** Pull your financial data into ClearCompliance.

1. If you have not yet connected any integrations, click the link to go to the Integrations page.
2. If integrations are connected, click **Pull Data** to trigger a sync.
3. The step shows how many integrations are connected and whether a sync has been completed.
4. Once data is synced, this step is marked as complete with a green checkmark.

### 7.3 Step 2: Review and Allocate

**Objective:** Check your imported transactions and verify tax allocations.

1. Click on Step 2 to expand the inline panel.
2. The **Inline Ledger Summary** shows:
   - Number of ledger entries for this period.
   - Total debits and credits.
   - Allocation gap (amount not yet allocated to trust accounts).
   - Whether allocation is complete.
3. Review the entries. If any need reclassification, click through to the Ledger or Allocations page.
4. This step is marked as complete when the allocation is done and the period has data.

### 7.4 Step 3: Reconcile

**Objective:** Confirm that your allocated amounts match expected tax calculations.

1. Click on Step 3 to expand the inline panel.
2. The **Inline Reconciliation Status** shows:
   - Reconciliation status (Balanced, Variance, or Not Run).
   - Total variance in cents.
   - Top variances by tax type (if any).
3. If there are variances, click through to the Reconciliation page to investigate and resolve them.
4. This step is marked as complete when reconciliation is balanced or when BAS is prepared.

### 7.5 Step 4: Prepare BAS

**Objective:** Generate and review your Business Activity Statement.

1. ClearCompliance auto-prepares the BAS from your ledger data when sufficient entries exist.
2. Click on Step 4 to expand the inline panel.
3. The **Inline BAS Review** shows:
   - BAS status (Draft, Prepared, Lodged, Paid).
   - Total payable amount.
   - Key BAS fields: GST on sales (1A), GST on purchases (1B), total PAYGW (W4), and instalment amount (T9).
   - An **Adjustments** section where you can manually override individual BAS fields (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B, 6A/6B, 7C).
4. Review the BAS values. Make any necessary adjustments.
5. Click **Accept BAS** to confirm the values and move to lodgement.

### 7.6 Step 5: Lodge and Pay

**Objective:** Submit your BAS to the ATO and process payment.

1. Click on Step 5 to expand the inline panel.
2. The **Inline Evidence Trigger** allows you to:
   - Lodge the BAS (submit to the ATO via SBR).
   - Generate an evidence pack for the period.
   - View the ATO reference number after lodgement.
3. Once lodged, the step is marked as complete with the ATO reference displayed.

### 7.7 Using the BAS Page Directly

For a more detailed view, navigate to the **BAS** page from the sidebar. This page provides:

- A full table of all BAS returns across periods.
- Detailed BAS field breakdown.
- Print-friendly BAS view for your records.
- Status filtering (Draft, Prepared, Lodged, Paid).

---

## 8. Period Management

Periods are the time ranges (monthly or quarterly) that organise your financial data and BAS returns.

### 8.1 Viewing Periods

Navigate to the **Periods** page from the sidebar. You will see a list of all periods with:

- Period type (Quarterly or Monthly).
- Date range (start and end dates).
- Status badge: **Open** (blue), **Locked** (amber), or **Archived** (grey).

### 8.2 Period Lifecycle

Each period goes through the following lifecycle:

1. **Open** -- The period is active. Transactions can be imported, reviewed, and classified. Allocations can be calculated and executed. This is the working state.

2. **Locked** -- The period is finalised. No further transactions can be added or modified. The BAS can now be prepared, reviewed, and lodged. Evidence packs can be generated. Locking a period is a compliance checkpoint that ensures the data is complete and reviewed.

3. **Archived** -- The period is retained for historical reference. All data remains accessible for audit and reporting purposes but is no longer part of the active workflow.

### 8.3 Locking a Period

1. On the Periods page, find the Open period you want to lock.
2. Click the period to open its detail view.
3. Review the period summary (entry count, total debits/credits, allocation status).
4. Click **Lock Period**. This action is irreversible -- once locked, the period cannot be re-opened.

### 8.4 Archiving a Period

After a period is locked and its BAS is lodged and paid:

1. On the Periods page, find the Locked period.
2. Click the period, then click **Archive**.
3. The period moves to Archived status and is available for historical reference.

---

## 9. Evidence Packs

Evidence packs are cryptographically signed bundles of compliance data for a locked period. They serve as tamper-evident records for ATO audits and internal assurance.

### 9.1 What an Evidence Pack Contains

Each evidence pack includes:

- **Manifest:** Period details, generation timestamp, entry count, total debits and credits, a SHA-256 hash of the pack contents, and a chain hash linking to the previous period's evidence pack.
- **Ledger Entries:** All transactions recorded during the period.
- **Snapshot:** A point-in-time snapshot of the period's financial state (account balances, allocations, reconciliation results).
- **Signatures:** Digital signatures verifying the integrity of the pack.

### 9.2 Generating an Evidence Pack

1. Navigate to the **Evidence** page from the sidebar.
2. Select a locked period from the dropdown.
3. Click **Generate Evidence Pack**.
4. The platform creates the evidence bundle, computes the hash, and generates the digital signatures.
5. Once generated, the pack appears in the list with its verification status.

You can also generate an evidence pack from Step 5 of the BAS Workflow.

### 9.3 Verifying an Evidence Pack

Each evidence pack displays a verification status:

- **Verified** (green shield) -- The hash and signatures match, confirming the data has not been tampered with.
- **Unverified** (red alert) -- The hash does not match, indicating potential data integrity issues. This should be investigated immediately.

Click on any evidence pack to view its full details, including the manifest, hash values, and chain link to the previous period.

### 9.4 Downloading Evidence Packs

Click the **Download** button on any evidence pack to save it as a JSON file. This file can be provided to auditors, your tax agent, or the ATO as a complete, verifiable record of your compliance data for that period.

---

## 10. ClearLearn

ClearLearn is the built-in compliance education module. It provides structured training courses to help you and your team understand Australian tax compliance requirements.

### 10.1 Accessing ClearLearn

Navigate to the **ClearLearn** page from the sidebar. If no courses are loaded, click **Load Courses** to seed the built-in training content.

### 10.2 Available Courses

ClearLearn includes 20 built-in courses with 62 lessons across 4 modules:

| Module | Courses | Topics Covered |
|---|---|---|
| **ATO Debt Prevention** (sortOrder 1-4) | 4 courses | Payment plans, hardship provisions, director penalty notices, early warning systems |
| **Tax Fundamentals** | 5 courses | PAYGW withholding, GST compliance, Super Guarantee, FBT overview, evidence packs |
| **Compliance Operations** | 5 courses | BAS workflow, reconciliation, allocations, trust accounts, ingest & sweep |
| **Advanced Topics** | 6 courses | PAYG Instalments, Fuel Tax Credits, WET, LCT, Medicare Levy, multi-entity compliance |

ATO Debt Prevention courses are featured prominently at sortOrder 1-4, helping businesses avoid ATO enforcement action before issues escalate.

### 10.3 Taking a Course

1. On the ClearLearn page, click a course card to view its details in the detail panel.
2. Click **Open Course** to see the list of lessons.
3. Click a lesson to open it. Each lesson includes:
   - Written content explaining the topic.
   - An estimated completion time.
   - An interactive quiz at the end.
4. Complete the quiz to mark the lesson as done.

### 10.4 Progress Tracking

- Each lesson shows a completion indicator (numbered circle or green checkmark).
- The course card shows your overall progress.
- Progress is tracked per user -- each team member has their own progress.

### 10.5 Certificates

When you complete all lessons in a course (including the quizzes), ClearCompliance automatically issues a certificate:

- Certificates appear in the **Your Certificates** section at the top of the ClearLearn page.
- Each certificate shows the course name, your average quiz score, the date issued, and a unique certificate number.
- Course cards for completed courses display a "Certified" badge.

---

## 11. PayTo Payments

PayTo is Australia's real-time payment mandate system. ClearCompliance integrates with PayTo to automate your tax payments to the ATO.

### 11.1 Enabling PayTo

1. Go to the **Settings** page.
2. Under **Payments**, toggle **PayTo Automatic Payments** to Enabled.
3. Configure your trust account BSB and account number if not already set.

### 11.2 Creating a PayTo Agreement (Mandate)

1. Navigate to the **PayTo** page from the sidebar.
2. Scroll down to the **Create Agreement** section.
3. Fill in the required fields:
   - **Provider:** Select your PayTo provider (Monoova, Zepto, or Mock for testing).
   - **Debtor Name:** Your business name as the payer.
   - **BSB:** Your bank's BSB number.
   - **Account Number:** Your bank account number.
   - **Max Amount:** The maximum amount per payment (in dollars).
   - **Frequency:** How often payments can be made (Quarterly, Monthly, or Ad Hoc).
4. Click **Create Agreement**.
5. The agreement starts in **Pending** status and transitions to **Active** once confirmed by the payment provider.

### 11.3 Viewing Agreements

The **Active Agreements** card on the PayTo page lists all your agreements with:

- Debtor name and status (Active, Pending, Revoked).
- Provider, BSB, account number, max amount, and frequency.
- Click any agreement to view its full details in the detail panel.

### 11.4 Making ATO Payments

When a BAS is lodged, ClearCompliance can automatically initiate a payment through an active PayTo agreement:

1. The system checks for an active agreement with sufficient limit.
2. A payment is created with the BAS payable amount.
3. The payment goes through the settlement process: Pending, Submitted, Settled (or Failed).

### 11.5 Payment History

The **Payment History** table on the PayTo page shows all payments with:

- Date, amount, BAS reference, status, and payment reference.
- Click any payment to view its full details.

Charts below the table show payment status distribution (pie chart) and payment amounts by month (bar chart).

### 11.6 Revoking an Agreement

To revoke an active PayTo agreement:

1. On the PayTo page, find the agreement in the Active Agreements list.
2. Click **Revoke**. The agreement transitions to Revoked status and can no longer be used for payments.

---

## 12. Team Management

### 12.1 Viewing Team Members

Navigate to the **Team** page from the sidebar to see all members of your organisation.

Each member is displayed with their name, email, role badge, and the date they joined.

### 12.2 Roles and Permissions

ClearCompliance uses role-based access control (RBAC) with the following roles:

| Role | Access Level |
|---|---|
| **Owner** | Full access. Can manage team, billing, settings, and all features. Can toggle prototype/production mode. Only one Owner per organisation. |
| **Admin** | Can manage most features but cannot change billing, ownership, or toggle data mode. Can invite Members and Agents. |
| **Member** | Standard access to compliance features, reports, and the ledger. Cannot change settings or manage the team. |
| **Agent** | Tax agent access with client-switching capabilities. Designed for external tax agents managing multiple client organisations. |
| **Regulator (Read-Only)** | View-only access for regulatory oversight and audits. Cannot modify any data. |

### 12.3 Inviting a New Member

1. On the Team page, click **Invite Member**.
2. Enter the invitee's email address.
3. Select the role to assign (Admin, Member, Agent, or Regulator).
4. Click **Send Invite**. The invitee receives an email with a link to join your organisation.

Only Owners and Admins can invite new members. Admins cannot assign the Owner or Admin role (depending on the caller's own role).

### 12.4 Changing a Member's Role

1. On the Team page, click the member whose role you want to change.
2. In the edit modal, select the new role from the dropdown.
3. Click **Save**.

Role changes take effect immediately.

### 12.5 Removing a Member

1. On the Team page, click the member you want to remove.
2. Click **Remove** and confirm the action.
3. The member immediately loses access to the organisation.

---

## 13. Settings

The **Settings** page provides configuration options for your organisation, profile, and application preferences.

### 13.1 Organisation Settings

View your organisation name, account ID, and company account information. These are set during signup and cannot be changed through the Settings page.

### 13.2 Automatic Import

Configure automatic data import from your connected integrations:

- **Enable/Disable:** Toggle automatic import on or off.
- **Frequency:** Choose weekly, fortnightly, or monthly.
- **Tax Types:** Select which tax types to include in automatic set-aside (PAYGW, GST, Super, FBT, Medicare, PAYGI, FTC, WET, LCT).
- **Last Import:** Shows the timestamp of the most recent automatic import.

### 13.3 Feature Modules

Toggle optional platform features:

- **ClearLearn Education Module** -- Enable or disable the compliance training courses.
- **Automatic Tax Transfer** -- Enable or disable the automatic movement of tax funds to trust accounts when a period is closed.

### 13.4 Financial Year Rules

Select which financial year rule sets are active. ClearCompliance includes tax rules for Australian financial years 2021 through 2025, each with the correct rates for GST, Super Guarantee, FBT, Medicare Levy, and other tax types.

- Click a rule set to toggle it on or off.
- The most recent active rule set is used for current calculations.
- Each rule set shows the effective date range and key rates (GST %, Super %, FBT %, Medicare %).

### 13.5 Payments

Configure PayTo automatic payments:

- **PayTo Automatic Payments** -- Enable or disable.
- When enabled, shows your configured trust account BSB and account number.
- Manage agreements and payments from the PayTo page.

### 13.6 Multi-Factor Authentication (MFA)

Set up two-factor authentication for your account:

1. In the **Two-Factor Authentication** section, click **Set Up MFA**.
2. Scan the QR code with your authenticator app (Google Authenticator, Authy, etc.).
3. Enter the 6-digit verification code to confirm setup.
4. MFA is now required on every login.

### 13.7 Navigation Mode

Toggle **Simplified Navigation** to show only essential pages (Dashboard, Workflow, Alerts, BAS, Evidence, Integrations, Settings). Advanced pages like Ledger, Allocations, and Tax Calculator are hidden. This is useful for users who want a streamlined experience.

### 13.8 Appearance

Choose your theme preference:

- **Light** -- Light background with dark text.
- **Dark** -- Dark background with light text.
- **System** -- Follows your operating system's theme setting.

### 13.9 Guided Tour

Click **Restart Tour** to replay the interactive platform tour that highlights key features and navigation.

### 13.10 Demo Data

In prototype mode, you can load different demo datasets to explore various scenarios:

1. Select a dataset from the available options.
2. Click **Apply Dataset**, then **Confirm Reset**.
3. All current demo data is replaced with the selected dataset.

You can also reset the Demo Workflow Checklist to walk through the onboarding guide again.

---

## 14. AI Features

ClearCompliance includes AI-powered features for anomaly detection, forecasting, and intelligent analysis. These features require AI data consent before use.

### 14.1 Consenting to AI Features

1. Navigate to the **AI Insights** page from the sidebar.
2. Read the AI Data Consent banner, which explains what data is shared and how it is processed.
3. Click **I Consent** to enable AI features. This consent is recorded with a timestamp and can be managed from Settings.

All AI features include an advisory disclaimer: they provide automated analysis, not tax, financial, or legal advice.

### 14.2 Compliance Chatbot

The **Chatbot** tab provides an interactive AI assistant that can answer questions about your compliance data:

1. Type your question in the message input (e.g., "What is my GST liability for Q3?", "Show me recent PAYGW anomalies").
2. Press Enter or click Send.
3. The assistant responds using your organisation's data context, including periods, balances, alerts, and obligations.
4. Conversation history is preserved so you can ask follow-up questions.

The chatbot uses the Claude AI API with a keyword-based fallback when the API is not configured.

### 14.3 Anomaly Detection

The **Anomalies** tab uses Z-score statistical analysis to detect unusual patterns in your tax data:

- Anomalies are flagged when a PAYGW rate, GST amount, or other metric deviates significantly from historical patterns (Z-score above 2.0).
- A minimum of 3 periods of historical data is required for meaningful detection.
- Each anomaly shows the affected metric, the Z-score, the expected range, and the actual value.
- Click **Acknowledge** on any anomaly to mark it as reviewed. Acknowledged anomalies are retained in the audit trail.
- Click **Scan Now** to trigger a fresh anomaly scan across your data.

### 14.4 BAS Forecasting

The **Forecast** tab uses linear regression on your historical locked periods to predict future BAS amounts:

- A trend line shows the projected trajectory for GST, PAYGW, and total BAS payable.
- Forecasts become more accurate as more periods of historical data are available.
- Use forecasts to plan cash flow and ensure sufficient funds are held in trust accounts.

### 14.5 Smart Search

The **Search** tab provides natural-language search across your compliance data:

1. Enter a search query in plain English (e.g., "transactions over $10,000 in January").
2. The AI interprets your query and returns relevant results from your ledger, periods, BAS returns, and obligations.
3. Falls back to keyword search when the AI API is not available.

---

## 15. Regulator Portal

The **Regulator Portal** provides read-only access for regulatory oversight by auditors from the ATO, ASIC, or other regulatory bodies.

### 15.1 What Regulators Can See

The portal displays:

- **Compliance Overview** -- Summary cards showing open periods, evidence pack count, active alerts, and overdue obligations.
- **Periods** -- Full list of all periods with status, date ranges, and linked BAS returns.
- **Audit Trail** -- The 10 most recent audit log entries showing who did what and when.
- **Obligations** -- All tax obligations with due dates and status.
- **Alerts** -- All compliance alerts with severity and acknowledgement status.

### 15.2 What Regulators Cannot Do

The portal is strictly read-only. Regulators cannot:

- Modify any data.
- Create, update, or delete any records.
- Change settings or manage team members.
- Access AI features or demo data management.

A prominent "READ-ONLY ACCESS" badge is displayed at the top of the portal page.

### 15.3 Granting Regulator Access

1. Go to the **Team** page.
2. Invite a new member with the **Regulator (Read-Only)** role.
3. Provide the invite link to the auditor or regulator.

Alternatively, for token-based access without a user account:

1. Navigate to the **Regulator Tokens** page.
2. Generate a time-limited access token.
3. Provide the token to the regulator for temporary read-only access.

---

## 16. Reports and Exports

### 16.1 CSV Exports

Most data tables in ClearCompliance support CSV export:

- **Ledger:** Export all transactions for a period or date range.
- **BAS Returns:** Export BAS summary data.
- **Obligations:** Export the full obligations list.
- **Audit Log:** Export audit trail records.
- **Trust Account Activity:** Export trust account transaction history.

Look for the **Export** or **Download CSV** button on each page.

### 16.2 BAS Print View

To print or save a formatted BAS:

1. Navigate to the **BAS** page.
2. Select the BAS return you want to print.
3. Click **Print View** to open a printer-friendly version of the BAS with all fields laid out in the standard ATO format.
4. Use your browser's print function (Ctrl+P or Cmd+P) to print or save as PDF.

### 16.3 Evidence Pack Downloads

Evidence packs can be downloaded as JSON files from the Evidence page (see Section 9.4). These provide a complete, cryptographically signed record suitable for auditor review.

---

## 17. Troubleshooting

### 17.1 Common Issues

| Problem | Solution |
|---|---|
| **Cannot log in** | Check that your email and password are correct. If you have MFA enabled, ensure you are using the current code from your authenticator app. Try resetting your password from the login page. |
| **Integration sync fails** | Go to the Integrations page and check the integration status. Try disconnecting and reconnecting the integration. Ensure your credentials or OAuth tokens have not expired. |
| **BAS shows $0 payable** | Ensure your period has transactions imported. Check that the correct period is selected. Verify that tax allocations have been calculated on the Allocations page. |
| **Anomaly detection shows no results** | Anomaly detection requires at least 3 periods of historical data. Ensure you have locked sufficient periods. |
| **Trust account balance does not match expected amount** | Run a reconciliation from the Reconciliation page. Check the Allocations page for allocation gaps. Verify that all transactions are correctly classified. |
| **Evidence pack verification fails** | This indicates potential data integrity issues. Contact support immediately. Do not attempt to regenerate the pack until the issue is investigated. |
| **PayTo payment fails** | Check the payment details in the PayTo page. Ensure the agreement is Active and the payment amount does not exceed the mandate limit. Contact your bank if the issue persists. |
| **Pages are not visible in the sidebar** | Check if Simplified Navigation is enabled in Settings. Toggle it off to see all pages. |
| **Demo data is showing in production** | Only the Owner can toggle between Prototype and Production mode. Go to Settings and check the Data Mode card. |

### 17.2 Performance Tips

- **Use automatic import** rather than manual entry to reduce errors and save time.
- **Lock periods promptly** once all transactions are imported and reviewed. This prevents accidental data modification.
- **Complete ClearLearn courses** to build your team's understanding of compliance obligations.
- **Review anomaly alerts** promptly to catch issues before they compound.
- **Enable MFA** on all accounts to secure your compliance data.

### 17.3 Contacting Support

If you encounter an issue not covered by this guide:

- **Help Panel:** Click the help button (question mark icon) available on most pages for context-specific guidance.
- **AI Chatbot:** Ask the AI assistant on the AI Insights page for help with compliance questions.
- **Email:** Contact support at [support email address].
- **In-App Tour:** Restart the guided tour from Settings to refresh your understanding of the platform.

---

*This guide is current as of Version 1.0 (February 2026). Features and interface elements may change in future updates. For the latest information, refer to the in-app help panels and ClearLearn training courses.*
