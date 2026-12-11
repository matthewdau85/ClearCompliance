// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Global Search Component (UX-C7)
 *
 * Provides global search across all compliance objects:
 * - Periods, Ledger Entries, Evidence Packs, Audit Logs
 * - Accounts, Obligations, Alerts, Incidents
 * - Integrations, BAS Returns, Courses
 *
 * @module @clearcompliance/webapp
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Calendar,
  BookOpen,
  FileCheck,
  ScrollText,
  Wallet,
  X,
  Loader2,
  ClipboardCheck,
  AlertTriangle,
  ShieldAlert,
  Plug,
  Receipt,
  GraduationCap,
  Settings,
  Brain,
  Scale,
  Calculator,
  ArrowRightLeft,
  Shield,
  HelpCircle,
  LayoutDashboard,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface SearchResult {
  type:
    | 'Period'
    | 'LedgerEntry'
    | 'EvidencePack'
    | 'AuditLog'
    | 'Account'
    | 'Obligation'
    | 'Alert'
    | 'Incident'
    | 'Page'
    | 'HelpArticle'
    | 'LearnCourse'
    | 'LearnLesson';
  id: string;
  title: string;
  subtitle?: string;
  metadata?: Record<string, unknown>;
}

interface SearchResponse {
  query: string;
  results: SearchResult[];
  totalResults: number;
}

interface AiSearchResponse {
  query: string;
  interpretation: string;
  results: Array<{
    id: string;
    entryType: string;
    amountCents: number;
    description: string | null;
  }>;
}

const typeIcons: Record<string, typeof Calendar> = {
  Period: Calendar,
  LedgerEntry: BookOpen,
  EvidencePack: FileCheck,
  AuditLog: ScrollText,
  Account: Wallet,
  Obligation: ClipboardCheck,
  Alert: AlertTriangle,
  Incident: ShieldAlert,
  Page: LayoutDashboard,
  HelpArticle: HelpCircle,
  LearnCourse: GraduationCap,
  LearnLesson: BookOpen,
};

const typeColors: Record<string, string> = {
  Period: 'bg-blue-100 text-blue-700',
  LedgerEntry: 'bg-green-100 text-green-700',
  EvidencePack: 'bg-purple-100 text-purple-700',
  AuditLog: 'bg-amber-100 text-amber-700',
  Account: 'bg-slate-100 text-slate-700',
  Obligation: 'bg-orange-100 text-orange-700',
  Alert: 'bg-red-100 text-red-700',
  Incident: 'bg-rose-100 text-rose-700',
  Page: 'bg-indigo-100 text-indigo-700',
  HelpArticle: 'bg-teal-100 text-teal-700',
  LearnCourse: 'bg-sky-100 text-sky-700',
  LearnLesson: 'bg-cyan-100 text-cyan-700',
};

function getResultPath(result: SearchResult): string {
  switch (result.type) {
    case 'Period':
      return `/periods/${result.id}`;
    case 'LedgerEntry':
      return `/ledger?entryId=${result.id}&periodId=${result.metadata?.periodId}`;
    case 'EvidencePack':
      return `/evidence?periodId=${result.id}`;
    case 'AuditLog':
      return '/audit';
    case 'Account':
      return `/ledger?accountId=${result.id}`;
    case 'Obligation':
      return '/obligations';
    case 'Alert':
      return '/alerts';
    case 'Incident':
      return '/incidents';
    case 'Page':
      return result.id;
    case 'HelpArticle':
      // search.ts sets metadata.route '/help'; LearnPage/HelpPage hold
      // selection in local state, so deep-linking to a section is not
      // supported — land on the section list page.
      return typeof result.metadata?.route === 'string' ? result.metadata.route : '/help';
    case 'LearnCourse':
    case 'LearnLesson':
      return typeof result.metadata?.route === 'string' ? result.metadata.route : '/learn';
    default:
      return '/';
  }
}

// Simple debounce hook
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

