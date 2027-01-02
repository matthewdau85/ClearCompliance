// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Dashboard Page — Central Compliance Hub
 *
 * Overview of compliance status with charts, upcoming deadlines,
 * and a central "What Needs Doing" panel.
 *
 * @module @clearcompliance/webapp
 */

import { ReserveRehearsal } from './ReserveRehearsal';
import { useRef, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  DollarSign,
  CheckCircle,
  AlertTriangle,
  Clock,
  ArrowRight,
  TrendingUp,
  Sparkles,
  RefreshCw,
  Loader2,
  ChevronDown,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { PeriodStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DemoGuide, HelpPanel, NextActionsWidget } from '@/components/shared';
import { ReEngagementBanner } from '@/components/shared/ReEngagementBanner';
import { useTour } from '@/components/tour/TourProvider';
import {
  usePeriods,
  useTaxAccountBalances,
  useAlerts,
  useObligations,
  useBasReturns,
  useApiClient,
  useAiAnomalies,
  useAiForecast,
  useIngestSweepStatus,
  useTriggerIngestSweep,
  useOrgSettings,
  useIntegrations,
} from '@/api/hooks';
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';
import { OnboardingProgressCard } from '@/components/onboarding/OnboardingProgressCard';
import { formatCurrency, formatDate, formatLabel } from '@/lib/utils';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import { AccessibleChart } from '@/components/ui/AccessibleChart';
import { CHART_COLORS as COLORS } from '@/lib/chartColors';
import { cn } from '@/lib/utils';
import { AI_ENABLED } from '@/lib/trialConfig';

const PERIOD_COLORS: Record<string, string> = {
  OPEN: COLORS.blue,
  LOCKED: COLORS.green,
  ARCHIVED: COLORS.slate,
};

const SEVERITY_COLORS: Record<string, string> = {
  CRITICAL: COLORS.red,
  ERROR: COLORS.rose,
  WARNING: COLORS.amber,
  INFO: COLORS.blue,
};

const OBLIGATION_COLORS: Record<string, string> = {
  PENDING: COLORS.blue,
  OVERDUE: COLORS.red,
  SATISFIED: COLORS.green,
  WAIVED: COLORS.slate,
};

// ============================================================================
// Stat Card
// ============================================================================

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  color?: string;
  to?: string;
  loading?: boolean;
}

function StatCard({ title, value, description, icon: Icon, color, to, loading }: StatCardProps) {
  const content = (
    <Card
      role="region"
      aria-label={loading ? `${title}: Loading` : `${title}: ${value}`}
      className={
        to
          ? 'cursor-pointer transition-shadow hover:shadow-md hover:ring-1 hover:ring-primary/20'
          : ''
      }
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold" style={color ? { color } : undefined}>
          {loading ? (
            <span className="animate-pulse bg-muted rounded w-16 h-7 inline-block" />
          ) : (
            value
          )}
        </div>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </CardContent>
    </Card>
  );
  if (to) {
    return (
      <Link to={to} className="block no-underline">
        {content}
      </Link>
    );
  }
  return content;
}

// ============================================================================
// Custom Tooltip
// ============================================================================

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

// ============================================================================
// Collapsible Section
// ============================================================================

const DASHBOARD_SECTIONS_KEY = 'cc-dashboard-sections';

function getInitialSections(): Record<string, boolean> {
  try {
    const stored = localStorage.getItem(DASHBOARD_SECTIONS_KEY);
    if (stored) return JSON.parse(stored);
  } catch {
    // ignore
  }
  return { actions: true, ai: true, ingest: true, charts1: true, charts2: true, bottom: true };
}

