// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Page
 *
 * Prepare, record, and track Business Activity Statements.
 * NOTE: This system does NOT submit BAS to the ATO. Users must lodge
 * via the ATO Business Portal, Online services for business, or their tax agent.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  usePeriods,
  useBasReturns,
  usePrepareBas,
  useLodgeBas,
  useConfirmAtoLodgment,
  useUpdateBasAdjustments,
  useApiClient,
  useAiForecast,
} from '@/api/hooks';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { useTaxSpec } from '@/contexts/TaxSpecContext';
import {
  useToast,
  HelpPanel,
  markStepComplete,
  ATOBanner,
  LegalDisclaimer,
  ATO_PAGE_CONTEXT,
  DetailPanel,
  DetailRow,
  IrreversibleActionModal,
} from '@/components/shared';
import { MobileBasView } from '@/components/mobile/MobileBasView';
import { ContextualTooltip } from '@/components/shared/ContextualTooltip';
import { TrendingUp, Trash2, Printer, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { openBasPrintView } from './BasPrintExport';
import { formatCurrency, formatDate, formatLabel } from '@/lib/utils';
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
import { AccessibleChart } from '@/components/ui/AccessibleChart';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { CHART_COLORS as COLORS } from '@/lib/chartColors';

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

/* ─── Lifecycle helpers ─── */

type LifecycleStep = 'prepare' | 'record' | 'lodge-ato' | 'payment';

function getLifecycleStep(bas: BasReturn): LifecycleStep {
  if (bas.status === 'DRAFT') return 'prepare';
  if ((bas.status === 'LODGED' || bas.status === 'PAID') && bas.atoReferenceNumber)
    return 'payment';
  if (bas.status === 'LODGED' || bas.status === 'PAID') return 'lodge-ato';
  return 'record';
}

const LIFECYCLE_STEPS: { key: LifecycleStep; label: string; description: string }[] = [
  { key: 'prepare', label: 'Prepare', description: 'Calculate from locked period' },
  { key: 'record', label: 'Record Internally', description: 'Create ledger entries' },
  { key: 'lodge-ato', label: 'Lodge with ATO', description: 'Submit via ATO portal' },
  { key: 'payment', label: 'Payment Tracked', description: 'ATO lodgment confirmed' },
];

function getStepIndex(step: LifecycleStep): number {
  return LIFECYCLE_STEPS.findIndex((s) => s.key === step);
}

/* ─── Stepper component ─── */

function LifecycleStepper({ currentStep }: { currentStep: LifecycleStep }) {
  const currentIndex = getStepIndex(currentStep);

  return (
    <nav aria-label="BAS lifecycle progress" data-tour="bas-stepper">
      <ol className="flex items-center w-full">
        {LIFECYCLE_STEPS.map((step, i) => {
          const isDone = i < currentIndex;
          const isCurrent = i === currentIndex;

          return (
            <li key={step.key} className="flex-1 flex flex-col items-center relative">
              {/* Connector line */}
              {i > 0 && (
                <div
                  className={`absolute top-4 -left-1/2 w-full h-0.5 ${
                    isDone ? 'bg-green-500' : 'bg-muted'
                  }`}
                  style={{ zIndex: 0 }}
                />
              )}
              {/* Step circle */}
              <div
                className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold ${
                  isDone
                    ? 'bg-green-500 text-white'
                    : isCurrent
                      ? 'bg-blue-500 text-white ring-2 ring-blue-300'
                      : 'bg-muted text-muted-foreground'
                }`}
                aria-current={isCurrent ? 'step' : undefined}
              >
                {isDone ? (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={3}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                ) : (
                  i + 1
                )}
              </div>
              <span
                className={`mt-1.5 text-xs text-center ${
                  isDone
                    ? 'text-green-600 dark:text-green-400 font-medium'
                    : isCurrent
                      ? 'text-blue-600 dark:text-blue-400 font-medium'
                      : 'text-muted-foreground'
                }`}
              >
                {step.label}
              </span>
              <span className="text-[10px] text-muted-foreground text-center hidden sm:block">
                {step.description}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ─── ATO Lodgment Status Alert ─── */

function AtoLodgmentStatus({
  bas,
  onConfirmClick,
}: {
  bas: BasReturn;
  onConfirmClick: () => void;
}) {
  if (bas.status === 'DRAFT') return null;

  const hasAtoRef = !!bas.atoReferenceNumber;

  if (hasAtoRef) {
    return (
      <div className="rounded-lg border border-green-300 bg-green-50 dark:bg-green-950/20 dark:border-green-700 p-4">
        <div className="flex items-start gap-3">
          <svg
            className="w-5 h-5 text-green-600 dark:text-green-400 mt-0.5 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <div>
            <p className="text-sm font-medium text-green-800 dark:text-green-300">
              Lodged with ATO
            </p>
            <p className="text-sm text-green-700 dark:text-green-400 mt-1">
              ATO Reference:{' '}
              <span className="font-mono font-semibold">{bas.atoReferenceNumber}</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-700 p-4">
      <div className="flex items-start gap-3">
        <svg
          className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z"
          />
        </svg>
        <div className="flex-1">
          <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
            Recorded Internally — Not Yet Lodged with ATO
          </p>
          <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
            This BAS has been recorded in your system but has not been lodged with the Australian
            Taxation Office. You must lodge it separately via the ATO Business Portal or your
            registered tax agent.
          </p>
          <div className="flex flex-wrap gap-2 mt-3">
            <a
              href="https://onlineservices.ato.gov.au/business/Businesslogin.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-amber-100 dark:bg-amber-900/40 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-900/60 transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                />
              </svg>
              Open ATO Business Portal
            </a>
            <Button size="sm" variant="outline" onClick={onConfirmClick}>
              Confirm ATO Lodgment
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Confirm ATO Lodgment Modal ─── */

function ConfirmAtoModal({
  basId,
  onClose,
  onConfirm,
  isPending,
}: {
  basId: string;
  onClose: () => void;
  onConfirm: (basId: string, ref: string) => void;
  isPending: boolean;
}) {
  const [refNumber, setRefNumber] = useState('');
  const [error, setError] = useState('');
  const confirmAtoDialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(confirmAtoDialogRef, true, onClose);

  const handleSubmit = () => {
    const trimmed = refNumber.trim();
    if (!trimmed) {
      setError('Please enter the ATO reference number from your lodgment confirmation.');
      return;
    }
    if (trimmed.length > 50) {
      setError('Reference number must be 50 characters or fewer.');
      return;
    }
    setError('');
    onConfirm(basId, trimmed);
  };

  return (
    <div
      ref={confirmAtoDialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm ATO lodgment"
    >
      <div className="bg-background rounded-lg shadow-lg w-full max-w-md mx-4 p-6 space-y-4">
        <h2 className="text-lg font-semibold">Confirm ATO Lodgment</h2>
        <p className="text-sm text-muted-foreground">
          Enter the reference number you received after lodging this BAS via the{' '}
          <a
            href="https://onlineservices.ato.gov.au/business/Businesslogin.html"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 hover:underline"
          >
            ATO Business Portal
          </a>{' '}
          or your tax agent.
        </p>
        <div>
          <label htmlFor="ato-ref-input" className="block text-sm font-medium mb-1">
            ATO Reference Number
          </label>
          <input
            id="ato-ref-input"
            type="text"
            value={refNumber}
            onChange={(e) => {
              setRefNumber(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. BAS-2024Q1-78432"
            className="w-full rounded-md border px-3 py-2 text-sm bg-background"
            autoFocus
            aria-invalid={!!error || undefined}
            aria-describedby={error ? 'ato-ref-error' : undefined}
          />
          {error && (
            <p id="ato-ref-error" className="text-xs text-red-500 mt-1" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isPending} loading={isPending}>
            Confirm Lodgment
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ─── ATO Resources Card ─── */

const ATO_RESOURCES = [
  {
    title: 'ATO Business Portal',
    url: 'https://onlineservices.ato.gov.au/business/Businesslogin.html',
    description: 'Lodge BAS, view account, manage tax obligations',
  },
  {
    title: 'BAS Information',
    url: 'https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas',
    description: 'Official ATO guide to preparing and lodging BAS',
  },
  {
    title: 'myGov',
    url: 'https://my.gov.au',
    description: 'Access linked ATO services via myGov',
  },
  {
    title: 'ATO Messages',
    url: 'https://onlineservices.ato.gov.au/business/Businesslogin.html/default.aspx#SuperStream/Messages',
    description: 'View messages from the ATO about your lodgments',
  },
];

function AtoResourcesCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">ATO Resources</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ATO_RESOURCES.map((r) => (
            <a
              key={r.url}
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-lg border p-3 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {r.title}
                </span>
                <svg
                  className="w-3.5 h-3.5 text-muted-foreground group-hover:text-blue-500 transition-colors"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                  />
                </svg>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{r.description}</p>
            </a>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Integration Options Card ─── */

function IntegrationOptionsCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">ATO Integration Options</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3">
          <div className="flex gap-3">
            <div className="flex-shrink-0 mt-1">
              <div className="w-6 h-6 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center">
                <svg
                  className="w-3.5 h-3.5 text-green-600 dark:text-green-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
            </div>
            <div>
              <p className="text-sm font-medium">Manual Bridge (Current)</p>
              <p className="text-xs text-muted-foreground">
                Prepare BAS in ClearCompliance, lodge via ATO Business Portal, then confirm the
                reference number here. Full audit trail maintained.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="flex-shrink-0 mt-1">
              <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                <span className="text-[10px] font-bold text-muted-foreground">2</span>
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                SBR (Standard Business Reporting)
              </p>
              <p className="text-xs text-muted-foreground">
                ATO's official XBRL-based API for direct BAS lodgment. Requires DSP registration and
                SBR2 certification.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="flex-shrink-0 mt-1">
              <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                <span className="text-[10px] font-bold text-muted-foreground">3</span>
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Pre-fill Export</p>
              <p className="text-xs text-muted-foreground">
                Generate an ATO-compatible data file that can be imported into the ATO Business
                Portal to pre-fill your BAS lodgment.
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Main Page ─── */

export function BasPage() {
  const client = useApiClient();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { organisation } = useAuth();
  const isReadOnly = useIsReadOnly();
  const { success: showSuccess, error: showError } = useToast();
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [selectedBasId, setSelectedBasId] = useState<string | null>(null);
  const [selectedHistoryBasId, setSelectedHistoryBasId] = useState<string | null>(null);
  const [autoPayOnLodge, setAutoPayOnLodge] = useState(searchParams.get('from') !== 'workflow');
  const [showLodgeConfirm, setShowLodgeConfirm] = useState(false);
  const [showAtoConfirmModal, setShowAtoConfirmModal] = useState(false);
  const [showAdjustments, setShowAdjustments] = useState(false);
  const [adjustmentsSaving, setAdjustmentsSaving] = useState(false);
  const [deletingBasId, setDeletingBasId] = useState<string | null>(null);
  const [deleteBasConfirmId, setDeleteBasConfirmId] = useState<string | null>(null);

  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: basData, isLoading: basLoading } = useBasReturns(client);
  const { data: forecastData } = useAiForecast(client);
  const { penaltyConfig } = useTaxSpec();
  const prepareBas = usePrepareBas(client);
  const lodgeBas = useLodgeBas(client);
  const confirmAto = useConfirmAtoLodgment(client);
  const updateAdjustments = useUpdateBasAdjustments(client);

  const queryClient = useQueryClient();
  const periods = periodsData?.periods || [];
  const fromWorkflow = searchParams.get('from') === 'workflow';
  const preparablePeriods = fromWorkflow
    ? periods.filter((p) => p.status === 'LOCKED' || p.status === 'OPEN')
    : periods.filter((p) => p.status === 'LOCKED');
  const basReturns = basData?.basReturns || [];
  const selectedBas = useMemo(
    () => basReturns.find((b) => b.id === selectedBasId) ?? null,
    [basReturns, selectedBasId],
  );
  const selectedHistoryBas = useMemo(
    () => basReturns.find((b) => b.id === selectedHistoryBasId) ?? null,
    [basReturns, selectedHistoryBasId],
  );

  useEffect(() => {
    const periodIdFromQuery = searchParams.get('periodId');
    if (periodIdFromQuery && selectedPeriodId !== periodIdFromQuery) {
      if (preparablePeriods.some((p) => p.id === periodIdFromQuery)) {
        setSelectedPeriodId(periodIdFromQuery);
        return;
      }
    }
    // Auto-select most recent preparable period if none selected
    if (!selectedPeriodId && preparablePeriods.length > 0) {
      const sorted = [...preparablePeriods].sort(
        (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
      );
      setSelectedPeriodId(sorted[0].id);
    }
  }, [preparablePeriods, searchParams, selectedPeriodId]);

  useEffect(() => {
    const basIdFromQuery = searchParams.get('basId');
    if (!basIdFromQuery) return;
    if (selectedBasId === basIdFromQuery) return;
    if (basReturns.some((b) => b.id === basIdFromQuery)) {
      setSelectedBasId(basIdFromQuery);
    }
  }, [basReturns, searchParams, selectedBasId]);

  // Auto-prepare BAS when arriving from workflow with a period that has no BAS
  const autoPrepareFired = useRef(false);
  useEffect(() => {
    if (!fromWorkflow || !selectedPeriodId || prepareBas.isPending || autoPrepareFired.current)
      return;
    if (periodsLoading || basLoading) return;
    // If BAS already exists for this period, auto-select it
    const existingBas = basReturns.find((b) => b.periodId === selectedPeriodId);
    if (existingBas) {
      if (!selectedBasId) setSelectedBasId(existingBas.id);
      return;
    }
    // No BAS exists — auto-prepare from ledger data (don't auto-redirect back)
    autoPrepareFired.current = true;
    handlePrepare(false);
  }, [fromWorkflow, selectedPeriodId, basReturns, periodsLoading, basLoading]);

  const basChartData = useMemo(() => {
    return basReturns
      .slice()
      .sort(
        (a: any, b: any) => new Date(a.periodStart).getTime() - new Date(b.periodStart).getTime(),
      )
      .map((bas: any) => ({
        period: formatDate(bas.periodStart),
        PAYGW: bas.w5VoluntaryAgreementCents || 0, // W5 is the total withheld (PR #121); W4 is no-ABN withholding only
        GST: bas.gstPayableCents || 0,
      }));
  }, [basReturns]);

  const handlePrepare = async (autoRedirect = true) => {
    if (!selectedPeriodId) return;
    try {
      const result = await prepareBas.mutateAsync({ periodId: selectedPeriodId });
      showSuccess('BAS Prepared', 'BAS statement prepared from period ledger data.');
      setSelectedBasId(result.basReturn.id);
      if (autoRedirect && searchParams.get('from') === 'workflow') {
        setTimeout(
          () => navigate(`/workflow${selectedPeriodId ? `?periodId=${selectedPeriodId}` : ''}`),
          750,
        );
      }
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
      setSelectedBasId(result.basReturn.id);
      setShowLodgeConfirm(false);
      if (searchParams.get('from') === 'workflow') {
        setTimeout(
          () => navigate(`/workflow${selectedPeriodId ? `?periodId=${selectedPeriodId}` : ''}`),
          750,
        );
      }
    } catch (err) {
      showError('Record Failed', err instanceof Error ? err.message : 'Failed to record BAS');
    }
  };

  const handleConfirmAto = async (basId: string, atoReferenceNumber: string) => {
    try {
      const result = await confirmAto.mutateAsync({ basId, atoReferenceNumber });
      showSuccess(
        'ATO Lodgment Confirmed',
        `Reference ${atoReferenceNumber} recorded successfully. → Next: Check your compliance alerts`,
      );
      markStepComplete('submitted_bas');
      setSelectedBasId(result.basReturn.id);
      setShowAtoConfirmModal(false);
    } catch (err) {
      showError(
        'Confirmation Failed',
        err instanceof Error ? err.message : 'Failed to confirm ATO lodgment',
      );
    }
  };

  const confirmDeleteBas = useCallback(
    async (basId: string) => {
      setDeleteBasConfirmId(null);
      setDeletingBasId(basId);
      try {
        await client.deleteBasReturn(basId);
        showSuccess('Deleted', 'Draft BAS return deleted successfully.');
        if (selectedBasId === basId) setSelectedBasId(null);
        if (selectedHistoryBasId === basId) setSelectedHistoryBasId(null);
        await queryClient.invalidateQueries({ queryKey: ['bas'] });
      } catch (err) {
        showError(
          'Delete Failed',
          err instanceof Error ? err.message : 'Failed to delete BAS return',
        );
      } finally {
        setDeletingBasId(null);
      }
    },
    [client, showSuccess, showError, selectedBasId, selectedHistoryBasId, queryClient],
  );

  return (
    <div className="space-y-8">
      {/* Mobile BAS view — replaces desktop-only banner */}
      {selectedBas && (
        <div className="lg:hidden">
          <MobileBasView
            bas={selectedBas}
            onLodge={
              // TODO: shared BasReturn.status union has no 'PREPARED' member; cast preserves the
              // existing "lodge when prepared" behaviour until the status enum is reconciled.
              (selectedBas.status as string) === 'PREPARED'
                ? () => handleLodge(selectedBas.id)
                : undefined
            }
            lodgeLoading={lodgeBas.isPending}
            isReadOnly={isReadOnly}
          />
        </div>
      )}
      {!selectedBas && (
        <div className="lg:hidden mb-4 p-4 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg text-center">
          <p className="text-sm text-blue-900 dark:text-blue-100">
            Select a BAS return to view details.
          </p>
        </div>
      )}
      {fromWorkflow && (
        <Link
          to={`/workflow${selectedPeriodId ? `?periodId=${selectedPeriodId}` : ''}`}
          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to BAS Workflow
        </Link>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Business Activity Statements</h1>
          <p className="text-muted-foreground">
            Prepare, record, and track BAS returns with ATO lodgment confirmation.
          </p>
        </div>
        <HelpPanel pageId="bas" />
      </div>

      <ATOBanner
        variant="info"
        title={ATO_PAGE_CONTEXT.bas.title}
        message={ATO_PAGE_CONTEXT.bas.message}
        atoLink={ATO_PAGE_CONTEXT.bas.atoLink}
      />

      {/* ATO Information Banner */}
      <div
        className="rounded-lg border border-blue-300 bg-blue-50 dark:bg-blue-950/20 dark:border-blue-700 p-4"
        role="status"
      >
        <div className="flex items-start gap-3">
          <svg
            className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <p className="text-sm text-blue-800 dark:text-blue-300">
            ClearCompliance prepares and records BAS returns internally. To complete your lodgment,
            submit via the{' '}
            <a
              href="https://onlineservices.ato.gov.au/business/Businesslogin.html"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline hover:no-underline"
            >
              ATO Business Portal
            </a>
            , then confirm the reference number here for a complete audit trail.
          </p>
        </div>
      </div>

      {/* AI Forecast Banner */}
      {forecastData?.forecast && (
        <div
          className="rounded-lg border border-indigo-200 bg-indigo-50 dark:bg-indigo-950/20 dark:border-indigo-700 p-4"
          role="status"
        >
          <div className="flex items-start gap-3">
            <TrendingUp className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-indigo-800 dark:text-indigo-300">
                AI Forecast: Next period estimated{' '}
                <span className="font-bold">
                  {formatCurrency(forecastData.forecast.nextPeriod.totalCents)}
                </span>{' '}
                ({forecastData.forecast.confidence.toLowerCase()} confidence)
              </p>
              <p className="text-xs text-indigo-700 dark:text-indigo-400 mt-1">
                PAYGW trend: {forecastData.forecast.trends.paygw.toLowerCase()} | GST trend:{' '}
                {forecastData.forecast.trends.gst.toLowerCase()}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* FTL Penalty Warning */}
      {penaltyConfig &&
        (() => {
          const draftBas = (basData?.basReturns || []).filter((b: any) => b.status === 'DRAFT');
          const ftlUnit = penaltyConfig.ftlPenaltyUnitDollars;
          const ftlMax = ftlUnit * penaltyConfig.ftlMaxPeriods;
          const gicRate = (penaltyConfig.gicAnnualRate * 100).toFixed(2);
          if (draftBas.length === 0) return null;
          return (
            <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg dark:bg-amber-950/20 dark:border-amber-800">
              <TrendingUp className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium text-amber-800 dark:text-amber-300">
                  {draftBas.length} draft BAS return{draftBas.length > 1 ? 's' : ''} pending
                  lodgment
                </p>
                <p className="text-sm text-amber-700 dark:text-amber-400">
                  Failure to lodge BAS on time incurs a penalty of ${ftlUnit} for each 28-day period
                  (up to {penaltyConfig.ftlMaxPeriods} periods = ${ftlMax.toLocaleString()}). Late
                  payment also attracts GIC at {gicRate}% p.a.{' '}
                  <a
                    href={penaltyConfig.atoLinks.failureToLodge}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-medium"
                  >
                    ATO: Failure to Lodge &rarr;
                  </a>
                </p>
              </div>
            </div>
          );
        })()}

      {/* Prepare New BAS */}
      <Card data-tour="bas-prepare">
        <CardHeader>
          <CardTitle>Prepare BAS</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {fromWorkflow
              ? 'Select a period to prepare a BAS return from its ledger entries.'
              : 'Select a locked period to prepare a BAS return from its ledger entries.'}
          </p>
          {periodsLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading periods...
            </p>
          ) : preparablePeriods.length === 0 ? (
            <p className="text-muted-foreground">
              {fromWorkflow
                ? 'No periods with data available.'
                : 'No locked periods available. Lock a period first.'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2 items-end">
              <div className="flex-1 min-w-48">
                <select
                  value={selectedPeriodId}
                  onChange={(e) => setSelectedPeriodId(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-label="Select period for BAS preparation"
                >
                  <option value="">Select period...</option>
                  {preparablePeriods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.periodType} — {formatDate(p.startDate)} to {formatDate(p.endDate)}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                onClick={() => handlePrepare()}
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
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openBasPrintView(selectedBas, organisation.name)}
                  title="Open print-ready BAS view"
                >
                  <Printer className="h-4 w-4 mr-1.5" />
                  Export / Print
                </Button>
                <Badge variant={statusColors[selectedBas.status] || 'default'} role="status">
                  {statusLabels[selectedBas.status] || selectedBas.status}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Lifecycle Stepper */}
            <LifecycleStepper currentStep={getLifecycleStep(selectedBas)} />

            {/* ATO Lodgment Status */}
            <AtoLodgmentStatus
              bas={selectedBas}
              onConfirmClick={() => setShowAtoConfirmModal(true)}
            />

            {/* PAYGW (W1-W5) */}
            <div className="space-y-3">
              <h3 className="font-semibold">PAYGW (W1–W5)</h3>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    W1 Total Salary/Wages <ContextualTooltip fieldId="bas-w1" />
                  </dt>
                  <dd className="font-medium">
                    {formatCurrency(selectedBas.w1TotalSalaryWagesCents)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    W2 Amount Withheld <ContextualTooltip fieldId="bas-w2" />
                  </dt>
                  <dd className="font-medium">
                    {formatCurrency(selectedBas.w2AmountWithheldCents)}
                  </dd>
                </div>
                {selectedBas.w3AbnWithholdingCents > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      W3 Other Amounts Withheld <ContextualTooltip fieldId="bas-w3" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.w3AbnWithholdingCents)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between border-t pt-2">
                  <dt className="font-medium">
                    W5 Total PAYGW Withheld <ContextualTooltip fieldId="bas-w5" />
                  </dt>
                  <dd className="font-bold">
                    {formatCurrency(selectedBas.w5VoluntaryAgreementCents)}
                  </dd>
                </div>
                {selectedBas.w4TotalPAYGWCents > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      W4 — No-ABN Withholding <ContextualTooltip fieldId="bas-w4" />
                    </dt>
                    <dd className="font-medium">{formatCurrency(selectedBas.w4TotalPAYGWCents)}</dd>
                  </div>
                )}
              </dl>
            </div>

            {/* GST on Sales (G1-G9, 1A) */}
            <div className="space-y-3">
              <h3 className="font-semibold">GST on Sales (G1–G9, 1A)</h3>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    G1 Total Sales <ContextualTooltip fieldId="bas-g1" />
                  </dt>
                  <dd className="font-medium">{formatCurrency(selectedBas.g1TotalSalesCents)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    G2 Export Sales <ContextualTooltip fieldId="bas-g2" />
                  </dt>
                  <dd className="font-medium">{formatCurrency(selectedBas.g2ExportSalesCents)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    G3 Other GST-Free <ContextualTooltip fieldId="bas-g3" />
                  </dt>
                  <dd className="font-medium">{formatCurrency(selectedBas.g3OtherGSTFreeCents)}</dd>
                </div>
                {selectedBas.g4InputTaxedSalesCents > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      G4 Input Taxed Sales <ContextualTooltip fieldId="bas-g4" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.g4InputTaxedSalesCents)}
                    </dd>
                  </div>
                )}
                {selectedBas.g5GSTFreeSubtotalCents > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground pl-2 italic">
                      G5 GST-Free Subtotal <ContextualTooltip fieldId="bas-g5" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.g5GSTFreeSubtotalCents)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground pl-2 italic">
                    G6 Total Sales Subject to GST <ContextualTooltip fieldId="bas-g6" />
                  </dt>
                  <dd className="font-medium">
                    {formatCurrency(selectedBas.g6TotalSalesSubjectCents)}
                  </dd>
                </div>
                {selectedBas.g7AdjustmentsCents !== 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      G7 Adjustments <ContextualTooltip fieldId="bas-g7" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.g7AdjustmentsCents)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground pl-2 italic">
                    G8 Total Sales After Adj <ContextualTooltip fieldId="bas-g8" />
                  </dt>
                  <dd className="font-medium">
                    {formatCurrency(selectedBas.g8TotalSalesAfterAdjCents)}
                  </dd>
                </div>
                {selectedBas.g9ExportWithGSTCents > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      G9 Exports with GST <ContextualTooltip fieldId="bas-g9" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.g9ExportWithGSTCents)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between border-t pt-2">
                  <dt className="font-medium">
                    1A GST on Sales <ContextualTooltip fieldId="bas-1a" />
                  </dt>
                  <dd className="font-bold">
                    {formatCurrency(selectedBas.label1AGSTOnSalesCents)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* GST on Purchases (G10-G20, 1B) */}
            <div className="space-y-3">
              <h3 className="font-semibold">GST on Purchases (G10–G20, 1B)</h3>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    G10 Capital Purchases <ContextualTooltip fieldId="bas-g10" />
                  </dt>
                  <dd className="font-medium">
                    {formatCurrency(selectedBas.g10CapitalPurchasesCents)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    G11 Non-Capital Purchases <ContextualTooltip fieldId="bas-g11" />
                  </dt>
                  <dd className="font-medium">
                    {formatCurrency(selectedBas.g11NonCapitalPurchasesCents)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground pl-2 italic">
                    G12 Total Purchases <ContextualTooltip fieldId="bas-g12" />
                  </dt>
                  <dd className="font-medium">
                    {formatCurrency(selectedBas.g12TotalPurchasesCents)}
                  </dd>
                </div>
                {selectedBas.g13InputTaxedPurchasesCents > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      G13 Input Taxed Purchases <ContextualTooltip fieldId="bas-g13" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.g13InputTaxedPurchasesCents)}
                    </dd>
                  </div>
                )}
                {selectedBas.g17TotalPurchasesSubjectCents > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground pl-2 italic">
                      G17 Total Purchases Subject to GST <ContextualTooltip fieldId="bas-g17" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.g17TotalPurchasesSubjectCents)}
                    </dd>
                  </div>
                )}
                {selectedBas.g18AdjustmentsPurchCents !== 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      G18 Adjustments (Purchases) <ContextualTooltip fieldId="bas-g18" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.g18AdjustmentsPurchCents)}
                    </dd>
                  </div>
                )}
                {selectedBas.g20PurchasesGSTCents > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground pl-2 italic">
                      G20 GST on Purchases <ContextualTooltip fieldId="bas-g20" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.g20PurchasesGSTCents)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between border-t pt-2">
                  <dt className="font-medium">
                    1B GST on Purchases <ContextualTooltip fieldId="bas-1b" />
                  </dt>
                  <dd className="font-bold">
                    {formatCurrency(selectedBas.label1BGSTPurchasesCents)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* GST Payable */}
            <div className="rounded-lg border p-3">
              <div className="flex justify-between items-center text-sm">
                <span className="font-medium">GST Payable (1A − 1B)</span>
                <span className="font-bold">{formatCurrency(selectedBas.gstPayableCents)}</span>
              </div>
            </div>

            {/* PAYG Instalment (T labels) — collapsed if all zero */}
            {selectedBas.t9InstalmentAmountCents > 0 && (
              <details className="space-y-3">
                <summary className="font-semibold cursor-pointer">PAYG Instalment (T1–T9)</summary>
                <dl className="space-y-2 text-sm mt-2">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      T1 Instalment Income <ContextualTooltip fieldId="bas-t1" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.t1InstalmentIncomeCents)}
                    </dd>
                  </div>
                  {selectedBas.t2InstalmentRateBasisPts > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">
                        T2 Instalment Rate <ContextualTooltip fieldId="bas-t2" />
                      </dt>
                      <dd className="font-medium">
                        {(selectedBas.t2InstalmentRateBasisPts / 100).toFixed(2)}%
                      </dd>
                    </div>
                  )}
                  {selectedBas.t4EstimatedTaxCents > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">
                        T4 Variation Reason <ContextualTooltip fieldId="bas-t4" />
                      </dt>
                      <dd className="font-medium">
                        {formatCurrency(selectedBas.t4EstimatedTaxCents)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t pt-2">
                    <dt className="font-medium">
                      T9 Instalment Amount <ContextualTooltip fieldId="bas-t9" />
                    </dt>
                    <dd className="font-bold">
                      {formatCurrency(selectedBas.t9InstalmentAmountCents)}
                    </dd>
                  </div>
                </dl>
              </details>
            )}

            {/* FBT Instalment (F labels) — collapsed if all zero */}
            {selectedBas.f1AtoInstalmentCents > 0 && (
              <details className="space-y-3">
                <summary className="font-semibold cursor-pointer">FBT Instalment (F1–F4)</summary>
                <dl className="space-y-2 text-sm mt-2">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      F1 ATO Instalment <ContextualTooltip fieldId="bas-f1" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency(selectedBas.f1AtoInstalmentCents)}
                    </dd>
                  </div>
                  {selectedBas.f2EstimatedTotalFBTCents > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">
                        F2 Estimated Total FBT <ContextualTooltip fieldId="bas-f2" />
                      </dt>
                      <dd className="font-medium">
                        {formatCurrency(selectedBas.f2EstimatedTotalFBTCents)}
                      </dd>
                    </div>
                  )}
                  {selectedBas.f3VariedAmountCents > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">
                        F3 Varied Amount <ContextualTooltip fieldId="bas-f3" />
                      </dt>
                      <dd className="font-medium">
                        {formatCurrency(selectedBas.f3VariedAmountCents)}
                      </dd>
                    </div>
                  )}
                </dl>
              </details>
            )}

            {/* Credits (5A-6B) — collapsed if all zero */}
            {(selectedBas.label5AInstalmentCreditCents > 0 ||
              selectedBas.label5BVariationCreditCents > 0 ||
              selectedBas.label6ADeferredInstalmentCents > 0 ||
              selectedBas.label6BDeferredCreditCents > 0) && (
              <details className="space-y-3">
                <summary className="font-semibold cursor-pointer">Credits (5A–6B)</summary>
                <dl className="space-y-2 text-sm mt-2">
                  {selectedBas.label5AInstalmentCreditCents > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">
                        5A PAYG Instalment Payable <ContextualTooltip fieldId="bas-5a" />
                      </dt>
                      <dd className="font-medium">
                        {formatCurrency(selectedBas.label5AInstalmentCreditCents)}
                      </dd>
                    </div>
                  )}
                  {selectedBas.label5BVariationCreditCents > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">
                        5B Variation Credit <ContextualTooltip fieldId="bas-5b" />
                      </dt>
                      <dd className="font-medium">
                        {formatCurrency(selectedBas.label5BVariationCreditCents)}
                      </dd>
                    </div>
                  )}
                  {selectedBas.label6ADeferredInstalmentCents > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">
                        6A Deferred Instalment <ContextualTooltip fieldId="bas-6a" />
                      </dt>
                      <dd className="font-medium">
                        {formatCurrency(selectedBas.label6ADeferredInstalmentCents)}
                      </dd>
                    </div>
                  )}
                  {selectedBas.label6BDeferredCreditCents > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">
                        6B Deferred Credit <ContextualTooltip fieldId="bas-6b" />
                      </dt>
                      <dd className="font-medium">
                        {formatCurrency(selectedBas.label6BDeferredCreditCents)}
                      </dd>
                    </div>
                  )}
                </dl>
              </details>
            )}

            {/* Wine Equalisation Tax (1C) — collapsed if zero */}
            {(selectedBas as any).label1CNetWETPayableCents > 0 && (
              <details className="space-y-3">
                <summary className="font-semibold cursor-pointer">
                  Wine Equalisation Tax (1C)
                </summary>
                <dl className="space-y-2 text-sm mt-2">
                  <div className="flex justify-between border-t pt-2">
                    <dt className="font-medium">
                      1C Net WET Payable <ContextualTooltip fieldId="bas-1c" />
                    </dt>
                    <dd className="font-bold">
                      {formatCurrency((selectedBas as any).label1CNetWETPayableCents)}
                    </dd>
                  </div>
                </dl>
              </details>
            )}

            {/* Luxury Car Tax (7A-7B) — collapsed if all zero */}
            {((selectedBas as any).label7ALCTPayableCents > 0 ||
              (selectedBas as any).label7BLCTRefundableCents > 0) && (
              <details className="space-y-3">
                <summary className="font-semibold cursor-pointer">Luxury Car Tax (7A–7B)</summary>
                <dl className="space-y-2 text-sm mt-2">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      7A LCT Payable <ContextualTooltip fieldId="bas-7a" />
                    </dt>
                    <dd className="font-medium">
                      {formatCurrency((selectedBas as any).label7ALCTPayableCents)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <dt className="font-medium">
                      7B LCT Refundable <ContextualTooltip fieldId="bas-7b" />
                    </dt>
                    <dd className="font-bold text-green-600">
                      {formatCurrency((selectedBas as any).label7BLCTRefundableCents)}
                    </dd>
                  </div>
                </dl>
              </details>
            )}

            {/* Fuel Tax Credits (7C-7D) — collapsed if all zero */}
            {selectedBas.label7DFuelTaxCreditCents > 0 && (
              <details className="space-y-3">
                <summary className="font-semibold cursor-pointer">Fuel Tax Credits (7C–7D)</summary>
                <dl className="space-y-2 text-sm mt-2">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      7C Fuel Tax Credit Over-Claim <ContextualTooltip fieldId="bas-7c" />
                    </dt>
                    <dd className="font-medium">
                      {selectedBas.label7CEligibleLitres.toLocaleString()}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <dt className="font-medium">
                      7D Fuel Tax Credit <ContextualTooltip fieldId="bas-7d" />
                    </dt>
                    <dd className="font-bold">
                      {formatCurrency(selectedBas.label7DFuelTaxCreditCents)}
                    </dd>
                  </div>
                </dl>
              </details>
            )}

            {/* Manual Adjustments — DRAFT only */}
            {selectedBas.status === 'DRAFT' && (
              <div className="rounded-lg border p-4 space-y-3">
                <button
                  onClick={() => setShowAdjustments(!showAdjustments)}
                  className="flex items-center gap-2 text-sm font-medium w-full text-left"
                >
                  <svg
                    className={`w-4 h-4 transition-transform ${showAdjustments ? 'rotate-90' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                  Manual Adjustments
                  <span className="text-xs text-muted-foreground font-normal">
                    (GST, PAYG instalment, FBT, credits, fuel tax)
                  </span>
                </button>
                {showAdjustments && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const formData = new FormData(e.currentTarget);
                      const overrides: Record<string, number | string> = {};
                      const integerFields = ['label7CEligibleLitres', 't2InstalmentRateBasisPts'];
                      const stringFields = ['t8ReasonCode', 'f4ReasonCode'];
                      for (const [key, value] of formData.entries()) {
                        const strVal = (value as string).trim();
                        if (stringFields.includes(key)) {
                          if (strVal) overrides[key] = strVal;
                          continue;
                        }
                        if (integerFields.includes(key)) {
                          const intVal = parseInt(strVal, 10);
                          if (!isNaN(intVal) && intVal !== 0) overrides[key] = intVal;
                          continue;
                        }
                        const cents = Math.round(parseFloat(strVal) * 100);
                        if (!isNaN(cents) && cents !== 0) {
                          overrides[key] = cents;
                        }
                      }
                      if (Object.keys(overrides).length === 0) {
                        showError('Enter at least one adjustment value');
                        return;
                      }
                      setAdjustmentsSaving(true);
                      try {
                        await updateAdjustments.mutateAsync({
                          basId: selectedBas.id,
                          overrides,
                        });
                        showSuccess('Adjustments saved and totals recalculated');
                      } catch {
                        showError('Failed to save adjustments');
                      } finally {
                        setAdjustmentsSaving(false);
                      }
                    }}
                    className="space-y-4"
                  >
                    <div className="text-xs text-muted-foreground">
                      Enter values in dollars. These override auto-calculated fields and recalculate
                      Label 9.
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <fieldset className="space-y-2">
                        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          GST Sales Classifications
                        </legend>
                        {[
                          {
                            name: 'g2ExportSalesCents',
                            label: 'G2 Export sales',
                            current: selectedBas.g2ExportSalesCents,
                          },
                          {
                            name: 'g3OtherGSTFreeCents',
                            label: 'G3 Other GST-free',
                            current: selectedBas.g3OtherGSTFreeCents,
                          },
                          {
                            name: 'g4InputTaxedSalesCents',
                            label: 'G4 Input-taxed sales',
                            current: selectedBas.g4InputTaxedSalesCents,
                          },
                          {
                            name: 'g7AdjustmentsCents',
                            label: 'G7 Adjustments',
                            current: selectedBas.g7AdjustmentsCents,
                          },
                          {
                            name: 'g9ExportWithGSTCents',
                            label: 'G9 Export with GST',
                            current: selectedBas.g9ExportWithGSTCents,
                          },
                        ].map((field) => (
                          <label key={field.name} className="flex items-center gap-2 text-xs">
                            <span className="w-40 shrink-0">{field.label}</span>
                            <span className="text-muted-foreground">$</span>
                            <input
                              name={field.name}
                              type="number"
                              step="0.01"
                              min="0"
                              defaultValue={(field.current / 100).toFixed(2)}
                              className="w-28 rounded border px-2 py-1 text-xs bg-background"
                            />
                          </label>
                        ))}
                      </fieldset>
                      <fieldset className="space-y-2">
                        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          GST Purchase Classifications
                        </legend>
                        {[
                          {
                            name: 'g13InputTaxedPurchasesCents',
                            label: 'G13 Input-taxed',
                            current: selectedBas.g13InputTaxedPurchasesCents,
                          },
                          {
                            name: 'g15PrivateUsePurchasesCents',
                            label: 'G15 Private use',
                            current: selectedBas.g15PrivateUsePurchasesCents,
                          },
                          {
                            name: 'g18AdjustmentsPurchCents',
                            label: 'G18 Adjustments',
                            current: selectedBas.g18AdjustmentsPurchCents,
                          },
                        ].map((field) => (
                          <label key={field.name} className="flex items-center gap-2 text-xs">
                            <span className="w-40 shrink-0">{field.label}</span>
                            <span className="text-muted-foreground">$</span>
                            <input
                              name={field.name}
                              type="number"
                              step="0.01"
                              min="0"
                              defaultValue={(field.current / 100).toFixed(2)}
                              className="w-28 rounded border px-2 py-1 text-xs bg-background"
                            />
                          </label>
                        ))}
                      </fieldset>
                      <fieldset className="space-y-2">
                        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Credits
                        </legend>
                        {[
                          {
                            name: 'label5AInstalmentCreditCents',
                            label: '5A PAYG credit',
                            current: selectedBas.label5AInstalmentCreditCents,
                          },
                          {
                            name: 'label5BVariationCreditCents',
                            label: '5B Variation credit',
                            current: selectedBas.label5BVariationCreditCents,
                          },
                          {
                            name: 'label6ADeferredInstalmentCents',
                            label: '6A Deferred instalment',
                            current: selectedBas.label6ADeferredInstalmentCents,
                          },
                          {
                            name: 'label6BDeferredCreditCents',
                            label: '6B Deferred credit',
                            current: selectedBas.label6BDeferredCreditCents,
                          },
                        ].map((field) => (
                          <label key={field.name} className="flex items-center gap-2 text-xs">
                            <span className="w-40 shrink-0">{field.label}</span>
                            <span className="text-muted-foreground">$</span>
                            <input
                              name={field.name}
                              type="number"
                              step="0.01"
                              min="0"
                              defaultValue={(field.current / 100).toFixed(2)}
                              className="w-28 rounded border px-2 py-1 text-xs bg-background"
                            />
                          </label>
                        ))}
                      </fieldset>
                      <fieldset className="space-y-2">
                        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Fuel Tax
                        </legend>
                        <label className="flex items-center gap-2 text-xs">
                          <span className="w-40 shrink-0">7C Eligible litres</span>
                          <input
                            name="label7CEligibleLitres"
                            type="number"
                            step="1"
                            min="0"
                            defaultValue={selectedBas.label7CEligibleLitres}
                            className="w-28 rounded border px-2 py-1 text-xs bg-background"
                          />
                        </label>
                      </fieldset>
                      <fieldset className="space-y-2">
                        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          PAYG Instalment
                        </legend>
                        {[
                          {
                            name: 't1InstalmentIncomeCents',
                            label: 'T1 Instalment income',
                            current: selectedBas.t1InstalmentIncomeCents,
                          },
                        ].map((field) => (
                          <label key={field.name} className="flex items-center gap-2 text-xs">
                            <span className="w-40 shrink-0">{field.label}</span>
                            <span className="text-muted-foreground">$</span>
                            <input
                              name={field.name}
                              type="number"
                              step="0.01"
                              min="0"
                              defaultValue={(field.current / 100).toFixed(2)}
                              className="w-28 rounded border px-2 py-1 text-xs bg-background"
                            />
                          </label>
                        ))}
                        <label className="flex items-center gap-2 text-xs">
                          <span className="w-40 shrink-0">T2 Instalment rate</span>
                          <input
                            name="t2InstalmentRateBasisPts"
                            type="number"
                            step="1"
                            min="0"
                            max="10000"
                            defaultValue={selectedBas.t2InstalmentRateBasisPts}
                            className="w-28 rounded border px-2 py-1 text-xs bg-background"
                          />
                          <span className="text-muted-foreground">bps</span>
                        </label>
                        {[
                          {
                            name: 't7VariedAmountCents',
                            label: 'T7 Varied amount',
                            current: selectedBas.t7VariedAmountCents ?? 0,
                          },
                        ].map((field) => (
                          <label key={field.name} className="flex items-center gap-2 text-xs">
                            <span className="w-40 shrink-0">{field.label}</span>
                            <span className="text-muted-foreground">$</span>
                            <input
                              name={field.name}
                              type="number"
                              step="0.01"
                              min="0"
                              defaultValue={(field.current / 100).toFixed(2)}
                              className="w-28 rounded border px-2 py-1 text-xs bg-background"
                            />
                          </label>
                        ))}
                        <label className="flex items-center gap-2 text-xs">
                          <span className="w-40 shrink-0">T8 Reason code</span>
                          <input
                            name="t8ReasonCode"
                            type="text"
                            maxLength={50}
                            defaultValue={(selectedBas as any).t8ReasonCode ?? ''}
                            className="w-28 rounded border px-2 py-1 text-xs bg-background"
                          />
                        </label>
                      </fieldset>
                      <fieldset className="space-y-2">
                        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          FBT Instalment
                        </legend>
                        {[
                          {
                            name: 'f2EstimatedTotalFBTCents',
                            label: 'F2 Estimated total FBT',
                            current: selectedBas.f2EstimatedTotalFBTCents ?? 0,
                          },
                          {
                            name: 'f3VariedAmountCents',
                            label: 'F3 Varied amount',
                            current: selectedBas.f3VariedAmountCents ?? 0,
                          },
                        ].map((field) => (
                          <label key={field.name} className="flex items-center gap-2 text-xs">
                            <span className="w-40 shrink-0">{field.label}</span>
                            <span className="text-muted-foreground">$</span>
                            <input
                              name={field.name}
                              type="number"
                              step="0.01"
                              min="0"
                              defaultValue={(field.current / 100).toFixed(2)}
                              className="w-28 rounded border px-2 py-1 text-xs bg-background"
                            />
                          </label>
                        ))}
                        <label className="flex items-center gap-2 text-xs">
                          <span className="w-40 shrink-0">F4 Reason code</span>
                          <input
                            name="f4ReasonCode"
                            type="text"
                            maxLength={50}
                            defaultValue={(selectedBas as any).f4ReasonCode ?? ''}
                            className="w-28 rounded border px-2 py-1 text-xs bg-background"
                          />
                        </label>
                      </fieldset>
                    </div>
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        size="sm"
                        disabled={adjustmentsSaving || isReadOnly}
                        loading={adjustmentsSaving}
                      >
                        Save & Recalculate
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Label 9 — Total Payable */}
            <div className="rounded-lg bg-muted p-4">
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-lg font-semibold">Label 9 — Total Payable</span>{' '}
                  <ContextualTooltip fieldId="bas-label9" />
                  <p className="text-xs text-muted-foreground mt-1">
                    Label 9 = 8A − 8B, where 8A = 1A + 1C + 1E + 4 + 5A + 6A + 7C and 8B = 1B + 1D +
                    1F + 5B + 6B + 7D
                    {selectedBas.label5AInstalmentCreditCents > 0 ||
                    selectedBas.label5BVariationCreditCents > 0
                      ? ' − credits'
                      : ''}
                  </p>
                </div>
                <span className="text-2xl font-bold">
                  {formatCurrency(selectedBas.totalPayableCents)}
                </span>
              </div>
              {selectedBas.paymentDueDate && (
                <div className="text-xs text-muted-foreground mt-2">
                  Payment due:{' '}
                  {new Date(selectedBas.paymentDueDate).toLocaleDateString('en-AU', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </div>
              )}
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
                <div className="flex gap-2">
                  <Button
                    onClick={() => setShowLodgeConfirm(true)}
                    disabled={isReadOnly || lodgeBas.isPending}
                  >
                    Record BAS
                  </Button>
                  {!isReadOnly && (
                    <Button
                      variant="outline"
                      onClick={() => setDeleteBasConfirmId(selectedBas.id)}
                      disabled={deletingBasId === selectedBas.id}
                      loading={deletingBasId === selectedBas.id}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete Draft
                    </Button>
                  )}
                </div>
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
            <AccessibleChart
              label="PAYGW and GST Trends Over Time"
              tableData={basChartData.map((d) => ({
                label: d.period,
                value: `PAYGW ${formatCurrency(d.PAYGW)}, GST ${formatCurrency(d.GST)}`,
              }))}
            >
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={basChartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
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
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 9 }}
                    angle={-45}
                    textAnchor="end"
                    interval={0}
                    height={70}
                  />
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
            </AccessibleChart>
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
      <Card data-tour="bas-history">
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
                <caption className="sr-only">
                  BAS return history with status, lodgement, and liability amounts
                </caption>
                <thead>
                  <tr className="border-b">
                    <th className="py-3 text-left font-medium">Period</th>
                    <th className="py-3 text-left font-medium">Type</th>
                    <th className="py-3 text-left font-medium">Status</th>
                    <th className="py-3 text-left font-medium">ATO Status</th>
                    <th className="py-3 text-right font-medium">PAYGW</th>
                    <th className="py-3 text-right font-medium">GST</th>
                    <th className="py-3 text-right font-medium">Total</th>
                    <th className="py-3 text-left font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {basReturns.map((bas) => (
                    <tr
                      key={bas.id}
                      className="border-b cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => setSelectedHistoryBasId(bas.id)}
                    >
                      <td className="py-3 text-sm">
                        {formatDate(bas.periodStart)} - {formatDate(bas.periodEnd)}
                      </td>
                      <td className="py-3">{formatLabel(bas.periodType)}</td>
                      <td className="py-3">
                        <Badge variant={statusColors[bas.status] || 'default'}>
                          {statusLabels[bas.status] || bas.status}
                        </Badge>
                      </td>
                      <td className="py-3">
                        {bas.status === 'DRAFT' ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : bas.atoReferenceNumber ? (
                          <Badge variant="success">ATO Lodged</Badge>
                        ) : (
                          <Badge variant="warning">Awaiting ATO</Badge>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        {formatCurrency(bas.w5VoluntaryAgreementCents)}
                      </td>
                      <td className="py-3 text-right">{formatCurrency(bas.gstPayableCents)}</td>
                      <td className="py-3 text-right font-medium">
                        {formatCurrency(bas.totalPayableCents)}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedBasId(bas.id)}
                          >
                            View
                          </Button>
                          {bas.status === 'DRAFT' && !isReadOnly && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteBasConfirmId(bas.id);
                              }}
                              disabled={deletingBasId === bas.id}
                              loading={deletingBasId === bas.id}
                              title="Delete draft BAS return"
                              aria-label="Delete draft BAS return"
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ATO Resources + Integration Options */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AtoResourcesCard />
        <IntegrationOptionsCard />
      </div>

      {/* Confirm ATO Lodgment Modal */}
      {showAtoConfirmModal && selectedBas && (
        <ConfirmAtoModal
          basId={selectedBas.id}
          onClose={() => setShowAtoConfirmModal(false)}
          onConfirm={handleConfirmAto}
          isPending={confirmAto.isPending}
        />
      )}

      {/* Delete Draft BAS Confirmation Dialog */}
      <IrreversibleActionModal
        isOpen={!!deleteBasConfirmId}
        onClose={() => setDeleteBasConfirmId(null)}
        title="Delete Draft BAS Return"
        scope={{}}
        warningLevel="critical"
        warningMessage="This will permanently delete this draft BAS return and all associated adjustments. This action cannot be undone."
        confirmLabel="Delete Draft BAS"
        onConfirm={async () => {
          if (deleteBasConfirmId) {
            await confirmDeleteBas(deleteBasConfirmId);
          }
        }}
      />

      {/* History Detail Panel */}
      <DetailPanel
        open={!!selectedHistoryBas}
        onClose={() => setSelectedHistoryBasId(null)}
        title="BAS Return Detail"
      >
        {selectedHistoryBas && (
          <dl>
            <DetailRow
              label="Period"
              value={`${formatDate(selectedHistoryBas.periodStart)} - ${formatDate(selectedHistoryBas.periodEnd)}`}
            />
            <DetailRow label="Period Type" value={formatLabel(selectedHistoryBas.periodType)} />
            <DetailRow
              label="Status"
              value={
                <Badge variant={statusColors[selectedHistoryBas.status] || 'default'}>
                  {statusLabels[selectedHistoryBas.status] || selectedHistoryBas.status}
                </Badge>
              }
            />
            <DetailRow
              label="1A GST on Sales"
              value={formatCurrency(selectedHistoryBas.label1AGSTOnSalesCents)}
            />
            <DetailRow
              label="1B GST on Purchases"
              value={formatCurrency(selectedHistoryBas.label1BGSTPurchasesCents)}
            />
            <DetailRow
              label="GST Payable"
              value={formatCurrency(selectedHistoryBas.gstPayableCents)}
            />
            <DetailRow
              label="Total PAYGW Withheld (W5)"
              value={formatCurrency(selectedHistoryBas.w5VoluntaryAgreementCents)}
            />
            <DetailRow
              label="Label 9 Total Payable"
              value={
                <span className="font-bold">
                  {formatCurrency(selectedHistoryBas.totalPayableCents)}
                </span>
              }
            />
            <DetailRow
              label="ATO Status"
              value={
                selectedHistoryBas.status === 'DRAFT' ? (
                  <span className="text-muted-foreground">--</span>
                ) : selectedHistoryBas.atoReferenceNumber ? (
                  <Badge variant="success">ATO Lodged</Badge>
                ) : (
                  <Badge variant="warning">Awaiting ATO</Badge>
                )
              }
            />
            {selectedHistoryBas.atoReferenceNumber && (
              <DetailRow label="ATO Reference" value={selectedHistoryBas.atoReferenceNumber} mono />
            )}
            <DetailRow label="Created" value={formatDate(selectedHistoryBas.createdAt)} />
            <DetailRow label="Updated" value={formatDate(selectedHistoryBas.updatedAt)} />
            <DetailRow label="BAS Return ID" value={selectedHistoryBas.id} mono />
          </dl>
        )}
      </DetailPanel>

      <LegalDisclaimer />
    </div>
  );
}
