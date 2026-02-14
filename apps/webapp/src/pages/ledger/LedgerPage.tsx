/**
 * Ledger Page
 *
 * View and manage ledger entries with period filtering and entry posting.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUp, ArrowDown, ArrowUpDown, Plus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Pagination, paginateArray } from '@/components/ui/Pagination';
import { usePeriods, useLedgerEntries, usePostEntry, useAccounts } from '@/api/hooks';
import { useApiClient } from '@/api/context';
import { useIsReadOnly } from '@/contexts/AuthContext';
import {
  useToast,
  HelpPanel,
  markStepComplete,
  ATOBanner,
  LegalDisclaimer,
  ATO_PAGE_CONTEXT,
  DetailPanel,
  DetailRow,
} from '@/components/shared';
import type { LedgerEntry } from '@/api/client';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatDate,
  exportCsv,
  formatLabel,
} from '@/lib/utils';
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

const COLORS = {
  blue: '#3b82f6',
  green: '#22c55e',
  amber: '#f59e0b',
  red: '#ef4444',
  purple: '#a855f7',
  cyan: '#06b6d4',
  indigo: '#6366f1',
  rose: '#f43f5e',
  slate: '#64748b',
};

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

export function LedgerPage() {
  const client = useApiClient();
  const isReadOnly = useIsReadOnly();
  const { success: showSuccess, error: showError } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedPeriodId = searchParams.get('periodId') || '';
  const [filterType, setFilterType] = useState<string>('');
  const [sortColumn, setSortColumn] = useState<SortColumn>('date');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const [selectedEntry, setSelectedEntry] = useState<LedgerEntry | null>(null);

  // Post entry form state
  const [showPostEntry, setShowPostEntry] = useState(false);
  const [entryAccountId, setEntryAccountId] = useState('');
  const [entryType, setEntryType] = useState('PAYROLL_GROSS');
  const [entryAmountDollars, setEntryAmountDollars] = useState('');
  const [entryDescription, setEntryDescription] = useState('');
  const [postError, setPostError] = useState('');

  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: ledgerData, isLoading: ledgerLoading } = useLedgerEntries(client, selectedPeriodId);
  const { data: accountsData } = useAccounts(client);
  const postEntry = usePostEntry(client);

  const periods = periodsData?.periods || [];
  const entries = ledgerData?.entries || [];
  const accounts = accountsData?.accounts || [];

  const filteredEntries = useMemo(() => {
    let result = filterType ? entries.filter((e) => e.entryType === filterType) : [...entries];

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
  }, [entries, filterType, sortColumn, sortDirection]);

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
    setSearchParams({ periodId });
    setFilterType('');
    setSortColumn('date');
    setSortDirection('desc');
    setPage(0);
  };

  const handlePostEntry = async () => {
    if (!entryAccountId) {
      setPostError('Please select an account for this entry.');
      return;
    }
    if (!entryAmountDollars) {
      setPostError('Please enter an amount.');
      return;
    }
    const amountCents = Math.round(parseFloat(entryAmountDollars) * 100);
    if (isNaN(amountCents) || amountCents === 0) {
      setPostError('Amount must be a non-zero numeric value (e.g. 1500.00 or -500.00).');
      return;
    }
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
        'Entry Posted',
        `${entryType} entry of ${formatCurrency(amountCents)} posted. → Next: Review your ledger balance`,
      );
      markStepComplete('posted_ledger_entry');
      setShowPostEntry(false);
      setEntryAccountId('');
      setEntryAmountDollars('');
      setEntryDescription('');
    } catch (err) {
      showError('Post Failed', err instanceof Error ? err.message : 'Failed to post entry');
    }
  };

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const canPost = selectedPeriod?.status === 'OPEN' && !isReadOnly;

  return (
    <div className="space-y-8" data-tour="ledger-content">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Ledger</h1>
          <p className="text-muted-foreground">
            View and manage ledger entries across all accounts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpPanel pageId="ledger" />
          {selectedPeriodId && filteredEntries.length > 0 && (
            <Button
              variant="outline"
              onClick={() =>
                exportCsv(
                  `ledger-${selectedPeriodId.slice(0, 8)}`,
                  ['Date', 'Type', 'Account', 'Description', 'Amount'],
                  filteredEntries.map((e) => [
                    formatDate(e.postedAt),
                    e.entryType,
                    e.account?.code || e.accountId,
                    e.description || '',
                    (e.amountCents / 100).toFixed(2),
                  ]),
                )
              }
            >
              Export CSV
            </Button>
          )}
          {selectedPeriodId && canPost && (
            <Button onClick={() => setShowPostEntry(true)}>
              <Plus className="h-4 w-4 mr-2" aria-hidden="true" />
              Post Entry
            </Button>
          )}
        </div>
      </div>

      <ATOBanner
        variant="info"
        title={ATO_PAGE_CONTEXT.ledger.title}
        message={ATO_PAGE_CONTEXT.ledger.message}
        atoLink={ATO_PAGE_CONTEXT.ledger.atoLink}
      />

      {/* Post Entry Modal */}
      {showPostEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Post Ledger Entry"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowPostEntry(false)} />
          <Card className="relative z-10 max-w-md w-full mx-4">
            <CardHeader>
              <CardTitle>Post Ledger Entry</CardTitle>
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
                  }}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                >
                  <option value="">Select account...</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.code} — {acc.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="entry-type" className="block text-sm font-medium mb-1">
                  Entry Type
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
                  }}
                  placeholder="e.g. 1500.00 or -500.00"
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                />
              </div>
              <div>
                <label htmlFor="entry-description" className="block text-sm font-medium mb-1">
                  Description
                </label>
                <input
                  id="entry-description"
                  type="text"
                  value={entryDescription}
                  onChange={(e) => setEntryDescription(e.target.value)}
                  placeholder="Optional description"
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowPostEntry(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handlePostEntry}
                  disabled={postEntry.isPending}
                  loading={postEntry.isPending}
                >
                  Post Entry
                </Button>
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
                        label={({ name, value, percent }: any) =>
                          `${name} ${formatCurrencyCompact(value)} ${((percent ?? 0) * 100).toFixed(0)}%`
                        }
                      >
                        {entryTypeChartData.map((entry, index) => (
                          <Cell key={index} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Debits vs Credits Bar */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Total Debits vs Credits</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={debitCreditChartData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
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
                        {paginateArray(filteredEntries, page, pageSize).map((entry) => (
                          <tr
                            key={entry.id}
                            className="border-b cursor-pointer hover:bg-muted/50"
                            onClick={() => setSelectedEntry(entry)}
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
                        ))}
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

      {/* Detail Panel */}
      <DetailPanel
        open={!!selectedEntry}
        onClose={() => setSelectedEntry(null)}
        title="Ledger Entry Detail"
      >
        {selectedEntry && (
          <dl>
            <DetailRow
              label="Entry Type"
              value={
                <Badge variant={entryTypeColors[selectedEntry.entryType] || 'default'}>
                  {formatLabel(selectedEntry.entryType)}
                </Badge>
              }
            />
            <DetailRow
              label="Amount"
              value={
                <span
                  className={selectedEntry.amountCents >= 0 ? 'text-green-600' : 'text-red-600'}
                >
                  {formatCurrency(selectedEntry.amountCents)}
                </span>
              }
            />
            <DetailRow label="Description" value={selectedEntry.description || 'No description'} />
            <DetailRow
              label="Account"
              value={
                selectedEntry.account
                  ? `${selectedEntry.account.code} - ${selectedEntry.account.name}`
                  : selectedEntry.accountId
              }
            />
            <DetailRow
              label="Period"
              value={
                selectedPeriod
                  ? `${selectedPeriod.periodType} - ${formatDate(selectedPeriod.startDate)}`
                  : selectedEntry.periodId
              }
            />
            <DetailRow label="Posted At" value={formatDate(selectedEntry.postedAt)} />
            <DetailRow label="Created" value={formatDate(selectedEntry.createdAt)} />
            <DetailRow label="Entry ID" value={selectedEntry.id} mono />
          </dl>
        )}
      </DetailPanel>

      <LegalDisclaimer />
    </div>
  );
}
