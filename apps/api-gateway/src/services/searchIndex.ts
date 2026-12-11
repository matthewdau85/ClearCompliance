// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Search Index — Help articles + Learn matching helpers
 *
 * Global search (`routes/search.ts`) used to index only database
 * records (Period, LedgerEntry, EvidencePack, AuditLog, Account,
 * Obligation, Alert, Incident), so Ctrl+K could not answer "when is
 * my BAS due?" or "what is GIC?".
 *
 * This module is the searchable side of the Help Centre and Learn:
 *
 * - `HELP_SEARCH_INDEX` mirrors the `HELP_CONTENT` keys in
 *   `apps/webapp/src/components/shared/HelpPanel.tsx` (title + a
 *   one-line purpose + keywords/synonyms). It is a mirror, not the
 *   source of truth: HelpPanel still renders the full article. Keep
 *   the two in sync when a help key is added or renamed — the test
 *   asserts the index covers every HELP_CONTENT key.
 * - `searchHelpIndex()` is the pure scorer (unit-tested here).
 * - `learnWordConditions()` builds the Prisma where-clause that
 *   matches ALL significant query words across the Learn title /
 *   description / content fields, so "when is my BAS due" finds the
 *   BAS due-dates lesson and "gic" finds the cost-of-debt lesson.
 *
 * @module @clearcompliance/api-gateway
 */

export interface HelpSearchEntry {
  /** HELP_CONTENT key / HelpPage section id. */
  id: string;
  title: string;
  purpose: string;
  /** Synonyms and phrases users type, e.g. "bas due", "gic". */
  keywords: string[];
}

export const HELP_SEARCH_INDEX: HelpSearchEntry[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    purpose: 'Overview of compliance status, obligations and alerts.',
    keywords: ['dashboard', 'overview', 'kpi', 'home'],
  },
  {
    id: 'periods',
    title: 'Periods',
    purpose: 'Manage quarterly or monthly accounting periods.',
    keywords: ['period', 'quarter', 'month', 'create period', 'lock period', 'reopen'],
  },
  {
    id: 'period-detail',
    title: 'Period Details',
    purpose: 'One period in detail: reconciliation, lock and reopen.',
    keywords: ['period detail', 'reconciliation', 'lock', 'reopen', 'force lock', 'variance'],
  },
  {
    id: 'ledger',
    title: 'Ledger',
    purpose: 'Ledger entries for every transaction affecting tax.',
    keywords: ['ledger', 'entries', 'transaction', 'journal'],
  },
  {
    id: 'evidence',
    title: 'Evidence Packs',
    purpose: 'Tamper-evident evidence packs for a locked period.',
    keywords: ['evidence', 'evidence pack', 'audit trail', 'hash chain', 'download evidence'],
  },
  {
    id: 'integrations',
    title: 'Integrations',
    purpose: 'Connect Xero, MYOB, QuickBooks, payroll and bank feeds.',
    keywords: ['integration', 'xero', 'myob', 'quickbooks', 'connect', 'sync'],
  },
  {
    id: 'obligations',
    title: 'Obligations',
    purpose: 'What you owe, when it is due, and whether it is funded.',
    keywords: ['obligation', 'what do i owe', 'due', 'overdue', 'funded', 'shortfall'],
  },
  {
    id: 'alerts',
    title: 'Alerts',
    purpose: 'Warnings about deadlines, variances and missing evidence.',
    keywords: ['alert', 'warning', 'notification', 'deadline reminder'],
  },
  {
    id: 'incidents',
    title: 'Incidents',
    purpose: 'Security and compliance incidents, and how they were handled.',
    keywords: ['incident', 'breach', 'security', 'error'],
  },
  {
    id: 'bas',
    title: 'Business Activity Statement (BAS)',
    purpose: 'Prepare BAS returns for lodgement, field by field.',
    keywords: [
      'bas',
      'business activity statement',
      'w1',
      'w2',
      '1a',
      '1b',
      'label 9',
      'gst on sales',
      'paygw',
    ],
  },
  {
    id: 'bas-deadlines',
    title: 'BAS Deadlines & What If You Are Late',
    purpose: 'BAS and super due dates, and what happens when you miss one.',
    keywords: [
      'bas due',
      'due date',
      'deadline',
      'late',
      'overdue',
      'missed deadline',
      'when is my bas due',
      'failure to lodge',
      'gic',
      'general interest charge',
      'payday super',
      'lockdown dpn',
      'default assessment',
    ],
  },
  {
    id: 'ai',
    title: 'AI Assistant',
    purpose: 'AI chat, search, categorisation and anomaly insights.',
    keywords: ['ai', 'assistant', 'chatbot', 'anomaly', 'forecast'],
  },
  {
    id: 'learn',
    title: 'ClearLearn',
    purpose: 'Compliance training courses, lessons and certificates.',
    keywords: ['learn', 'course', 'training', 'lesson', 'certificate', 'payday super', 'gic'],
  },
  {
    id: 'audit',
    title: 'Audit Log',
    purpose: 'Every action, hash-chained, in order.',
    keywords: ['audit', 'audit log', 'history', 'who did what'],
  },
  {
    id: 'regulator',
    title: 'Regulator Portal',
    purpose: 'Read-only regulator access to your compliance data.',
    keywords: ['regulator', 'auditor', 'ato audit', 'portal'],
  },
  {
    id: 'settings',
    title: 'Settings',
    purpose: 'Organisation settings, tax types, auto-sweep and users.',
    keywords: ['settings', 'organisation settings', 'auto-sweep', 'tax types'],
  },
  {
    id: 'tax',
    title: 'Tax Calculator',
    purpose: 'PAYGW, GST, super and other tax calculations.',
    keywords: ['tax calculator', 'paygw calculator', 'gst calculator', 'calculate'],
  },
  {
    id: 'accounts',
    title: 'Accounts',
    purpose: 'Operating and designated tax accounts.',
    keywords: ['account', 'tax account', 'designated account', 'chart of accounts'],
  },
  {
    id: 'allocations',
    title: 'Allocations',
    purpose: 'Tax set-aside: expected vs allocated, and funding gaps.',
    keywords: ['allocation', 'set aside', 'funding gap', 'sweep'],
  },
  {
    id: 'reconciliation',
    title: 'Reconciliation',
    purpose: 'Expected vs actual tax, variance thresholds, fixes.',
    keywords: ['reconciliation', 'reconcile', 'variance', 'difference'],
  },
  {
    id: 'payto',
    title: 'PayTo',
    purpose: 'PayTo agreements for automated ATO payments.',
    keywords: ['payto', 'direct debit', 'payment agreement', 'mandate'],
  },
  {
    id: 'trust',
    title: 'Trust Accounts',
    purpose: 'Designated tax accounts, the one-way rule, and holds.',
    keywords: ['trust', 'trust account', 'hold', 'one-way rule'],
  },
  {
    id: 'agents',
    title: 'Agent Clients',
    purpose: 'BAS agents: manage client organisations and access.',
    keywords: ['agent', 'client', 'practice', 'multi-client'],
  },
  {
    id: 'tokens',
    title: 'Regulator Tokens',
    purpose: 'Create and manage read-only tokens for auditors.',
    keywords: ['token', 'tokens', 'auditor access', 'issue token', 'revoke'],
  },
  {
    id: 'regulator-tokens',
    title: 'Regulator Tokens',
    purpose: 'Issue and manage read-only tokens for ATO auditors.',
    keywords: [
      'regulator token',
      'regulator tokens',
      'auditor',
      'issue token',
      'revoke token',
      'ato audit',
    ],
  },
  {
    id: 'ato-monitor',
    title: 'ATO Monitor',
    purpose: 'Watch ATO pages for changes and check their health.',
    keywords: ['ato monitor', 'monitor', 'ato page', 'changed', 'health check'],
  },
  {
    id: 'profile',
    title: 'User Profile',
    purpose: 'Your name, email, role and permissions.',
    keywords: ['profile', 'my account', 'role', 'permissions', 'password'],
  },
  {
    id: 'wizard',
    title: 'Startup Wizard',
    purpose: 'First-run setup: connect, ingest, PayTo, education.',
    keywords: ['wizard', 'setup', 'getting started', 'onboarding'],
  },
  {
    id: 'auto-ingest',
    title: 'Automated Ingestion',
    purpose: 'Scheduled sync, import, tax calculation and allocation.',
    keywords: ['auto-ingest', 'ingest', 'auto ingest', 'scheduled sync', 'sweep frequency'],
  },
];

