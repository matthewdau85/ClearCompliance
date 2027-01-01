// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Period Detail Page
 *
 * View period details, reconciliation status, and lock/reopen actions.
 * Implements UX-C3 (Irreversible Action Guardrail) for lock operations.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Lock, Unlock, AlertTriangle, CheckCircle } from 'lucide-react';
import {
  useToast,
  IrreversibleActionModal,
  HelpPanel,
  PeriodStateMachine,
  type ActionScope,
  type StateTransition,
  DesktopOnlyBanner,
} from '@/components/shared';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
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
  useLedgerEntries,
} from '@/api/hooks';
import { useApiClient } from '@/api/hooks';
import { formatCurrency, formatDate, formatPercent } from '@/lib/utils';
import { availableAllocation } from '@/lib/allocationAvailability';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { SIMULATION_MODE } from '@/lib/trialConfig';

export function PeriodDetailPage() {
  const client = useApiClient();
  const { periodId } = useParams<{ periodId: string }>();
  const [showReopenForm, setShowReopenForm] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [showLockModal, setShowLockModal] = useState(false);
  const [showForceLockModal, setShowForceLockModal] = useState(false);
  const toast = useToast();
  const isReadOnly = useIsReadOnly();

  const { data: periodData, isLoading: periodLoading } = usePeriod(client, periodId || '');
  const { data: reconciliationData, isLoading: reconciliationLoading } = useReconciliation(
    client,
    periodId || '',
  );
  const allocationQuery = useCalculateAllocations(client, periodId || '');
  const { data: ledgerData } = useLedgerEntries(client, periodId || '');

  const lockPeriod = useLockPeriod(client);
  const reopenPeriod = useReopenPeriod(client);

  const period = periodData?.period;
  const reconciliation = reconciliationData?.reconciliation;
  const allocation = availableAllocation(allocationQuery, periodId || '');
  const ledgerEntries = ledgerData?.entries ?? [];

  // Calculate scope for lock modal
  const lockScope: ActionScope = {
    periodId: period?.id,
    periodLabel: period
      ? `${period.periodType} ${formatDate(period.startDate)} - ${formatDate(period.endDate)}`
      : '',
    entriesCount: ledgerEntries.length,
    accountsCount: new Set(ledgerEntries.map((e: { accountId: string }) => e.accountId)).size,
    totalDebitsCents: ledgerEntries
      .filter((e: { amountCents: number }) => e.amountCents > 0)
      .reduce((sum: number, e: { amountCents: number }) => sum + e.amountCents, 0),
    totalCreditsCents: Math.abs(
      ledgerEntries
        .filter((e: { amountCents: number }) => e.amountCents < 0)
        .reduce((sum: number, e: { amountCents: number }) => sum + e.amountCents, 0),
    ),
  };

  // Locking triggers an auto-sweep that moves the calculated tax amounts into
  // the trust accounts. Surface what will be swept BEFORE the user confirms.
  const sweepRecommendations = (allocation?.recommendations ?? []).filter(
    (r) => r.recommendedAllocationCents > 0,
  );
  const sweepTotalCents = sweepRecommendations.reduce(
    (sum, r) => sum + r.recommendedAllocationCents,
    0,
  );
  const willSweep = sweepTotalCents > 0;

  const sweepPreview =
    sweepRecommendations.length > 0 ? (
      <div className="space-y-2 text-sm">
        <p className="text-muted-foreground">
          {SIMULATION_MODE
            ? 'Locking will simulate transferring these tax amounts into your trust accounts (no real money moves during the trial):'
            : 'Locking will transfer these tax amounts into your trust accounts:'}
        </p>
        {sweepRecommendations.map((r) => (
          <div key={r.taxType} className="flex justify-between">
            <span>{r.taxType}</span>
            <span className="font-medium">{formatCurrency(r.recommendedAllocationCents)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t pt-2 font-semibold">
          <span>Total {SIMULATION_MODE ? 'simulated ' : ''}sweep</span>
          <span>{formatCurrency(sweepTotalCents)}</span>
        </div>
      </div>
    ) : undefined;

  const sweepWarningLine = willSweep
    ? SIMULATION_MODE
      ? ` Locking will also trigger an auto-sweep that simulates transferring ${formatCurrency(sweepTotalCents)} into your trust accounts — during this simulation trial no real money is moved and nothing is lodged with the ATO.`
      : ` Locking will also trigger an auto-sweep that transfers ${formatCurrency(sweepTotalCents)} into your trust accounts. This cannot be undone without reopening the period.`
    : '';

  if (periodLoading) {
    return (
      <div className="flex items-center justify-center h-64" role="status" aria-busy="true">
        <p className="text-muted-foreground">Loading period...</p>
      </div>
    );
  }

  if (!period) {
    return (
      <div className="space-y-4">
        <Link
          to="/periods"
          className="flex items-center text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" />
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

  const handleLock = async (force = false): Promise<{ auditEventId?: string }> => {
    const result = await lockPeriod.mutateAsync({ periodId: period.id, force });
    toast.success(
      'Period locked',
      force
        ? 'Period was force-locked despite reconciliation issues.'
        : 'Period has been locked successfully.',
    );

    // Show auto-sweep summary if allocations were swept
    if (result.autoSweep?.swept) {
      const { allocationsCreated, byTaxType } = result.autoSweep;
      const parts: string[] = [];
      if (byTaxType.PAYGW) parts.push(`PAYGW: ${formatCurrency(byTaxType.PAYGW)}`);
      if (byTaxType.GST) parts.push(`GST: ${formatCurrency(byTaxType.GST)}`);
      if (byTaxType.SUPER) parts.push(`Super: ${formatCurrency(byTaxType.SUPER)}`);
      toast.success(
        SIMULATION_MODE ? 'Auto-sweep complete (simulated)' : 'Auto-sweep complete',
        `${SIMULATION_MODE ? 'Simulated sweep of' : 'Auto-swept'} ${allocationsCreated} allocations (${parts.join(', ')})${
          SIMULATION_MODE ? ' — no real money moved.' : ''
        }`,
      );
    }

    setShowLockModal(false);
    setShowForceLockModal(false);
    // Return audit event ID from response if available
    return { auditEventId: (result as { auditEventId?: string })?.auditEventId };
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
        (error as Error).message || 'An unexpected error occurred.',
      );
    }
  };

  return (
    <div className="space-y-8">
      <DesktopOnlyBanner feature="Period details" />
      {/* Back Link */}
      <Link
        to="/periods"
        className="flex items-center text-muted-foreground hover:text-foreground"
        aria-label="Back to Periods"
      >
        <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" />
        Back to Periods
      </Link>

      {/* Period Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{period.periodType} Period</h1>
          <p className="text-muted-foreground">
            {formatDate(period.startDate)} - {formatDate(period.endDate)}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <PeriodStatusBadge status={period.status} />
          <span className="text-sm text-muted-foreground">v{period.version}</span>
          <HelpPanel pageId="period-detail" />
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
                  <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-yellow-800">Period cannot be locked</p>
                    <p className="text-sm text-yellow-700">{reconciliation.lockBlockReason}</p>
                  </div>
                </div>
              )}
              <div className="flex gap-4">
                <Button
                  onClick={() => setShowLockModal(true)}
                  disabled={isReadOnly || (reconciliation && !reconciliation.canLock)}
                  title={isReadOnly ? 'Read-only mode' : undefined}
                >
                  <Lock className="h-4 w-4 mr-2" aria-hidden="true" />
                  Lock Period
                </Button>
                {reconciliation && !reconciliation.canLock && (
                  <Button
                    variant="outline"
                    onClick={() => setShowForceLockModal(true)}
                    disabled={isReadOnly}
                    title={isReadOnly ? 'Read-only mode' : undefined}
                  >
                    Force Lock (Not Recommended)
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" aria-hidden="true" />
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
                    aria-label="Reason for reopening"
                    aria-required="true"
                  />
                  <div className="flex gap-2">
                    <Button
                      onClick={handleReopen}
                      loading={reopenPeriod.isPending}
                      disabled={isReadOnly || !reopenReason.trim()}
                    >
                      Confirm Reopen
                    </Button>
                    <Button variant="outline" onClick={() => setShowReopenForm(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => setShowReopenForm(true)}
                  disabled={isReadOnly}
                  title={isReadOnly ? 'Read-only mode' : undefined}
                >
                  <Unlock className="h-4 w-4 mr-2" aria-hidden="true" />
                  Reopen Period
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Period State Machine (UX-C2) */}
      {(() => {
        const blockers = reconciliation?.variances.filter((v) => v.status === 'UNDER') ?? [];
        const transitions: StateTransition[] =
          period.status === 'OPEN'
            ? [
                {
                  targetState: 'LOCKED' as const,
                  blocked: reconciliation ? !reconciliation.canLock : true,
                  reason:
                    reconciliation && !reconciliation.canLock ? 'Reconciliation issues' : undefined,
                },
              ]
            : [
                {
                  targetState: 'OPEN' as const,
                  blocked: false,
                  reason: 'Requires reason',
                },
              ];

        return (
          <PeriodStateMachine
            currentState={period.status}
            version={period.version}
            blockers={blockers}
            canTransitionTo={transitions}
          />
        );
      })()}

      {/* Lock Period Modal (UX-C3) */}
      <IrreversibleActionModal
        isOpen={showLockModal}
        onClose={() => setShowLockModal(false)}
        title={`Lock Period: ${period.periodType}`}
        description={`${formatDate(period.startDate)} - ${formatDate(period.endDate)}`}
        scope={lockScope}
        deltaPreview={sweepPreview}
        warningLevel="warning"
        warningMessage={`This action cannot be undone. Once locked, the period snapshot will be permanently sealed and you will need to reopen the period to make any changes, which will increment the version number.${sweepWarningLine}`}
        confirmLabel={SIMULATION_MODE && willSweep ? 'Lock & Simulate Sweep' : 'Lock Period'}
        requireCheckbox={willSweep}
        checkboxLabel={
          SIMULATION_MODE
            ? `I understand that locking seals this period and simulates sweeping ${formatCurrency(sweepTotalCents)} into my trust accounts (no real money moves during the trial).`
            : `I understand that locking seals this period and sweeps ${formatCurrency(sweepTotalCents)} into my trust accounts, and cannot be undone without reopening.`
        }
        onConfirm={() => handleLock(false)}
      />

      {/* Force Lock Modal (UX-C3 - Critical) */}
      <IrreversibleActionModal
        isOpen={showForceLockModal}
        onClose={() => setShowForceLockModal(false)}
        title={`Force Lock Period: ${period.periodType}`}
        description={`${formatDate(period.startDate)} - ${formatDate(period.endDate)}`}
        scope={lockScope}
        deltaPreview={sweepPreview}
        warningLevel="critical"
        warningMessage={`You are about to force-lock this period despite reconciliation issues: ${reconciliation?.lockBlockReason || 'Unknown issues'}. This may result in compliance violations. Only proceed if you have documented approval.${sweepWarningLine}`}
        confirmLabel="Force Lock Period"
        requireCheckbox={true}
        checkboxLabel="I understand this action may result in compliance issues and have documented approval to proceed"
        onConfirm={() => handleLock(true)}
      />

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
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading reconciliation...
            </p>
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
                  <table className="w-full" aria-label="Variance breakdown">
                    <caption className="sr-only">
                      Variance breakdown showing expected vs. actual amounts by tax type
                    </caption>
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
                          <td className="py-2 text-right">{formatCurrency(v.expectedCents)}</td>
                          <td className="py-2 text-right">{formatCurrency(v.actualCents)}</td>
                          <td className="py-2 text-right">{formatCurrency(v.varianceCents)}</td>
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
      {allocationQuery.isError && (
        <p role="alert" className="rounded-lg border border-amber-500 p-4 text-sm">
          Allocation unavailable. Amounts have not been established.
        </p>
      )}
      {allocation && allocation.recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Allocation Recommendations</CardTitle>
            <CardDescription>Suggested allocations to close the gap</CardDescription>
          </CardHeader>
          <CardContent>
            <table className="w-full" aria-label="Allocation recommendations">
              <caption className="sr-only">
                Allocation recommendations with expected and recommended amounts
              </caption>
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
                    <td className="py-2 text-right">{formatCurrency(r.expectedAmountCents)}</td>
                    <td className="py-2 text-right">{formatCurrency(r.currentAllocatedCents)}</td>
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
                <span className="font-semibold">{formatCurrency(allocation.totalGapCents)}</span>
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
