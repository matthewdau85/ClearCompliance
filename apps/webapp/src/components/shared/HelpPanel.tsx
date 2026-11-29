// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Help Panel Component (UX-C4)
 *
 * Provides contextual help for each page including:
 * - Purpose of the page
 * - Required inputs
 * - Term definitions
 * - Common mistakes
 * - Acceptance conditions
 *
 * @module @clearcompliance/webapp
 */

import { useState, useRef, useCallback, type ReactNode } from 'react';
import { HelpCircle, X, BookOpen, AlertCircle, CheckCircle, List, Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { useFocusTrap } from '@/hooks/useFocusTrap';

interface HelpContent {
  title: string;
  purpose: string;
  requiredInputs?: Array<{ field: string; description: string }>;
  definitions?: Record<string, string>;
  commonMistakes?: string[];
  acceptanceConditions?: string;
}

// Help content for each page
const HELP_CONTENT: Record<string, HelpContent> = {
  dashboard: {
    title: 'Dashboard',
    purpose:
      'Overview of your compliance status, tax obligations, and quick access to key actions. Monitor open periods, locked periods, tax holdings, and alerts that need attention. The AI Insights widget surfaces anomaly alerts and BAS forecasts. KPI cards and charts are clickable — click to navigate directly to the relevant detail page.',
    requiredInputs: undefined,
    definitions: {
      'Open Periods': 'Periods that are still accepting ledger entries and have not been sealed.',
      'Locked Periods': 'Periods that have been finalized with an immutable snapshot.',
      'Tax Holdings': 'Total balance in designated tax holding accounts.',
      Alerts: 'Compliance issues requiring attention, such as under-allocated tax accounts.',
      'AI Insights':
        'Widget showing anomaly detection alerts and BAS forecast predictions powered by statistical analysis and Claude AI.',
      'KPI Cards':
        'Clickable summary cards that navigate to the relevant page (e.g. click "Open Periods" to go to Periods).',
    },
    commonMistakes: [
      'Ignoring alerts for extended periods',
      'Not reviewing reconciliation status before quarter end',
      'Missing BAS payment deadlines',
      'Overlooking AI anomaly alerts in the Insights widget',
    ],
    acceptanceConditions: 'Dashboard is informational - no specific acceptance criteria.',
  },
  periods: {
    title: 'Periods',
    purpose:
      'Manage accounting periods for tax compliance. Each period captures transactions and obligations for a specific date range (quarter or month). When auto-sweep is enabled, locking a period automatically allocates tax funds from operating to designated tax accounts.',
    requiredInputs: [
      { field: 'Period Type', description: 'QUARTERLY (3 months) or MONTHLY' },
      { field: 'Start Date', description: 'First day of the period (inclusive)' },
      { field: 'End Date', description: 'Last day of the period (inclusive)' },
    ],
    definitions: {
      OPEN: 'Period accepts new ledger entries and can be modified.',
      LOCKED: 'Period is closed and its records cannot be changed.',
      Snapshot: 'A permanent record of all period data taken when it was closed.',
      Version: 'Increments each time a period is reopened, creating an audit trail.',
      'Automatic Tax Transfer':
        'When enabled in Settings, closing a period automatically moves tax funds to dedicated accounts before the snapshot is created.',
    },
    commonMistakes: [
      'Creating overlapping periods',
      'Locking periods before reconciliation is complete',
      'Force-locking periods with significant tax under-allocation',
      'Forgetting to generate evidence packs after locking',
      'Not verifying auto-sweep results after locking',
    ],
    acceptanceConditions:
      'A period is ready to lock when all tax accounts are within the variance threshold (default 1%).',
  },
  'period-detail': {
    title: 'Period Details',
    purpose:
      'View detailed information about a specific period, including reconciliation status, and perform lock/reopen actions.',
    requiredInputs: [
      {
        field: 'Lock Action',
        description: 'Requires all reconciliation variances within threshold',
      },
      { field: 'Reopen Action', description: 'Requires documented reason for audit trail' },
    ],
    definitions: {
      'Balance Check': 'Comparison of expected tax obligations vs what was actually set aside.',
      Difference: 'Gap between expected and actual amounts (positive = over, negative = under).',
      Threshold: 'Maximum acceptable variance percentage (typically 1%).',
      'Force Lock':
        'Override reconciliation checks - should only be used with documented approval.',
    },
    commonMistakes: [
      'Force-locking without proper authorization',
      'Reopening periods frequently (creates audit concerns)',
      'Not reviewing variance details before locking',
      'Ignoring allocation recommendations',
    ],
    acceptanceConditions:
      'Period can be locked when status is BALANCED or all variances are within threshold. For force-lock, documented approval is required.',
  },
  ledger: {
    title: 'Ledger',
    purpose:
      'View and manage ledger entries for compliance tracking. All financial transactions affecting tax obligations are recorded here.',
    requiredInputs: [
      { field: 'Account', description: 'The account this entry affects' },
      { field: 'Period', description: 'The period this entry belongs to' },
      { field: 'Entry Type', description: 'Classification of the transaction' },
      {
        field: 'Amount',
        description: 'Value in cents (positive for debits, negative for credits)',
      },
    ],
    definitions: {
      FUNDING_ALLOCATED: 'Initial capital allocated to the system.',
      PAYROLL_GROSS: 'Gross payroll amount before deductions.',
      PAYGW_WITHHELD: 'PAYG withholding tax deducted from employee wages.',
      GST_COLLECTED: 'GST collected on sales.',
      GST_PAID: 'GST paid on purchases (input credits).',
      BAS_PAYMENT: 'Payment to ATO for BAS obligations.',
      ADJUSTMENT: 'Manual adjustment with documented reason.',
      REVERSAL: 'Correction of a prior entry (must reference original).',
      'Dedicated Tax Account': 'Account reserved for holding tax funds - withdrawals restricted.',
    },
    commonMistakes: [
      'Posting entries to locked periods (will be rejected)',
      'Using wrong entry type for transactions',
      'Not providing descriptions for adjustments',
      'Attempting to withdraw from tax accounts without BAS_PAYMENT type',
    ],
    acceptanceConditions:
      'Entries are valid when posted to an OPEN period with valid account, type, and non-zero amount.',
  },
  evidence: {
    title: 'Evidence Packs',
    purpose:
      'Generate and download cryptographically signed evidence packs for compliance audits. These provide tamper-evident proof of your compliance records. Choose between ZIP (compressed archive) and JSON (machine-readable) download formats.',
    requiredInputs: [
      { field: 'Period', description: 'Must be LOCKED to generate evidence' },
      {
        field: 'Format',
        description:
          'ZIP (compressed archive for storage) or JSON (machine-readable for integrations)',
      },
    ],
    definitions: {
      'Evidence Pack': 'Bundle of files containing period data with cryptographic verification.',
      Manifest: 'Index file listing all pack contents with SHA-256 checksums.',
      'Root Hash': 'Cryptographic fingerprint of all ledger entries and balances.',
      'Audit Chain': 'Hash-linked sequence of audit events proving data integrity.',
      'ZIP Format':
        'Compressed archive containing all evidence files — ideal for archival and manual review.',
      'JSON Format':
        'Machine-readable format suitable for automated processing and integration with external audit tools.',
    },
    commonMistakes: [
      'Attempting to generate for unlocked periods',
      'Not storing evidence packs securely',
      'Modifying evidence pack files (invalidates checksums)',
      'Deleting evidence packs without backup',
      'Using JSON format when ZIP is needed for submission to auditors',
    ],
    acceptanceConditions:
      'Evidence pack is valid when all checksums match and audit chain is intact.',
  },
  integrations: {
    title: 'Integrations',
    purpose:
      'Connect external systems (banks, accounting software, ATO) to automatically import transactions and streamline compliance workflows.',
    requiredInputs: [
      { field: 'Connector Type', description: 'The external system to connect' },
      { field: 'Credentials', description: 'OAuth or API credentials for authentication' },
      { field: 'Account Mapping', description: 'Map external accounts to internal accounts' },
    ],
    definitions: {
      Connector: 'Integration adapter for an external system.',
      Sync: 'Process of fetching and importing data from external system.',
      'Account Mapping': 'Links external account IDs to internal ClearCompliance accounts.',
      OAuth: 'Secure authorization protocol for third-party access.',
    },
    commonMistakes: [
      'Incorrect account mappings causing wrong categorization',
      'Not refreshing expired OAuth tokens',
      'Syncing without reviewing imported transactions',
      'Disconnecting integrations without data backup',
    ],
    acceptanceConditions:
      'Integration is connected when OAuth is authorized and at least one successful sync completed.',
  },
  obligations: {
    title: 'Tax Obligations',
    purpose:
      'Track PAYGW, GST, and BAS obligations against each period. Satisfy obligations when payment is lodged or waive with documented reasoning.',
    requiredInputs: [
      { field: 'Period', description: 'The reporting period this obligation covers' },
      { field: 'Amount', description: 'The dollar amount due for this obligation' },
      { field: 'Due Date', description: 'The ATO deadline for this obligation' },
    ],
    definitions: {
      Obligation: 'A tax payment or lodgment requirement tied to a reporting period.',
      Satisfy: 'Mark an obligation as fulfilled — links to evidence pack when available.',
      Waive: 'Exempt an obligation with a documented reason (e.g. nil activity period).',
      Overdue: 'Obligation past its due date that has not been satisfied or waived.',
    },
    commonMistakes: [
      'Satisfying an obligation without attaching supporting evidence',
      'Missing ATO due dates — review overdue filter regularly',
      'Waiving obligations without proper documentation',
    ],
    acceptanceConditions:
      'All obligations for a period should be SATISFIED or WAIVED before archiving.',
  },
  alerts: {
    title: 'Compliance Alerts',
    purpose:
      'Review compliance alerts triggered by reconciliation variances, overdue obligations, missing evidence, or unauthorized access attempts. Acknowledge alerts after review.',
    requiredInputs: [
      { field: 'Review', description: 'Examine the alert evidence and context' },
      { field: 'Reason', description: 'Provide a reason when acknowledging an alert' },
    ],
    definitions: {
      Alert: 'An automated notification when a compliance rule is triggered.',
      Severity: 'Impact level: INFO, WARNING, ERROR, or CRITICAL.',
      Acknowledge: 'Confirm you have reviewed the alert and taken appropriate action.',
      Evidence: 'The data inputs that caused the alert to fire.',
    },
    commonMistakes: [
      'Acknowledging alerts without investigating root cause',
      'Ignoring WARNING-level alerts that could escalate',
      'Not reviewing reconciliation variances that trigger alerts',
    ],
    acceptanceConditions:
      'All CRITICAL and ERROR alerts should be acknowledged with documented action before period close.',
  },
  incidents: {
    title: 'Security Incidents',
    purpose:
      'Track and resolve security events, data integrity issues, unauthorized access, and compliance breaches. Document root cause and resolution for audit trail.',
    requiredInputs: [
      { field: 'Resolution', description: 'Description of how the incident was resolved' },
      { field: 'Root Cause', description: 'Optional analysis of what caused the incident' },
    ],
    definitions: {
      Incident: 'A security or compliance event requiring investigation and resolution.',
      Severity: 'Impact level: LOW, MEDIUM, HIGH, or CRITICAL.',
      Resolution: 'The corrective action taken to address the incident.',
      'Root Cause': 'The underlying reason the incident occurred.',
    },
    commonMistakes: [
      'Resolving incidents without identifying root cause',
      'Not escalating CRITICAL severity incidents promptly',
      'Closing incidents without verifying the fix is effective',
    ],
    acceptanceConditions:
      'All incidents should be resolved with documented resolution before compliance reporting.',
  },
  bas: {
    title: 'Business Activity Statement (BAS)',
    purpose:
      'Prepare BAS returns for lodgement. The system aggregates PAYGW and GST from your ledger entries and maps each BAS field to its source transactions for full traceability. Lodgement itself happens outside ClearCompliance (ATO Business Portal or your tax agent). AI forecast integration predicts next-period BAS amounts using linear regression on historical locked periods.',
    requiredInputs: [{ field: 'Period', description: 'A LOCKED period to prepare the BAS from' }],
    definitions: {
      W1: 'Total salary, wages and other payments (gross payroll).',
      W2: 'Amount withheld from payments (PAYGW deducted).',
      W4: 'Total PAYGW payable to ATO.',
      '1A (Label 1A)': 'GST on sales — total GST collected from customers.',
      '1B (Label 1B)': 'GST on purchases — input tax credits you can claim.',
      'Label 9': 'Total amount payable or refundable (GST payable + PAYGW).',
      'Field Mapping': 'JSON traceability linking each BAS field to source ledger entry IDs.',
      'Auto-Pay': 'Automatically creates BAS_PAYMENT ledger entries on lodgment.',
      'AI Forecast':
        'Predicts next-period PAYGW and GST amounts using linear regression on historical locked periods. Requires at least 3 locked periods for meaningful predictions.',
    },
    commonMistakes: [
      'Preparing BAS from an OPEN period (must be LOCKED first)',
      'Lodging without reviewing the field breakdown',
      'Not checking that tax account balances cover the total payable',
      'Treating AI forecast predictions as exact — always verify against actual figures',
    ],
    acceptanceConditions:
      'BAS is ready to lodge when all fields reconcile to source entries and the period is LOCKED.',
  },
  'bas-deadlines': {
    title: 'BAS Deadlines & What If You Are Late',
    purpose:
      'Every BAS and super deadline that matters, what happens when you miss one, and what to do about it. Quarterly BAS is due 28 October, 28 February, 28 April and 28 July; monthly BAS is due on the 21st of the following month. Super was due 28 days after quarter end; from 1 July 2026 Payday Super replaces the quarterly super deadlines — see the ClearLearn Payday Super course.',
    requiredInputs: undefined,
    definitions: {
      'Quarterly BAS':
        'Due 28 October (Q1), 28 February (Q2), 28 April (Q3), 28 July (Q4). If a due date falls on a weekend or public holiday, it moves to the next business day.',
      'Monthly BAS': 'Due on the 21st of the following month (e.g. January BAS due 21 February).',
      GIC: 'General Interest Charge — accrues from day 1 late, compounds daily, and is not tax-deductible for amounts incurred on or after 1 July 2025.',
      'Failure to Lodge':
        '$330 per 28-day period, up to 5 periods ($1,650 maximum for small entities).',
      'Default Assessment':
        'If you do not lodge, the ATO lodges for you — estimating from prior periods and third-party data, usually high. Lodging the correct BAS replaces it.',
      'Lockdown DPN':
        'If the BAS is more than 3 months late, a Director Penalty Notice can make directors personally liable with no escape — lodge on time even if you cannot pay.',
    },
    commonMistakes: [
      'Waiting until you can pay before lodging — lodging late is worse than paying late',
      'Assuming a missed deadline only costs GIC — failure-to-lodge penalties and DPN risk stack on top',
      'Ignoring a default assessment instead of lodging the correct BAS to displace it',
    ],
    acceptanceConditions:
      'BAS lodged by its due date; if late, lodged as soon as possible with a payment plan or agent advice in train.',
  },
  ai: {
    title: 'AI Compliance Tools',
    purpose:
      'AI-powered features for compliance: chatbot for questions, anomaly detection using z-score analysis, and BAS forecasting using linear regression on historical data.',
    definitions: {
      'Compliance Chatbot':
        'Ask natural-language questions about your compliance data. Powered by Claude AI with organisation context.',
      'Anomaly Detection':
        'Statistical analysis of PAYGW rates and GST amounts across periods. Flags entries with z-scores exceeding thresholds.',
      'Z-Score':
        'Number of standard deviations from the mean. Values above 2 indicate potential anomalies.',
      'BAS Forecast':
        "Predicts next period's PAYGW and GST based on linear regression of historical locked periods.",
      'Graceful Degradation':
        'AI features work without an API key — falls back to rule-based analysis.',
    },
    commonMistakes: [
      'Relying solely on AI without human review',
      'Running anomaly detection with fewer than 3 periods (insufficient data)',
      'Ignoring high z-score alerts without investigation',
    ],
    acceptanceConditions:
      'AI features provide guidance only. All compliance decisions require human verification.',
  },
  learn: {
    title: 'ClearLearn Education',
    purpose:
      'Compliance training courses covering PAYGW, GST, Superannuation, Evidence Packs, and FBT. Complete lessons, track progress, and earn certificates.',
    requiredInputs: [
      {
        field: 'Seed Courses',
        description: 'Click "Load Courses" to populate built-in training content',
      },
    ],
    definitions: {
      Course: 'A structured learning path with multiple sequential lessons.',
      Lesson: 'An individual training module with content and estimated completion time.',
      Progress: 'Tracks which lessons you have started and completed.',
      Certificate: 'Awarded automatically when all lessons in a course are completed.',
      Difficulty: 'BEGINNER, INTERMEDIATE, or ADVANCED — indicates complexity level.',
    },
    commonMistakes: [
      'Skipping lessons in sequence (later lessons build on earlier ones)',
      'Not loading courses first (click "Load Courses" if the page is empty)',
    ],
    acceptanceConditions: 'Complete all lessons in a course to earn your certificate.',
  },
  audit: {
    title: 'Audit Log',
    purpose:
      'Immutable, hash-chained audit trail for all compliance events. Every create, update, and delete action is recorded with cryptographic verification. Use chain verification to detect any tampering.',
    definitions: {
      'Hash Chain':
        'Each audit entry includes a hash of the previous entry, creating a tamper-evident chain.',
      currentHash: "SHA-256 hash of this event's data combined with the previous hash.",
      previousHash: 'Hash of the preceding audit event — verifies chain integrity.',
      'Chain Verification':
        'Recomputes all hashes to confirm no entries have been modified or deleted.',
      'Entity Type': 'The type of object affected (Period, LedgerEntry, Account, etc.).',
      Actor: 'The user who performed the action.',
    },
    commonMistakes: [
      'Not running chain verification regularly',
      'Ignoring CHAIN BROKEN results — indicates potential data tampering',
    ],
    acceptanceConditions: 'Chain verification should return VALID with all events verified.',
  },
  regulator: {
    title: 'Regulator Portal',
    purpose:
      'Read-only view for regulatory oversight. Provides ATO and other regulators with transparent access to compliance data including periods, obligations, alerts, and audit events — without the ability to modify any records.',
    definitions: {
      'Read-Only': 'Regulators can view all data but cannot create, update, or delete any records.',
      'Compliance Overview':
        'Summary statistics: open periods, evidence packs, active alerts, overdue obligations.',
      'Evidence Packs': 'Count of locked periods with verifiable evidence bundles.',
    },
    commonMistakes: [
      'Sharing regulator access credentials with non-regulator users',
      'Not reviewing what data is visible before granting regulator access',
    ],
    acceptanceConditions:
      'Regulator portal shows accurate, current compliance data in read-only mode.',
  },
  settings: {
    title: 'Settings',
    purpose:
      'View and manage your organisation, user profile, and application configuration. Reset the demo environment with pre-built datasets. Configure auto-sweep (automatic tax allocation on period lock), automated ingestion (connector sync scheduling), and select the applicable tax specification for PAYGW coefficient calculations.',
    definitions: {
      'Organisation ID': 'Unique identifier for your organisation in the system.',
      Role: 'Your access level: OWNER (full access), ADMIN (manage), MEMBER (view/create), REGULATOR (read-only).',
      Tenant: 'The isolated data environment for your organisation.',
      'Demo Reset':
        'Replace all demo data with a pre-built dataset. Choose from Fresh Start, Active Business, or Full Compliance.',
      Dataset: 'A curated set of demo records covering specific features and scenarios.',
      'Auto-Sweep':
        'When enabled, locking a period automatically allocates tax amounts from operating to designated tax accounts.',
      'Automated Ingestion':
        'Schedules connector syncs at a chosen frequency (weekly/fortnightly/monthly), imports transactions, calculates tax, and allocates to trust. Configured in the Automated Ingestion card.',
      'Financial Year Rules':
        'The ATO-published rate tables and thresholds used for tax calculations (PAYGW, GST, Super, FBT, Medicare, PAYGI). Each rule set covers one financial year.',
    },
    commonMistakes: [
      'Resetting demo data during a walkthrough — all current demo data is replaced',
      'Not selecting a dataset before clicking reset',
      'Disabling auto-sweep without a manual allocation workflow in place',
    ],
    acceptanceConditions:
      'Settings page is informational. Demo reset requires OWNER or ADMIN role.',
  },
  tax: {
    title: 'Tax Calculator',
    purpose:
      'Calculate PAYGW withholding using ATO-published NAT 1004 Schedule 1 coefficients, FBT gross-up amounts (Type 1 and Type 2 at 47% rate), and Medicare levy adjustments. Use this tool to verify payroll withholding amounts before posting ledger entries.',
    requiredInputs: [
      { field: 'Gross Earnings', description: 'Weekly gross pay amount for the employee' },
      {
        field: 'Tax Scale',
        description: 'Scale 1 (with TFN) or Scale 2 (no TFN / foreign resident)',
      },
      {
        field: 'STSL Flag',
        description: 'Whether the employee has a Study and Training Support Loan',
      },
      {
        field: 'Tax-Free Threshold',
        description: 'Whether the employee has claimed the tax-free threshold (TFT)',
      },
    ],
    definitions: {
      'Scale 1':
        'Standard resident employees who have provided a TFN. Rates vary by income bracket and TFT claim.',
      'Scale 2':
        'Employees who have not provided a TFN, or foreign residents. Higher withholding rates apply.',
      TFT: 'Tax-Free Threshold — the first $18,200 of annual income is tax-free for Australian residents who claim it.',
      STSL: 'Study and Training Support Loan (formerly HELP/HECS). Additional withholding applies above repayment thresholds.',
      'Coefficient Formula':
        'y = ax - b, where a and b are ATO-published coefficients for the income bracket, x is weekly earnings, and y is weekly withholding.',
      'FBT Gross-Up':
        'Converts the taxable value of a fringe benefit to its pre-tax equivalent. Type 1 (GST credits available) = value x 2.0802; Type 2 (no GST credits) = value x 1.8868.',
      'Medicare Levy':
        'Additional 2% levy on taxable income, with reduced rates for low-income earners and exemptions for specific categories.',
      'NAT 1004':
        'ATO publication "Schedule 1 — Statement of formulas for calculating amounts to be withheld" containing official coefficient tables.',
    },
    commonMistakes: [
      'Using Scale 2 rates for employees who have provided a valid TFN',
      'Forgetting to apply STSL loading when the employee has a study loan',
      'Applying tax-free threshold when the employee has not claimed it on their TFN declaration',
      'Using annual coefficients on weekly amounts without converting the pay period',
      'Not rounding withholding to the nearest dollar as required by ATO rules',
      'Confusing Type 1 and Type 2 FBT gross-up rates',
    ],
    acceptanceConditions:
      'Calculator output matches ATO tax tables for the selected pay period, scale, and income bracket.',
  },
  accounts: {
    title: 'Account Management',
    purpose:
      'Create and manage financial accounts used throughout ClearCompliance. Accounts are categorised by type and can be designated as tax holding accounts with restricted withdrawal rules.',
    requiredInputs: [
      {
        field: 'Account Name',
        description: 'Descriptive name for the account (e.g. "PAYGW Holding")',
      },
      {
        field: 'Account Type',
        description: 'OPERATING, TAX_OBLIGATION, REVENUE, EXPENSE, ASSET, or LIABILITY',
      },
      {
        field: 'Designated Tax Account',
        description: 'Whether this account holds ring-fenced tax funds',
      },
    ],
    definitions: {
      OPERATING: 'General business operating account for day-to-day transactions.',
      TAX_OBLIGATION: 'Account tracking a specific tax liability (PAYGW, GST, Super).',
      REVENUE: 'Income-related account for tracking business revenue.',
      EXPENSE: 'Expense-related account for tracking business costs.',
      ASSET: 'Account representing business assets.',
      LIABILITY: 'Account representing business liabilities other than tax.',
      isDesignatedTaxAccount:
        'Boolean flag that marks an account as a ring-fenced tax holding account. Once set, only BAS_PAYMENT entries can withdraw funds — all other debits are rejected.',
      'One-Way Withdrawal Rule':
        'Designated tax accounts only allow withdrawals via BAS_PAYMENT ledger entries, ensuring tax funds cannot be diverted for other purposes.',
    },
    commonMistakes: [
      'Not marking tax holding accounts as designated — funds can be accidentally withdrawn',
      'Attempting to withdraw from a designated tax account with a non-BAS_PAYMENT entry type',
      'Creating duplicate accounts for the same tax obligation',
      'Using OPERATING type for accounts that should be TAX_OBLIGATION',
    ],
    acceptanceConditions:
      'Account is correctly typed and designated tax flag is set appropriately for its intended purpose.',
  },
  allocations: {
    title: 'Tax Allocations',
    purpose:
      'Calculate and execute tax allocation recommendations for a period. The system analyses PAYGW_WITHHELD, GST_COLLECTED, and SUPER_CONTRIBUTED entries to determine how much should be moved from operating accounts to designated tax accounts. Auto-sweep performs this automatically when a period is locked.',
    requiredInputs: [
      { field: 'Period', description: 'An OPEN period with ledger entries to allocate from' },
      { field: 'Source Account', description: 'Operating account to transfer funds from' },
      { field: 'Target Account', description: 'Designated tax account to receive allocated funds' },
    ],
    definitions: {
      'Allocation Recommendation':
        'System-calculated suggestion for how much tax to allocate based on ledger entries in the period.',
      PAYGW_WITHHELD:
        'Pay As You Go Withholding — tax deducted from employee wages that must be remitted to the ATO.',
      GST_COLLECTED:
        'Goods and Services Tax collected on sales, which must be remitted to the ATO (net of input credits).',
      SUPER_CONTRIBUTED:
        'Superannuation guarantee contributions that must be paid to employee super funds.',
      'Auto-Sweep':
        'When enabled in Settings, locking a period automatically executes all pending allocation recommendations, moving tax funds to designated accounts.',
    },
    commonMistakes: [
      'Executing allocations before all payroll entries for the period are posted',
      'Allocating to non-designated accounts (funds will not be protected)',
      'Running allocations on a LOCKED period (entries cannot be posted)',
      'Ignoring allocation recommendations and manually calculating amounts',
    ],
    acceptanceConditions:
      'All tax obligations for the period are fully allocated — reconciliation variance is within the 1% threshold.',
  },
  reconciliation: {
    title: 'Period Reconciliation',
    purpose:
      'Compare expected tax obligations against actual allocations for a period. Reconciliation checks whether the correct amount of PAYGW, GST, and Super has been set aside. Periods must pass reconciliation (within variance threshold) before they can be locked.',
    requiredInputs: [{ field: 'Period', description: 'The period to reconcile' }],
    definitions: {
      'Expected Amount':
        'Total tax obligation calculated from source entries (e.g. total PAYGW_WITHHELD in the period).',
      'Actual Amount': 'Total funds allocated to the corresponding designated tax account.',
      Variance:
        'Difference between expected and actual amounts, expressed as a percentage. Positive = over-allocated, negative = under-allocated.',
      'Variance Threshold':
        'Maximum acceptable variance (default 1%). Periods with variance exceeding this cannot be locked without force-lock.',
      BALANCED: 'Reconciliation status when all variances are within the threshold.',
      UNBALANCED: 'Reconciliation status when one or more variances exceed the threshold.',
      'Lock Eligibility':
        'A period can be locked when reconciliation status is BALANCED. Force-lock overrides this check but requires documented approval.',
    },
    commonMistakes: [
      'Assuming reconciliation is automatic — you must run it explicitly or enable auto-sweep',
      'Ignoring small variances that accumulate over multiple periods',
      'Force-locking unbalanced periods without investigating the root cause',
      'Not re-running reconciliation after posting additional entries',
    ],
    acceptanceConditions:
      'Reconciliation passes when all tax account variances are within the configured threshold (default 1%).',
  },
  payto: {
    title: 'PayTo Agreements',
    purpose:
      'Manage PayTo payment agreements for ATO tax payments. PayTo enables pre-authorised real-time payments from your bank account, replacing manual BAS payment transfers. Create mandates with BSB/account details and payment frequencies.',
    requiredInputs: [
      { field: 'Agreement Name', description: 'Descriptive name for the payment agreement' },
      { field: 'BSB', description: '6-digit Bank-State-Branch number for the source account' },
      { field: 'Account Number', description: 'Bank account number to debit payments from' },
      {
        field: 'Frequency',
        description: 'Payment frequency: WEEKLY, FORTNIGHTLY, MONTHLY, or QUARTERLY',
      },
      { field: 'Amount', description: 'Maximum payment amount per transaction' },
    ],
    definitions: {
      'PayTo Agreement':
        'A pre-authorised mandate allowing ClearCompliance to initiate real-time payments to the ATO on your behalf.',
      PENDING: 'Agreement created but not yet activated — awaiting bank confirmation.',
      ACTIVE: 'Agreement confirmed and ready to process payments.',
      SUSPENDED: 'Agreement temporarily paused — no payments will be processed.',
      REVOKED: 'Agreement permanently cancelled — must create a new agreement to resume payments.',
      Mandate:
        'The authorisation record that defines payment terms (amount, frequency, account details).',
      'Real-Time Payment':
        'PayTo payments settle instantly via the New Payments Platform (NPP), unlike traditional direct debits.',
    },
    commonMistakes: [
      'Setting up agreements with incorrect BSB or account numbers',
      'Not checking agreement status before relying on auto-payment',
      'Revoking an agreement instead of suspending when a temporary pause is needed',
      'Creating duplicate agreements for the same tax obligation',
    ],
    acceptanceConditions:
      'PayTo agreement is ACTIVE and linked to the correct bank account with appropriate payment limits.',
  },
  trust: {
    title: 'Trust Accounts',
    purpose:
      'Manage designated tax holding (trust) accounts that ring-fence tax funds until they are paid to the ATO. Trust accounts enforce a one-way withdrawal rule — only BAS_PAYMENT entries can withdraw funds. The auto-sweep feature automatically funds trust accounts when periods are locked.',
    requiredInputs: [
      { field: 'Trust Account BSB', description: 'BSB for the designated trust account' },
      { field: 'Trust Account Number', description: 'Account number for the trust account' },
      { field: 'Trust Account Name', description: 'Descriptive name (e.g. "ATO Tax Holding")' },
    ],
    definitions: {
      'Trust Account':
        'A designated holding account where tax funds are ring-fenced until ATO payment is due.',
      'One-Way Withdrawal Rule':
        'Only BAS_PAYMENT ledger entries can withdraw from trust accounts. All other debit attempts are rejected by the system.',
      'Auto-Sweep':
        'Automatically transfers calculated tax amounts from operating accounts to trust accounts when a period is locked.',
      Funding:
        'The process of transferring money into a trust account, either manually or via auto-sweep.',
      'Ring-Fencing': 'Isolating tax funds so they cannot be used for operational expenses.',
    },
    commonMistakes: [
      'Attempting to withdraw trust funds for non-tax purposes (system will reject)',
      'Not enabling auto-sweep, leading to unfunded trust accounts',
      'Confusing trust account balances with available operating funds',
      'Setting up trust accounts without the designated tax flag',
    ],
    acceptanceConditions:
      'Trust account is funded with sufficient balance to cover upcoming BAS obligations.',
  },
  agents: {
    title: 'Agent Client Management',
    purpose:
      'Manage API agent access for tax agents who oversee multiple client organisations. Agents receive scoped JWT tokens that grant access to specific client data. Configure access levels to control what each agent can view and modify.',
    requiredInputs: [
      { field: 'Agent Name', description: 'Name of the tax agent or firm' },
      {
        field: 'Access Level',
        description: 'Scope of access: read-only, prepare, or full management',
      },
      { field: 'Client Organisations', description: 'Which organisations the agent can access' },
    ],
    definitions: {
      'API Agent':
        'An external user (typically a tax agent) with programmatic access to client compliance data.',
      'Scoped Token':
        'A JWT token that restricts access to specific organisations and permission levels.',
      'Access Level':
        'Controls what the agent can do: view data, prepare BAS, or manage the full compliance workflow.',
      'Client Management':
        'The ability for a tax agent to manage compliance across multiple client organisations from a single interface.',
    },
    commonMistakes: [
      'Granting full management access when read-only would suffice',
      'Not revoking agent tokens when the engagement ends',
      'Sharing agent credentials between multiple staff members',
      'Forgetting to scope tokens to specific client organisations',
    ],
    acceptanceConditions:
      'Agent has correctly scoped access to only their assigned client organisations with appropriate permission levels.',
  },
  tokens: {
    title: 'Regulator Tokens',
    purpose:
      'Create and manage read-only access tokens for ATO auditors and other regulators. These tokens provide transparent access to compliance data without the ability to modify records, supporting regulatory oversight requirements.',
    requiredInputs: [
      {
        field: 'Token Name',
        description: 'Descriptive label for the token (e.g. "ATO Audit Q3 2026")',
      },
      {
        field: 'Expiry',
        description: 'Token expiration date — should match the audit engagement period',
      },
    ],
    definitions: {
      'Regulator Token': 'A read-only JWT token that grants auditors access to compliance data.',
      'Read-Only Access':
        'Token holders can view all compliance data but cannot create, update, or delete any records.',
      Expiry: 'Tokens automatically become invalid after their expiration date.',
      Revocation:
        'Manually invalidate a token before its expiry date if access is no longer needed.',
    },
    commonMistakes: [
      'Setting token expiry too far in the future — use the audit engagement end date',
      'Not revoking tokens after the audit is complete',
      'Issuing tokens with broader access than the regulator requires',
      'Losing track of active tokens — review the token list regularly',
    ],
    acceptanceConditions:
      'Token is active, correctly scoped to the audit period, and provides read-only access only.',
  },
  'regulator-tokens': {
    title: 'Regulator Tokens',
    purpose:
      'Issue and manage read-only access tokens for ATO auditors and other regulators. A token lets an auditor view your compliance data without a user login and without any ability to change records. This page is owner-only: only the organisation owner can issue or revoke tokens.',
    requiredInputs: [
      {
        field: 'Token Name',
        description: 'Descriptive label for the token (e.g. "ATO Audit Q3 2026")',
      },
      {
        field: 'Expiry',
        description: 'Token expiration date — should match the audit engagement period',
      },
    ],
    definitions: {
      'Regulator Token': 'A read-only JWT token that grants an auditor access to compliance data.',
      'Read-Only Access':
        'Token holders can view compliance data but cannot create, update, or delete any records.',
      'One-Time Display':
        'The full token value is shown once, immediately after issue. It cannot be retrieved again — copy and store it then.',
      Expiry: 'Tokens automatically become invalid after their expiration date.',
      Revocation:
        'Manually invalidate a token before its expiry date if access is no longer needed.',
      'Last Used / Uses':
        'When the token was last used and how many times, so you can tell whether an audit is actually using it.',
    },
    commonMistakes: [
      'Not saving the token when it is first shown — it cannot be retrieved again',
      'Setting token expiry too far in the future — use the audit engagement end date',
      'Not revoking tokens after the audit is complete',
      'Issuing tokens with broader access than the regulator requires',
    ],
    acceptanceConditions:
      'Token is active, correctly scoped to the audit period, and provides read-only access only.',
  },
  'ato-monitor': {
    title: 'ATO Monitor',
    purpose:
      'Watch ATO web pages for changes and check the health of the ATO pages ClearCompliance tracks. Add the ATO URLs you care about, trigger a check on demand, and review the event history when a page changes. This page is owner-only.',
    requiredInputs: [
      { field: 'Monitored URL', description: 'The ATO page URL to watch for changes' },
      { field: 'Check', description: 'Trigger a manual check, or wait for the scheduled check' },
    ],
    definitions: {
      Healthy: 'The monitored page was reached and its content matches the last known version.',
      Changed:
        'The monitored page content changed since the last check — review the event to see what moved.',
      Error:
        'The page could not be reached or checked — it may be down, moved, or blocking automated checks.',
      'Event History':
        'The log of past checks: when each ran, what it found, and whether the page changed.',
    },
    commonMistakes: [
      'Monitoring a page that requires login — only public ATO pages can be checked',
      'Ignoring a "Changed" event on a page whose rates or thresholds feed your BAS figures',
      'Adding the same URL twice instead of checking the existing monitor',
    ],
    acceptanceConditions:
      'Each monitored URL has a recent successful check, and any "Changed" event has been reviewed.',
  },
  profile: {
    title: 'User Profile',
    purpose:
      'View your user profile including name, email, assigned role, and a summary of your permissions. Understand what actions your role allows within the system.',
    definitions: {
      OWNER:
        'Full system access including organisation settings, user management, and all compliance operations. Can manage org settings (ORG_SETTINGS_MANAGE is OWNER-only).',
      ADMIN:
        'Can manage users, prepare and lodge BAS, manage PayTo agreements, and perform most compliance operations.',
      MEMBER:
        'Can view data, create ledger entries, and perform day-to-day compliance tasks. Cannot manage users or organisation settings.',
      REGULATOR:
        'Read-only access to all compliance data. Cannot create, update, or delete any records.',
      Permissions:
        'The specific actions your role allows, such as BAS_PREPARE, BAS_LODGE, PAYTO_MANAGE, etc.',
    },
    commonMistakes: [
      'Assuming ADMIN has the same permissions as OWNER (OWNER has exclusive org settings access)',
      'Not checking your role before attempting restricted actions',
      'Requesting a higher role than needed for your responsibilities',
    ],
    acceptanceConditions: 'Profile displays accurate role and permissions for the current user.',
  },
  wizard: {
    title: 'Startup Wizard',
    purpose:
      'Six-step onboarding wizard that guides new users through initial setup: Welcome, Connect (integrations), Auto-Ingest (automated ingestion configuration), PayTo Setup (payment agreements), Education (ClearLearn courses), and Ready (go-live checklist). Complete all steps to unlock the full dashboard.',
    definitions: {
      'Step 1 — Welcome':
        'Introduction to ClearCompliance and overview of what the wizard will configure.',
      'Step 2 — Connect':
        'Connect your accounting software, bank feeds, and payroll system via the integrations panel.',
      'Step 3 — Auto-Ingest':
        'Configure automated ingestion — set sweep frequency (weekly/fortnightly/monthly) and select which tax types to process.',
      'Step 4 — PayTo Setup': 'Configure PayTo payment agreements for automated ATO tax payments.',
      'Step 5 — Education':
        'Recommended ClearLearn courses to build compliance knowledge before going live.',
      'Step 6 — Ready':
        'Final checklist confirming all setup steps are complete. Marks wizardCompletedAt on the organisation.',
    },
    commonMistakes: [
      'Skipping the Connect step — integrations can be added later but data import will be delayed',
      'Skipping Auto-Ingest setup — transactions will need to be imported manually each period',
      'Skipping PayTo setup — manual BAS payments will be required until configured',
      'Not completing the Education step — foundational compliance knowledge reduces errors',
      'Re-running the wizard after completion (it only needs to run once)',
    ],
    acceptanceConditions:
      'All six steps are completed and wizardCompletedAt is set on the organisation record.',
  },
  'auto-ingest': {
    title: 'Automated Ingestion',
    purpose:
      'Automated ingestion syncs your connected integrations (bank feeds, accounting software, payroll), imports new transactions into the ledger, calculates applicable tax (PAYGW, GST, Super), and allocates funds to designated trust accounts — all on a configurable schedule. Configure the sweep frequency (weekly, fortnightly, or monthly) and choose which tax types to process. Runs can also be triggered manually via the Dashboard widget or the API.',
    requiredInputs: [
      {
        field: 'Auto-Ingest Enabled',
        description: 'Toggle on to activate scheduled ingestion runs',
      },
      {
        field: 'Sweep Frequency',
        description: 'How often the pipeline runs: WEEKLY, FORTNIGHTLY, or MONTHLY',
      },
      {
        field: 'Enabled Tax Types',
        description: 'Which tax types to calculate and allocate (e.g. PAYGW, GST)',
      },
    ],
    definitions: {
      'Ingest Sweep':
        'The end-to-end pipeline: connector sync, transaction import, tax calculation, and trust account allocation.',
      'Sweep Frequency':
        'How often the automated pipeline executes — WEEKLY, FORTNIGHTLY, or MONTHLY.',
      'triggeredBy — SCHEDULED':
        'The run was started automatically by the daily scheduler task when the configured frequency interval elapsed.',
      'triggeredBy — MANUAL':
        'The run was started by a user clicking "Run Now" on the Dashboard or calling POST /ingest-sweep/trigger.',
      IngestSweepLog:
        'Audit record of each pipeline run, including status, duration, records processed, and any errors.',
      'Run History':
        'View past ingest-sweep runs via GET /ingest-sweep/history or the Dashboard widget. Each entry shows when it ran, who triggered it, and the outcome.',
    },
    commonMistakes: [
      'Enabling auto-ingest without any connected integrations — the sweep will succeed but import zero transactions',
      'Setting frequency too high (e.g. weekly) when transaction volume is low — monthly may suffice',
      'Not reviewing sweep history after the first run to confirm transactions imported correctly',
      'Disabling auto-ingest without a manual ingestion workflow in place',
    ],
    acceptanceConditions:
      'Auto-ingest is configured with at least one connected integration, a sweep frequency selected, and the first run completes successfully with imported transactions visible in the ledger.',
  },
};

interface HelpSectionProps {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: ReactNode;
}

function HelpSection({ title, icon: Icon, children }: HelpSectionProps) {
  return (
    <div className="space-y-2">
      <h4 className="flex items-center gap-2 font-medium text-sm">
        <Icon className="h-4 w-4 text-muted-foreground" />
        {title}
      </h4>
      <div className="text-sm text-muted-foreground pl-6">{children}</div>
    </div>
  );
}

interface HelpPanelProps {
  pageId: string;
  className?: string;
}

export function HelpPanel({ pageId, className }: HelpPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closePanel = useCallback(() => setIsOpen(false), []);
  useFocusTrap(panelRef, isOpen, closePanel);
  const content = HELP_CONTENT[pageId];

  if (!content) {
    return null;
  }

  return (
    <>
      {/* Help Button */}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsOpen(true)}
        className={cn('text-muted-foreground hover:text-foreground', className)}
        title="Help"
      >
        <HelpCircle className="h-5 w-5" />
      </Button>

      {/* Help Panel Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/20" onClick={closePanel} />

          {/* Panel */}
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Help: ${content.title}`}
            className="relative w-full max-w-md bg-background border-l shadow-xl overflow-y-auto"
          >
            {/* Header */}
            <div className="sticky top-0 bg-background border-b px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">Help: {content.title}</h3>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Purpose */}
              <HelpSection title="Purpose" icon={Info}>
                <p>{content.purpose}</p>
              </HelpSection>

              {/* Required Inputs */}
              {content.requiredInputs && content.requiredInputs.length > 0 && (
                <HelpSection title="Required Inputs" icon={List}>
                  <ul className="space-y-2">
                    {content.requiredInputs.map((input) => (
                      <li key={input.field}>
                        <span className="font-medium">{input.field}:</span> {input.description}
                      </li>
                    ))}
                  </ul>
                </HelpSection>
              )}

              {/* Definitions */}
              {content.definitions && Object.keys(content.definitions).length > 0 && (
                <HelpSection title="Definitions" icon={BookOpen}>
                  <dl className="space-y-2">
                    {Object.entries(content.definitions).map(([term, definition]) => (
                      <div key={term}>
                        <dt className="font-medium">{term}</dt>
                        <dd className="text-muted-foreground">{definition}</dd>
                      </div>
                    ))}
                  </dl>
                </HelpSection>
              )}

              {/* Common Mistakes */}
              {content.commonMistakes && content.commonMistakes.length > 0 && (
                <HelpSection title="Common Mistakes" icon={AlertCircle}>
                  <ul className="space-y-1">
                    {content.commonMistakes.map((mistake, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-red-500 mt-1">-</span>
                        {mistake}
                      </li>
                    ))}
                  </ul>
                </HelpSection>
              )}

              {/* Acceptance Conditions */}
              {content.acceptanceConditions && (
                <HelpSection title="Acceptance Conditions" icon={CheckCircle}>
                  <p>{content.acceptanceConditions}</p>
                </HelpSection>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Export help content for potential reuse
export { HELP_CONTENT, type HelpContent };
