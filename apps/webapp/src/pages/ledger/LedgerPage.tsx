/**
 * Ledger Page
 *
 * View and manage ledger entries with period filtering.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { usePeriods, useLedgerEntries } from '@/api/hooks';
import { createDemoClient } from '@/api/client';
import { formatCurrency, formatDate } from '@/lib/utils';

const client = createDemoClient();

type SortColumn = 'date' | 'type' | 'account' | 'amount';
type SortDirection = 'asc' | 'desc';

// Entry type colors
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
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedPeriodId = searchParams.get('periodId') || '';
  const [filterType, setFilterType] = useState<string>('');
  const [sortColumn, setSortColumn] = useState<SortColumn>('date');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: ledgerData, isLoading: ledgerLoading } = useLedgerEntries(
    client,
    selectedPeriodId
  );

  const periods = periodsData?.periods || [];
  const entries = ledgerData?.entries || [];

  // Filter and sort entries
  const filteredEntries = useMemo(() => {
    let result = filterType
      ? entries.filter((e) => e.entryType === filterType)
      : [...entries];

    // Sort entries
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
            b.account?.code || b.accountId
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

  // Handle sort toggle
  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  // Get sort icon for column
  const getSortIcon = (column: SortColumn) => {
    if (sortColumn !== column) {
      return <ArrowUpDown className="ml-1 h-4 w-4 inline opacity-50" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="ml-1 h-4 w-4 inline" />
    ) : (
      <ArrowDown className="ml-1 h-4 w-4 inline" />
    );
  };

  // Get unique entry types for filter
  const entryTypes = useMemo(() => {
    const types = new Set(entries.map((e) => e.entryType));
    return Array.from(types).sort();
  }, [entries]);

  // Calculate totals
  const totals = useMemo(() => {
    const debits = filteredEntries
      .filter((e) => e.amountCents > 0)
      .reduce((sum, e) => sum + e.amountCents, 0);
    const credits = filteredEntries
      .filter((e) => e.amountCents < 0)
      .reduce((sum, e) => sum + Math.abs(e.amountCents), 0);
    return { debits, credits, net: debits - credits };
  }, [filteredEntries]);

  const handlePeriodChange = (periodId: string) => {
    setSearchParams({ periodId });
    setFilterType('');
    setSortColumn('date');
    setSortDirection('desc');
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Ledger</h1>
        <p className="text-muted-foreground">
          View and manage ledger entries across all accounts.
        </p>
      </div>

      {/* Period Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Select Period</CardTitle>
        </CardHeader>
        <CardContent>
          {periodsLoading ? (
            <p className="text-muted-foreground">Loading periods...</p>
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

          {/* Filter by Type */}
          {entryTypes.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant={filterType === '' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterType('')}
              >
                All Types
              </Button>
              {entryTypes.map((type) => (
                <Button
                  key={type}
                  variant={filterType === type ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilterType(type)}
                >
                  {type}
                </Button>
              ))}
            </div>
          )}

          {/* Entries Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Ledger Entries
                {filterType && ` - ${filterType}`}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {ledgerLoading ? (
                <p className="text-muted-foreground">Loading entries...</p>
              ) : filteredEntries.length === 0 ? (
                <p className="text-muted-foreground">No entries found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th
                          className="py-3 text-left font-medium cursor-pointer hover:bg-muted/50 select-none"
                          onClick={() => handleSort('date')}
                        >
                          Date {getSortIcon('date')}
                        </th>
                        <th
                          className="py-3 text-left font-medium cursor-pointer hover:bg-muted/50 select-none"
                          onClick={() => handleSort('type')}
                        >
                          Type {getSortIcon('type')}
                        </th>
                        <th
                          className="py-3 text-left font-medium cursor-pointer hover:bg-muted/50 select-none"
                          onClick={() => handleSort('account')}
                        >
                          Account {getSortIcon('account')}
                        </th>
                        <th className="py-3 text-left font-medium">Description</th>
                        <th
                          className="py-3 text-right font-medium cursor-pointer hover:bg-muted/50 select-none"
                          onClick={() => handleSort('amount')}
                        >
                          Amount {getSortIcon('amount')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEntries.map((entry) => (
                        <tr key={entry.id} className="border-b">
                          <td className="py-3 text-sm">
                            {formatDate(entry.postedAt)}
                          </td>
                          <td className="py-3">
                            <Badge
                              variant={entryTypeColors[entry.entryType] || 'default'}
                            >
                              {entry.entryType}
                            </Badge>
                          </td>
                          <td className="py-3">
                            {entry.account?.code || entry.accountId}
                          </td>
                          <td className="py-3 text-sm text-muted-foreground">
                            {entry.description || '-'}
                          </td>
                          <td
                            className={`py-3 text-right font-medium ${
                              entry.amountCents >= 0
                                ? 'text-green-600'
                                : 'text-red-600'
                            }`}
                          >
                            {formatCurrency(entry.amountCents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
    </div>
  );
}
