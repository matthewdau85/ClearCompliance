// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Ledger Page
 *
 * View and manage ledger entries with period filtering and entry posting.
 *
 * @module @clearcompliance/webapp
 */

import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Plus,
  Sparkles,
  CheckCircle2,
  Upload,
  Download,
  Search,
  X,
  AlertCircle,
  CheckCircle,
  ArrowLeft,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Pagination, paginateArray } from '@/components/ui/Pagination';
import { useQueryClient } from '@tanstack/react-query';
import {
  usePeriods,
  useLedgerEntries,
  usePostEntry,
  useAccounts,
  useAiCategorize,
} from '@/api/hooks';
import { useApiClient } from '@/api/context';
import { useIsReadOnly } from '@/contexts/AuthContext';
import {
  useToast,
  HelpPanel,
  markStepComplete,
  ATOBanner,
  LegalDisclaimer,
  ATO_PAGE_CONTEXT,
  DesktopOnlyBanner,
} from '@/components/shared';
import { formatCurrency, formatDate, formatLabel } from '@/lib/utils';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { AccessibleChart } from '@/components/ui/AccessibleChart';
import { CHART_COLORS as COLORS } from '@/lib/chartColors';

const ENTRY_TYPE_COLORS: Record<string, string> = {
  FUNDING_ALLOCATED: COLORS.blue,
  PAYROLL_GROSS: COLORS.amber,
  PAYGW_WITHHELD: COLORS.green,
  GST_COLLECTED: COLORS.cyan,
  GST_PAID: COLORS.red,
  BAS_PAYMENT: COLORS.rose,
  ADJUSTMENT: COLORS.purple,
  REVERSAL: COLORS.indigo,
};

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-card p-3 shadow-md">
      {label && <p className="text-sm font-medium mb-1">{label}</p>}
      {payload.map((entry, i: number) => (
        <p key={i} className="text-sm" style={{ color: entry.color }}>
          {entry.name}:{' '}
          {typeof entry.value === 'number' && entry.value > 100
            ? formatCurrency(entry.value)
            : entry.value}
        </p>
      ))}
    </div>
  );
}

type SortColumn = 'date' | 'type' | 'account' | 'amount';
type SortDirection = 'asc' | 'desc';

const ENTRY_TYPES = [
  'FUNDING_ALLOCATED',
  'PAYROLL_GROSS',
  'PAYGW_WITHHELD',
  'GST_COLLECTED',
  'GST_PAID',
  'BAS_PAYMENT',
  'ADJUSTMENT',
  'REVERSAL',
];

const entryTypeColors: Record<string, 'default' | 'success' | 'warning' | 'destructive'> = {
  FUNDING_ALLOCATED: 'default',
  PAYROLL_GROSS: 'warning',
  PAYGW_WITHHELD: 'success',
  GST_COLLECTED: 'success',
  GST_PAID: 'destructive',
  BAS_PAYMENT: 'destructive',
  ADJUSTMENT: 'default',
  REVERSAL: 'destructive',
};

/**
 * Parse CSV text into a 2D array of strings, handling quoted fields.
 */
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  const lines = text.split('\n');
  for (const line of lines) {
    if (!line.trim()) continue;
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (const char of line) {
      if (char === '"') {
        inQuotes = !inQuotes;
        continue;
      }
      if (char === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
        continue;
      }
      current += char;
    }
    cells.push(current.trim());
    rows.push(cells);
  }
  return rows;
}

interface CsvRow {
  date: string;
  entryType: string;
  description: string;
  amount: string;
  accountCode: string;
  valid: boolean;
  errors: string[];
  posted?: boolean;
  postError?: string;
}

/**
 * Validate and parse raw CSV rows into structured CsvRow objects.
 * Expected columns: date, entryType, description, amount, accountCode
 */
