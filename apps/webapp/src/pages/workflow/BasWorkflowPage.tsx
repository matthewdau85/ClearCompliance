/**
 * BAS Workflow Page — Guided Compliance Stepper
 *
 * A visual 5-step workflow guiding users through the BAS preparation
 * lifecycle: Ingest -> Review -> Reconcile -> Prepare -> Lodge.
 * Step status is derived from real data (no new API endpoint needed).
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
  useReconciliation,
  useApiClient,
  useTriggerIngestSweep,
  usePrepareBas,
  useLedgerEntries,
} from '@/api/hooks';
import { formatDate, formatCurrency, formatLabel } from '@/lib/utils';
import type { Period, Integration, BasReturn, ObligationItem } from '@/api/client';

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
  const [searchParams] = useSearchParams();
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(
    () => searchParams.get('periodId') || '',
  );
  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: integrationsData, isLoading: integrationsLoading } = useIntegrations(client);
  const { data: basData, isLoading: basLoading } = useBasReturns(client);
  const { data: obligationsData } = useObligations(client);
  const triggerIngest = useTriggerIngestSweep(client);
  const prepareBas = usePrepareBas(client);
  const [pullResult, setPullResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [prepareResult, setPrepareResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [basAccepted, setBasAccepted] = useState(false);

  const isLoading = periodsLoading || integrationsLoading || basLoading;

  const periods: Period[] = periodsData?.periods || [];
  const integrations: Integration[] = integrationsData?.integrations || [];
  const basReturns: BasReturn[] = basData?.basReturns || [];
  const obligations: ObligationItem[] = obligationsData?.obligations || [];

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
      // Prefer first period that still needs work (no BAS or DRAFT)
      const needsWork = actionablePeriods.find((ap) => !ap.bas || ap.bas.status === 'DRAFT');
      setSelectedPeriodId((needsWork ?? actionablePeriods[0]).periodId);
    }
  }, [actionablePeriods, selectedPeriodId]);

  // Reset accept state when period changes
  useEffect(() => {
    setBasAccepted(false);
    setPrepareResult(null);
  }, [selectedPeriodId]);

  const activePeriod = periods.find((p: Period) => p.id === selectedPeriodId) ?? null;
  const activeBas = basReturns.find((b: BasReturn) => b.periodId === selectedPeriodId) ?? null;
  const lockedPeriods = periods.filter((p: Period) => p.status === 'LOCKED');
  const { data: allocationData } = useCalculateAllocations(client, activePeriod?.id || '');
  const allocation = allocationData?.allocation;
  const { data: reconData } = useReconciliation(client, activePeriod?.id || '');
  const hasReconciled = reconData?.reconciliation?.status === 'BALANCED';
  const { data: ledgerData } = useLedgerEntries(client, activePeriod?.id || '');
  const periodEntryCount = ledgerData?.entries?.length ?? 0;

  // Connected integrations
  const connectedIntegrations = integrations.filter((i: Integration) => i.status === 'CONNECTED');
  const hasIntegrations = connectedIntegrations.length > 0;
  // Step 1 is only "synced" if the selected period actually has ledger entries
  const hasSynced = hasIntegrations && periodEntryCount > 0;

  // BAS for the selected workflow period
  const basForActivePeriod = activeBas;
  const hasBasPrepared = !!basForActivePeriod;
  const hasBasLodged =
    basForActivePeriod?.status === 'LODGED' || basForActivePeriod?.status === 'PAID';
  const hasReviewAllocateComplete =
    hasBasPrepared || (!!activePeriod && !!allocation && allocation.totalGapCents === 0);

  // Only BAS-relevant obligations (BAS_LODGMENT) — don't show SUPER or PAYGW in BAS workflow
  const pendingBasObligations = obligations.filter(
    (o: ObligationItem) =>
      o.obligationType === 'BAS_LODGMENT' &&
      (o.status === 'PENDING' || o.status === 'OVERDUE'),
  );

  // BAS lodgment obligation for the selected period (or fallback to next global BAS one)
  const basObligationForPeriod = obligations.find(
    (o: ObligationItem) =>
      o.periodId === selectedPeriodId &&
      o.obligationType === 'BAS_LODGMENT' &&
      (o.status === 'PENDING' || o.status === 'OVERDUE'),
  );
  const nextDueObligation =
    basObligationForPeriod ??
    pendingBasObligations.sort(
      (a: ObligationItem, b: ObligationItem) =>
        new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
    )[0];

  // Calculate days until/past deadline
  const deadlineDaysAway = nextDueObligation
    ? Math.ceil(
        (new Date(nextDueObligation.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
      )
    : null;
  const isOverdue =
    nextDueObligation?.status === 'OVERDUE' || (deadlineDaysAway !== null && deadlineDaysAway < 0);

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

  // Derive step statuses via pure function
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

  const steps: WorkflowStep[] = [
    {
      number: 1,
      title: 'Connect & Ingest Data',
      subtitle: 'Pull in your financial data',
      description:
        'Connect your accounting software, bank feeds, and payroll system. Sync transactions into APGMS.',
      status: step1Status,
      detail: pullResult?.ok
        ? `${connectedIntegrations.length} integration${connectedIntegrations.length > 1 ? 's' : ''} synced — data imported successfully`
        : step1Status === 'complete'
          ? `${connectedIntegrations.length} integration${connectedIntegrations.length > 1 ? 's' : ''} connected and synced`
          : hasIntegrations
            ? `${connectedIntegrations.length} connected — click Pull Data to sync`
            : 'No integrations connected yet',
      actionLabel: hasIntegrations ? 'Manage Integrations' : 'Connect Now',
      actionHref: '/integrations?from=workflow',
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
      actionHref: activePeriod
        ? `/ledger?periodId=${activePeriod.id}&from=workflow`
        : '/periods?from=workflow',
      secondaryActionLabel: activePeriod ? 'Allocate Taxes' : undefined,
      secondaryActionHref: activePeriod
        ? `/allocations?periodId=${activePeriod.id}&from=workflow`
        : undefined,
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
          ? hasReconciled
            ? 'Reconciliation balanced'
            : 'Reconciliation complete (BAS prepared)'
          : activePeriod
            ? 'Reconciliation pending'
            : 'Waiting for period data',
      actionLabel: 'Reconcile Now',
      actionHref: activePeriod
        ? `/reconciliation?periodId=${activePeriod.id}&from=workflow`
        : '/reconciliation',
      icon: Scale,
    },
    {
      number: 4,
      title: 'Prepare BAS',
      subtitle: 'Build your quarterly tax report',
      description:
        basAccepted || hasBasLodged
          ? 'BAS accepted — ready to lodge.'
          : hasBasPrepared
            ? 'Review the BAS values below, then accept to proceed to lodgment.'
            : periodEntryCount > 0
              ? 'BAS will be auto-prepared from your ledger data.'
              : 'Auto-fill your Business Activity Statement from ingested data. Review all fields before lodging.',
      status: step4Status,
      detail:
        basAccepted || hasBasLodged
          ? `BAS accepted — Total payable: ${formatCurrency(basForActivePeriod?.totalPayableCents ?? 0)}`
          : hasBasPrepared
            ? `BAS prepared — Total payable: ${formatCurrency(basForActivePeriod?.totalPayableCents ?? 0)}`
            : prepareBas.isPending
              ? 'Preparing BAS from ledger data...'
              : 'Waiting for ledger data',
      actionLabel: hasBasPrepared ? 'Review BAS' : 'View BAS Page',
      actionHref: hasBasPrepared
        ? `/bas?basId=${basForActivePeriod?.id ?? ''}&from=workflow`
        : activePeriod
          ? `/bas?periodId=${activePeriod.id}&from=workflow`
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
        ? `/evidence?periodId=${activePeriod?.id}&from=workflow`
        : basForActivePeriod
          ? `/bas?basId=${basForActivePeriod.id}&from=workflow`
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
                <p className="text-xs text-muted-foreground">
                  {basObligationForPeriod ? 'BAS Deadline' : 'Next Deadline'}
                </p>
                <p
                  className={`text-sm font-medium ${isOverdue ? 'text-red-600' : deadlineDaysAway !== null && deadlineDaysAway <= 14 ? 'text-amber-600' : ''}`}
                >
                  {formatDate(nextDueObligation.dueDate)}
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

      {!isLoading && activePeriod && !activeBas && activePeriod.status === 'LOCKED' && (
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

      {/* Overdue Warning — BAS-specific if selected period is overdue, else generic */}
      {isOverdue && basObligationForPeriod && (
        <div
          role="alert"
          className="flex items-center gap-3 p-4 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800"
        >
          <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" />
          <div className="flex-1">
            <p className="text-red-700 dark:text-red-400 font-medium">BAS lodgment is overdue</p>
            <p className="text-sm text-red-600/80 dark:text-red-400/60">
              The ATO charges General Interest Charge (GIC) on overdue amounts from the due date. A
              Failure to Lodge (FTL) penalty of $313 per 28-day period may also apply. Lodge and pay
              promptly to minimise charges.
            </p>
          </div>
          <Link to="/obligations">
            <Button size="sm" variant="outline" className="text-red-600 border-red-300">
              View Overdue
            </Button>
          </Link>
        </div>
      )}
      {pendingBasObligations.some((o: ObligationItem) => o.status === 'OVERDUE') &&
        !(isOverdue && basObligationForPeriod) && (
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
                Complete the workflow promptly to avoid ATO penalties and interest charges.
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
                      </div>

                      {/* Action buttons */}
                      <div className="flex-shrink-0 flex flex-col gap-2">
                        {step.number === 4 &&
                          !hasBasPrepared &&
                          activePeriod &&
                          periodEntryCount === 0 && (
                            <Button
                              size="sm"
                              variant={step.status === 'current' ? 'default' : 'outline'}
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
                        {step.number === 4 && hasBasPrepared && !basAccepted && !hasBasLodged && (
                          <Button size="sm" variant="default" onClick={() => setBasAccepted(true)}>
                            <CheckCircle className="mr-1.5 h-3 w-3" />
                            Accept BAS
                          </Button>
                        )}
                        {step.number === 1 && hasIntegrations && (
                          <Button
                            size="sm"
                            variant={step.status === 'current' ? 'default' : 'outline'}
                            disabled={triggerIngest.isPending || !hasIntegrations}
                            onClick={async () => {
                              setPullResult(null);
                              try {
                                await triggerIngest.mutateAsync();
                                setPullResult({ ok: true, message: 'Data synced successfully' });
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
                        <Link to={step.actionHref}>
                          <Button
                            size="sm"
                            variant={
                              step.number === 1 && hasIntegrations
                                ? 'outline'
                                : step.status === 'current'
                                  ? 'default'
                                  : 'outline'
                            }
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
