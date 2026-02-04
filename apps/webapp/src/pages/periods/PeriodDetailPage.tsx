/**
 * Period Detail Page
 *
 * View period details, reconciliation status, and lock/reopen actions.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Lock, Unlock, AlertTriangle, CheckCircle } from 'lucide-react';
import { useToast } from '@/components/shared';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import {
  PeriodStatusBadge,
  ReconciliationStatusBadge,
  VarianceStatusBadge,
} from '@/components/ui/Badge';
import {
  usePeriod,
  useLockPeriod,
  useReopenPeriod,
  useReconciliation,
  useCalculateAllocations,
} from '@/api/hooks';
import { createDemoClient } from '@/api/client';
import { formatCurrency, formatDate, formatPercent } from '@/lib/utils';

const client = createDemoClient();

export function PeriodDetailPage() {
  const { periodId } = useParams<{ periodId: string }>();
  const [showReopenForm, setShowReopenForm] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const toast = useToast();

  const { data: periodData, isLoading: periodLoading } = usePeriod(
    client,
    periodId || ''
  );
  const { data: reconciliationData, isLoading: reconciliationLoading } =
    useReconciliation(client, periodId || '');
  const { data: allocationData } = useCalculateAllocations(client, periodId || '');

  const lockPeriod = useLockPeriod(client);
  const reopenPeriod = useReopenPeriod(client);

  const period = periodData?.period;
  const reconciliation = reconciliationData?.reconciliation;
  const allocation = allocationData?.allocation;

  if (periodLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Loading period...</p>
      </div>
    );
  }

  if (!period) {
    return (
      <div className="space-y-4">
        <Link to="/periods" className="flex items-center text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Periods
        </Link>
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">Period not found.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleLock = async (force = false) => {
    try {
      await lockPeriod.mutateAsync({ periodId: period.id, force });
      toast.success(
        'Period locked',
        force ? 'Period was force-locked despite reconciliation issues.' : 'Period has been locked successfully.'
      );
    } catch (error) {
      toast.error(
        'Failed to lock period',
        (error as Error).message || 'An unexpected error occurred.'
      );
    }
  };

  const handleReopen = async () => {
    if (!reopenReason.trim()) return;
    try {
      await reopenPeriod.mutateAsync({ periodId: period.id, reason: reopenReason });
      setShowReopenForm(false);
      setReopenReason('');
      toast.success('Period reopened', 'The period has been reopened for editing.');
    } catch (error) {
      toast.error(
        'Failed to reopen period',
        (error as Error).message || 'An unexpected error occurred.'
      );
    }
  };

  return (
    <div className="space-y-8">
      {/* Back Link */}
      <Link
        to="/periods"
        className="flex items-center text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Periods
      </Link>

      {/* Period Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {period.periodType} Period
          </h1>
          <p className="text-muted-foreground">
            {formatDate(period.startDate)} - {formatDate(period.endDate)}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <PeriodStatusBadge status={period.status} />
          <span className="text-sm text-muted-foreground">v{period.version}</span>
        </div>
      </div>

      {/* Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Actions</CardTitle>
        </CardHeader>
        <CardContent>
          {period.status === 'OPEN' ? (
            <div className="space-y-4">
              {reconciliation && !reconciliation.canLock && (
                <div className="flex items-start gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-yellow-800">
                      Period cannot be locked
                    </p>
                    <p className="text-sm text-yellow-700">
                      {reconciliation.lockBlockReason}
                    </p>
                  </div>
                </div>
              )}
              <div className="flex gap-4">
                <Button
                  onClick={() => handleLock(false)}
                  loading={lockPeriod.isPending}
                  disabled={reconciliation && !reconciliation.canLock}
                >
                  <Lock className="h-4 w-4 mr-2" />
                  Lock Period
                </Button>
                {reconciliation && !reconciliation.canLock && (
                  <Button
                    variant="outline"
                    onClick={() => handleLock(true)}
                    loading={lockPeriod.isPending}
                  >
                    Force Lock (Not Recommended)
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-medium text-green-800">Period is locked</p>
                  <p className="text-sm text-green-700">
                    Locked on {formatDate(period.lockedAt || '')}
                  </p>
                </div>
              </div>
              {showReopenForm ? (
                <div className="space-y-4">
                  <textarea
                    className="w-full p-3 border rounded-lg"
                    placeholder="Enter reason for reopening..."
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    rows={3}
                  />
                  <div className="flex gap-2">
                    <Button
                      onClick={handleReopen}
                      loading={reopenPeriod.isPending}
                      disabled={!reopenReason.trim()}
                    >
                      Confirm Reopen
                    </Button>
                    <Button variant="outline" onClick={() => setShowReopenForm(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="outline" onClick={() => setShowReopenForm(true)}>
                  <Unlock className="h-4 w-4 mr-2" />
                  Reopen Period
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reconciliation Status */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Reconciliation</CardTitle>
          <CardDescription>
            Comparison of expected tax obligations vs actual allocations
          </CardDescription>
        </CardHeader>
        <CardContent>
          {reconciliationLoading ? (
            <p className="text-muted-foreground">Loading reconciliation...</p>
          ) : reconciliation ? (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <ReconciliationStatusBadge status={reconciliation.status} />
                <span className="text-sm text-muted-foreground">
                  Threshold: {formatPercent(reconciliation.thresholdPercent)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">Expected</p>
                  <p className="text-xl font-semibold">
                    {formatCurrency(reconciliation.totalExpectedCents)}
                  </p>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">Actual</p>
                  <p className="text-xl font-semibold">
                    {formatCurrency(reconciliation.totalActualCents)}
                  </p>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">Variance</p>
                  <p className="text-xl font-semibold">
                    {formatCurrency(reconciliation.totalVarianceCents)}
                  </p>
                </div>
              </div>

              {reconciliation.variances.length > 0 && (
                <div>
                  <h4 className="font-medium mb-3">Variance Breakdown</h4>
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="py-2 text-left">Tax Type</th>
                        <th className="py-2 text-left">Account</th>
                        <th className="py-2 text-right">Expected</th>
                        <th className="py-2 text-right">Actual</th>
                        <th className="py-2 text-right">Variance</th>
                        <th className="py-2 text-left">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reconciliation.variances.map((v, idx) => (
                        <tr key={idx} className="border-b">
                          <td className="py-2">{v.taxType}</td>
                          <td className="py-2">{v.accountCode}</td>
                          <td className="py-2 text-right">
                            {formatCurrency(v.expectedCents)}
                          </td>
                          <td className="py-2 text-right">
                            {formatCurrency(v.actualCents)}
                          </td>
                          <td className="py-2 text-right">
                            {formatCurrency(v.varianceCents)}
                          </td>
                          <td className="py-2">
                            <VarianceStatusBadge status={v.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <p className="text-muted-foreground">No reconciliation data available.</p>
          )}
        </CardContent>
      </Card>

      {/* Allocation Recommendations */}
      {allocation && allocation.recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Allocation Recommendations</CardTitle>
            <CardDescription>
              Suggested allocations to close the gap
            </CardDescription>
          </CardHeader>
          <CardContent>
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="py-2 text-left">Tax Type</th>
                  <th className="py-2 text-left">Target Account</th>
                  <th className="py-2 text-right">Expected</th>
                  <th className="py-2 text-right">Allocated</th>
                  <th className="py-2 text-right">Recommended</th>
                </tr>
              </thead>
              <tbody>
                {allocation.recommendations.map((r, idx) => (
                  <tr key={idx} className="border-b">
                    <td className="py-2">{r.taxType}</td>
                    <td className="py-2">{r.targetAccountCode}</td>
                    <td className="py-2 text-right">
                      {formatCurrency(r.expectedAmountCents)}
                    </td>
                    <td className="py-2 text-right">
                      {formatCurrency(r.currentAllocatedCents)}
                    </td>
                    <td className="py-2 text-right font-medium">
                      {formatCurrency(r.recommendedAllocationCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 pt-4 border-t">
              <div className="flex justify-between text-sm">
                <span>Total Gap:</span>
                <span className="font-semibold">
                  {formatCurrency(allocation.totalGapCents)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Links */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Related</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <Link to={`/ledger?periodId=${period.id}`}>
              <Button variant="outline">View Ledger Entries</Button>
            </Link>
            {period.status === 'LOCKED' && (
              <Link to={`/evidence?periodId=${period.id}`}>
                <Button variant="outline">Generate Evidence Pack</Button>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