const STOPWORDS = new Set([
  'when',
  'is',
  'my',
  'what',
  'the',
  'how',
  'do',
  'i',
  'a',
  'an',
  'to',
  'of',
  'for',
  'in',
  'on',
  'and',
  'or',
  'me',
  'it',
  'are',
  'can',
  'where',
  'why',
  'am',
  'be',
  'by',
  'with',
  'show',
  'find',
  'get',
  'please',
]);

/** Lowercase words of a query, minus stopwords, minus 1-letter words. */
export function tokenizeQuery(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

export interface HelpSearchHit {
  entry: HelpSearchEntry;
  score: number;
}

/**
 * Score the static help index against a query. Title word +3, keyword
 * word +2, purpose word +1, exact keyword-phrase match +4. Returns the
 * best hits first, highest score wins; no hit scores 0.
 */
export function searchHelpIndex(query: string, limit = 5): HelpSearchHit[] {
  const words = tokenizeQuery(query);
  const lower = query.toLowerCase();
  if (words.length === 0) return [];
  const scored: HelpSearchHit[] = [];
  for (const entry of HELP_SEARCH_INDEX) {
    let score = 0;
    const title = entry.title.toLowerCase();
    const purpose = entry.purpose.toLowerCase();
    const keywordWords = entry.keywords.join(' ').toLowerCase();
    for (const word of words) {
      if (title.includes(word)) score += 3;
      if (keywordWords.includes(word)) score += 2;
      if (purpose.includes(word)) score += 1;
    }
    for (const keyword of entry.keywords) {
      if (keyword.includes(' ') && lower.includes(keyword.toLowerCase())) score += 4;
    }
    if (score > 0) scored.push({ entry, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

/**
 * Prisma where-clause fragment matching ALL significant query words,
 * each word matched against ANY of the given fields (case-insensitive).
 * Used for Learn courses (title, description) and lessons
 * (title, content). Returns null when there is nothing to match.
 */
export function learnWordConditions(
  words: string[],
  fields: string[],
): Record<string, unknown> | null {
  const significant = words.filter((w) => w.length > 1);
  if (significant.length === 0 || fields.length === 0) return null;
  return {
    AND: significant.map((word) => ({
      OR: fields.map((field) => ({ [field]: { contains: word, mode: 'insensitive' } })),
    })),
  };
}
