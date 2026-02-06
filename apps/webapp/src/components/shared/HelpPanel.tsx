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

import { useState, type ReactNode } from 'react';
import { HelpCircle, X, BookOpen, AlertCircle, CheckCircle, List, Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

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
      'Overview of your compliance status, tax obligations, and quick access to key actions. Monitor open periods, locked periods, tax holdings, and alerts that need attention.',
    requiredInputs: undefined,
    definitions: {
      'Open Periods': 'Periods that are still accepting ledger entries and have not been sealed.',
      'Locked Periods': 'Periods that have been finalized with an immutable snapshot.',
      'Tax Holdings': 'Total balance in designated tax holding accounts.',
      Alerts: 'Compliance issues requiring attention, such as under-allocated tax accounts.',
    },
    commonMistakes: [
      'Ignoring alerts for extended periods',
      'Not reviewing reconciliation status before quarter end',
      'Missing BAS payment deadlines',
    ],
    acceptanceConditions: 'Dashboard is informational - no specific acceptance criteria.',
  },
  periods: {
    title: 'Periods',
    purpose:
      'Manage accounting periods for tax compliance. Each period captures transactions and obligations for a specific date range (quarter or month).',
    requiredInputs: [
      { field: 'Period Type', description: 'QUARTERLY (3 months) or MONTHLY' },
      { field: 'Start Date', description: 'First day of the period (inclusive)' },
      { field: 'End Date', description: 'Last day of the period (inclusive)' },
    ],
    definitions: {
      OPEN: 'Period accepts new ledger entries and can be modified.',
      LOCKED: 'Period is sealed with an immutable cryptographic snapshot.',
      Snapshot: 'Cryptographic record of all period data at the time of locking.',
      Version: 'Increments each time a period is reopened, creating an audit trail.',
    },
    commonMistakes: [
      'Creating overlapping periods',
      'Locking periods before reconciliation is complete',
      'Force-locking periods with significant tax under-allocation',
      'Forgetting to generate evidence packs after locking',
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
      Reconciliation: 'Comparison of expected tax obligations vs actual allocations.',
      Variance:
        'Difference between expected and actual amounts (positive = over, negative = under).',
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
      'Designated Tax Account': 'Account reserved for tax holdings - withdrawals restricted.',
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
      'Generate and download cryptographically signed evidence packs for compliance audits. These provide tamper-evident proof of your compliance records.',
    requiredInputs: [{ field: 'Period', description: 'Must be LOCKED to generate evidence' }],
    definitions: {
      'Evidence Pack': 'Bundle of files containing period data with cryptographic verification.',
      Manifest: 'Index file listing all pack contents with SHA-256 checksums.',
      'Root Hash': 'Cryptographic fingerprint of all ledger entries and balances.',
      'Audit Chain': 'Hash-linked sequence of audit events proving data integrity.',
    },
    commonMistakes: [
      'Attempting to generate for unlocked periods',
      'Not storing evidence packs securely',
      'Modifying evidence pack files (invalidates checksums)',
      'Deleting evidence packs without backup',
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
      Obligation: 'A tax payment or lodgement requirement tied to a reporting period.',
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
          <div className="absolute inset-0 bg-black/20" onClick={() => setIsOpen(false)} />

          {/* Panel */}
          <div className="relative w-full max-w-md bg-background border-l shadow-xl overflow-y-auto">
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