// All navigable pages for instant page search
const pages = [
  {
    title: 'Dashboard',
    path: '/',
    keywords: ['home', 'overview', 'dashboard'],
    icon: LayoutDashboard,
  },
  {
    title: 'Periods',
    path: '/periods',
    keywords: ['period', 'quarter', 'monthly', 'lock'],
    icon: Calendar,
  },
  {
    title: 'Ledger',
    path: '/ledger',
    keywords: ['ledger', 'entry', 'journal', 'transaction'],
    icon: BookOpen,
  },
  {
    title: 'Accounts',
    path: '/accounts',
    keywords: ['account', 'chart', 'tax', 'operating'],
    icon: Wallet,
  },
  {
    title: 'Tax Calculator',
    path: '/tax',
    keywords: ['tax', 'paygw', 'fbt', 'calculator', 'coefficient', 'withholding'],
    icon: Calculator,
  },
  {
    title: 'Allocations',
    path: '/allocations',
    keywords: ['allocation', 'allocate', 'funding'],
    icon: ArrowRightLeft,
  },
  {
    title: 'Reconciliation',
    path: '/reconciliation',
    keywords: ['reconciliation', 'reconcile', 'variance', 'balance'],
    icon: Scale,
  },
  {
    title: 'BAS',
    path: '/bas',
    keywords: ['bas', 'business activity', 'gst', 'lodge', 'ato'],
    icon: Receipt,
  },
  {
    title: 'Evidence Packs',
    path: '/evidence',
    keywords: ['evidence', 'pack', 'audit', 'compliance', 'proof'],
    icon: FileCheck,
  },
  {
    title: 'Integrations',
    path: '/integrations',
    keywords: ['integration', 'connector', 'xero', 'myob', 'bank', 'basiq', 'quickbooks'],
    icon: Plug,
  },
  {
    title: 'Obligations',
    path: '/obligations',
    keywords: ['obligation', 'compliance', 'due', 'satisfy', 'waive'],
    icon: ClipboardCheck,
  },
  {
    title: 'Alerts',
    path: '/alerts',
    keywords: ['alert', 'warning', 'notification', 'breach'],
    icon: AlertTriangle,
  },
  {
    title: 'Incidents',
    path: '/incidents',
    keywords: ['incident', 'breach', 'issue', 'resolve'],
    icon: ShieldAlert,
  },
  {
    title: 'AI Intelligence',
    path: '/ai',
    keywords: ['ai', 'anomaly', 'forecast', 'chatbot', 'smart', 'intelligence'],
    icon: Brain,
  },
  {
    title: 'ClearLearn',
    path: '/learn',
    keywords: ['learn', 'course', 'training', 'education', 'certificate'],
    icon: GraduationCap,
  },
  {
    title: 'Audit Log',
    path: '/audit',
    keywords: ['audit', 'log', 'trail', 'history', 'event'],
    icon: ScrollText,
  },
  {
    title: 'Regulator Portal',
    path: '/regulator',
    keywords: ['regulator', 'portal', 'readonly', 'token'],
    icon: Shield,
  },
  {
    title: 'Settings',
    path: '/settings',
    keywords: ['settings', 'preferences', 'theme', 'organisation', 'profile'],
    icon: Settings,
  },
  {
    title: 'Help',
    path: '/help',
    keywords: ['help', 'support', 'documentation', 'guide'],
    icon: HelpCircle,
  },
];

