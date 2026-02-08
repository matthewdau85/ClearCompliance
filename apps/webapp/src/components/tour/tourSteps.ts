/**
 * Tour Step Definitions
 *
 * 22-step guided walkthrough covering all major ClearCompliance features.
 * Each step targets an element via data-tour attribute and specifies
 * which page it belongs to for cross-page navigation.
 *
 * @module @clearcompliance/webapp
 */

export interface TourStep {
  id: string;
  page: string;
  target: string;
  title: string;
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

export const TOUR_STEPS: TourStep[] = [
  // ── Dashboard (steps 1-6) ──
  {
    id: 'sidebar-nav',
    page: '/',
    target: 'sidebar-nav',
    title: 'Navigation',
    content:
      'The sidebar gives you access to all modules — Finance, Compliance, Intelligence, and Admin. Groups collapse for a cleaner view.',
    placement: 'right',
  },
  {
    id: 'navbar-settings',
    page: '/',
    target: 'navbar-settings',
    title: 'Settings & Profile',
    content: 'Access your organisation settings, theme preferences, and demo data controls here.',
    placement: 'bottom',
  },
  {
    id: 'dashboard-stats',
    page: '/',
    target: 'dashboard-stats',
    title: 'At-a-Glance Metrics',
    content:
      'Four cards show open and locked periods, total tax holdings, and active compliance alerts.',
    placement: 'bottom',
  },
  {
    id: 'dashboard-actions',
    page: '/',
    target: 'dashboard-actions',
    title: 'Action Items',
    content:
      'Overdue obligations, unacknowledged alerts, and periods needing attention — all in one place. This is your daily starting point.',
    placement: 'top',
  },
  {
    id: 'dashboard-charts',
    page: '/',
    target: 'dashboard-charts',
    title: 'Compliance Charts',
    content:
      'Visual breakdown of period status, alert severity, and obligation progress. Hover for details.',
    placement: 'top',
  },
  {
    id: 'dashboard-quick-actions',
    page: '/',
    target: 'dashboard-quick-actions',
    title: 'Quick Actions',
    content:
      'Jump straight to key workflows: manage periods, prepare BAS, view alerts, or check AI insights.',
    placement: 'top',
  },

  // ── Periods (steps 7-8) ──
  {
    id: 'periods-header',
    page: '/periods',
    target: 'periods-header',
    title: 'Period Management',
    content:
      'Periods are the core unit — each represents a tax reporting window (monthly or quarterly). Create new periods with the button above.',
    placement: 'bottom',
  },
  {
    id: 'periods-table',
    page: '/periods',
    target: 'periods-table',
    title: 'Period Lifecycle',
    content:
      'Periods move through Open \u2192 Locked \u2192 Archived. Lock a period when its data is final — locked entries become immutable.',
    placement: 'top',
  },

  // ── Ledger (step 9) ──
  {
    id: 'ledger-content',
    page: '/ledger',
    target: 'ledger-content',
    title: 'Ledger Entries',
    content:
      'Every tax transaction is recorded here: PAYGW, GST, Super, adjustments, and reversals. Entries in locked periods cannot be modified.',
    placement: 'top',
  },

  // ── BAS (steps 10-12) ──
  {
    id: 'bas-prepare',
    page: '/bas',
    target: 'bas-prepare',
    title: 'Prepare a BAS',
    content:
      'Select a locked period to generate a BAS return. The system pulls PAYGW (W1/W2/W4) and GST (1A/1B) totals automatically.',
    placement: 'bottom',
  },
  {
    id: 'bas-stepper',
    page: '/bas',
    target: 'bas-stepper',
    title: 'BAS Lifecycle',
    content:
      'Each BAS moves through 4 stages: Prepare \u2192 Record \u2192 Lodge with ATO \u2192 Payment. Track progress here.',
    placement: 'bottom',
  },
  {
    id: 'bas-history',
    page: '/bas',
    target: 'bas-history',
    title: 'BAS History',
    content:
      'View all past BAS returns with their status, ATO lodgement state, and amounts. Click any row to see full details.',
    placement: 'top',
  },

  // ── Alerts (steps 13-14) ──
  {
    id: 'alerts-filters',
    page: '/alerts',
    target: 'alerts-filters',
    title: 'Alert Filters',
    content:
      'Filter by severity (Critical, Error, Warning, Info) and toggle visibility of acknowledged alerts.',
    placement: 'bottom',
  },
  {
    id: 'alerts-list',
    page: '/alerts',
    target: 'alerts-list',
    title: 'Compliance Alerts',
    content:
      'Each alert shows its rule, severity, affected entity, and evidence. Acknowledge alerts after reviewing them.',
    placement: 'top',
  },

  // ── Obligations (step 15) ──
  {
    id: 'obligations-content',
    page: '/obligations',
    target: 'obligations-content',
    title: 'Tax Obligations',
    content:
      'Track upcoming ATO deadlines — BAS lodgement, PAYGW remittance, and Super guarantee payments. Overdue items are highlighted in red.',
    placement: 'top',
  },

  // ── Evidence (step 16) ──
  {
    id: 'evidence-content',
    page: '/evidence',
    target: 'evidence-content',
    title: 'Evidence Packs',
    content:
      'Attach supporting documents to periods for audit readiness. Evidence is cryptographically signed to ensure integrity.',
    placement: 'top',
  },

  // ── AI (steps 17-19) ──
  {
    id: 'ai-chatbot',
    page: '/ai',
    target: 'ai-chatbot',
    title: 'Compliance Chatbot',
    content:
      "Ask questions about your PAYGW rates, BAS deadlines, or GST obligations. The AI uses your organisation's data for context-aware answers.",
    placement: 'bottom',
  },
  {
    id: 'ai-anomaly',
    page: '/ai',
    target: 'ai-anomaly',
    title: 'Anomaly Detection',
    content:
      'Z-score analysis flags unusual PAYGW rates or GST amounts across your periods. Run a scan to check for statistical outliers.',
    placement: 'bottom',
  },
  {
    id: 'ai-forecast',
    page: '/ai',
    target: 'ai-forecast',
    title: 'BAS Forecasting',
    content:
      "Linear regression predicts next quarter's PAYGW and GST based on your historical locked periods. Plan ahead with confidence.",
    placement: 'bottom',
  },

  // ── Learn (step 20) ──
  {
    id: 'learn-courses',
    page: '/learn',
    target: 'learn-courses',
    title: 'ClearLearn Courses',
    content:
      'Self-paced courses on PAYGW, GST, Super, Evidence Packs, and FBT. Complete lessons, pass quizzes, and earn certificates.',
    placement: 'top',
  },

  // ── Settings (steps 21-22) ──
  {
    id: 'settings-features',
    page: '/settings',
    target: 'settings-features',
    title: 'Feature Toggles',
    content:
      'Enable or disable ClearLearn and PayTo modules for your organisation. Only organisation owners can change these settings.',
    placement: 'bottom',
  },
  {
    id: 'settings-demo',
    page: '/settings',
    target: 'settings-demo',
    title: 'Demo Data Controls',
    content:
      'Reset demo data to different datasets (Starter, Active Business, Full Compliance) to explore different scenarios and data volumes.',
    placement: 'top',
  },
];
