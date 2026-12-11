// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Reconciliation Page
 *
 * View reconciliation results, variances, and lock eligibility.
 *
 * @module @clearcompliance/webapp
 */

import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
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
  useReconciliation,
  useReconcilePeriod,
  useCanLockPeriod,
  useApiClient,
} from '@/api/hooks';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { formatCurrency, formatDate, formatLabel } from '@/lib/utils';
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

interface TooltipEntry {
  name: string;
  value: number;
  color: string;
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-card p-3 shadow-md">
      {label && <p className="text-sm font-medium mb-1">{label}</p>}
      {payload.map((entry, i) => (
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

export function ReconciliationPage() {
  const client = useApiClient();
  const isReadOnly = useIsReadOnly();
  const navigate = useNavigate();
  const { success: showSuccess, error: showError } = useToast();
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [searchParams] = useSearchParams();

  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: reconData, isLoading: reconLoading } = useReconciliation(client, selectedPeriodId);
  const { data: canLockData } = useCanLockPeriod(client, selectedPeriodId);
  const reconcileMutation = useReconcilePeriod(client);

  const periods = periodsData?.periods || [];
  const recon = reconData?.reconciliation;
  const canLock = canLockData;

  useEffect(() => {
    const periodIdFromQuery = searchParams.get('periodId');
    if (periodIdFromQuery && selectedPeriodId !== periodIdFromQuery) {
      if (periods.some((p) => p.id === periodIdFromQuery)) {
        setSelectedPeriodId(periodIdFromQuery);
        return;
      }
    }
    // Auto-select most recent period if none selected
    if (!selectedPeriodId && periods.length > 0) {
      const sorted = [...periods].sort(
        (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
      );
      setSelectedPeriodId(sorted[0].id);
    }
  }, [periods, searchParams, selectedPeriodId]);

  const handleReconcile = async () => {
    if (!selectedPeriodId) return;
    try {
      await reconcileMutation.mutateAsync(selectedPeriodId);
      showSuccess(
        'Balance Check Complete',
        'Period figures have been verified and recorded. → Next: Submit your BAS',
      );
      markStepComplete('reconciled_period');
      if (searchParams.get('from') === 'workflow') {
        const pid = searchParams.get('periodId');
        setTimeout(() => navigate(`/workflow${pid ? `?periodId=${pid}` : ''}`), 750);
      }
    } catch (err) {
      showError(
        'Reconciliation Failed',
        err instanceof Error ? err.message : 'Failed to reconcile',
      );
    }
  };

  const varianceStatusVariant = (
    status: string,
  ): 'success' | 'warning' | 'destructive' | 'default' => {
    switch (status) {
      case 'MATCHED':
        return 'success';
      case 'UNDER':
        return 'warning';
      case 'OVER':
        return 'destructive';
      default:
        return 'default';
    }
  };

  return (
    <div className="space-y-8">
      <DesktopOnlyBanner feature="Reconciliation" />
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
          <h1 className="text-3xl font-bold tracking-tight">Reconciliation</h1>
          <p className="text-muted-foreground">
            Compare what was expected vs what was set aside, and check if the period is ready to
            close.
          </p>
        </div>
        <HelpPanel pageId="reconciliation" />
      </div>

      <ATOBanner
        variant="info"
        title={ATO_PAGE_CONTEXT.reconciliation.title}
        message={ATO_PAGE_CONTEXT.reconciliation.message}
        atoLink={ATO_PAGE_CONTEXT.reconciliation.atoLink}
      />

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
                  onClick={() => setSelectedPeriodId(period.id)}
                >
                  {period.periodType} - {formatDate(period.startDate)}
                  {period.status === 'LOCKED' && (
                    <Badge variant="secondary" className="ml-1">
                      Locked
                    </Badge>
                  )}
                </Button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reconciliation Results */}
      {selectedPeriodId && (
        <>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Balance Check Result</CardTitle>
                <div className="flex gap-2">
                  {!isReadOnly && (
                    <Button
                      onClick={handleReconcile}
                      disabled={reconcileMutation.isPending}
                      loading={reconcileMutation.isPending}
                    >
                      Run Balance Check
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {reconLoading ? (
                <p className="text-muted-foreground" role="status" aria-busy="true">
                  Loading reconciliation...
                </p>
              ) : !recon ? (
                <p className="text-muted-foreground">
                  Run a balance check to compare expected vs actual amounts.
                </p>
              ) : (
                <div className="space-y-6">
                  {/* Summary */}
                  <div className="grid gap-4 md:grid-cols-4">
                    <div className="rounded-lg border p-4">
                      <p className="text-sm text-muted-foreground">Status</p>
                      <Badge
                        variant={recon.status === 'BALANCED' ? 'success' : 'warning'}
                        className="mt-1"
                        role="status"
                      >
                        {recon.status}
                      </Badge>
                    </div>
                    <div className="rounded-lg border p-4">
                      <p className="text-sm text-muted-foreground">Total Expected</p>
                      <p className="text-xl font-bold">
                        {formatCurrency(recon.totalExpectedCents)}
                      </p>
                    </div>
                    <div className="rounded-lg border p-4">
                      <p className="text-sm text-muted-foreground">Total Actual</p>
                      <p className="text-xl font-bold">{formatCurrency(recon.totalActualCents)}</p>
                    </div>
                    <div className="rounded-lg border p-4">
                      <p className="text-sm text-muted-foreground">Total Difference</p>
                      <p
                        className={`text-xl font-bold ${recon.totalVarianceCents !== 0 ? 'text-amber-600' : 'text-green-600'}`}
                      >
                        {formatCurrency(recon.totalVarianceCents)}
                      </p>
                    </div>
                  </div>

                  {/* Variance Bar Chart */}
                  {recon.variances.length > 0 ? (
                    <div className="rounded-lg border bg-card p-4">
                      <h3 className="text-sm font-medium mb-3">Expected vs Actual by Tax Type</h3>
                      <AccessibleChart
                        label="Expected vs Actual by Tax Type"
                        tableData={recon.variances.map(
                          (v: { taxType: string; varianceCents: number }) => ({
                            label: formatLabel(v.taxType),
                            value: Math.abs(v.varianceCents),
                          }),
                        )}
                      >
                        <ResponsiveContainer width="100%" height={280}>
                          <BarChart
                            data={recon.variances.map(
                              (v: {
                                taxType: string;
                                expectedCents: number;
                                actualCents: number;
                                varianceCents: number;
                              }) => ({
                                name: formatLabel(v.taxType),
                                Expected: v.expectedCents,
                                Actual: v.actualCents,
                                Variance: Math.abs(v.varianceCents),
                              }),
                            )}
                          >
                            <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                            <YAxis
                              tickFormatter={(v) => `$${(v / 100).toLocaleString()}`}
                              tick={{ fontSize: 11 }}
                            />
                            <Tooltip content={<ChartTooltip />} />
                            <Legend />
                            <Bar dataKey="Expected" fill={COLORS.blue} radius={[4, 4, 0, 0]} />
                            <Bar dataKey="Actual" fill={COLORS.green} radius={[4, 4, 0, 0]} />
                            <Bar dataKey="Variance" fill={COLORS.red} radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </AccessibleChart>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No variance data to chart
                    </p>
                  )}

                  {/* Variance Table */}
                  {recon.variances.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm" aria-label="Reconciliation variances">
                        <caption className="sr-only">
                          Reconciliation variances with expected vs. actual amounts
                        </caption>
                        <thead>
                          <tr className="border-b">
                            <th className="py-3 text-left font-medium">Tax Type</th>
                            <th className="py-3 text-left font-medium">Account</th>
                            <th className="py-3 text-right font-medium">Expected</th>
                            <th className="py-3 text-right font-medium">Actual</th>
                            <th className="py-3 text-right font-medium">Difference</th>
                            <th className="py-3 text-right font-medium">Difference %</th>
                            <th className="py-3 text-left font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {recon.variances.map((v, i) => (
                            <tr key={i} className="border-b">
                              <td className="py-3">
                                <Badge>{formatLabel(v.taxType)}</Badge>
                              </td>
                              <td className="py-3 font-mono text-xs">{v.accountCode}</td>
                              <td className="py-3 text-right">{formatCurrency(v.expectedCents)}</td>
                              <td className="py-3 text-right">{formatCurrency(v.actualCents)}</td>
                              <td
                                className={`py-3 text-right font-medium ${v.varianceCents !== 0 ? 'text-amber-600' : ''}`}
                              >
                                {formatCurrency(v.varianceCents)}
                              </td>
                              <td className="py-3 text-right">
                                {(v.variancePercent * 100).toFixed(2)}%
                              </td>
                              <td className="py-3">
                                <Badge variant={varianceStatusVariant(v.status)}>{v.status}</Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <p className="text-xs text-muted-foreground">
                    Variance % = ((Actual - Expected) / Expected) × 100. Threshold:{' '}
                    {(recon.thresholdPercent * 100).toFixed(1)}% — Last reconciliation:{' '}
                    {recon.reconciledAt ? formatDate(recon.reconciledAt) : 'Not yet reconciled'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Lock Eligibility */}
          <Card>
            <CardHeader>
              <CardTitle>Ready to Close?</CardTitle>
            </CardHeader>
            <CardContent>
              {canLock ? (
                <div className="flex items-center gap-3">
                  <Badge variant={canLock.canLock ? 'success' : 'warning'} role="status">
                    {canLock.canLock ? 'Ready' : 'Not Ready'}
                  </Badge>
                  {canLock.reason && (
                    <p className="text-sm text-muted-foreground">{canLock.reason}</p>
                  )}
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">
                  Run a balance check to see if this period is ready to close.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {!selectedPeriodId && (
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">
              Select a period above to view reconciliation results.
            </p>
          </CardContent>
        </Card>
      )}

      <LegalDisclaimer />
    </div>
  );
}