function validateCsvRows(rawRows: string[][], accountCodes: string[]): CsvRow[] {
  // Skip header row if first row looks like a header
  let dataRows = rawRows;
  if (dataRows.length > 0) {
    const firstRow = dataRows[0].map((c) => c.toLowerCase());
    if (
      firstRow.includes('date') ||
      firstRow.includes('entrytype') ||
      firstRow.includes('amount')
    ) {
      dataRows = dataRows.slice(1);
    }
  }

  return dataRows.map((cells) => {
    const errors: string[] = [];
    const date = cells[0] || '';
    const entryType = (cells[1] || '').toUpperCase().replace(/\s+/g, '_');
    const description = cells[2] || '';
    const amount = cells[3] || '';
    const accountCode = cells[4] || '';

    if (!date) errors.push('Missing date');
    else if (isNaN(Date.parse(date))) errors.push('Invalid date format');

    if (!entryType) errors.push('Missing entryType');
    else if (!ENTRY_TYPES.includes(entryType)) errors.push(`Unknown entry type: ${entryType}`);

    if (!amount) errors.push('Missing amount');
    else {
      const parsed = parseFloat(amount);
      if (isNaN(parsed) || parsed === 0) errors.push('Amount must be non-zero number');
    }

    if (!accountCode) errors.push('Missing accountCode');
    else if (!accountCodes.includes(accountCode)) errors.push(`Unknown account: ${accountCode}`);

    return {
      date,
      entryType,
      description,
      amount,
      accountCode,
      valid: errors.length === 0,
      errors,
    };
  });
}

