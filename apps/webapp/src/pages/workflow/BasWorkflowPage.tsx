/**
 * BAS Workflow Page — Guided Compliance Stepper
 *
 * A visual 5-step workflow guiding users through the BAS preparation
 * lifecycle: Ingest -> Review -> Reconcile -> Prepare -> Lodge.
 * Step status is derived from real data (no new API endpoint needed).
 *
 * @module @clearcompliance/webapp
 */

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
  useApiClient,
} from '@/api/hooks';
import { formatDate, formatCurrency } from '@/lib/utils';

type StepStatus = 'complete' | 'current' | 'pending';

interface WorkflowStep {
  number: number;
  title: string;
  description: string;
  status: StepStatus;
  detail: string;
  actionLabel: string;
  actionHref: string;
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
  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: integrationsData, isLoading: integrationsLoading } = useIntegrations(client);
  const { data: basData, isLoading: basLoading } = useBasReturns(client);
  const { data: obligationsData } = useObligations(client);

  const isLoading = periodsLoading || integrationsLoading || basLoading;

  const periods = periodsData?.periods || [];
  const integrations = integrationsData?.integrations || [];
  const basReturns = basData?.basReturns || [];
  const obligations = obligationsData?.obligations || [];

  // Find the current working period (most recent OPEN period)
  const openPeriods = periods.filter((p: any) => p.status === 'OPEN');
  const currentPeriod = openPeriods.sort(
    (a: any, b: any) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
  )[0];

  // Check locked periods for completed workflows
  const lockedPeriods = periods.filter((p: any) => p.status === 'LOCKED');

  // Connected integrations
  const connectedIntegrations = integrations.filter((i: any) => i.status === 'CONNECTED');
  const hasIntegrations = connectedIntegrations.length > 0;
  const hasSynced = connectedIntegrations.some((i: any) => i.lastSyncAt);

  // BAS for current period
  const currentBas = currentPeriod
    ? basReturns.find((b: any) => b.periodId === currentPeriod.id)
    : null;
  const hasBasPrepared = !!currentBas;
  const hasBasLodged = currentBas?.status === 'LODGED' || currentBas?.status === 'ATO_CONFIRMED';

  // Upcoming obligations
  const pendingObligations = obligations.filter(
    (o: any) => o.status === 'PENDING' || o.status === 'OVERDUE',
  );
  const nextDueObligation = pendingObligations.sort(
    (a: any, b: any) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
  )[0];

  // Derive step statuses
  // Step 1: Ingest — complete if integrations connected & synced
  const step1Status: StepStatus =
    hasIntegrations && hasSynced ? 'complete' : hasIntegrations ? 'current' : 'pending';

  // Step 2: Review — complete if there's a current period with data, current if period exists
  const step2Status: StepStatus =
    step1Status !== 'complete'
      ? 'pending'
      : currentPeriod && hasBasPrepared
        ? 'complete'
        : currentPeriod
          ? 'current'
          : 'pending';

  // Step 3: Reconcile — complete if period has been reconciled (BAS prepared implies reconciliation)
  const step3Status: StepStatus =
    step2Status !== 'complete' ? 'pending' : hasBasPrepared ? 'complete' : 'current';

  // Step 4: Prepare BAS — complete if BAS prepared
  const step4Status: StepStatus =
    step3Status !== 'complete'
      ? 'pending'
      : hasBasLodged
        ? 'complete'
        : hasBasPrepared
          ? 'current'
          : 'pending';

  // Step 5: Lodge & Pay — complete if lodged
  const step5Status: StepStatus =
    step4Status !== 'complete' ? 'pending' : hasBasLodged ? 'complete' : 'current';

  const steps: WorkflowStep[] = [
    {
      number: 1,
      title: 'Connect & Ingest Data',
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
      description:
        'Review imported transactions in the ledger. Allocate tax amounts to designated accounts.',
      status: step2Status,
      detail: currentPeriod
        ? `Current period: ${formatDate(currentPeriod.startDate)} — ${formatDate(currentPeriod.endDate)}`
        : 'Create a period to begin',
      actionLabel: currentPeriod ? 'View Ledger' : 'Create Period',
      actionHref: currentPeriod ? '/ledger' : '/periods',
      icon: BookOpen,
    },
    {
      number: 3,
      title: 'Reconcile',
      description:
        'Ensure allocated amounts match expected tax calculations. Resolve any variances before BAS.',
      status: step3Status,
      detail:
        step3Status === 'complete'
          ? 'Reconciliation complete'
          : currentPeriod
            ? 'Reconciliation pending'
            : 'Waiting for period data',
      actionLabel: 'Reconcile Now',
      actionHref: '/reconciliation',
      icon: Scale,
    },
    {
      number: 4,
      title: 'Prepare BAS',
      description:
        'Auto-fill your Business Activity Statement from reconciled data. Review all fields before lodging.',
      status: step4Status,
      detail: hasBasPrepared
        ? `BAS prepared — Total payable: ${formatCurrency(currentBas!.totalPayableCents)}`
        : 'BAS not yet prepared',
      actionLabel: hasBasPrepared ? 'Review BAS' : 'Prepare BAS',
      actionHref: '/bas',
      icon: Receipt,
    },
    {
      number: 5,
      title: 'Lodge & Pay',
      description:
        'Lodge your BAS with the ATO and process payment. Generate evidence pack for your records.',
      status: step5Status,
      detail: hasBasLodged
        ? `BAS lodged${currentBas?.atoReferenceNumber ? ` — ATO Ref: ${currentBas.atoReferenceNumber}` : ''}`
        : 'Ready to lodge after BAS review',
      actionLabel: hasBasLodged ? 'View Evidence' : 'Lodge BAS',
      actionHref: hasBasLodged ? '/evidence' : '/bas',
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
          <div className="w-full bg-muted rounded-full h-2.5">
            <div
              className="bg-primary h-2.5 rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Overdue Warning */}
      {pendingObligations.some((o: any) => o.status === 'OVERDUE') && (
        <div className="flex items-center gap-3 p-4 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800">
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
                        <p className="text-sm text-muted-foreground mb-2">{step.description}</p>
                        <p className="text-xs text-muted-foreground/80">{step.detail}</p>
                      </div>

                      {/* Action button */}
                      <div className="flex-shrink-0">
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
              {lockedPeriods.slice(0, 3).map((p: any) => {
                const bas = basReturns.find((b: any) => b.periodId === p.id);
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
