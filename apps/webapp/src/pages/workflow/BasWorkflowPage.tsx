// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Workflow Page — Guided Compliance Stepper
 *
 * A visual 5-step workflow guiding users through the BAS preparation
 * lifecycle: Ingest -> Review -> Reconcile -> Prepare -> Lodge.
 *
 * Uses `useBasWorkflowStatus` for aggregated data (single API call)
 * and expandable `WorkflowStepPanel` components with inline panels
 * for ledger summary, reconciliation status, BAS review, and evidence.
 *
 * @module @clearcompliance/webapp
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Download,
  BookOpen,
  Scale,
  Receipt,
  Send,
  CheckCircle,
  Loader2,
  AlertTriangle,
  Plug,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { WorkflowStepSkeleton } from '@/components/shared/Skeleton';
import { WorkflowStepPanel } from '@/components/workflow/WorkflowStepPanel';
import { InlineLedgerSummary } from '@/components/workflow/InlineLedgerSummary';
import { InlineReconciliationStatus } from '@/components/workflow/InlineReconciliationStatus';
import { InlineBasReview } from '@/components/workflow/InlineBasReview';
import { InlineEvidenceTrigger } from '@/components/workflow/InlineEvidenceTrigger';
import { ContextualTooltip } from '@/components/shared/ContextualTooltip';
import {
  usePeriods,
  useBasReturns,
  useBasWorkflowStatus,
  useApiClient,
  useTriggerIngestSweep,
  usePrepareBas,
} from '@/api/hooks';
import { formatDate, formatCurrency, formatLabel } from '@/lib/utils';
import { useTaxSpec } from '@/contexts/TaxSpecContext';
import { SIMULATION_MODE } from '@/lib/trialConfig';
import type { Period, BasReturn } from '@/api/client';

export type StepStatus = 'complete' | 'current' | 'pending';

export interface StepInputs {
  hasIntegrations: boolean;
  hasSynced: boolean;
  hasCurrentPeriod: boolean;
  hasReviewAllocateComplete?: boolean;
  hasReconciled: boolean;
  hasBasPrepared: boolean;
  hasBasAccepted: boolean;
  hasBasLodged: boolean;
}

/**
 * Pure function to derive the status of each of the 5 workflow steps.
 * Ensures cascading: a step cannot advance beyond 'pending' unless
 * all preceding steps are 'complete'.
 */
export function deriveStepStatuses(
  inputs: StepInputs,
): [StepStatus, StepStatus, StepStatus, StepStatus, StepStatus] {
  const {
    hasIntegrations,
    hasSynced,
    hasCurrentPeriod,
    hasReviewAllocateComplete,
    hasReconciled,
    hasBasPrepared,
    hasBasAccepted,
    hasBasLodged,
  } = inputs;

  // Step 1: Ingest — complete if integrations connected & synced
  const s1: StepStatus =
    hasIntegrations && hasSynced ? 'complete' : hasIntegrations ? 'current' : 'pending';

  // Step 2: Review — complete if there's a current period with BAS prepared
  const s2: StepStatus =
    s1 !== 'complete'
      ? 'pending'
      : hasCurrentPeriod && !!hasReviewAllocateComplete
        ? 'complete'
        : hasCurrentPeriod
          ? 'current'
          : 'pending';

  // Step 3: Reconcile — complete if reconciliation ran (BALANCED) or BAS already prepared
  const s3: StepStatus =
    s2 !== 'complete' ? 'pending' : hasReconciled || hasBasPrepared ? 'complete' : 'current';

  // Step 4: Prepare BAS — complete if accepted or lodged, current if prepared
  const s4: StepStatus =
    s3 !== 'complete'
      ? 'pending'
      : hasBasAccepted || hasBasLodged
        ? 'complete'
        : hasBasPrepared
          ? 'current'
          : 'pending';

  // Step 5: Lodge & Pay — complete if lodged
  const s5: StepStatus = s4 !== 'complete' ? 'pending' : hasBasLodged ? 'complete' : 'current';

  return [s1, s2, s3, s4, s5];
}