export function LedgerPage() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const isReadOnly = useIsReadOnly();
  const { success: showSuccess, error: showError } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [filterType, setFilterType] = useState<string>('');
  const [sortColumn, setSortColumn] = useState<SortColumn>('date');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);

  // Search state (6b)
  const [searchQuery, setSearchQuery] = useState('');

  // CSV Import state (6a)
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [csvRows, setCsvRows] = useState<CsvRow[]>([]);
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvProgress, setCsvProgress] = useState({ current: 0, total: 0 });
  const [csvDone, setCsvDone] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Post entry form state
  const [showPostEntry, setShowPostEntry] = useState(false);
  const [entryAccountId, setEntryAccountId] = useState('');
  const [entryType, setEntryType] = useState('PAYROLL_GROSS');
  const [entryAmountDollars, setEntryAmountDollars] = useState('');
  const [entryDescription, setEntryDescription] = useState('');
  const [postError, setPostError] = useState('');
  const [postFieldErrors, setPostFieldErrors] = useState<Record<string, string>>({});

  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: ledgerData, isLoading: ledgerLoading } = useLedgerEntries(client, selectedPeriodId);
  const { data: accountsData } = useAccounts(client);
  const postEntry = usePostEntry(client);
  const aiCategorize = useAiCategorize(client);
  const [aiSuggestion, setAiSuggestion] = useState<{
    entryType: string;
    confidence: number;
    reasoning: string;
  } | null>(null);

  const periods = periodsData?.periods || [];
  const fromWorkflow = searchParams.get('from') === 'workflow';
  // Show all periods so users can audit historical ledger entries
  const selectablePeriods = periods;
  const entries = ledgerData?.entries || [];
  const accounts = accountsData?.accounts || [];

  useEffect(() => {
    const periodIdFromQuery = searchParams.get('periodId');
    if (periodIdFromQuery && selectedPeriodId !== periodIdFromQuery) {
      if (selectablePeriods.some((p) => p.id === periodIdFromQuery)) {
        setSelectedPeriodId(periodIdFromQuery);
        return;
      }
    }
    // Auto-select most recent selectable period if none selected
    if (!selectedPeriodId && selectablePeriods.length > 0) {
      const sorted = [...selectablePeriods].sort(
        (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
      );
      setSelectedPeriodId(sorted[0].id);
    }
  }, [selectablePeriods, searchParams, selectedPeriodId]);

  const filteredEntries = useMemo(() => {
    let result = filterType ? entries.filter((e) => e.entryType === filterType) : [...entries];

    // Apply search filter (6b)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((e) => (e.description || '').toLowerCase().includes(q));
    }

    result.sort((a, b) => {
      let comparison = 0;
      switch (sortColumn) {
        case 'date':
          comparison = new Date(a.postedAt).getTime() - new Date(b.postedAt).getTime();
          break;
        case 'type':
          comparison = a.entryType.localeCompare(b.entryType);
          break;
        case 'account':
          comparison = (a.account?.code || a.accountId).localeCompare(
            b.account?.code || b.accountId,
          );
          break;
        case 'amount':
          comparison = a.amountCents - b.amountCents;
          break;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return result;
  }, [entries, filterType, searchQuery, sortColumn, sortDirection]);

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const getSortIcon = (column: SortColumn) => {
    if (sortColumn !== column) {
      return <ArrowUpDown className="ml-1 h-4 w-4 inline opacity-50" aria-hidden="true" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="ml-1 h-4 w-4 inline" aria-hidden="true" />
    ) : (
      <ArrowDown className="ml-1 h-4 w-4 inline" aria-hidden="true" />
    );
  };

  const entryTypes = useMemo(() => {
    const types = new Set(entries.map((e) => e.entryType));
    return Array.from(types).sort();
  }, [entries]);

  const totals = useMemo(() => {
    const debits = filteredEntries
      .filter((e) => e.amountCents > 0)
      .reduce((sum, e) => sum + e.amountCents, 0);
    const credits = filteredEntries
      .filter((e) => e.amountCents < 0)
      .reduce((sum, e) => sum + Math.abs(e.amountCents), 0);
    return { debits, credits, net: debits - credits };
  }, [filteredEntries]);

  const entryTypeChartData = useMemo(() => {
    const amounts: Record<string, number> = {};
    entries.forEach((e: any) => {
      amounts[e.entryType] = (amounts[e.entryType] || 0) + Math.abs(e.amountCents || 0);
    });
    return Object.entries(amounts)
      .filter(([, value]) => value > 0)
      .map(([key, value]) => ({
        name: formatLabel(key),
        value,
        fill: ENTRY_TYPE_COLORS[key] || COLORS.slate,
      }));
  }, [entries]);

  const debitCreditChartData = useMemo(() => {
    return [
      { name: 'Debits', amount: totals.debits, fill: COLORS.green },
      { name: 'Credits', amount: totals.credits, fill: COLORS.red },
    ];
  }, [totals]);

  const handlePeriodChange = (periodId: string) => {
    setSelectedPeriodId(periodId);
    setSearchParams({ periodId });
    setFilterType('');
    setSortColumn('date');
    setSortDirection('desc');
    setPage(0);
  };

  const handleAiSuggest = async () => {
    if (!entryDescription && !entryAmountDollars) return;
    const amountCents = entryAmountDollars ? Math.round(parseFloat(entryAmountDollars) * 100) : 0;
    try {
      const result = await aiCategorize.mutateAsync({
        description: entryDescription || 'Unknown transaction',
        amountCents: isNaN(amountCents) ? 0 : amountCents,
        date: new Date().toISOString().slice(0, 10),
      });
      setAiSuggestion({
        entryType: result.entryType,
        confidence: result.confidence,
        reasoning: result.reasoning,
      });
    } catch {
      // Silently fail — AI suggestion is optional
    }
  };

  // CSV Import handlers (6a)
  const handleCsvFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        const rawRows = parseCSV(text);
        const accountCodes = accounts.map((a) => a.code);
        const validated = validateCsvRows(rawRows, accountCodes);
        setCsvRows(validated);
        setCsvDone(false);
        setCsvProgress({ current: 0, total: 0 });
      };
      reader.readAsText(file);
      // Reset so same file can be re-selected
      e.target.value = '';
    },
    [accounts],
  );

  const handleCsvPostAll = useCallback(async () => {
    const validRows = csvRows.filter((r) => r.valid && !r.posted);
    if (validRows.length === 0) return;

    setCsvImporting(true);
    setCsvProgress({ current: 0, total: validRows.length });

    let successCount = 0;
    const updatedRows = [...csvRows];

    for (let i = 0; i < updatedRows.length; i++) {
      const row = updatedRows[i];
      if (!row.valid || row.posted) continue;

      const account = accounts.find((a) => a.code === row.accountCode);
      if (!account) {
        updatedRows[i] = { ...row, postError: 'Account not found' };
        continue;
      }

      try {
        const amountCents = Math.round(parseFloat(row.amount) * 100);
        await client.postEntry({
          accountId: account.id,
          periodId: selectedPeriodId,
          entryType: row.entryType,
          amountCents,
          description: row.description || undefined,
        });
        updatedRows[i] = { ...row, posted: true };
        successCount++;
      } catch (err) {
        updatedRows[i] = {
          ...row,
          postError: err instanceof Error ? err.message : 'Failed to post',
        };
      }

      setCsvProgress({ current: successCount, total: validRows.length });
      setCsvRows([...updatedRows]);
    }

    setCsvImporting(false);
    setCsvDone(true);

    // Invalidate ledger queries to refresh the table
    queryClient.invalidateQueries({ queryKey: ['ledger', selectedPeriodId] });
    queryClient.invalidateQueries({ queryKey: ['allocations', selectedPeriodId] });
    queryClient.invalidateQueries({ queryKey: ['reconciliation', selectedPeriodId] });
    queryClient.invalidateQueries({ queryKey: ['taxBalances'] });

    if (successCount > 0) {
      showSuccess(
        'CSV Import Complete',
        `${successCount} of ${validRows.length} entries posted successfully.`,
      );
    }
  }, [csvRows, accounts, client, selectedPeriodId, queryClient, showSuccess]);

  const closeCsvModal = useCallback(() => {
    setShowCsvImport(false);
    setCsvRows([]);
    setCsvDone(false);
    setCsvProgress({ current: 0, total: 0 });
  }, []);

  const handlePostEntry = async () => {
    const pfErrors: Record<string, string> = {};
    if (!entryAccountId) {
      pfErrors.account = 'Please select an account for this entry.';
    }
    if (!entryAmountDollars) {
      pfErrors.amount = 'Please enter an amount.';
    } else {
      const parsed = Math.round(parseFloat(entryAmountDollars) * 100);
      if (isNaN(parsed) || parsed === 0) {
        pfErrors.amount = 'Amount must be a non-zero numeric value (e.g. 1500.00 or -500.00).';
      }
    }
    setPostFieldErrors(pfErrors);
    if (Object.keys(pfErrors).length > 0) {
      setPostError(Object.values(pfErrors)[0]);
      return;
    }
    const amountCents = Math.round(parseFloat(entryAmountDollars) * 100);
    setPostError('');
    try {
      await postEntry.mutateAsync({
        accountId: entryAccountId,
        periodId: selectedPeriodId,
        entryType,
        amountCents,
        description: entryDescription || undefined,
      });
      showSuccess(
        'Transaction Recorded',
        `${entryType} transaction of ${formatCurrency(amountCents)} saved. → Next: Check your account balance`,
      );
      markStepComplete('posted_ledger_entry');
      setShowPostEntry(false);
      setEntryAccountId('');
      setEntryAmountDollars('');
      setEntryDescription('');
      setAiSuggestion(null);
    } catch (err) {
      showError('Post Failed', err instanceof Error ? err.message : 'Failed to post entry');
    }
  };

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const canPost = selectedPeriod?.status === 'OPEN' && !isReadOnly;

  return (
    <div className="space-y-8" data-tour="ledger-content">
      <DesktopOnlyBanner feature="The ledger" />
      {fromWorkflow && (
        <Link
          to={`/workflow${selectedPeriodId ? `?periodId=${selectedPeriodId}` : ''}`}
          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to BAS Workflow
        </Link>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Transaction Log</h1>
          <p className="text-muted-foreground">
            View and manage your financial transactions across all accounts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpPanel pageId="ledger" />
          {selectedPeriodId && filteredEntries.length > 0 && (
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await client.downloadLedgerCsv(selectedPeriodId);
                } catch (err) {
                  showError(
                    'Export Failed',
                    err instanceof Error ? err.message : 'Failed to download CSV',
                  );
                }
              }}
            >
              <Download className="h-4 w-4 mr-2" aria-hidden="true" />
              Download CSV
            </Button>
          )}
          {selectedPeriodId && canPost && (
            <>
              <Button variant="outline" onClick={() => setShowCsvImport(true)}>
                <Upload className="h-4 w-4 mr-2" aria-hidden="true" />
                Import CSV
              </Button>
              <Button onClick={() => setShowPostEntry(true)}>
                <Plus className="h-4 w-4 mr-2" aria-hidden="true" />
                Add Transaction
              </Button>
            </>
          )}
        </div>
      </div>

      <ATOBanner
        variant="info"
        title={ATO_PAGE_CONTEXT.ledger.title}
        message={ATO_PAGE_CONTEXT.ledger.message}
        atoLink={ATO_PAGE_CONTEXT.ledger.atoLink}
      />

      {/* Add Transaction Modal */}
      {showPostEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Add Transaction"
        >
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => {
              setShowPostEntry(false);
              setAiSuggestion(null);
            }}
          />
          <Card className="relative z-10 max-w-md w-full mx-4">
            <CardHeader>
              <CardTitle>Add Transaction</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {postError && (
                <div
                  className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
                  role="alert"
                >
                  {postError}
                </div>
              )}
              <div>
                <label htmlFor="entry-account" className="block text-sm font-medium mb-1">
                  Account <span className="text-destructive">*</span>
                </label>
                <select
                  id="entry-account"
                  value={entryAccountId}
                  onChange={(e) => {
                    setEntryAccountId(e.target.value);
                    if (postError) setPostError('');
                    if (postFieldErrors.account)
                      setPostFieldErrors((prev) => ({ ...prev, account: '' }));
                  }}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                  aria-invalid={!!postFieldErrors.account || undefined}
                  aria-describedby={postFieldErrors.account ? 'entry-account-error' : undefined}
                >
                  <option value="">Select account...</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.code} — {acc.name}
                    </option>
                  ))}
                </select>
                {postFieldErrors.account && (
                  <p id="entry-account-error" role="alert" className="text-xs text-red-500 mt-1">
                    {postFieldErrors.account}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="entry-type" className="block text-sm font-medium mb-1">
                  Transaction Type
                </label>
                <select
                  id="entry-type"
                  value={entryType}
                  onChange={(e) => setEntryType(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                >
                  {ENTRY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {formatLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="entry-amount" className="block text-sm font-medium mb-1">
                  Amount ($) <span className="text-destructive">*</span>
                </label>
                <input
                  id="entry-amount"
                  type="number"
                  step="0.01"
                  value={entryAmountDollars}
                  onChange={(e) => {
                    setEntryAmountDollars(e.target.value);
                    if (postError) setPostError('');
                    if (postFieldErrors.amount)
                      setPostFieldErrors((prev) => ({ ...prev, amount: '' }));
                  }}
                  placeholder="e.g. 1500.00 or -500.00"
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                  aria-invalid={!!postFieldErrors.amount || undefined}
                  aria-describedby={postFieldErrors.amount ? 'entry-amount-error' : undefined}
                />
                {postFieldErrors.amount && (
                  <p id="entry-amount-error" role="alert" className="text-xs text-red-500 mt-1">
                    {postFieldErrors.amount}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="entry-description" className="block text-sm font-medium mb-1">
                  Description
                </label>
                <input
                  id="entry-description"
                  type="text"
                  value={entryDescription}
                  onChange={(e) => {
                    setEntryDescription(e.target.value);
                    setAiSuggestion(null);
                  }}
                  placeholder="Optional description"
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                />
              </div>
              {/* AI Suggest */}
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAiSuggest}
                  disabled={aiCategorize.isPending || (!entryDescription && !entryAmountDollars)}
                  loading={aiCategorize.isPending}
                  className="gap-2 text-purple-600 border-purple-200 hover:bg-purple-50 dark:text-purple-400 dark:border-purple-800 dark:hover:bg-purple-950/30"
                >
                  <Sparkles className="h-4 w-4" />
                  AI Suggest Entry Type
                </Button>
              </div>
              {aiSuggestion && (
                <div className="rounded-lg border border-purple-200 bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/20 dark:to-indigo-950/20 dark:border-purple-800 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                      <span className="text-sm font-medium text-purple-900 dark:text-purple-200">
                        AI Suggestion
                      </span>
                    </div>
                    <Badge
                      variant="default"
                      className="bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300"
                    >
                      {Math.round(aiSuggestion.confidence * 100)}% confidence
                    </Badge>
                  </div>
                  <p className="text-sm text-purple-800 dark:text-purple-300">
                    Suggested type:{' '}
                    <span className="font-semibold">{formatLabel(aiSuggestion.entryType)}</span>
                  </p>
                  <p className="text-xs text-purple-700 dark:text-purple-400">
                    {aiSuggestion.reasoning}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setEntryType(aiSuggestion.entryType);
                      setAiSuggestion(null);
                    }}
                    className="gap-2 bg-purple-600 hover:bg-purple-700 text-white"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Accept Suggestion
                  </Button>
                </div>
              )}
              <div className="flex gap-2 justify-end">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowPostEntry(false);
                    setAiSuggestion(null);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handlePostEntry}
                  disabled={postEntry.isPending}
                  loading={postEntry.isPending}
                >
                  Add Transaction
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* CSV Import Modal (6a) */}
      {showCsvImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Import CSV"
        >
          <div className="absolute inset-0 bg-black/50" onClick={closeCsvModal} />
          <Card className="relative z-10 max-w-3xl w-full mx-4 max-h-[80vh] flex flex-col">
            <CardHeader>
              <CardTitle>Import Transactions from CSV</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 overflow-y-auto">
              {/* File Picker */}
              <div>
                <p className="text-sm text-muted-foreground mb-2">
                  Expected columns:{' '}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    date, entryType, description, amount, accountCode
                  </code>
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleCsvFileSelect}
                  className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 cursor-pointer"
                />
              </div>

              {/* Progress Indicator */}
              {csvImporting && (
                <div
                  className="rounded-md bg-blue-50 dark:bg-blue-950/20 p-3 text-sm text-blue-700 dark:text-blue-300"
                  role="status"
                >
                  Posting {csvProgress.current} of {csvProgress.total} entries...
                  <div className="mt-2 h-2 bg-blue-100 dark:bg-blue-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all"
                      style={{
                        width: `${csvProgress.total > 0 ? (csvProgress.current / csvProgress.total) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Done Summary */}
              {csvDone && (
                <div
                  className="rounded-md bg-green-50 dark:bg-green-950/20 p-3 text-sm text-green-700 dark:text-green-300"
                  role="status"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    Import complete: {csvRows.filter((r) => r.posted).length} posted,{' '}
                    {csvRows.filter((r) => r.postError).length} failed,{' '}
                    {csvRows.filter((r) => !r.valid).length} invalid.
                  </div>
                </div>
              )}

              {/* Preview Table */}
              {csvRows.length > 0 && (
                <div className="overflow-x-auto border rounded-lg">
                  <table className="w-full text-sm" aria-label="CSV preview">
                    <caption className="sr-only">Preview of CSV import data</caption>
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="py-2 px-3 text-left font-medium">Status</th>
                        <th className="py-2 px-3 text-left font-medium">Date</th>
                        <th className="py-2 px-3 text-left font-medium">Type</th>
                        <th className="py-2 px-3 text-left font-medium">Description</th>
                        <th className="py-2 px-3 text-right font-medium">Amount</th>
                        <th className="py-2 px-3 text-left font-medium">Account</th>
                      </tr>
                    </thead>
                    <tbody>
                      {csvRows.map((row, i) => (
                        <tr
                          key={i}
                          className={`border-b ${!row.valid ? 'bg-destructive/5' : row.posted ? 'bg-green-50 dark:bg-green-950/10' : row.postError ? 'bg-red-50 dark:bg-red-950/10' : ''}`}
                        >
                          <td className="py-2 px-3">
                            {row.posted ? (
                              <CheckCircle className="h-4 w-4 text-green-600" />
                            ) : row.postError ? (
                              <span className="flex items-center gap-1 text-destructive text-xs">
                                <AlertCircle className="h-4 w-4" />
                                {row.postError}
                              </span>
                            ) : !row.valid ? (
                              <span className="flex items-center gap-1 text-destructive text-xs">
                                <AlertCircle className="h-4 w-4" />
                                {row.errors.join(', ')}
                              </span>
                            ) : (
                              <Badge variant="default" className="text-xs">
                                Ready
                              </Badge>
                            )}
                          </td>
                          <td className="py-2 px-3">{row.date}</td>
                          <td className="py-2 px-3">
                            <Badge
                              variant={entryTypeColors[row.entryType] || 'default'}
                              className="text-xs"
                            >
                              {row.entryType ? formatLabel(row.entryType) : '-'}
                            </Badge>
                          </td>
                          <td className="py-2 px-3 text-muted-foreground">
                            {row.description || '-'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono">
                            {row.amount ? `$${row.amount}` : '-'}
                          </td>
                          <td className="py-2 px-3">{row.accountCode || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {csvRows.length > 0 && !csvDone && (
                <p className="text-sm text-muted-foreground">
                  {csvRows.filter((r) => r.valid).length} of {csvRows.length} rows valid and ready
                  to post.
                </p>
              )}

              {/* Actions */}
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={closeCsvModal}>
                  {csvDone ? 'Close' : 'Cancel'}
                </Button>
                {csvRows.length > 0 && !csvDone && (
                  <Button
                    onClick={handleCsvPostAll}
                    disabled={
                      csvImporting || csvRows.filter((r) => r.valid && !r.posted).length === 0
                    }
                    loading={csvImporting}
                  >
                    Post All ({csvRows.filter((r) => r.valid && !r.posted).length} entries)
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Period Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Select Period</CardTitle>
        </CardHeader>
        <CardContent>
          {periodsLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading periods...
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {periods.map((period) => (
                <Button
                  key={period.id}
                  variant={selectedPeriodId === period.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => handlePeriodChange(period.id)}
                >
                  {period.periodType} - {formatDate(period.startDate)}
                </Button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Entries */}
      {selectedPeriodId && (
        <>
          {/* Filters and Summary */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Total Debits</p>
                <p className="text-2xl font-semibold text-green-600">
                  {formatCurrency(totals.debits)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Total Credits</p>
                <p className="text-2xl font-semibold text-red-600">
                  {formatCurrency(totals.credits)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Net</p>
                <p className="text-2xl font-semibold">{formatCurrency(totals.net)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Entry Count</p>
                <p className="text-2xl font-semibold">{filteredEntries.length}</p>
              </CardContent>
            </Card>
          </div>

          {/* Entry Type Charts */}
          {entries.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {/* Entry Type Donut */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Entries by Type</CardTitle>
                </CardHeader>
                <CardContent>
                  <AccessibleChart
                    label="Entries by Type"
                    tableData={entryTypeChartData.map((d) => ({ label: d.name, value: d.value }))}
                  >
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie
                          data={entryTypeChartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={85}
                          paddingAngle={3}
                          dataKey="value"
                          label={({ name, percent }: any) => {
                            const p = ((percent ?? 0) * 100).toFixed(0);
                            const n = name.length > 10 ? name.slice(0, 9) + '\u2026' : name;
                            return `${n} ${p}%`;
                          }}
                          style={{ fontSize: 10 }}
                        >
                          {entryTypeChartData.map((entry, index) => (
                            <Cell key={index} fill={entry.fill} />
                          ))}
                        </Pie>
                        <Tooltip content={<ChartTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </AccessibleChart>
                </CardContent>
              </Card>

              {/* Debits vs Credits Bar */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Total Debits vs Credits</CardTitle>
                </CardHeader>
                <CardContent>
                  <AccessibleChart
                    label="Total Debits vs Credits"
                    tableData={debitCreditChartData.map((d) => ({
                      label: d.name,
                      value: d.amount,
                    }))}
                  >
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={debitCreditChartData}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis
                          tickFormatter={(v) => `$${(v / 100).toLocaleString()}`}
                          tick={{ fontSize: 11 }}
                        />
                        <Tooltip content={<ChartTooltip />} />
                        <Bar dataKey="amount" name="Amount" radius={[4, 4, 0, 0]}>
                          {debitCreditChartData.map((entry, index) => (
                            <Cell key={index} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </AccessibleChart>
                </CardContent>
              </Card>
            </div>
          ) : !ledgerLoading ? (
            <Card>
              <CardContent className="py-6">
                <p className="text-sm text-muted-foreground text-center">No entry data to chart</p>
              </CardContent>
            </Card>
          ) : null}

          {/* Filter by Type */}
          {entryTypes.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant={filterType === '' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setFilterType('');
                  setPage(0);
                }}
              >
                All Types
              </Button>
              {entryTypes.map((type) => (
                <Button
                  key={type}
                  variant={filterType === type ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setFilterType(type);
                    setPage(0);
                  }}
                >
                  {formatLabel(type)}
                </Button>
              ))}
            </div>
          )}

          {/* Search Filter (6b) */}
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Search entries by description..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(0);
              }}
              className="w-full rounded-md border pl-10 pr-10 py-2 text-sm bg-background"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Entries Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Ledger Entries
                {filterType && ` - ${formatLabel(filterType)}`}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {ledgerLoading ? (
                <p className="text-muted-foreground" role="status" aria-busy="true">
                  Loading entries...
                </p>
              ) : filteredEntries.length === 0 ? (
                <p className="text-muted-foreground">No entries found.</p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full" aria-label="Ledger entries">
                      <caption className="sr-only">
                        Ledger entries with date, type, account, description, and amount
                      </caption>
                      <thead>
                        <tr className="border-b">
                          <th
                            className="py-3 text-left font-medium cursor-pointer hover:bg-muted/50 select-none"
                            onClick={() => handleSort('date')}
                            aria-sort={
                              sortColumn === 'date'
                                ? sortDirection === 'asc'
                                  ? 'ascending'
                                  : 'descending'
                                : 'none'
                            }
                          >
                            Date {getSortIcon('date')}
                          </th>
                          <th
                            className="py-3 text-left font-medium cursor-pointer hover:bg-muted/50 select-none"
                            onClick={() => handleSort('type')}
                            aria-sort={
                              sortColumn === 'type'
                                ? sortDirection === 'asc'
                                  ? 'ascending'
                                  : 'descending'
                                : 'none'
                            }
                          >
                            Type {getSortIcon('type')}
                          </th>
                          <th
                            className="py-3 text-left font-medium cursor-pointer hover:bg-muted/50 select-none"
                            onClick={() => handleSort('account')}
                            aria-sort={
                              sortColumn === 'account'
                                ? sortDirection === 'asc'
                                  ? 'ascending'
                                  : 'descending'
                                : 'none'
                            }
                          >
                            Account {getSortIcon('account')}
                          </th>
                          <th className="py-3 text-left font-medium">Description</th>
                          <th
                            className="py-3 text-right font-medium cursor-pointer hover:bg-muted/50 select-none"
                            onClick={() => handleSort('amount')}
                            aria-sort={
                              sortColumn === 'amount'
                                ? sortDirection === 'asc'
                                  ? 'ascending'
                                  : 'descending'
                                : 'none'
                            }
                          >
                            Amount {getSortIcon('amount')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginateArray(filteredEntries, page, pageSize).map((entry) => {
                          const isExpanded = expandedEntryId === entry.id;
                          return (
                            <React.Fragment key={entry.id}>
                              <tr
                                className={`border-b cursor-pointer hover:bg-muted/50 ${isExpanded ? 'bg-muted/30' : ''}`}
                                onClick={() => setExpandedEntryId(isExpanded ? null : entry.id)}
                              >
                                <td className="py-3 text-sm">{formatDate(entry.postedAt)}</td>
                                <td className="py-3">
                                  <Badge variant={entryTypeColors[entry.entryType] || 'default'}>
                                    {formatLabel(entry.entryType)}
                                  </Badge>
                                </td>
                                <td className="py-3">{entry.account?.code || entry.accountId}</td>
                                <td className="py-3 text-sm text-muted-foreground">
                                  {entry.description || '-'}
                                </td>
                                <td
                                  className={`py-3 text-right font-medium ${
                                    entry.amountCents >= 0 ? 'text-green-600' : 'text-red-600'
                                  }`}
                                >
                                  {formatCurrency(entry.amountCents)}
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr className="border-b bg-muted/20">
                                  <td colSpan={5} className="px-4 py-3">
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-2 text-sm">
                                      <div>
                                        <span className="text-muted-foreground text-xs">
                                          Account
                                        </span>
                                        <p className="font-medium">
                                          {entry.account
                                            ? `${entry.account.code} — ${entry.account.name}`
                                            : entry.accountId}
                                        </p>
                                      </div>
                                      <div>
                                        <span className="text-muted-foreground text-xs">
                                          Period
                                        </span>
                                        <p className="font-medium">
                                          {selectedPeriod
                                            ? `${selectedPeriod.periodType} — ${formatDate(selectedPeriod.startDate)}`
                                            : entry.periodId}
                                        </p>
                                      </div>
                                      <div>
                                        <span className="text-muted-foreground text-xs">
                                          Posted At
                                        </span>
                                        <p className="font-medium">{formatDate(entry.postedAt)}</p>
                                      </div>
                                      <div>
                                        <span className="text-muted-foreground text-xs">
                                          Created
                                        </span>
                                        <p className="font-medium">{formatDate(entry.createdAt)}</p>
                                      </div>
                                      <div className="col-span-2 md:col-span-4">
                                        <span className="text-muted-foreground text-xs">
                                          Entry ID
                                        </span>
                                        <p className="font-mono text-xs">{entry.id}</p>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    page={page}
                    pageSize={pageSize}
                    totalItems={filteredEntries.length}
                    onPageChange={setPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {!selectedPeriodId && (
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">
              Select a period above to view ledger entries.
            </p>
          </CardContent>
        </Card>
      )}

      <LegalDisclaimer />
    </div>
  );
}
