/**
 * BAS Workflow Page — Guided Compliance Stepper
 *
 * A visual 5-step workflow guiding users through the BAS preparation
 * lifecycle: Ingest -> Review -> Reconcile -> Prepare -> Lodge.
 * Step status is derived from real data (no new API endpoint needed).
 *
 * @module @clearcompliance/webapp
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  BookOpen,
  Scale,
  Receipt,
  Send,
  CheckCircle,
  Circle,
  Loader2,
  ArrowRight,
  AlertTriangle,
  Plug,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import {
  usePeriods,
  useIntegrations,
  useBasReturns,
  useObligations,
  useCalculateAllocations,
  useApiClient,
} from '@/api/hooks';
import { formatDate, formatCurrency, formatLabel } from '@/lib/utils';
import type { Period, Integration, BasReturn, ObligationItem } from '@/api/client';

export type StepStatus = 'complete' | 'current' | 'pending';

export interface StepInputs {
  hasIntegrations: boolean;
  hasSynced: boolean;
  hasCurrentPeriod: boolean;
  hasReviewAllocateComplete?: boolean;
  hasBasPrepared: boolean;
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
    hasBasPrepared,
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

  // Step 3: Reconcile — complete if BAS prepared (implies reconciliation done)
  const s3: StepStatus = s2 !== 'complete' ? 'pending' : hasBasPrepared ? 'complete' : 'current';

  // Step 4: Prepare BAS — complete if BAS lodged, current if BAS prepared
  const s4: StepStatus =
    s3 !== 'complete'
      ? 'pending'
      : hasBasLodged
        ? 'complete'
        : hasBasPrepared
          ? 'current'
          : 'pending';

  // Step 5: Lodge & Pay — complete if lodged
  const s5: StepStatus = s4 !== 'complete' ? 'pending' : hasBasLodged ? 'complete' : 'current';

  return [s1, s2, s3, s4, s5];
}

interface WorkflowStep {
  number: number;
  title: string;
  subtitle: string;
  description: string;
  status: StepStatus;
  detail: string;
  actionLabel: string;
  actionHref: string;
  secondaryActionLabel?: string;
  secondaryActionHref?: string;
  icon: React.ComponentType<{ className?: string }>;
}

function StepIcon({ status }: { status: StepStatus }) {
  if (status === 'complete') return <CheckCircle className="h-6 w-6 text-green-500" />;
  if (status === 'current') return <Loader2 className="h-6 w-6 text-primary animate-spin" />;
  return <Circle className="h-6 w-6 text-muted-foreground/40" />;
}

function StepConnector({ status }: { status: StepStatus }) {
  return (
    <div
      className={`hidden md:block absolute top-8 left-8 w-0.5 h-full -bottom-4 ${
        status === 'complete' ? 'bg-green-400' : 'bg-muted'
      }`}
    />
  );
}

export function BasWorkflowPage() {
  const client = useApiClient();
  const [selectedBasId, setSelectedBasId] = useState<string>('');
  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: integrationsData, isLoading: integrationsLoading } = useIntegrations(client);
  const { data: basData, isLoading: basLoading } = useBasReturns(client);
  const { data: obligationsData } = useObligations(client);

  const isLoading = periodsLoading || integrationsLoading || basLoading;

  const periods: Period[] = periodsData?.periods || [];
  const integrations: Integration[] = integrationsData?.integrations || [];
  const basReturns: BasReturn[] = basData?.basReturns || [];
  const obligations: ObligationItem[] = obligationsData?.obligations || [];

  // Find the current working period (most recent OPEN period)
  const openPeriods = periods.filter((p: Period) => p.status === 'OPEN');
  const currentPeriod = openPeriods.sort(
    (a: Period, b: Period) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
  )[0];

  // BAS returns that still require workflow actions (DRAFT only — LODGED is complete)
  const outstandingBasReturns = useMemo(
    () =>
      basReturns
        .filter((b: BasReturn) => b.status === 'DRAFT')
        .sort((a: BasReturn, b: BasReturn) => {
          const aDue = new Date(a.paymentDueDate ?? a.periodEnd).getTime();
          const bDue = new Date(b.paymentDueDate ?? b.periodEnd).getTime();
          return aDue - bDue;
        }),
    [basReturns],
  );

  useEffect(() => {
    if (!outstandingBasReturns.length) {
      if (selectedBasId) setSelectedBasId('');
      return;
    }
    if (!selectedBasId || !outstandingBasReturns.some((b) => b.id === selectedBasId)) {
      setSelectedBasId(outstandingBasReturns[0].id);
    }
  }, [outstandingBasReturns, selectedBasId]);

  const activeBas =
    (selectedBasId ? outstandingBasReturns.find((b) => b.id === selectedBasId) : undefined) ??
    outstandingBasReturns[0] ??
    null;

  // Check locked periods for completed workflows and BAS preparation gaps
  const lockedPeriods = periods.filter((p: Period) => p.status === 'LOCKED');
  const lockedPeriodsWithoutBas = lockedPeriods
    .filter((p: Period) => !basReturns.some((b: BasReturn) => b.periodId === p.id))
    .sort(
      (a: Period, b: Period) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
    );

  const activePeriod = activeBas
    ? periods.find((p: Period) => p.id === activeBas.periodId)
    : (lockedPeriodsWithoutBas[0] ?? currentPeriod);
  const { data: allocationData } = useCalculateAllocations(client, activePeriod?.id || '');
  const allocation = allocationData?.allocation;

  // Connected integrations
  const connectedIntegrations = integrations.filter((i: Integration) => i.status === 'CONNECTED');
  const hasIntegrations = connectedIntegrations.length > 0;
  const hasSynced = connectedIntegrations.some((i: Integration) => i.lastSyncAt);

  // BAS for the active workflow period — check activeBas (DRAFT from selector)
  // or fall back to any BAS for the active period (includes LODGED)
  const basForActivePeriod =
    activeBas ?? basReturns.find((b: BasReturn) => b.periodId === activePeriod?.id) ?? null;
  const hasBasPrepared = !!basForActivePeriod;
  const hasBasLodged =
    basForActivePeriod?.status === 'LODGED' || basForActivePeriod?.status === 'PAID';
  const hasReviewAllocateComplete =
    hasBasPrepared || (!!activePeriod && !!allocation && allocation.totalGapCents === 0);

  // Upcoming obligations
  const pendingObligations = obligations.filter(
    (o: ObligationItem) => o.status === 'PENDING' || o.status === 'OVERDUE',
  );
  const nextDueObligation = pendingObligations.sort(
    (a: ObligationItem, b: ObligationItem) =>
      new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
  )[0];

  // Derive step statuses via pure function
  const [step1Status, step2Status, step3Status, step4Status, step5Status] = deriveStepStatuses({
    hasIntegrations,
    hasSynced,
    hasCurrentPeriod: !!activePeriod,
    hasReviewAllocateComplete,
    hasBasPrepared,
    hasBasLodged,
  });

  const steps: WorkflowStep[] = [
    {
      number: 1,
      title: 'Connect & Ingest Data',
      subtitle: 'Pull in your financial data',
      description:
        'Connect your accounting software, bank feeds, and payroll system. Sync transactions into APGMS.',
      status: step1Status,
      detail:
        step1Status === 'complete'
          ? `${connectedIntegrations.length} integration${connectedIntegrations.length > 1 ? 's' : ''} connected and synced`
          : hasIntegrations
            ? `${connectedIntegrations.length} connected — sync pending`
            : 'No integrations connected yet',
      actionLabel: hasIntegrations ? 'Manage Integrations' : 'Connect Now',
      actionHref: '/integrations',
      icon: step1Status === 'complete' ? Download : Plug,
    },
    {
      number: 2,
      title: 'Review & Allocate',
      subtitle: 'Check your imported transactions',
      description:
        'Review imported transactions in the ledger. Allocate tax amounts to designated accounts.',
      status: step2Status,
      detail: activePeriod
        ? `Working period: ${formatDate(activePeriod.startDate)} — ${formatDate(activePeriod.endDate)}`
        : 'Create a period to begin',
      actionLabel: activePeriod ? 'View Ledger' : 'Create Period',
      actionHref: activePeriod ? `/ledger?periodId=${activePeriod.id}` : '/periods',
      secondaryActionLabel: activePeriod ? 'Allocate Taxes' : undefined,
      secondaryActionHref: activePeriod ? `/allocations?periodId=${activePeriod.id}` : undefined,
      icon: BookOpen,
    },
    {
      number: 3,
      title: 'Reconcile',
      subtitle: 'Make sure your numbers match',
      description:
        'Ensure allocated amounts match expected tax calculations. Resolve any variances before BAS.',
      status: step3Status,
      detail:
        step3Status === 'complete'
          ? 'Reconciliation complete'
          : activePeriod
            ? 'Reconciliation pending'
            : 'Waiting for period data',
      actionLabel: 'Reconcile Now',
      actionHref: activePeriod ? `/reconciliation?periodId=${activePeriod.id}` : '/reconciliation',
      icon: Scale,
    },
    {
      number: 4,
      title: 'Prepare BAS',
      subtitle: 'Build your quarterly tax report',
      description:
        'Auto-fill your Business Activity Statement from reconciled data. Review all fields before lodging.',
      status: step4Status,
      detail: hasBasPrepared
        ? `BAS prepared — Total payable: ${formatCurrency(basForActivePeriod?.totalPayableCents ?? 0)}`
        : 'BAS not yet prepared',
      actionLabel: hasBasPrepared ? 'Review BAS' : 'Prepare BAS',
      actionHref: hasBasPrepared
        ? `/bas?basId=${basForActivePeriod?.id ?? ''}`
        : activePeriod
          ? `/bas?periodId=${activePeriod.id}`
          : '/bas',
      icon: Receipt,
    },
    {
      number: 5,
      title: 'Lodge & Pay',
      subtitle: 'Submit to the ATO and pay',
      description:
        'Lodge your BAS with the ATO and process payment. Generate evidence pack for your records.',
      status: step5Status,
      detail: hasBasLodged
        ? `BAS lodged${basForActivePeriod?.atoReferenceNumber ? ` — ATO Ref: ${basForActivePeriod.atoReferenceNumber}` : ''}`
        : 'Ready to lodge after BAS review',
      actionLabel: hasBasLodged ? 'View Evidence' : 'Lodge BAS',
      actionHref: hasBasLodged
        ? '/evidence'
        : basForActivePeriod
          ? `/bas?basId=${basForActivePeriod.id}`
          : '/bas',
      icon: Send,
    },
  ];

  // Overall progress
  const completedSteps = steps.filter((s) => s.status === 'complete').length;
  const currentStep = steps.find((s) => s.status === 'current');
  const progressPercent = (completedSteps / steps.length) * 100;

  return (
    <div className="space-y-6" role="main" aria-label="BAS Workflow">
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
          {outstandingBasReturns.length > 0 && (
            <div className="mb-4">
              <label
                htmlFor="bas-workflow-selector"
                className="text-xs font-medium text-muted-foreground"
              >
                Active BAS Workflow Target
              </label>
              <select
                id="bas-workflow-selector"
                value={activeBas?.id ?? ''}
                onChange={(e) => setSelectedBasId(e.target.value)}
                className="mt-1 w-full max-w-xl rounded-md border px-3 py-2 text-sm bg-background"
                aria-label="Select BAS for workflow tracking"
              >
                {outstandingBasReturns.map((bas) => (
                  <option key={bas.id} value={bas.id}>
                    {formatDate(bas.periodStart)} - {formatDate(bas.periodEnd)} (
                    {formatLabel(bas.status)})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm font-medium">
                {completedSteps === steps.length
                  ? 'All steps complete!'
                  : currentStep
                    ? `Step ${currentStep.number}: ${currentStep.title}`
                    : 'Getting started'}
              </p>
              <p className="text-xs text-muted-foreground">
                {completedSteps} of {steps.length} steps completed
              </p>
            </div>
            {nextDueObligation && (
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Next deadline</p>
                <p
                  className={`text-sm font-medium ${nextDueObligation.status === 'OVERDUE' ? 'text-red-600' : ''}`}
                >
                  {formatDate(nextDueObligation.dueDate)}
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

      {!isLoading && !activeBas && lockedPeriodsWithoutBas.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/20">
          <CardContent className="pt-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                BAS not yet prepared for latest locked period
              </p>
              <p className="text-xs text-amber-700/90 dark:text-amber-400/90">
                {formatDate(lockedPeriodsWithoutBas[0].startDate)} -{' '}
                {formatDate(lockedPeriodsWithoutBas[0].endDate)}
              </p>
            </div>
            <Link to="/bas">
              <Button size="sm">Prepare BAS</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Overdue Warning */}
      {pendingObligations.some((o: ObligationItem) => o.status === 'OVERDUE') && (
        <div
          role="alert"
          className="flex items-center gap-3 p-4 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800"
        >
          <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" />
          <div className="flex-1">
            <p className="text-red-700 dark:text-red-400 font-medium">
              You have overdue obligations
            </p>
            <p className="text-sm text-red-600/80 dark:text-red-400/60">
              Complete the workflow promptly to avoid ATO penalties.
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
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="ml-3 text-muted-foreground">Loading workflow status...</span>
        </div>
      )}

      {/* Welcome banner for new users */}
      {!isLoading && completedSteps === 0 && !currentStep && (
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

      {/* Workflow Steps */}
      {!isLoading && (
        <div className="space-y-4">
          {steps.map((step, index) => {
            const Icon = step.icon;
            const isLast = index === steps.length - 1;

            return (
              <div key={step.number} className="relative">
                {/* Connector line */}
                {!isLast && <StepConnector status={step.status} />}

                <Card
                  className={`transition-all ${
                    step.status === 'current'
                      ? 'border-primary ring-1 ring-primary/20 shadow-sm'
                      : step.status === 'complete'
                        ? 'border-green-200 dark:border-green-800/50 bg-green-50/30 dark:bg-green-950/10'
                        : 'opacity-60'
                  }`}
                  aria-label={`Step ${step.number}: ${step.title} — ${step.status === 'complete' ? 'Complete' : step.status === 'current' ? 'In progress' : 'Pending'}`}
                >
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      {/* Step indicator */}
                      <div className="flex-shrink-0 mt-0.5">
                        <StepIcon status={step.status} />
                      </div>

                      {/* Step content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <h3 className="font-semibold">
                            Step {step.number}: {step.title}
                          </h3>
                          {step.status === 'complete' && (
                            <span className="inline-flex items-center rounded-full bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400 px-2 py-0.5 text-xs font-medium">
                              Done
                            </span>
                          )}
                          {step.status === 'current' && (
                            <span className="inline-flex items-center rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs font-medium">
                              In Progress
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground/70 mb-1">{step.subtitle}</p>
                        <p className="text-sm text-muted-foreground mb-2">{step.description}</p>
                        <p className="text-xs text-muted-foreground/80">{step.detail}</p>
                      </div>

                      {/* Action buttons */}
                      <div className="flex-shrink-0 flex flex-col gap-2">
                        <Link to={step.actionHref}>
                          <Button
                            size="sm"
                            variant={step.status === 'current' ? 'default' : 'outline'}
                            disabled={step.status === 'pending'}
                          >
                            {step.actionLabel}
                            <ArrowRight className="ml-1.5 h-3 w-3" />
                          </Button>
                        </Link>
                        {step.secondaryActionHref && step.secondaryActionLabel && (
                          <Link to={step.secondaryActionHref}>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={step.status === 'pending'}
                            >
                              {step.secondaryActionLabel}
                              <ArrowRight className="ml-1.5 h-3 w-3" />
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {/* Completed Periods Summary */}
      {lockedPeriods.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Previously Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {lockedPeriods.slice(0, 3).map((p: Period) => {
                const bas = basReturns.find((b: BasReturn) => b.periodId === p.id);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between py-2 border-b last:border-0"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <span className="text-sm font-medium">
                        {p.periodType} — {formatDate(p.startDate)} to {formatDate(p.endDate)}
                      </span>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {bas ? formatCurrency(bas.totalPayableCents) : 'Locked'}
                    </div>
                  </div>
                );
              })}
              {lockedPeriods.length > 3 && (
                <Link to="/periods?status=LOCKED" className="text-sm text-primary hover:underline">
                  View all {lockedPeriods.length} completed periods
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