export function GlobalSearch() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [aiMode, setAiMode] = useState(false);
  const [aiInterpretation, setAiInterpretation] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const debouncedQuery = useDebounce(query, 300);

  // Search when debounced query changes
  useEffect(() => {
    if (debouncedQuery.length < 2) {
      setResults([]);
      setAiInterpretation('');
      return;
    }

    const search = async () => {
      setIsLoading(true);
      setAiInterpretation('');
      try {
        const baseUrl = window.desktop?.apiUrl || import.meta.env.VITE_API_URL || '';

        if (aiMode) {
          // AI-powered search
          const response = await fetch(`${baseUrl}/v1/ai/search`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Organisation-Id': 'demo_org_clearcompliance_v1',
              'X-User-Id': 'demo_user_admin',
            },
            body: JSON.stringify({ query: debouncedQuery }),
          });

          if (response.ok) {
            const data: AiSearchResponse = await response.json();
            setAiInterpretation(data.interpretation);
            // Map AI results into SearchResult format
            const aiResults: SearchResult[] = data.results.map((r) => ({
              type: 'LedgerEntry' as const,
              id: r.id,
              title: `${r.entryType}: $${(Math.abs(r.amountCents) / 100).toLocaleString('en-AU', { minimumFractionDigits: 2 })}`,
              subtitle: r.description || undefined,
            }));
            setResults(aiResults);
          } else {
            setResults(getDemoResults(debouncedQuery));
          }
        } else {
          // Standard search
          const response = await fetch(
            `${baseUrl}/v1/search?q=${encodeURIComponent(debouncedQuery)}&limit=20`,
            {
              headers: {
                'Content-Type': 'application/json',
                'X-Organisation-Id': 'demo_org_clearcompliance_v1',
                'X-User-Id': 'demo_user_admin',
              },
            },
          );

          if (response.ok) {
            const data: SearchResponse = await response.json();
            // Merge page results with API results
            const pageResults = getPageResults(debouncedQuery);
            setResults([...pageResults, ...data.results]);
          } else {
            setResults(getDemoResults(debouncedQuery));
          }
        }
      } catch {
        setResults(getDemoResults(debouncedQuery));
      } finally {
        setIsLoading(false);
      }
    };

    search();
  }, [debouncedQuery, aiMode]);

  // Keyboard shortcut to open search (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(true);
        setTimeout(() => inputRef.current?.focus(), 100);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Handle keyboard navigation in results
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' && results[selectedIndex]) {
        e.preventDefault();
        handleSelect(results[selectedIndex]);
      }
    },
    [results, selectedIndex],
  );

  const handleSelect = (result: SearchResult) => {
    setIsOpen(false);
    setQuery('');
    setResults([]);
    navigate(getResultPath(result));
  };

  const handleClose = () => {
    setIsOpen(false);
    setQuery('');
    setResults([]);
    setSelectedIndex(0);
    setAiInterpretation('');
  };

  return (
    <>
      {/* Search Trigger — larger, always-visible bar */}
      <button
        onClick={() => {
          setIsOpen(true);
          setTimeout(() => inputRef.current?.focus(), 100);
        }}
        className="flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground bg-muted rounded-lg hover:bg-accent transition-colors min-w-[220px] lg:min-w-[320px]"
      >
        <Search className="h-5 w-5 flex-shrink-0" />
        <span className="flex-1 text-left">Search everything...</span>
      </button>

      {/* Search Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/50" onClick={handleClose} />

          {/* Search Panel — wider */}
          <div className="relative mx-auto mt-16 w-full max-w-2xl px-4">
            <div className="bg-background rounded-lg shadow-2xl overflow-hidden border">
              {/* Search Input — larger */}
              <div className="flex items-center gap-3 px-5 py-4 border-b">
                {aiMode ? (
                  <Sparkles className="h-6 w-6 text-purple-500 flex-shrink-0" />
                ) : (
                  <Search className="h-6 w-6 text-muted-foreground flex-shrink-0" />
                )}
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSelectedIndex(0);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    aiMode
                      ? 'Ask AI: e.g., Show all GST entries over $5,000...'
                      : 'Search pages, periods, entries, accounts, evidence...'
                  }
                  className={cn(
                    'flex-1 bg-transparent outline-none text-lg text-foreground placeholder:text-muted-foreground',
                    aiMode && 'placeholder:text-purple-400',
                  )}
                  autoComplete="off"
                />
                {isLoading && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
                <button
                  onClick={() => setAiMode(!aiMode)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors',
                    aiMode
                      ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'
                      : 'bg-muted text-muted-foreground hover:bg-purple-100 hover:text-purple-700 dark:hover:bg-purple-900/40 dark:hover:text-purple-300',
                  )}
                  title={aiMode ? 'Switch to standard search' : 'Switch to AI search'}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  AI
                </button>
                <button onClick={handleClose} className="p-1.5 rounded hover:bg-muted">
                  <X className="h-5 w-5 text-muted-foreground" />
                </button>
              </div>

              {/* AI Interpretation */}
              {aiMode && aiInterpretation && (
                <div className="px-5 py-3 border-b bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/20 dark:to-indigo-950/20">
                  <div className="flex items-start gap-2">
                    <Sparkles className="h-4 w-4 text-purple-500 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-purple-900 dark:text-purple-200">
                      {aiInterpretation}
                    </p>
                  </div>
                </div>
              )}

              {/* Results */}
              <div className="max-h-[60vh] overflow-y-auto thin-scrollbar">
                {query.length < 2 ? (
                  <div className="px-5 py-10 text-center text-muted-foreground text-sm">
                    Type at least 2 characters to search across all pages and data
                  </div>
                ) : results.length === 0 && !isLoading ? (
                  <div className="px-5 py-10 text-center text-muted-foreground text-sm">
                    No results found for &ldquo;{query}&rdquo;
                  </div>
                ) : (
                  <div className="py-2">
                    {results.map((result, index) => {
                      const Icon = typeIcons[result.type] || LayoutDashboard;
                      return (
                        <button
                          key={`${result.type}-${result.id}-${index}`}
                          onClick={() => handleSelect(result)}
                          className={cn(
                            'w-full px-5 py-3 flex items-center gap-3 text-left hover:bg-muted transition-colors',
                            index === selectedIndex && 'bg-muted',
                          )}
                        >
                          <div className={cn('p-2 rounded-md', typeColors[result.type])}>
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{result.title}</p>
                            {result.subtitle && (
                              <p className="text-xs text-muted-foreground truncate">
                                {result.subtitle}
                              </p>
                            )}
                          </div>
                          <span
                            className={cn('text-xs px-2 py-0.5 rounded', typeColors[result.type])}
                          >
                            {result.type}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-5 py-2.5 border-t bg-muted/50 flex items-center justify-between text-xs text-muted-foreground">
                <div className="flex items-center gap-4">
                  <span>
                    <kbd className="px-1.5 py-0.5 rounded bg-background border">↑</kbd>
                    <kbd className="px-1.5 py-0.5 rounded bg-background border ml-1">↓</kbd> to
                    navigate
                  </span>
                  <span>
                    <kbd className="px-1.5 py-0.5 rounded bg-background border">↵</kbd> to select
                  </span>
                </div>
                <span>
                  <kbd className="px-1.5 py-0.5 rounded bg-background border">esc</kbd> to close
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Page navigation results (instant, no API call needed)
function getPageResults(query: string): SearchResult[] {
  const q = query.toLowerCase();
  return pages
    .filter((p) => p.title.toLowerCase().includes(q) || p.keywords.some((k) => k.includes(q)))
    .map((p) => ({
      type: 'Page' as const,
      id: p.path,
      title: p.title,
      subtitle: `Navigate to ${p.title}`,
    }));
}

// Demo results for when API is not available
function getDemoResults(query: string): SearchResult[] {
  const q = query.toLowerCase();
  const results: SearchResult[] = [];

  // Always include matching pages first
  results.push(...getPageResults(query));

  // Demo periods
  if (
    q.includes('q1') ||
    q.includes('2026') ||
    q.includes('quarter') ||
    q.includes('period') ||
    q.includes('open')
  ) {
    results.push({
      type: 'Period',
      id: 'demo_period_2026_q1',
      title: 'Q1 2026 — QUARTERLY',
      subtitle: '01/01/2026 - 31/03/2026 (OPEN)',
      metadata: { status: 'OPEN' },
    });
  }

  if (q.includes('q4') || q.includes('2025') || q.includes('locked') || q.includes('period')) {
    results.push({
      type: 'Period',
      id: 'demo_period_2025_q4',
      title: 'Q4 2025 — QUARTERLY',
      subtitle: '01/10/2025 - 31/12/2025 (LOCKED)',
      metadata: { status: 'LOCKED' },
    });
  }

  // Demo ledger entries
  if (q.includes('paygw') || q.includes('payroll') || q.includes('withh') || q.includes('wage')) {
    results.push({
      type: 'LedgerEntry',
      id: 'demo-entry-paygw',
      title: 'PAYGW_WITHHELD: $6,750.00',
      subtitle: 'PAYGW Tax Account — Payroll withholding',
    });
  }

  if (q.includes('gst') || q.includes('sales') || q.includes('collect')) {
    results.push({
      type: 'LedgerEntry',
      id: 'demo-entry-gst',
      title: 'GST_COLLECTED: $6,500.00',
      subtitle: 'GST Tax Account — Sales GST collected',
    });
  }

  if (q.includes('funding') || q.includes('alloc') || q.includes('transfer')) {
    results.push({
      type: 'LedgerEntry',
      id: 'demo-entry-funding',
      title: 'FUNDING_ALLOCATED: $65,000.00',
      subtitle: 'Operating Account — Funds allocated to tax accounts',
    });
  }

  // Demo accounts
  if (q.includes('account') || q.includes('operating') || q.includes('tax')) {
    results.push(
      {
        type: 'Account',
        id: 'demo-acct-operating',
        title: 'OPERATING-001: Main Operating Account',
        subtitle: 'OPERATING account type',
      },
      {
        type: 'Account',
        id: 'demo-acct-paygw',
        title: 'TAX-PAYGW-001: PAYGW Withholding Account',
        subtitle: 'DESIGNATED_TAX account type',
      },
      {
        type: 'Account',
        id: 'demo-acct-gst',
        title: 'TAX-GST-001: GST Collected Account',
        subtitle: 'DESIGNATED_TAX account type',
      },
    );
  }

  // Demo evidence
  if (
    q.includes('evidence') ||
    q.includes('pack') ||
    q.includes('proof') ||
    q.includes('compliance')
  ) {
    results.push({
      type: 'EvidencePack',
      id: 'demo_period_2025_q4',
      title: 'Evidence Pack: Q4 2025 QUARTERLY',
      subtitle: 'Generated from locked period — cryptographically signed',
    });
  }

  // Demo audit log
  if (q.includes('audit') || q.includes('log') || q.includes('trail') || q.includes('history')) {
    results.push({
      type: 'AuditLog',
      id: 'demo-audit-1',
      title: 'UPDATE: Period status changed',
      subtitle: 'Q4 2025 — OPEN → LOCKED by demo_user_admin',
    });
  }

  // Demo obligations
  if (
    q.includes('obligation') ||
    q.includes('due') ||
    q.includes('satisfy') ||
    q.includes('overdue')
  ) {
    results.push({
      type: 'Obligation',
      id: 'demo-obligation-1',
      title: 'PAYGW Payment — Q4 2025',
      subtitle: 'Due 21/01/2026 — PENDING',
    });
  }

  // Demo alerts
  if (
    q.includes('alert') ||
    q.includes('warning') ||
    q.includes('breach') ||
    q.includes('threshold')
  ) {
    results.push({
      type: 'Alert',
      id: 'demo-alert-1',
      title: 'Variance threshold exceeded',
      subtitle: 'PAYGW reconciliation variance > 2%',
    });
  }

  // Demo incidents
  if (q.includes('incident') || q.includes('issue') || q.includes('resolve')) {
    results.push({
      type: 'Incident',
      id: 'demo-incident-1',
      title: 'Late PAYGW lodgment',
      subtitle: 'Q3 2025 — Resolved',
    });
  }

  return results;
}