function CollapsibleHeader({
  title,
  icon: Icon,
  expanded,
  onToggle,
  className,
  children,
}: {
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  expanded: boolean;
  onToggle: () => void;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <CardHeader className={cn('pb-3', className)}>
      <div className="flex items-center justify-between">
        <button
          onClick={onToggle}
          className="flex items-center gap-2 text-left"
          aria-expanded={expanded}
        >
          {Icon && <Icon className="h-5 w-5 text-primary" />}
          <CardTitle className="text-lg">{title}</CardTitle>
          <ChevronDown
            className={cn(
              'h-4 w-4 text-muted-foreground transition-transform',
              !expanded && '-rotate-90',
            )}
          />
        </button>
        {children}
      </div>
    </CardHeader>
  );
}

// ============================================================================
// Dashboard
// ============================================================================

export function Dashboard() {
  const tour = useTour();
  const navigate = useNavigate();
  const [sections, setSectionsRaw] = useState(getInitialSections);
  const toggleSection = useCallback((key: string) => {
    setSectionsRaw((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(DASHBOARD_SECTIONS_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
  const client = useApiClient();
  const {
    data: periodsData,
    isLoading: periodsLoading,
    isError: periodsError,
    refetch: refetchPeriods,
  } = usePeriods(client);
  const {
    data: balancesData,
    isLoading: balancesLoading,
    isError: balancesError,
    refetch: refetchBalances,
  } = useTaxAccountBalances(client);
  const {
    data: alertsData,
    isLoading: alertsLoading,
    isError: alertsError,
    refetch: refetchAlerts,
  } = useAlerts(client, { acknowledged: false });
  const { data: obligationsData, isLoading: obligationsLoading } = useObligations(client);
  const { data: basData } = useBasReturns(client);
  const { data: anomalyData } = useAiAnomalies(client, false);
  const { data: forecastData } = useAiForecast(client);
  const { data: ingestStatus } = useIngestSweepStatus(client);
  const triggerIngest = useTriggerIngestSweep(client);
  const { data: orgSettingsData } = useOrgSettings(client);
  const { data: integrationsData } = useIntegrations(client);
  const onboarding = useOnboardingProgress(
    orgSettingsData?.settings,
    integrationsData?.integrations?.length || 0,
    periodsData?.periods?.length || 0,
  );

  // Pull-to-refresh on mobile — targets the parent <main> scroll container
  const mainRef = useRef<HTMLElement | null>(null);
  const handlePullRefresh = useCallback(async () => {
    await Promise.all([refetchPeriods(), refetchBalances(), refetchAlerts()]);
  }, [refetchPeriods, refetchBalances, refetchAlerts]);
  const { isRefreshing, pullDistance } = usePullToRefresh(mainRef, {
    onRefresh: handlePullRefresh,
  });
  // Attach ref to parent <main> on mount
  if (!mainRef.current) {
    mainRef.current = document.getElementById('main-content') as HTMLElement;
  }

  const periods = periodsData?.periods || [];
  const balances = balancesData?.balances || [];
  const alerts = alertsData?.alerts || [];
  const obligations = obligationsData?.obligations || [];
  const basReturns = basData?.basReturns || [];

  const openPeriods = periods.filter((p: any) => p.status === 'OPEN');
  const lockedPeriods = periods.filter((p: any) => p.status === 'LOCKED');
  const archivedPeriods = periods.filter((p: any) => p.status === 'ARCHIVED');
  const totalTaxHeld = balances.reduce((sum: number, b: any) => sum + b.balanceCents, 0);
  const unacknowledgedAlerts = alerts.length;

  // --- Derived chart data ---

  // Period status distribution
  const periodStatusData = [
    { name: 'Open', value: openPeriods.length, fill: PERIOD_COLORS.OPEN },
    { name: 'Locked', value: lockedPeriods.length, fill: PERIOD_COLORS.LOCKED },
    { name: 'Archived', value: archivedPeriods.length, fill: PERIOD_COLORS.ARCHIVED },
  ].filter((d) => d.value > 0);

  // Alert severity distribution
  const alertsBySeverity = alerts.reduce(
    (acc: Record<string, number>, a: any) => {
      acc[a.severity] = (acc[a.severity] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );
  const alertSeverityData = Object.entries(alertsBySeverity).map(([key, value]) => ({
    name: formatLabel(key),
    value,
    fill: SEVERITY_COLORS[key] || COLORS.slate,
  }));

  // Tax account balances bar chart
  const balanceChartData = balances.map((b: any) => ({
    name: formatLabel(b.accountCode),
    balance: b.balanceCents,
  }));

  // Obligation amounts by status
  const obligationAmountsByStatus = obligations.reduce(
    (acc: Record<string, number>, o: any) => {
      acc[o.status] = (acc[o.status] || 0) + (o.amountCents || 0);
      return acc;
    },
    {} as Record<string, number>,
  );
  const obligationStatusData = Object.entries(obligationAmountsByStatus)
    .filter(([, value]) => value > 0)
    .map(([key, value]) => ({
      name: formatLabel(key),
      value,
      fill: OBLIGATION_COLORS[key] || COLORS.slate,
    }));

  // BAS historical trend
  const basChartData = basReturns
    .slice()
    .sort((a: any, b: any) => new Date(a.periodStart).getTime() - new Date(b.periodStart).getTime())
    .slice(-8)
    .map((bas: any) => ({
      period: formatDate(bas.periodStart),
      PAYGW: bas.w4TotalPAYGWCents || 0,
      GST: bas.gstPayableCents || 0,
      Total: bas.totalPayableCents || 0,
    }));

  // Upcoming obligations (sorted by due date)
  const upcomingObligations = obligations
    .filter((o: any) => o.status === 'PENDING' || o.status === 'OVERDUE')
    .sort((a: any, b: any) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
    .slice(0, 6);

  // Count overdue obligations
  const overdueCount = obligations.filter((o: any) => o.status === 'OVERDUE').length;

  // Loading states — used to prevent "0" flash and premature "All clear"
  const coreDataLoading = periodsLoading || balancesLoading || alertsLoading || obligationsLoading;

  // AI Insights
  const unacknowledgedAnomalies = anomalyData?.anomalies || [];
  const forecast = forecastData?.forecast || null;

  return (
    <div className="space-y-6" aria-label="Dashboard">
      {/* Pull-to-refresh indicator (mobile only) */}
      {(pullDistance > 0 || isRefreshing) && (
        <div
          className="flex justify-center py-2 lg:hidden transition-opacity"
          style={{ opacity: isRefreshing ? 1 : Math.min(pullDistance / 60, 1) }}
          aria-live="polite"
        >
          <Loader2
            className={`h-5 w-5 text-muted-foreground ${isRefreshing ? 'animate-spin' : ''}`}
          />
        </div>
      )}
      {/* Onboarding Progress */}
      <OnboardingProgressCard progress={onboarding} />

      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Central compliance hub — your tax obligations at a glance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpPanel pageId="dashboard" />
          {import.meta.env.VITE_DEMO_MODE === 'true' && (
            <Button variant="outline" size="sm" onClick={() => tour.start()}>
              Start Tour
            </Button>
          )}
        </div>
      </div>

      {import.meta.env.VITE_AEGIS_REHEARSAL === 'true' && <ReserveRehearsal client={client} />}
      <ReEngagementBanner client={client} />
      <DemoGuide />

      {/* Error Banner */}
      {(periodsError || balancesError || alertsError) && (
        <div className="flex items-center gap-3 p-4 rounded-lg border border-destructive/50 bg-destructive/5">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
          <div className="flex-1">
            <p className="text-destructive font-medium">Failed to load dashboard data</p>
            <p className="text-muted-foreground text-sm mt-0.5">
              Some dashboard sections may be incomplete. Please check your connection and try again.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (periodsError) refetchPeriods();
              if (balancesError) refetchBalances();
              if (alertsError) refetchAlerts();
            }}
          >
            Try Again
          </Button>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4" data-tour="dashboard-stats">
        <StatCard
          title="Open Periods"
          value={openPeriods.length}
          description="Periods awaiting lock"
          icon={Calendar}
          color={COLORS.blue}
          to="/periods?status=OPEN"
          loading={periodsLoading}
        />
        <StatCard
          title="Locked Periods"
          value={lockedPeriods.length}
          description="Finalized periods"
          icon={CheckCircle}
          color={COLORS.green}
          to="/periods?status=LOCKED"
          loading={periodsLoading}
        />
        <StatCard
          title="Tax Holdings"
          value={formatCurrency(totalTaxHeld)}
          description="Total in designated accounts"
          icon={DollarSign}
          color={COLORS.purple}
          to="/accounts"
          loading={balancesLoading}
        />
        <StatCard
          title="Alerts"
          value={unacknowledgedAlerts}
          description={
            overdueCount > 0 ? `${overdueCount} overdue obligations` : 'Unacknowledged alerts'
          }
          icon={AlertTriangle}
          color={unacknowledgedAlerts > 0 ? COLORS.red : COLORS.green}
          to="/alerts"
          loading={alertsLoading}
        />
      </div>

      {/* ============================================================== */}
      {/* WHAT NEEDS DOING — Central Compliance Timeline                 */}
      {/* ============================================================== */}
      <Card className="border-2 border-primary/20" data-tour="dashboard-actions">
        <CollapsibleHeader
          title="What Needs Doing"
          icon={Clock}
          expanded={sections.actions !== false}
          onToggle={() => toggleSection('actions')}
        />
        {sections.actions !== false && (
          <CardContent>
            {coreDataLoading ? (
              <div className="space-y-3" role="status" aria-busy="true">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg border">
                    <span className="animate-pulse bg-muted rounded-full h-3 w-3 inline-block" />
                    <div className="flex-1 space-y-2">
                      <span className="animate-pulse bg-muted rounded h-4 w-48 block" />
                      <span className="animate-pulse bg-muted rounded h-3 w-32 block" />
                    </div>
                  </div>
                ))}
              </div>
            ) : upcomingObligations.length === 0 &&
              openPeriods.length === 0 &&
              unacknowledgedAlerts === 0 ? (
              periods.length === 0 ? (
                <div className="flex items-center gap-2 text-primary">
                  <ArrowRight className="h-5 w-5" />
                  <p className="font-medium">
                    Get started —{' '}
                    <Link to="/workflow" className="underline hover:text-primary/80">
                      head to the BAS Workflow to begin
                    </Link>
                    .
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle className="h-5 w-5" />
                  <p className="font-medium">All clear! No pending actions.</p>
                </div>
              )
            ) : (
              <div className="space-y-3">
                {/* Overdue items first */}
                {obligations
                  .filter((o: any) => o.status === 'OVERDUE')
                  .map((o: any) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-3 w-3 rounded-full bg-red-500 animate-pulse" />
                        <div>
                          <p className="font-medium text-red-700 dark:text-red-400">
                            OVERDUE: {formatLabel(o.obligationType)}
                          </p>
                          <p className="text-sm text-red-700 dark:text-red-400">
                            Due {formatDate(o.dueDate)} — {formatCurrency(o.amountCents)}
                          </p>
                        </div>
                      </div>
                      <Link to="/obligations">
                        <Button size="sm" variant="outline" className="text-red-600 border-red-300">
                          Action <ArrowRight className="ml-1 h-3 w-3" />
                        </Button>
                      </Link>
                    </div>
                  ))}

                {/* Unacknowledged alerts */}
                {unacknowledgedAlerts > 0 && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
                    <div className="flex items-center gap-3">
                      <div className="h-3 w-3 rounded-full bg-amber-500" />
                      <div>
                        <p className="font-medium text-amber-700 dark:text-amber-400">
                          {unacknowledgedAlerts} Unacknowledged Alert
                          {unacknowledgedAlerts > 1 ? 's' : ''}
                        </p>
                        <p className="text-sm text-amber-700 dark:text-amber-400">
                          Review and acknowledge compliance alerts
                        </p>
                      </div>
                    </div>
                    <Link to="/alerts">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-amber-600 border-amber-300"
                      >
                        Review <ArrowRight className="ml-1 h-3 w-3" />
                      </Button>
                    </Link>
                  </div>
                )}

                {/* Open periods needing lock */}
                {openPeriods.map((p: any) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-3 w-3 rounded-full bg-blue-500" />
                      <div>
                        <p className="font-medium text-blue-700 dark:text-blue-400">
                          Period needs finalizing: {p.periodType}
                        </p>
                        <p className="text-sm text-blue-700 dark:text-blue-400">
                          {formatDate(p.startDate)} — {formatDate(p.endDate)}
                        </p>
                      </div>
                    </div>
                    <Link to={`/periods/${p.id}`}>
                      <Button size="sm" variant="outline" className="text-blue-600 border-blue-300">
                        View <ArrowRight className="ml-1 h-3 w-3" />
                      </Button>
                    </Link>
                  </div>
                ))}

                {/* Upcoming pending obligations */}
                {upcomingObligations
                  .filter((o: any) => o.status === 'PENDING')
                  .map((o: any) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-3 w-3 rounded-full bg-blue-400" />
                        <div>
                          <p className="font-medium">{formatLabel(o.obligationType)}</p>
                          <p className="text-sm text-muted-foreground">
                            Due {formatDate(o.dueDate)} — {formatCurrency(o.amountCents)}
                          </p>
                        </div>
                      </div>
                      <Link to="/obligations">
                        <Button size="sm" variant="ghost">
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        )}
      </Card>

      {/* Next Actions (UX-C6) */}
      <NextActionsWidget />

      {/* ============================================================== */}
      {/* AI INSIGHTS — hidden when AI is disabled for the trial          */}
      {/* ============================================================== */}
      {AI_ENABLED && (
        <Card className="border-indigo-200 dark:border-indigo-800">
          <CollapsibleHeader
            title="AI Insights"
            icon={Sparkles}
            expanded={sections.ai !== false}
            onToggle={() => toggleSection('ai')}
          />
          {sections.ai !== false && (
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                {/* Anomalies summary */}
                <div className="rounded-lg border p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Anomalies Detected</span>
                    {unacknowledgedAnomalies.length > 0 ? (
                      <span className="inline-flex items-center rounded-full bg-orange-100 text-orange-800 px-2.5 py-0.5 text-xs font-semibold">
                        {unacknowledgedAnomalies.length} unacknowledged
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-green-100 text-green-800 px-2.5 py-0.5 text-xs font-semibold">
                        All clear
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {unacknowledgedAnomalies.length > 0
                      ? `Z-score analysis found ${unacknowledgedAnomalies.length} unusual pattern${unacknowledgedAnomalies.length > 1 ? 's' : ''} in your tax data.`
                      : 'No unusual patterns detected in recent periods.'}
                  </p>
                </div>

                {/* Forecast summary */}
                <div className="rounded-lg border p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Next Period Forecast</span>
                    {forecast && (
                      <span className="inline-flex items-center rounded-full bg-indigo-100 text-indigo-800 px-2.5 py-0.5 text-xs font-semibold">
                        {forecast.confidence.toLowerCase()} confidence
                      </span>
                    )}
                  </div>
                  {forecast ? (
                    <>
                      <p className="text-xl font-bold" style={{ color: COLORS.indigo }}>
                        {formatCurrency(forecast.nextPeriod.totalCents)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        PAYGW {forecast.trends.paygw.toLowerCase()} / GST{' '}
                        {forecast.trends.gst.toLowerCase()}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Insufficient historical data for forecasting.
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-4">
                <Link to="/ai">
                  <Button variant="outline" size="sm" className="text-indigo-600 border-indigo-300">
                    View AI Insights <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          )}
        </Card>
      )}

      {/* ============================================================== */}
      {/* AUTOMATED INGESTION STATUS                                     */}
      {/* ============================================================== */}
      {ingestStatus && (
        <Card className="border-cyan-200 dark:border-cyan-800">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-5 w-5 text-cyan-500" />
                <CardTitle className="text-lg">Automated Ingestion</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                {ingestStatus.autoIngestEnabled ? (
                  <span className="inline-flex items-center rounded-full bg-green-100 text-green-800 px-2.5 py-0.5 text-xs font-semibold">
                    Enabled
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-slate-100 text-slate-600 px-2.5 py-0.5 text-xs font-semibold">
                    Disabled
                  </span>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => triggerIngest.mutate()}
                  disabled={triggerIngest.isPending}
                >
                  <RefreshCw
                    className={`h-3 w-3 mr-1 ${triggerIngest.isPending ? 'animate-spin' : ''}`}
                  />
                  {triggerIngest.isPending ? 'Running...' : 'Run Now'}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-lg border p-3 space-y-1">
                <span className="text-xs text-muted-foreground">Frequency</span>
                <p className="font-medium">{formatLabel(ingestStatus.sweepFrequency)}</p>
              </div>
              <div className="rounded-lg border p-3 space-y-1">
                <span className="text-xs text-muted-foreground">Last Ingest</span>
                <p className="font-medium">
                  {ingestStatus.lastIngestAt ? formatDate(ingestStatus.lastIngestAt) : 'Never'}
                </p>
              </div>
              <div className="rounded-lg border p-3 space-y-1">
                <span className="text-xs text-muted-foreground">Next Scheduled</span>
                <p className="font-medium">
                  {ingestStatus.nextRunAt
                    ? typeof ingestStatus.nextRunAt === 'string' &&
                      ingestStatus.nextRunAt.startsWith('Pending')
                      ? ingestStatus.nextRunAt
                      : formatDate(ingestStatus.nextRunAt)
                    : 'N/A'}
                </p>
              </div>
            </div>
            {ingestStatus.enabledTaxTypes.length > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Tax types:</span>
                {ingestStatus.enabledTaxTypes.map((t: string) => (
                  <span
                    key={t}
                    className="inline-flex items-center rounded-full bg-cyan-100 text-cyan-800 px-2 py-0.5 text-xs font-medium"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-3">
              <Link to="/settings">
                <Button variant="ghost" size="sm" className="text-cyan-600">
                  Configure <ArrowRight className="ml-1 h-3 w-3" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ============================================================== */}
      {/* CHARTS ROW 1: Period Status + Alert Severity + Obligation Status */}
      {/* ============================================================== */}
      <Card>
        <CollapsibleHeader
          title="Compliance Charts"
          expanded={sections.charts1 !== false}
          onToggle={() => toggleSection('charts1')}
        />
      </Card>
      {sections.charts1 !== false && (
        <div className="grid gap-4 md:grid-cols-3" data-tour="dashboard-charts">
          {/* Period Status Pie */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Period Status</CardTitle>
            </CardHeader>
            <CardContent>
              {periodsLoading || periods.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  {periodsLoading ? 'Loading...' : 'No periods yet'}
                </p>
              ) : (
                <AccessibleChart
                  label="Period Status Distribution"
                  tableData={periodStatusData.map((d) => ({ label: d.name, value: d.value }))}
                >
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={periodStatusData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={70}
                        paddingAngle={3}
                        dataKey="value"
                        label={({ name, percent }: any) => {
                          const p = ((percent ?? 0) * 100).toFixed(0);
                          const n = name.length > 10 ? name.slice(0, 9) + '\u2026' : name;
                          return `${n} ${p}%`;
                        }}
                        style={{ fontSize: 10 }}
                        cursor="pointer"
                        onClick={(_: any, index: number) => {
                          const entry = periodStatusData[index];
                          if (entry) navigate(`/periods?status=${entry.name.toUpperCase()}`);
                        }}
                      >
                        {periodStatusData.map((entry, index) => (
                          <Cell key={index} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </AccessibleChart>
              )}
            </CardContent>
          </Card>

          {/* Alert Severity Distribution */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Alert Severity</CardTitle>
            </CardHeader>
            <CardContent>
              {alertSeverityData.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <CheckCircle className="h-8 w-8 text-green-500 mb-2" />
                  <p className="text-sm text-muted-foreground">No active alerts</p>
                </div>
              ) : (
                <AccessibleChart
                  label="Alert Severity Distribution"
                  tableData={alertSeverityData.map((d) => ({ label: d.name, value: d.value }))}
                >
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={alertSeverityData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar
                        dataKey="value"
                        name="Alerts"
                        radius={[0, 4, 4, 0]}
                        cursor="pointer"
                        onClick={() => navigate('/alerts')}
                      >
                        {alertSeverityData.map((entry, index) => (
                          <Cell key={index} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </AccessibleChart>
              )}
            </CardContent>
          </Card>

          {/* Obligation Status Pie */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Obligation Status</CardTitle>
            </CardHeader>
            <CardContent>
              {obligationStatusData.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No obligations</p>
              ) : (
                <AccessibleChart
                  label="Obligation Status Distribution"
                  tableData={obligationStatusData.map((d) => ({
                    label: d.name,
                    value: formatCurrency(d.value),
                  }))}
                >
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={obligationStatusData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={70}
                        paddingAngle={3}
                        dataKey="value"
                        label={({ name, percent }: any) => {
                          const p = ((percent ?? 0) * 100).toFixed(0);
                          const n = name.length > 10 ? name.slice(0, 9) + '\u2026' : name;
                          return `${n} ${p}%`;
                        }}
                        style={{ fontSize: 10 }}
                        cursor="pointer"
                        onClick={() => navigate('/obligations')}
                      >
                        {obligationStatusData.map((entry, index) => (
                          <Cell key={index} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={<ChartTooltip />}
                        formatter={(value: any, name: any) => [formatCurrency(value), name]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </AccessibleChart>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ============================================================== */}
      {/* CHARTS ROW 2: Tax Holdings Bar + BAS Trend Area                */}
      {/* ============================================================== */}
      {sections.charts1 !== false && (
        <div className="grid gap-4 md:grid-cols-2">
          {/* Tax Account Balances Bar Chart */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-sm font-medium">Tax Account Balances</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {balancesLoading || balanceChartData.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  {balancesLoading ? 'Loading...' : 'No tax accounts'}
                </p>
              ) : (
                <AccessibleChart
                  label="Tax Account Balances"
                  tableData={balanceChartData.map((d) => ({
                    label: d.name,
                    value: formatCurrency(d.balance),
                  }))}
                >
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                      data={balanceChartData}
                      margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis
                        dataKey="name"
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
                      <Tooltip formatter={(value: any) => [formatCurrency(value), 'Balance']} />
                      <Bar
                        dataKey="balance"
                        name="Balance"
                        fill={COLORS.purple}
                        radius={[4, 4, 0, 0]}
                        cursor="pointer"
                        onClick={() => navigate('/accounts')}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </AccessibleChart>
              )}
            </CardContent>
          </Card>

          {/* BAS Historical Trend */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-sm font-medium">BAS Payment Trend</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {basChartData.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No BAS history yet</p>
              ) : (
                <AccessibleChart
                  label="BAS Payment Trend"
                  tableData={basChartData.map((d) => ({
                    label: d.period,
                    value: `PAYGW: ${formatCurrency(d.PAYGW)}, GST: ${formatCurrency(d.GST)}`,
                  }))}
                >
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart
                      data={basChartData}
                      margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
                    >
                      <defs>
                        <linearGradient id="gradPAYGW" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={COLORS.blue} stopOpacity={0.3} />
                          <stop offset="95%" stopColor={COLORS.blue} stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gradGST" x1="0" y1="0" x2="0" y2="1">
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
                      <Tooltip
                        formatter={(value: any, name: any) => [formatCurrency(value), name]}
                      />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="PAYGW"
                        stroke={COLORS.blue}
                        fill="url(#gradPAYGW)"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="GST"
                        stroke={COLORS.green}
                        fill="url(#gradGST)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </AccessibleChart>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ============================================================== */}
      {/* BOTTOM: Recent Periods + Quick Actions                         */}
      {/* ============================================================== */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Periods</CardTitle>
          </CardHeader>
          <CardContent>
            {periodsLoading ? (
              <p className="text-sm text-muted-foreground" role="status" aria-busy="true">
                Loading...
              </p>
            ) : periods.length === 0 ? (
              <p className="text-sm text-muted-foreground">No periods found.</p>
            ) : (
              <div className="space-y-4">
                {periods.slice(0, 5).map((period: any) => (
                  <Link
                    key={period.id}
                    to={`/periods/${period.id}`}
                    className="flex items-center justify-between border-b pb-2 last:border-0 rounded-md px-2 -mx-2 py-1 hover:bg-muted/50 transition-colors cursor-pointer no-underline"
                  >
                    <div>
                      <p className="font-medium">{period.periodType} Period</p>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(period.startDate)} - {formatDate(period.endDate)}
                      </p>
                    </div>
                    <span role="status">
                      <PeriodStatusBadge status={period.status} />
                    </span>
                  </Link>
                ))}
              </div>
            )}
            <div className="mt-4">
              <Link to="/periods">
                <Button variant="outline" size="sm">
                  View All Periods
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* What's Due Next */}
        <Card data-tour="dashboard-quick-actions" className="border-2 border-primary/20">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">What's Due Next</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Next BAS / Obligation */}
            {coreDataLoading ? (
              <div className="space-y-2">
                <span className="animate-pulse bg-muted rounded h-4 w-48 block" />
                <span className="animate-pulse bg-muted rounded h-3 w-32 block" />
              </div>
            ) : upcomingObligations.length > 0 ? (
              <div className="space-y-3">
                {upcomingObligations.slice(0, 2).map((o: any) => (
                  <div key={o.id} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{formatLabel(o.obligationType)}</p>
                      <p
                        className={`text-xs ${o.status === 'OVERDUE' ? 'text-red-500 font-medium' : 'text-muted-foreground'}`}
                      >
                        {o.status === 'OVERDUE' ? 'OVERDUE — ' : ''}Due {formatDate(o.dueDate)}
                      </p>
                    </div>
                    <span className="text-sm font-semibold">{formatCurrency(o.amountCents)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-green-600">
                <CheckCircle className="h-4 w-4" />
                <p className="text-sm font-medium">No upcoming deadlines</p>
              </div>
            )}

            {/* Workflow CTA */}
            <div className="pt-2 border-t">
              <Link to="/workflow">
                <Button className="w-full" size="sm">
                  Continue BAS Workflow
                  <ArrowRight className="ml-1.5 h-3 w-3" />
                </Button>
              </Link>
            </div>

            {/* Quick links */}
            <nav aria-label="Quick actions" className="grid grid-cols-2 gap-2">
              <Link to="/periods">
                <Button variant="outline" className="w-full" size="sm">
                  Periods
                </Button>
              </Link>
              <Link to="/bas">
                <Button variant="outline" className="w-full" size="sm">
                  BAS
                </Button>
              </Link>
              <Link to="/evidence">
                <Button variant="outline" className="w-full" size="sm">
                  Evidence
                </Button>
              </Link>
              <Link to="/ai">
                <Button variant="outline" className="w-full" size="sm">
                  AI Insights
                </Button>
              </Link>
            </nav>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