/**
 * Format a period + optional BAS return into a spaced, readable dropdown label.
 * e.g. "Q3 FY2025  |  01 Jul 2024 – 30 Sep 2024  |  Lodged — $65,050.00"
 */
function formatPeriodLabel(period: Period, bas?: BasReturn | null): string {
  const start = new Date(period.startDate);
  const end = new Date(period.endDate);

  // Period name: Q1-Q4 FY20XX for quarterly, "Oct 2024" for monthly
  let periodName: string;
  if (period.periodType === 'QUARTERLY') {
    const startMonth = start.getMonth(); // 0-indexed
    // Australian FY quarters: Jul(6)=Q1, Oct(9)=Q2, Jan(0)=Q3, Apr(3)=Q4
    const quarterMap: Record<number, number> = { 6: 1, 9: 2, 0: 3, 3: 4 };
    const q = quarterMap[startMonth] ?? Math.floor(startMonth / 3) + 1;
    // FY year: Jul 2024 = FY2025
    const fyYear = startMonth >= 6 ? start.getFullYear() + 1 : start.getFullYear();
    periodName = `Q${q} FY${fyYear}`;
  } else {
    periodName = start.toLocaleDateString('en-AU', { month: 'short', year: 'numeric' });
  }

  // Date range
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' });
  const dateRange = `${fmt(start)} – ${fmt(end)}`;

  // BAS status
  const basStatus = bas
    ? `${formatLabel(bas.status)} — ${formatCurrency(bas.totalPayableCents)}`
    : 'No BAS';

  return `${periodName}  |  ${dateRange}  |  ${basStatus}`;
}

