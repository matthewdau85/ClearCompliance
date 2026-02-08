/**
 * BAS Page
 *
 * Prepare, record, and track Business Activity Statements.
 * NOTE: This system does NOT submit BAS to the ATO. Users must lodge
 * via the ATO Business Portal, Online services for business, or their tax agent.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { usePeriods, useBasReturns, usePrepareBas, useLodgeBas, useApiClient } from '@/api/hooks';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { useToast, HelpPanel } from '@/components/shared';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { BasReturn } from '@/api/client';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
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

const statusColors: Record<string, 'default' | 'success' | 'warning' | 'secondary'> = {
  DRAFT: 'warning',
  LODGED: 'default',
  PAID: 'success',
  REJECTED: 'secondary',
};

const statusLabels: Record<string, string> = {
  DRAFT: 'Draft',
  LODGED: 'Recorded',
  PAID: 'Recorded + Payment Tracked',
  REJECTED: 'Rejected',
};

export function BasPage() {
  const client = useApiClient();
  const isReadOnly = useIsReadOnly();
  const { success: showSuccess, error: showError } = useToast();
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [selectedBas, setSelectedBas] = useState<BasReturn | null>(null);
  const [autoPayOnLodge, setAutoPayOnLodge] = useState(true);
  const [showLodgeConfirm, setShowLodgeConfirm] = useState(false);

  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: basData, isLoading: basLoading } = useBasReturns(client);
  const prepareBas = usePrepareBas(client);
  const lodgeBas = useLodgeBas(client);

  const periods = periodsData?.periods || [];
  const lockedPeriods = periods.filter((p) => p.status === 'LOCKED');
  const basReturns = basData?.basReturns || [];

  const basChartData = useMemo(() => {
    return basReturns
      .slice()
      .sort(
        (a: any, b: any) => new Date(a.periodStart).getTime() - new Date(b.periodStart).getTime(),
      )
      .map((bas: any) => ({
        period: formatDate(bas.periodStart),
        PAYGW: bas.w4TotalPAYGWCents || 0,
        GST: bas.gstPayableCents || 0,
      }));
  }, [basReturns]);

  const handlePrepare = async () => {
    if (!selectedPeriodId) return;
    try {
      const result = await prepareBas.mutateAsync({ periodId: selectedPeriodId });
      showSuccess('BAS Prepared', 'BAS statement prepared from locked period data.');
      setSelectedBas(result.basReturn);
    } catch (err) {
      showError('Prepare Failed', err instanceof Error ? err.message : 'Failed to prepare BAS');
    }
  };

  const handleLodge = async (basId: string) => {
    try {
      const result = await lodgeBas.mutateAsync({ basId, autoPayOnLodge });
      const msg = autoPayOnLodge
        ? 'BAS recorded and payment entries created in ledger.'
        : 'BAS recorded. No payment entries created.';
      showSuccess('BAS Recorded', msg);
      setSelectedBas(result.basReturn);
      setShowLodgeConfirm(false);
    } catch (err) {
      showError('Record Failed', err instanceof Error ? err.message : 'Failed to record BAS');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Business Activity Statements</h1>
          <p className="text-muted-foreground">
            Prepare and record BAS returns with ledger payment tracking.
          </p>
        </div>
        <HelpPanel pageId="bas" />
      </div>

      {/* ATO Disclaimer */}
      <div
        className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-700 p-4"
        role="alert"
      >
        <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
          This system does NOT submit BAS returns to the ATO. You must lodge your BAS via the{' '}
          <span className="font-semibold">ATO Business Portal</span>,{' '}
          <span className="font-semibold">Online services for business</span>, or your{' '}
          <span className="font-semibold">registered tax agent</span>. Recording a BAS here creates
          internal ledger entries for tracking purposes only.
        </p>
      </div>

      {/* Prepare New BAS */}
      <Card>
        <CardHeader>
          <CardTitle>Prepare BAS</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Select a locked period to prepare a BAS return from its ledger entries.
          </p>
          {periodsLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading periods...
            </p>
          ) : lockedPeriods.length === 0 ? (
            <p className="text-muted-foreground">
              No locked periods available. Lock a period first.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2 items-end">
              <div className="flex-1 min-w-48">
                <select
                  value={selectedPeriodId}
                  onChange={(e) => setSelectedPeriodId(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-label="Select locked period for BAS preparation"
                >
                  <option value="">Select period...</option>
                  {lockedPeriods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.periodType} — {formatDate(p.startDate)} to {formatDate(p.endDate)}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                onClick={handlePrepare}
                disabled={!selectedPeriodId || isReadOnly || prepareBas.isPending}
                loading={prepareBas.isPending}
              >
                Prepare BAS
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* BAS Detail */}
      {selectedBas && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>BAS Return Detail</CardTitle>
              <Badge variant={statusColors[selectedBas.status] || 'default'} role="status">
                {statusLabels[selectedBas.status] || selectedBas.status}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* PAYGW Section */}
              <div className="space-y-3">
                <h3 className="font-semibold">PAYGW</h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">W1 Total Salary/Wages</dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.w1TotalSalaryWagesCents)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">W2 Amount Withheld</dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.w2AmountWithheldCents)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <dt className="font-medium">W4 Total PAYGW</dt>
                    <dd className="font-bold">{formatCurrency(selectedBas.w4TotalPAYGWCents)}</dd>
                  </div>
                </dl>
              </div>

              {/* GST Section */}
              <div className="space-y-3">
                <h3 className="font-semibold">GST</h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">1A GST on Sales</dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.label1AGSTOnSalesCents)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">1B GST on Purchases</dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.label1BGSTPurchasesCents)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <dt className="font-medium">GST Payable</dt>
                    <dd className="font-bold">{formatCurrency(selectedBas.gstPayableCents)}</dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Total */}
            <div className="rounded-lg bg-muted p-4">
              <div className="flex justify-between items-center">
                <span className="text-lg font-semibold">Label 9 — Total Payable</span>
                <span className="text-2xl font-bold">
                  {formatCurrency(selectedBas.totalPayableCents)}
                </span>
              </div>
            </div>

            {/* Actions */}
            {selectedBas.status === 'DRAFT' && !showLodgeConfirm && (
              <div className="space-y-4">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={autoPayOnLodge}
                    onChange={(e) => setAutoPayOnLodge(e.target.checked)}
                    className="rounded border-gray-300"
                  />
                  Create payment entries in ledger (tracks intended ATO payment)
                </label>
                <Button
                  onClick={() => setShowLodgeConfirm(true)}
                  disabled={isReadOnly || lodgeBas.isPending}
                >
                  Record BAS
                </Button>
              </div>
            )}

            {selectedBas.status === 'DRAFT' && showLodgeConfirm && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 p-4 space-y-3">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                  This will record the BAS internally
                  {autoPayOnLodge ? ' and create payment entries in your ledger' : ''}. It does NOT
                  submit anything to the ATO. You must lodge separately via the ATO portal or your
                  tax agent.
                </p>
                <div className="flex gap-2">
                  <Button
                    onClick={() => handleLodge(selectedBas.id)}
                    disabled={lodgeBas.isPending}
                    loading={lodgeBas.isPending}
                  >
                    Confirm & Record
                  </Button>
                  <Button variant="outline" onClick={() => setShowLodgeConfirm(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {selectedBas.paymentEntryIds && selectedBas.paymentEntryIds.length > 0 && (
              <div className="text-sm text-muted-foreground">
                Ledger payment entries created: {selectedBas.paymentEntryIds.length}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* BAS Trend Chart */}
      {basChartData.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">PAYGW & GST Trends Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={basChartData}>
                <defs>
                  <linearGradient id="basGradPAYGW" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COLORS.blue} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={COLORS.blue} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="basGradGST" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COLORS.green} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={COLORS.green} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                <YAxis
                  tickFormatter={(v) => `$${(v / 100).toLocaleString()}`}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip formatter={(value: any, name: any) => [formatCurrency(value), name]} />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="PAYGW"
                  stroke={COLORS.blue}
                  fill="url(#basGradPAYGW)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="GST"
                  stroke={COLORS.green}
                  fill="url(#basGradGST)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      ) : !basLoading ? (
        <Card>
          <CardContent className="py-6">
            <p className="text-sm text-muted-foreground text-center">No BAS data to chart</p>
          </CardContent>
        </Card>
      ) : null}

      {/* BAS History */}
      <Card>
        <CardHeader>
          <CardTitle>BAS History</CardTitle>
        </CardHeader>
        <CardContent>
          {basLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading BAS returns...
            </p>
          ) : basReturns.length === 0 ? (
            <p className="text-muted-foreground">No BAS returns yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" aria-label="BAS history">
                <thead>
                  <tr className="border-b">
                    <th className="py-3 text-left font-medium">Period</th>
                    <th className="py-3 text-left font-medium">Type</th>
                    <th className="py-3 text-left font-medium">Status</th>
                    <th className="py-3 text-right font-medium">PAYGW</th>
                    <th className="py-3 text-right font-medium">GST</th>
                    <th className="py-3 text-right font-medium">Total</th>
                    <th className="py-3 text-left font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {basReturns.map((bas) => (
                    <tr key={bas.id} className="border-b">
                      <td className="py-3 text-sm">
                        {formatDate(bas.periodStart)} - {formatDate(bas.periodEnd)}
                      </td>
                      <td className="py-3">{bas.periodType}</td>
                      <td className="py-3">
                        <Badge variant={statusColors[bas.status] || 'default'}>
                          {statusLabels[bas.status] || bas.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">{formatCurrency(bas.w4TotalPAYGWCents)}</td>
                      <td className="py-3 text-right">{formatCurrency(bas.gstPayableCents)}</td>
                      <td className="py-3 text-right font-medium">
                        {formatCurrency(bas.totalPayableCents)}
                      </td>
                      <td className="py-3">
                        <Button variant="ghost" size="sm" onClick={() => setSelectedBas(bas)}>
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
