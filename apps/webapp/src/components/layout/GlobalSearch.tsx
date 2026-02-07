/**
 * Global Search Component (UX-C7)
 *
 * Provides global search across all compliance objects:
 * - Periods
 * - Ledger Entries
 * - Evidence Packs
 * - Audit Logs
 * - Accounts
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
    | 'Incident';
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

const typeIcons: Record<string, typeof Calendar> = {
  Period: Calendar,
  LedgerEntry: BookOpen,
  EvidencePack: FileCheck,
  AuditLog: ScrollText,
  Account: Wallet,
  Obligation: Calendar,
  Alert: Calendar,
  Incident: Calendar,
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

export function GlobalSearch() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const debouncedQuery = useDebounce(query, 300);

  // Search when debounced query changes
  useEffect(() => {
    if (debouncedQuery.length < 2) {
      setResults([]);
      return;
    }

    const search = async () => {
      setIsLoading(true);
      try {
        const baseUrl = import.meta.env.VITE_API_URL || '';
        const response = await fetch(
          `${baseUrl}/search?q=${encodeURIComponent(debouncedQuery)}&limit=10`,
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
          setResults(data.results);
        } else {
          // Fallback to demo results if API not available
          setResults(getDemoResults(debouncedQuery));
        }
      } catch {
        // Use demo results if fetch fails
        setResults(getDemoResults(debouncedQuery));
      } finally {
        setIsLoading(false);
      }
    };

    search();
  }, [debouncedQuery]);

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
  };

  return (
    <>
      {/* Search Trigger Button */}
      <button
        onClick={() => {
          setIsOpen(true);
          setTimeout(() => inputRef.current?.focus(), 100);
        }}
        className="flex items-center gap-2 px-3 py-1.5 text-sm text-muted-foreground bg-muted rounded-md hover:bg-accent transition-colors"
      >
        <Search className="h-4 w-4" />
        <span className="hidden md:inline">Search...</span>
        <kbd className="hidden md:inline-flex h-5 items-center gap-1 rounded border bg-background px-1.5 font-mono text-xs text-muted-foreground">
          <span className="text-xs">⌘</span>K
        </kbd>
      </button>

      {/* Search Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/50" onClick={handleClose} />

          {/* Search Panel */}
          <div className="relative mx-auto mt-20 w-full max-w-xl px-4">
            <div className="bg-background rounded-lg shadow-2xl overflow-hidden border">
              {/* Search Input */}
              <div className="flex items-center gap-3 px-4 py-3 border-b">
                <Search className="h-5 w-5 text-muted-foreground" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSelectedIndex(0);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="Search periods, entries, evidence..."
                  className="flex-1 bg-transparent outline-none text-foreground placeholder:text-muted-foreground"
                  autoComplete="off"
                />
                {isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                <button onClick={handleClose} className="p-1 rounded hover:bg-muted">
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>

              {/* Results */}
              <div className="max-h-96 overflow-y-auto">
                {query.length < 2 ? (
                  <div className="px-4 py-8 text-center text-muted-foreground text-sm">
                    Type at least 2 characters to search
                  </div>
                ) : results.length === 0 && !isLoading ? (
                  <div className="px-4 py-8 text-center text-muted-foreground text-sm">
                    No results found for "{query}"
                  </div>
                ) : (
                  <div className="py-2">
                    {results.map((result, index) => {
                      const Icon = typeIcons[result.type];
                      return (
                        <button
                          key={`${result.type}-${result.id}`}
                          onClick={() => handleSelect(result)}
                          className={cn(
                            'w-full px-4 py-3 flex items-start gap-3 text-left hover:bg-muted transition-colors',
                            index === selectedIndex && 'bg-muted',
                          )}
                        >
                          <div className={cn('p-1.5 rounded', typeColors[result.type])}>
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
              <div className="px-4 py-2 border-t bg-muted/50 flex items-center justify-between text-xs text-muted-foreground">
                <div className="flex items-center gap-4">
                  <span>
                    <kbd className="px-1 py-0.5 rounded bg-background border">↑</kbd>
                    <kbd className="px-1 py-0.5 rounded bg-background border ml-1">↓</kbd> to
                    navigate
                  </span>
                  <span>
                    <kbd className="px-1 py-0.5 rounded bg-background border">↵</kbd> to select
                  </span>
                </div>
                <span>
                  <kbd className="px-1 py-0.5 rounded bg-background border">esc</kbd> to close
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Demo results for when API is not available
function getDemoResults(query: string): SearchResult[] {
  const q = query.toLowerCase();
  const results: SearchResult[] = [];

  // Demo periods
  if ('q1 2026'.includes(q) || 'quarterly'.includes(q) || 'period'.includes(q)) {
    results.push({
      type: 'Period',
      id: 'demo-period-1',
      title: 'QUARTERLY Period',
      subtitle: '01/01/2026 - 31/03/2026 (OPEN)',
      metadata: { status: 'OPEN' },
    });
  }

  if ('q4 2025'.includes(q) || 'locked'.includes(q)) {
    results.push({
      type: 'Period',
      id: 'demo-period-2',
      title: 'QUARTERLY Period',
      subtitle: '01/10/2025 - 31/12/2025 (LOCKED)',
      metadata: { status: 'LOCKED' },
    });
  }

  // Demo ledger entries
  if ('paygw'.includes(q) || 'payroll'.includes(q)) {
    results.push({
      type: 'LedgerEntry',
      id: 'demo-entry-1',
      title: 'PAYGW_WITHHELD: $1,500.00',
      subtitle: 'PAYGW Tax Account - Payroll run',
    });
  }

  if ('gst'.includes(q)) {
    results.push({
      type: 'LedgerEntry',
      id: 'demo-entry-2',
      title: 'GST_COLLECTED: $2,000.00',
      subtitle: 'GST Tax Account - Sales invoices',
    });
  }

  // Demo evidence pack
  if ('evidence'.includes(q) || 'pack'.includes(q)) {
    results.push({
      type: 'EvidencePack',
      id: 'demo-period-2',
      title: 'Evidence Pack: QUARTERLY',
      subtitle: 'Locked 01/01/2026',
    });
  }

  // Demo audit log
  if ('audit'.includes(q) || 'lock'.includes(q) || 'create'.includes(q)) {
    results.push({
      type: 'AuditLog',
      id: 'demo-audit-1',
      title: 'UPDATE: Period',
      subtitle: 'demo-period-2 - Status changed to LOCKED',
    });
  }

  return results;
}