export function BasWorkflowPage() {
  const client = useApiClient();
  const { penaltyConfig } = useTaxSpec();
  const [searchParams] = useSearchParams();
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(
    () => searchParams.get('periodId') || '',
  );
  // Period selector still needs full list
  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: basData, isLoading: basLoading } = useBasReturns(client);

  // Single aggregated workflow status call — replaces 4+ separate API calls
  const {
    data: workflowData,
    isLoading: workflowLoading,
    refetch: refetchWorkflow,
  } = useBasWorkflowStatus(client, selectedPeriodId || undefined);
  const wf = workflowData?.workflowStatus;

  const triggerIngest = useTriggerIngestSweep(client);
  const prepareBas = usePrepareBas(client);
  const [pullResult, setPullResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [prepareResult, setPrepareResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [basAccepted, setBasAccepted] = useState(false);
  const [expandedStep, setExpandedStep] = useState<number | null>(null);

  const isLoading = periodsLoading || basLoading || workflowLoading;

  const periods: Period[] = periodsData?.periods || [];
  const basReturns: BasReturn[] = basData?.basReturns || [];

  // All OPEN + LOCKED periods with their BAS status for the selector
  const actionablePeriods = useMemo(() => {
    const relevant = periods.filter((p: Period) => p.status === 'OPEN' || p.status === 'LOCKED');
    return relevant
      .sort(
        (a: Period, b: Period) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
      )
      .map((p: Period) => {
        const bas = basReturns.find((b: BasReturn) => b.periodId === p.id);
        return {
          periodId: p.id,
          period: p,
          bas,
          label: formatPeriodLabel(p, bas),
        };
      });
  }, [periods, basReturns]);

  useEffect(() => {
    if (!actionablePeriods.length) {
      if (selectedPeriodId) setSelectedPeriodId('');
      return;
    }
    if (!selectedPeriodId || !actionablePeriods.some((ap) => ap.periodId === selectedPeriodId)) {
      const needsWork = actionablePeriods.find((ap) => !ap.bas || ap.bas.status === 'DRAFT');
      setSelectedPeriodId((needsWork ?? actionablePeriods[0]).periodId);
    }
  }, [actionablePeriods, selectedPeriodId]);

  // Reset accept state when period changes
  useEffect(() => {
    setBasAccepted(false);
    setPrepareResult(null);
    setExpandedStep(null);
  }, [selectedPeriodId]);

  // Derive data from workflow status
  const activePeriod = wf?.period ?? null;
  const hasIntegrations = (wf?.integrations.connectedCount ?? 0) > 0;
  const hasSynced = wf?.integrations.hasSynced ?? false;
  const periodEntryCount = wf?.ledger.entryCount ?? 0;
  const hasBasPrepared = !!wf?.bas;
  const hasBasLodged = wf?.bas?.status === 'LODGED' || wf?.bas?.status === 'PAID';
  const hasReconciled = wf?.reconciliation.status === 'BALANCED';
  const isAllocationComplete = wf?.allocation?.isComplete ?? false;
  const hasReviewAllocateComplete = hasBasPrepared || isAllocationComplete;

  // Auto-prepare BAS when ledger data exists but no BAS yet — keeps flow moving
  const autoPreparePeriodRef = useRef<string>('');
  useEffect(() => {
    let cancelled = false;
    if (!activePeriod || hasBasPrepared || prepareBas.isPending) return;
    if (periodEntryCount === 0) return;
    if (autoPreparePeriodRef.current === activePeriod.id) return;
    autoPreparePeriodRef.current = activePeriod.id;
    prepareBas
      .mutateAsync({ periodId: activePeriod.id })
      .then(({ basReturn }) => {
        if (cancelled) return;
        setPrepareResult({
          ok: true,
          message: `BAS prepared — Total payable: ${formatCurrency(basReturn.totalPayableCents)}`,
        });
        refetchWorkflow();
      })
      .catch((err) => {
        if (cancelled) return;
        setPrepareResult({
          ok: false,
          message: err instanceof Error ? err.message : 'BAS preparation failed',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [activePeriod?.id, hasBasPrepared, periodEntryCount, prepareBas.isPending]);

  // Derive step statuses via pure function (local overrides for basAccepted)
  const [step1Status, step2Status, step3Status, step4Status, step5Status] = deriveStepStatuses({
    hasIntegrations,
    hasSynced,
    hasCurrentPeriod: !!activePeriod,
    hasReviewAllocateComplete,
    hasReconciled,
    hasBasPrepared,
    hasBasAccepted: basAccepted || hasBasLodged,
    hasBasLodged,
  });

  const stepStatuses = [step1Status, step2Status, step3Status, step4Status, step5Status];

  // Step definitions
  const stepDefs = [
    {
      number: 1,
      title: 'Connect & Ingest Data',
      tooltipId: 'step-ingest',
      subtitle: 'Pull in your financial data',
      description:
        'Connect your accounting software, bank feeds, and payroll system. Sync transactions into ClearCompliance.',
      detail: pullResult?.ok
        ? `${wf?.integrations.connectedCount ?? 0} integration${(wf?.integrations.connectedCount ?? 0) > 1 ? 's' : ''} synced — data imported successfully`
        : step1Status === 'complete'
          ? `${wf?.integrations.connectedCount ?? 0} integration${(wf?.integrations.connectedCount ?? 0) > 1 ? 's' : ''} connected and synced`
          : hasIntegrations
            ? `${wf?.integrations.connectedCount ?? 0} connected — click Pull Data to sync`
            : 'No integrations connected yet',
      icon: step1Status === 'complete' ? Download : Plug,
    },
    {
      number: 2,
      title: 'Review & Allocate',
      tooltipId: 'step-reconcile',
      subtitle: 'Check your imported transactions',
      description:
        'Review imported transactions in the ledger. Allocate tax amounts to designated accounts.',
      detail: activePeriod
        ? `Working period: ${formatDate(activePeriod.startDate)} — ${formatDate(activePeriod.endDate)}`
        : 'Create a period to begin',
      icon: BookOpen,
    },
    {
      number: 3,
      title: 'Reconcile',
      tooltipId: 'step-review',
      subtitle: 'Make sure your numbers match',
      description:
        'Ensure allocated amounts match expected tax calculations. Resolve any variances before BAS.',
      detail:
        step3Status === 'complete'
          ? hasReconciled
            ? 'Reconciliation balanced'
            : 'Reconciliation complete (BAS prepared)'
          : activePeriod
            ? 'Reconciliation pending'
            : 'Waiting for period data',
      icon: Scale,
    },
    {
      number: 4,
      title: 'Prepare BAS',
      tooltipId: 'step-lodge',
      subtitle: 'Build your quarterly tax report',
      description:
        basAccepted || hasBasLodged
          ? 'BAS accepted — ready to lodge.'
          : hasBasPrepared
            ? 'Review the BAS values below, then accept to proceed to lodgment.'
            : periodEntryCount > 0
              ? 'BAS will be auto-prepared from your ledger data.'
              : 'Auto-fill your Business Activity Statement from ingested data. Review all fields before lodging.',
      detail:
        basAccepted || hasBasLodged
          ? `BAS accepted — Total payable: ${formatCurrency(wf?.bas?.totalPayableCents ?? 0)}`
          : hasBasPrepared
            ? `BAS prepared — Total payable: ${formatCurrency(wf?.bas?.totalPayableCents ?? 0)}`
            : prepareBas.isPending
              ? 'Preparing BAS from ledger data...'
              : 'Waiting for ledger data',
      icon: Receipt,
    },
    {
      number: 5,
      title: SIMULATION_MODE ? 'Lodge & Pay (simulated)' : 'Lodge & Pay',
      tooltipId: 'step-pay',
      subtitle: SIMULATION_MODE
        ? 'Simulated submission to the ATO — nothing is actually lodged'
        : 'Submit to the ATO and pay',
      description: SIMULATION_MODE
        ? 'Walk through lodging your BAS and processing payment. During the simulation trial nothing is lodged with the ATO and no money moves. Generate an evidence pack for your records.'
        : 'Lodge your BAS with the ATO and process payment. Generate evidence pack for your records.',
      detail: hasBasLodged
        ? `BAS lodged${wf?.bas?.atoReferenceNumber ? ` — ATO Ref: ${wf.bas.atoReferenceNumber}` : ''}`
        : 'Ready to lodge after BAS review',
      icon: Send,
    },
  ];

  // Obligation data from workflow status
  const obligation = wf?.obligation;
  const deadlineDaysAway = obligation?.daysUntilDue ?? null;
  const isOverdue = obligation?.isOverdue ?? false;

  // Overall progress
  const completedSteps = stepStatuses.filter((s) => s === 'complete').length;
  const currentStepIdx = stepStatuses.findIndex((s) => s === 'current');
  const currentStepDef = currentStepIdx >= 0 ? stepDefs[currentStepIdx] : null;
  const progressPercent = (completedSteps / 5) * 100;

  // Locked periods from full periods list
  const lockedPeriods = periods.filter((p: Period) => p.status === 'LOCKED');

  const handleToggleStep = (stepNumber: number) => {
    setExpandedStep(expandedStep === stepNumber ? null : stepNumber);
  };

  return (
    <div className="space-y-6" aria-label="BAS Workflow" data-tour="workflow-stepper">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">BAS Workflow</h1>
        <p className="text-muted-foreground">
          Follow these steps to prepare and lodge your Business Activity Statement.
        </p>
      </div>

      {/* Progress Summary */}
      <Card className="border-primary/20">
        <CardContent className="pt-6">
          {actionablePeriods.length > 0 && (
            <div className="mb-4">
              <label
                htmlFor="bas-workflow-selector"
                className="text-xs font-medium text-muted-foreground"
              >
                Workflow Target Period
              </label>
              <select
                id="bas-workflow-selector"
                value={selectedPeriodId}
                onChange={(e) => setSelectedPeriodId(e.target.value)}
                className="mt-3 w-full max-w-xl rounded-md border px-3 py-2 text-sm bg-background"
                aria-label="Select period for workflow tracking"
              >
                {actionablePeriods.map((ap) => (
                  <option key={ap.periodId} value={ap.periodId}>
                    {ap.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm font-medium">
                {completedSteps === 5
                  ? 'All steps complete!'
                  : currentStepDef
                    ? `Step ${currentStepDef.number}: ${currentStepDef.title}`
                    : 'Getting started'}
              </p>
              <p className="text-xs text-muted-foreground">{completedSteps} of 5 steps completed</p>
            </div>
            {obligation && (
              <div className="text-right">
                <p className="text-xs text-muted-foreground">BAS Deadline</p>
                <p
                  className={`text-sm font-medium ${isOverdue ? 'text-red-600' : deadlineDaysAway !== null && deadlineDaysAway <= 14 ? 'text-amber-600' : ''}`}
                >
                  {formatDate(obligation.dueDate)}
                </p>
                <p className={`text-xs ${isOverdue ? 'text-red-500' : 'text-muted-foreground'}`}>
                  {isOverdue
                    ? `${Math.abs(deadlineDaysAway!)} day${Math.abs(deadlineDaysAway!) !== 1 ? 's' : ''} overdue — GIC interest accruing`
                    : deadlineDaysAway !== null && deadlineDaysAway <= 14
                      ? `${deadlineDaysAway} day${deadlineDaysAway !== 1 ? 's' : ''} remaining`
                      : deadlineDaysAway !== null
                        ? `${deadlineDaysAway} days remaining`
                        : ''}
                </p>
              </div>
            )}
          </div>
          {/* Progress bar */}
          <div
            className="w-full bg-muted rounded-full h-2.5"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Workflow progress"
          >
            <div
              className="bg-primary h-2.5 rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Locked period warning */}
      {!isLoading && activePeriod && !wf?.bas && activePeriod.status === 'LOCKED' && (
        <Card className="border-amber-200 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/20">
          <CardContent className="pt-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                BAS not yet prepared for this locked period
              </p>
              <p className="text-xs text-amber-700/90 dark:text-amber-400/90">
                {formatDate(activePeriod.startDate)} - {formatDate(activePeriod.endDate)}
              </p>
            </div>
            <Link to={`/bas?periodId=${activePeriod.id}&from=workflow`}>
              <Button size="sm">Prepare BAS</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Overdue Warning */}
      {isOverdue && obligation && (
        <div
          role="alert"
          className="flex items-center gap-3 p-4 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800"
        >
          <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" />
          <div className="flex-1">
            <p className="text-red-700 dark:text-red-400 font-medium">BAS lodgment is overdue</p>
            <p className="text-sm text-red-700 dark:text-red-400">
              The ATO charges General Interest Charge (GIC) on overdue amounts from the due date. A
              Failure to Lodge (FTL) penalty
              {penaltyConfig
                ? ` of ${formatCurrency(penaltyConfig.ftlPenaltyUnitDollars * 100)} per 28-day period (up to ${penaltyConfig.ftlMaxPeriods} periods)`
                : ' (charged per 28-day period the lodgment is overdue)'}{' '}
              may also apply. Lodge and pay promptly to minimise charges.
            </p>
          </div>
          <Link to="/obligations">
            <Button size="sm" variant="outline" className="text-red-600 border-red-300">
              View Overdue
            </Button>
          </Link>
        </div>
      )}

      {/* Loading State */}
      {isLoading && <WorkflowStepSkeleton />}

      {/* Welcome banner for new users */}
      {!isLoading && completedSteps === 0 && !currentStepDef && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <Plug className="h-8 w-8 text-primary shrink-0 mt-0.5" />
              <div>
                <h2 className="font-semibold text-lg">Welcome to your BAS Workflow</h2>
                <p className="text-muted-foreground mt-1">
                  Start with Step 1 to connect your accounting software. We'll guide you through
                  each step to prepare and lodge your Business Activity Statement.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Workflow Steps — using expandable WorkflowStepPanel */}
      {!isLoading && (
        <div className="space-y-4">
          {stepDefs.map((step, index) => {
            const status = stepStatuses[index];

            return (
              <WorkflowStepPanel
                key={step.number}
                stepNumber={step.number}
                title={step.title}
                subtitle={step.subtitle}
                description={step.description}
                status={status}
                detail={step.detail}
                icon={step.icon}
                expanded={expandedStep === step.number}
                onToggle={() => handleToggleStep(step.number)}
                titleExtra={
                  step.tooltipId ? <ContextualTooltip fieldId={step.tooltipId} /> : undefined
                }
                statusExtra={
                  <>
                    {step.number === 1 && triggerIngest.isPending && (
                      <p className="text-xs text-primary mt-1 flex items-center gap-1">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Pulling data from integrations...
                      </p>
                    )}
                    {step.number === 1 && pullResult && !triggerIngest.isPending && (
                      <p
                        className={`text-xs mt-1 ${pullResult.ok ? 'text-green-600' : 'text-red-600'}`}
                      >
                        {pullResult.message}
                      </p>
                    )}
                    {step.number === 4 && prepareBas.isPending && (
                      <p className="text-xs text-primary mt-1 flex items-center gap-1">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Preparing BAS from ledger data...
                      </p>
                    )}
                    {step.number === 4 && prepareResult && !prepareBas.isPending && (
                      <p
                        className={`text-xs mt-1 ${prepareResult.ok ? 'text-green-600' : 'text-red-600'}`}
                      >
                        {prepareResult.message}
                      </p>
                    )}
                  </>
                }
                actions={
                  <>
                    {/* Step 4 — Prepare BAS button */}
                    {step.number === 4 &&
                      !hasBasPrepared &&
                      activePeriod &&
                      periodEntryCount === 0 && (
                        <Button
                          size="sm"
                          variant={status === 'current' ? 'default' : 'outline'}
                          disabled={prepareBas.isPending}
                          onClick={async () => {
                            setPrepareResult(null);
                            try {
                              const { basReturn } = await prepareBas.mutateAsync({
                                periodId: activePeriod.id,
                              });
                              setPrepareResult({
                                ok: true,
                                message: `BAS prepared — Total payable: ${formatCurrency(basReturn.totalPayableCents)}`,
                              });
                              refetchWorkflow();
                            } catch (err) {
                              setPrepareResult({
                                ok: false,
                                message:
                                  err instanceof Error ? err.message : 'BAS preparation failed',
                              });
                            }
                          }}
                        >
                          {prepareBas.isPending ? (
                            <>
                              <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                              Preparing...
                            </>
                          ) : (
                            <>
                              <Receipt className="mr-1.5 h-3 w-3" />
                              Prepare BAS
                            </>
                          )}
                        </Button>
                      )}
                    {/* Step 4 — Accept BAS button */}
                    {step.number === 4 && hasBasPrepared && !basAccepted && !hasBasLodged && (
                      <Button size="sm" variant="default" onClick={() => setBasAccepted(true)}>
                        <CheckCircle className="mr-1.5 h-3 w-3" />
                        Accept BAS
                      </Button>
                    )}
                    {/* Step 1 — Pull Data button */}
                    {step.number === 1 && hasIntegrations && (
                      <Button
                        size="sm"
                        variant={status === 'current' ? 'default' : 'outline'}
                        disabled={triggerIngest.isPending || !hasIntegrations}
                        onClick={async () => {
                          setPullResult(null);
                          try {
                            await triggerIngest.mutateAsync();
                            setPullResult({ ok: true, message: 'Data synced successfully' });
                            refetchWorkflow();
                          } catch (err) {
                            setPullResult({
                              ok: false,
                              message: err instanceof Error ? err.message : 'Sync failed',
                            });
                          }
                        }}
                      >
                        {triggerIngest.isPending ? (
                          <>
                            <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                            Pulling...
                          </>
                        ) : (
                          <>
                            <Download className="mr-1.5 h-3 w-3" />
                            Pull Data
                          </>
                        )}
                      </Button>
                    )}
                  </>
                }
              >
                {/* Step 2 inline: Ledger Summary */}
                {step.number === 2 && activePeriod && wf && (
                  <InlineLedgerSummary
                    periodId={activePeriod.id}
                    entryCount={wf.ledger.entryCount}
                    totalDebitsCents={wf.ledger.totalDebitsCents}
                    totalCreditsCents={wf.ledger.totalCreditsCents}
                    allocationGapCents={wf.allocation?.totalGapCents ?? null}
                    isAllocationComplete={wf.allocation?.isComplete ?? false}
                  />
                )}
                {/* Step 3 inline: Reconciliation Status */}
                {step.number === 3 && activePeriod && wf && (
                  <InlineReconciliationStatus
                    periodId={activePeriod.id}
                    status={wf.reconciliation.status}
                    totalVarianceCents={wf.reconciliation.totalVarianceCents}
                    topVariances={wf.reconciliation.topVariances}
                  />
                )}
                {/* Step 4 inline: BAS Review */}
                {step.number === 4 && wf?.bas && (
                  <InlineBasReview
                    basId={wf.bas.id}
                    status={wf.bas.status}
                    totalPayableCents={wf.bas.totalPayableCents}
                    gstPayableCents={wf.bas.gstPayableCents}
                    w4TotalPAYGWCents={wf.bas.w4TotalPAYGWCents}
                    label1AGSTOnSalesCents={wf.bas.label1AGSTOnSalesCents}
                    label1BGSTPurchasesCents={wf.bas.label1BGSTPurchasesCents}
                    t9InstalmentAmountCents={wf.bas.t9InstalmentAmountCents}
                    onAdjustmentSaved={() => refetchWorkflow()}
                  />
                )}
                {/* Step 5 inline: Evidence Trigger */}
                {step.number === 5 && activePeriod && wf?.bas && (
                  <InlineEvidenceTrigger
                    periodId={activePeriod.id}
                    basId={wf.bas.id}
                    hasBasLodged={hasBasLodged}
                    atoReferenceNumber={wf.bas.atoReferenceNumber}
                  />
                )}
              </WorkflowStepPanel>
            );
          })}
        </div>
      )}

      {/* Locked Periods Summary */}
      {lockedPeriods.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Locked Periods</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {lockedPeriods.slice(0, 3).map((p: Period) => {
                const bas = basReturns.find((b: BasReturn) => b.periodId === p.id);
                const isFullyComplete = bas && (bas.status === 'LODGED' || bas.status === 'PAID');
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between py-2 border-b last:border-0"
                  >
                    <div className="flex items-center gap-2">
                      {isFullyComplete ? (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                      )}
                      <span className="text-sm font-medium">
                        {p.periodType} — {formatDate(p.startDate)} to {formatDate(p.endDate)}
                      </span>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {isFullyComplete
                        ? formatCurrency(bas!.totalPayableCents)
                        : bas
                          ? `${formatLabel(bas.status)} — ${formatCurrency(bas.totalPayableCents)}`
                          : 'Locked — BAS pending'}
                    </div>
                  </div>
                );
              })}
              {lockedPeriods.length > 3 && (
                <Link to="/periods?status=LOCKED" className="text-sm text-primary hover:underline">
                  View all {lockedPeriods.length} locked periods
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
