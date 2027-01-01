// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Allocations Page
 *
 * Tax allocation workflow — calculate, review, and execute allocations.
 *
 * @module @clearcompliance/webapp
 */

import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { SIMULATION_MODE, SIMULATED_ACTION_NOTE } from '@/lib/trialConfig';
import { ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  HelpPanel,
  useToast,
  markStepComplete,
  ATOBanner,
  LegalDisclaimer,
  ATO_PAGE_CONTEXT,
  DesktopOnlyBanner,
} from '@/components/shared';
import {
  usePeriods,
  useCalculateAllocations,
  useExecuteAllocations,
  useTaxAccountBalances,
  useApiClient,
} from '@/api/hooks';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { formatCurrency, formatDate, formatLabel } from '@/lib/utils';
import { availableAllocation } from '@/lib/allocationAvailability';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { AccessibleChart } from '@/components/ui/AccessibleChart';
import { CHART_COLORS as COLORS } from '@/lib/chartColors';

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

export function AllocationsPage() {
  const client = useApiClient();
  const isReadOnly = useIsReadOnly();
  const navigate = useNavigate();
  const { success: showSuccess, error: showError } = useToast();
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [searchParams] = useSearchParams();
  const [showConfirm, setShowConfirm] = useState(false);
  const confirmDialogRef = useRef<HTMLDivElement>(null);

  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const allocationQuery = useCalculateAllocations(client, selectedPeriodId);
  const allocLoading = allocationQuery.isLoading || allocationQuery.isFetching;
  const { data: balancesData } = useTaxAccountBalances(client);
  const executeMutation = useExecuteAllocations(client);

  const periods = periodsData?.periods || [];
  const openPeriods = periods.filter((p) => p.status === 'OPEN');
  const allocation = availableAllocation(allocationQuery, selectedPeriodId);
  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const canExecute =
    !!allocation &&
    allocation.totalGapCents > 0 &&
    selectedPeriod?.status === 'OPEN' &&
    !isReadOnly;
  useFocusTrap(confirmDialogRef, showConfirm && canExecute, () => setShowConfirm(false));
  useEffect(() => {
    if (!canExecute) setShowConfirm(false);
  }, [canExecute]);
  const balances = balancesData?.balances || [];

  useEffect(() => {
    const periodIdFromQuery = searchParams.get('periodId');
    if (periodIdFromQuery && selectedPeriodId !== periodIdFromQuery) {
      if (openPeriods.some((p) => p.id === periodIdFromQuery)) {
        setSelectedPeriodId(periodIdFromQuery);
        return;
      }
    }
    // Auto-select most recent open period if none selected
    if (!selectedPeriodId && openPeriods.length > 0) {
      const sorted = [...openPeriods].sort(
        (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
      );
      setSelectedPeriodId(sorted[0].id);
    }
  }, [openPeriods, searchParams, selectedPeriodId]);

  const handleExecute = async () => {
    if (!canExecute || !allocation || !selectedPeriodId) return;
    const toExecute = allocation.recommendations.filter((r) => r.recommendedAllocationCents > 0);
    if (toExecute.length === 0) {
      showSuccess('No Action Needed', 'All allocations are up to date.');
      return;
    }

    try {
      const result = await executeMutation.mutateAsync({
        periodId: selectedPeriodId,
        allocations: toExecute.map((r) => ({
          taxType: r.taxType,
          amountCents: r.recommendedAllocationCents,
          targetAccountId: r.targetAccountId,
        })),
      });
      showSuccess(
        SIMULATION_MODE ? 'Tax Funds Moved (simulated)' : 'Tax Funds Moved',
        `${SIMULATION_MODE ? 'Simulated transfer of' : 'Transferred'} ${result.entriesCreated} amounts to your tax accounts.${
          SIMULATION_MODE ? ' No real money moved.' : ''
        } → Next: Run a balance check to verify`,
      );
      markStepComplete('calculated_allocations');
      setShowConfirm(false);
      if (searchParams.get('from') === 'workflow') {
        const pid = searchParams.get('periodId');
        setTimeout(() => navigate(`/workflow${pid ? `?periodId=${pid}` : ''}`), 750);
      }
    } catch (err) {
      showError('Execution Failed', err instanceof Error ? err.message : 'Failed to execute');
    }
  };

  return (
    <div className="space-y-8">
      <DesktopOnlyBanner feature="Tax allocations" />
      {searchParams.get('from') === 'workflow' && (
        <Link
          to={`/workflow${selectedPeriodId ? `?periodId=${selectedPeriodId}` : ''}`}
          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to BAS Workflow
        </Link>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Set Aside Tax Funds</h1>
          <p className="text-muted-foreground">
            Calculate and transfer tax funds into your dedicated tax accounts for each period.
          </p>
        </div>
        <HelpPanel pageId="allocations" />
      </div>

      <ATOBanner
        variant="info"
        title={ATO_PAGE_CONTEXT.allocations.title}
        message={ATO_PAGE_CONTEXT.allocations.message}
        atoLink={ATO_PAGE_CONTEXT.allocations.atoLink}
      />

      {/* Tax Account Balances */}
      {balances.length > 0 && (
        <div className="grid gap-4 md:grid-cols-3">
          {balances.map((b) => (
            <Card key={b.accountId}>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">{formatLabel(b.accountCode)}</p>
                <p className="text-2xl font-bold">{formatCurrency(b.balanceCents)}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Period Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Select Open Period</CardTitle>
        </CardHeader>
        <CardContent>
          {periodsLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading periods...
            </p>
          ) : openPeriods.length === 0 ? (
            <p className="text-muted-foreground">No open periods available for allocation.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {openPeriods.map((period) => (
                <Button
                  key={period.id}
                  variant={selectedPeriodId === period.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setSelectedPeriodId(period.id);
                    setShowConfirm(false);
                  }}
                >
                  {period.periodType} - {formatDate(period.startDate)}
                </Button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Allocation Recommendations */}
      {selectedPeriodId && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Recommended Transfers</CardTitle>
              {canExecute && <Button onClick={() => setShowConfirm(true)}>Move Tax Funds</Button>}
            </div>
          </CardHeader>
          <CardContent>
            {allocLoading ? (
              <p className="text-muted-foreground" role="status" aria-busy="true">
                Calculating allocations...
              </p>
            ) : !allocation ? (
              <div role="alert" className="space-y-2 rounded-lg border border-amber-500 p-4">
                <p className="font-medium">Allocation unavailable</p>
                <p className="text-sm text-muted-foreground">
                  Amounts have not been established. Check source records and designated tax
                  accounts before moving tax funds.
                </p>
                <Button variant="outline" onClick={() => void allocationQuery.refetch()}>
                  Retry calculation
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Summary */}
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-lg border p-4">
                    <p className="text-sm text-muted-foreground">Total Expected</p>
                    <p className="text-xl font-bold">
                      {formatCurrency(allocation.totalExpectedCents)}
                    </p>
                  </div>
                  <div className="rounded-lg border p-4">
                    <p className="text-sm text-muted-foreground">Currently Allocated</p>
                    <p className="text-xl font-bold">
                      {formatCurrency(allocation.totalAllocatedCents)}
                    </p>
                  </div>
                  <div className="rounded-lg border p-4">
                    <p className="text-sm text-muted-foreground">Shortfall</p>
                    <p
                      className={`text-xl font-bold ${allocation.totalGapCents > 0 ? 'text-amber-600' : 'text-green-600'}`}
                    >
                      {formatCurrency(allocation.totalGapCents)}
                    </p>
                  </div>
                </div>

                {/* Allocation Stacked Bar Chart */}
                {allocation.recommendations.length > 0 ? (
                  <div className="rounded-lg border bg-card p-4">
                    <h3 className="text-sm font-medium mb-3">
                      Allocated vs Recommended by Tax Type
                    </h3>
                    <AccessibleChart
                      label="Allocated vs Recommended by Tax Type"
                      tableData={allocation.recommendations.map((r: any) => ({
                        label: formatLabel(r.taxType),
                        value: r.recommendedAllocationCents,
                      }))}
                    >
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart
                          data={allocation.recommendations.map((r: any) => ({
                            name: formatLabel(r.taxType),
                            Allocated: r.currentAllocatedCents,
                            Recommended: r.recommendedAllocationCents,
                          }))}
                        >
                          <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis
                            tickFormatter={(v) => `$${(v / 100).toLocaleString()}`}
                            tick={{ fontSize: 11 }}
                          />
                          <Tooltip content={<ChartTooltip />} />
                          <Legend />
                          <Bar
                            dataKey="Allocated"
                            stackId="alloc"
                            fill={COLORS.green}
                            radius={[0, 0, 0, 0]}
                          />
                          <Bar
                            dataKey="Recommended"
                            stackId="alloc"
                            fill={COLORS.amber}
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </AccessibleChart>
                  </div>
                ) : null}

                {/* Per-tax-type breakdown */}
                {allocation.recommendations.length === 0 ? (
                  <p className="text-muted-foreground">
                    No source transactions found for this period.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm" aria-label="Allocation recommendations">
                      <caption className="sr-only">
                        Tax allocation recommendations with expected and recommended amounts by tax
                        type
                      </caption>
                      <thead>
                        <tr className="border-b">
                          <th className="py-3 text-left font-medium">Tax Type</th>
                          <th className="py-3 text-left font-medium">Target Account</th>
                          <th className="py-3 text-right font-medium">Expected</th>
                          <th className="py-3 text-right font-medium">Allocated</th>
                          <th className="py-3 text-right font-medium">Recommended</th>
                          <th className="py-3 text-right font-medium">Transactions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allocation.recommendations.map((rec) => (
                          <tr key={rec.taxType} className="border-b">
                            <td className="py-3">
                              <Badge>{formatLabel(rec.taxType)}</Badge>
                            </td>
                            <td className="py-3 font-mono text-xs">{rec.targetAccountCode}</td>
                            <td className="py-3 text-right">
                              {formatCurrency(rec.expectedAmountCents)}
                            </td>
                            <td className="py-3 text-right">
                              {formatCurrency(rec.currentAllocatedCents)}
                            </td>
                            <td
                              className={`py-3 text-right font-medium ${rec.recommendedAllocationCents > 0 ? 'text-amber-600' : 'text-green-600'}`}
                            >
                              {formatCurrency(rec.recommendedAllocationCents)}
                            </td>
                            <td className="py-3 text-right text-muted-foreground">
                              {rec.sourceEntryIds.length}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Confirm Dialog */}
      {showConfirm && canExecute && allocation && (
        <div
          ref={confirmDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Allocations"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowConfirm(false)} />
          <Card className="relative z-10 max-w-md w-full mx-4">
            <CardHeader>
              <CardTitle>Confirm Transfer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                This will move{' '}
                <span className="font-semibold">{formatCurrency(allocation.totalGapCents)}</span>{' '}
                into your dedicated tax accounts.
              </p>
              {SIMULATION_MODE && (
                <p className="rounded-md bg-indigo-50 dark:bg-indigo-950/20 px-3 py-2 text-xs text-indigo-800 dark:text-indigo-300">
                  {SIMULATED_ACTION_NOTE}
                </p>
              )}
              <div className="space-y-2">
                {allocation.recommendations
                  .filter((r) => r.recommendedAllocationCents > 0)
                  .map((r) => (
                    <div key={r.taxType} className="flex justify-between text-sm">
                      <span>{formatLabel(r.taxType)}</span>
                      <span className="font-medium">
                        {formatCurrency(r.recommendedAllocationCents)}
                      </span>
                    </div>
                  ))}
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowConfirm(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleExecute}
                  disabled={executeMutation.isPending}
                  loading={executeMutation.isPending}
                >
                  Execute
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <LegalDisclaimer />
    </div>
  );
}
