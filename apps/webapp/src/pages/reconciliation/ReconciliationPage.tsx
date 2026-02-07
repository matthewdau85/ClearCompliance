/**
 * Reconciliation Page
 *
 * View reconciliation results, variances, and lock eligibility.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { HelpPanel, useToast } from '@/components/shared';
import {
  usePeriods,
  useReconciliation,
  useReconcilePeriod,
  useCanLockPeriod,
  useApiClient,
} from '@/api/hooks';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { formatCurrency, formatDate } from '@/lib/utils';

export function ReconciliationPage() {
  const client = useApiClient();
  const isReadOnly = useIsReadOnly();
  const { success: showSuccess, error: showError } = useToast();
  const [selectedPeriodId, setSelectedPeriodId] = useState('');

  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: reconData, isLoading: reconLoading } = useReconciliation(client, selectedPeriodId);
  const { data: canLockData } = useCanLockPeriod(client, selectedPeriodId);
  const reconcileMutation = useReconcilePeriod(client);

  const periods = periodsData?.periods || [];
  const recon = reconData?.reconciliation;
  const canLock = canLockData;

  const handleReconcile = async () => {
    if (!selectedPeriodId) return;
    try {
      await reconcileMutation.mutateAsync(selectedPeriodId);
      showSuccess(
        'Reconciliation Complete',
        'Period has been reconciled and recorded in audit log.',
      );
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reconciliation</h1>
          <p className="text-muted-foreground">
            Compare expected vs actual allocations and check lock eligibility.
          </p>
        </div>
        <HelpPanel pageId="reconciliation" />
      </div>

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
                <CardTitle>Reconciliation Result</CardTitle>
                <div className="flex gap-2">
                  {!isReadOnly && (
                    <Button
                      onClick={handleReconcile}
                      disabled={reconcileMutation.isPending}
                      loading={reconcileMutation.isPending}
                    >
                      Run Reconciliation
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
                  Run reconciliation to compare expected vs actual allocations.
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
                      <p className="text-sm text-muted-foreground">Total Variance</p>
                      <p
                        className={`text-xl font-bold ${recon.totalVarianceCents !== 0 ? 'text-amber-600' : 'text-green-600'}`}
                      >
                        {formatCurrency(recon.totalVarianceCents)}
                      </p>
                    </div>
                  </div>

                  {/* Variance Table */}
                  {recon.variances.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm" aria-label="Reconciliation variances">
                        <thead>
                          <tr className="border-b">
                            <th className="py-3 text-left font-medium">Tax Type</th>
                            <th className="py-3 text-left font-medium">Account</th>
                            <th className="py-3 text-right font-medium">Expected</th>
                            <th className="py-3 text-right font-medium">Actual</th>
                            <th className="py-3 text-right font-medium">Variance</th>
                            <th className="py-3 text-right font-medium">%</th>
                            <th className="py-3 text-left font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {recon.variances.map((v, i) => (
                            <tr key={i} className="border-b">
                              <td className="py-3">
                                <Badge>{v.taxType}</Badge>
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
                    Threshold: {(recon.thresholdPercent * 100).toFixed(1)}% — Reconciled at{' '}
                    {formatDate(recon.reconciledAt)}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Lock Eligibility */}
          <Card>
            <CardHeader>
              <CardTitle>Lock Eligibility</CardTitle>
            </CardHeader>
            <CardContent>
              {canLock ? (
                <div className="flex items-center gap-3">
                  <Badge variant={canLock.canLock ? 'success' : 'warning'} role="status">
                    {canLock.canLock ? 'Eligible' : 'Not Eligible'}
                  </Badge>
                  {canLock.reason && (
                    <p className="text-sm text-muted-foreground">{canLock.reason}</p>
                  )}
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">
                  Run reconciliation to check lock eligibility.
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
    </div>
  );
}
