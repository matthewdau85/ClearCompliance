/**
 * Obligations Page
 *
 * Displays tax obligations with satisfy/waive workflow actions.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useMemo } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Pagination, paginateArray } from '@/components/ui/Pagination';
import {
  HelpPanel,
  useToast,
  ATOBanner,
  LegalDisclaimer,
  ATO_PAGE_CONTEXT,
  DetailPanel,
  DetailRow,
} from '@/components/shared';
import {
  useObligations,
  useSatisfyObligation,
  useWaiveObligation,
  useApiClient,
} from '@/api/hooks';
import type { ObligationItem } from '@/api/client';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { useTaxSpec } from '@/contexts/TaxSpecContext';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatDate,
  exportCsv,
  formatLabel,
} from '@/lib/utils';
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
} from 'recharts';

const COLORS = {
  blue: '#3b82f6',
  green: '#22c55e',
  amber: '#f59e0b',
  red: '#ef4444',
  purple: '#a855f7',
  cyan: '#06b6d4',
  indigo: '#6366f1',
  rose: '#f43f5e',
  slate: '#64748b',
};

const OBLIGATION_COLORS: Record<string, string> = {
  PENDING: COLORS.blue,
  OVERDUE: COLORS.red,
  SATISFIED: COLORS.green,
  WAIVED: COLORS.slate,
};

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

const STATUS_OPTIONS = ['ALL', 'PENDING', 'OVERDUE', 'SATISFIED', 'WAIVED'] as const;

function statusVariant(status: string): 'destructive' | 'warning' | 'success' | 'secondary' {
  switch (status) {
    case 'OVERDUE':
      return 'destructive';
    case 'PENDING':
      return 'warning';
    case 'SATISFIED':
      return 'success';
    default:
      return 'secondary';
  }
}

export function ObligationsPage() {
  const client = useApiClient();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedObligation, setSelectedObligation] = useState<ObligationItem | null>(null);
  const [waiveTarget, setWaiveTarget] = useState<string | null>(null);
  const [waiveReason, setWaiveReason] = useState('');
  const [waiveError, setWaiveError] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const isReadOnly = useIsReadOnly();
  const { addToast } = useToast();
  const { penaltyConfig } = useTaxSpec();

  const queryParams = {
    ...(statusFilter !== 'ALL' && { status: statusFilter }),
  };

  const { data, isLoading } = useObligations(client, queryParams);
  const satisfyMutation = useSatisfyObligation(client);
  const waiveMutation = useWaiveObligation(client);

  const obligations = data?.obligations || [];

  const handleSatisfy = async (id: string) => {
    try {
      await satisfyMutation.mutateAsync({ id });
      addToast({ type: 'success', title: 'Obligation marked as satisfied' });
    } catch {
      addToast({ type: 'error', title: 'Failed to satisfy obligation' });
    }
  };

  const handleWaive = async () => {
    if (!waiveTarget) return;
    if (!waiveReason.trim()) {
      setWaiveError(
        'Please provide a reason for waiving this obligation. This is required for audit purposes.',
      );
      return;
    }
    setWaiveError('');
    try {
      await waiveMutation.mutateAsync({
        id: waiveTarget,
        reason: waiveReason,
      });
      addToast({ type: 'success', title: 'Obligation waived' });
      setWaiveTarget(null);
      setWaiveReason('');
      setWaiveError('');
    } catch {
      addToast({ type: 'error', title: 'Failed to waive obligation' });
    }
  };

  const canAct = (obl: ObligationItem) =>
    !isReadOnly && (obl.status === 'PENDING' || obl.status === 'OVERDUE');

  const obligationStatusData = useMemo(() => {
    const amounts: Record<string, number> = {};
    obligations.forEach((o: any) => {
      amounts[o.status] = (amounts[o.status] || 0) + (o.amountCents || 0);
    });
    return Object.entries(amounts)
      .filter(([, value]) => value > 0)
      .map(([key, value]) => ({
        name: formatLabel(key),
        value,
        fill: OBLIGATION_COLORS[key] || COLORS.slate,
      }));
  }, [obligations]);

  const obligationAmountData = useMemo(() => {
    const amounts: Record<string, number> = {};
    obligations.forEach((o: any) => {
      amounts[o.status] = (amounts[o.status] || 0) + (o.amountCents || 0);
    });
    return Object.entries(amounts).map(([key, value]) => ({
      name: formatLabel(key),
      amount: value,
      fill: OBLIGATION_COLORS[key] || COLORS.slate,
    }));
  }, [obligations]);

  return (
    <div className="space-y-6" data-tour="obligations-content">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tax Obligations</h1>
          <p className="text-muted-foreground">Track and manage PAYGW, GST, and BAS obligations</p>
        </div>
        <div className="flex items-center gap-2">
          {obligations.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                exportCsv(
                  'obligations',
                  ['Type', 'Period', 'Amount', 'Due Date', 'Status', 'Notes'],
                  obligations.map((o) => [
                    o.obligationType,
                    o.period ? `${o.period.periodType} ${formatDate(o.period.startDate)}` : '',
                    (o.amountCents / 100).toFixed(2),
                    formatDate(o.dueDate),
                    o.status,
                    o.notes || '',
                  ]),
                )
              }
            >
              Export CSV
            </Button>
          )}
          <HelpPanel pageId="obligations" />
        </div>
      </div>

      <ATOBanner
        variant="info"
        title={ATO_PAGE_CONTEXT.obligations.title}
        message={ATO_PAGE_CONTEXT.obligations.message}
        atoLink={ATO_PAGE_CONTEXT.obligations.atoLink}
      />

      {/* Compliance Warnings */}
      {(() => {
        const overdueObligations = obligations.filter((o: any) => o.status === 'OVERDUE');
        const now = new Date();
        const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
        const upcomingObligations = obligations.filter(
          (o: any) => o.status === 'PENDING' && o.dueDate && new Date(o.dueDate) <= in14Days,
        );
        const gicRate = penaltyConfig?.gicAnnualRate
          ? (penaltyConfig.gicAnnualRate * 100).toFixed(2)
          : '11.22';
        const gicLink =
          penaltyConfig?.atoLinks?.gicRates ||
          'https://www.ato.gov.au/rates/general-interest-charge-(gic)-rates/';
        const paymentPlanLink =
          penaltyConfig?.atoLinks?.paymentPlans || 'https://www.ato.gov.au/payments/payment-plans';

        return (
          <>
            {overdueObligations.length > 0 && (
              <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg dark:bg-red-950/20 dark:border-red-800">
                <ClipboardCheck
                  className="h-5 w-5 text-red-600 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-red-800 dark:text-red-300">
                    {overdueObligations.length} overdue obligation
                    {overdueObligations.length > 1 ? 's' : ''}
                  </p>
                  <p className="text-sm text-red-700 dark:text-red-400">
                    Late payment attracts the General Interest Charge (currently {gicRate}% p.a.,
                    compounding daily). Each day of delay increases the amount owed.{' '}
                    <a
                      href={gicLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-medium"
                    >
                      ATO: GIC Rates &rarr;
                    </a>
                  </p>
                </div>
              </div>
            )}
            {upcomingObligations.length > 0 && overdueObligations.length === 0 && (
              <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg dark:bg-amber-950/20 dark:border-amber-800">
                <ClipboardCheck
                  className="h-5 w-5 text-amber-600 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-amber-800 dark:text-amber-300">
                    {upcomingObligations.length} obligation
                    {upcomingObligations.length > 1 ? 's' : ''} due within 14 days
                  </p>
                  <p className="text-sm text-amber-700 dark:text-amber-400">
                    Paying on time avoids GIC charges and administrative penalties.{' '}
                    <a
                      href={paymentPlanLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-medium"
                    >
                      ATO: Payment Plans &rarr;
                    </a>
                  </p>
                </div>
              </div>
            )}
          </>
        );
      })()}

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Status:</span>
            {STATUS_OPTIONS.map((s) => (
              <Button
                key={s}
                variant={statusFilter === s ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setStatusFilter(s);
                  setPage(0);
                }}
              >
                {formatLabel(s)}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Obligation Charts */}
      {obligations.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {/* Status Donut */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Obligations by Status</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={obligationStatusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, value, percent }: any) =>
                      `${name} ${formatCurrencyCompact(value)} ${((percent ?? 0) * 100).toFixed(0)}%`
                    }
                  >
                    {obligationStatusData.map((entry, index) => (
                      <Cell key={index} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Amounts by Status Bar */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Amounts by Status</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={obligationAmountData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis
                    tickFormatter={(v) => `$${(v / 100).toLocaleString()}`}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="amount" name="Amount" radius={[4, 4, 0, 0]}>
                    {obligationAmountData.map((entry, index) => (
                      <Cell key={index} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      ) : !isLoading ? (
        <Card>
          <CardContent className="py-6">
            <p className="text-sm text-muted-foreground text-center">No obligation data to chart</p>
          </CardContent>
        </Card>
      ) : null}

      {/* Obligations Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            Obligations
            {obligations.length > 0 && <Badge variant="secondary">{obligations.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-4" role="status" aria-busy="true">
              Loading obligations...
            </p>
          ) : obligations.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No obligations found</div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm" aria-label="Tax obligations">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-2 font-medium">Type</th>
                      <th className="text-left py-3 px-2 font-medium">Period</th>
                      <th className="text-right py-3 px-2 font-medium">Amount</th>
                      <th className="text-left py-3 px-2 font-medium">Due Date</th>
                      <th className="text-left py-3 px-2 font-medium">Status</th>
                      <th className="text-left py-3 px-2 font-medium">Notes</th>
                      {!isReadOnly && <th className="text-right py-3 px-2 font-medium">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {paginateArray(obligations, page, pageSize).map((obl) => (
                      <tr
                        key={obl.id}
                        className="border-b last:border-0 cursor-pointer hover:bg-muted/50"
                        onClick={() => setSelectedObligation(obl)}
                      >
                        <td className="py-3 px-2">{formatLabel(obl.obligationType)}</td>
                        <td className="py-3 px-2 text-muted-foreground">
                          {obl.period
                            ? `${obl.period.periodType} ${formatDate(obl.period.startDate)}`
                            : '—'}
                        </td>
                        <td className="py-3 px-2 text-right font-mono">
                          {formatCurrency(obl.amountCents)}
                        </td>
                        <td className="py-3 px-2">{formatDate(obl.dueDate)}</td>
                        <td className="py-3 px-2">
                          <Badge variant={statusVariant(obl.status)}>{obl.status}</Badge>
                        </td>
                        <td className="py-3 px-2 text-muted-foreground max-w-[200px] truncate">
                          {obl.notes || '—'}
                        </td>
                        {!isReadOnly && (
                          <td className="py-3 px-2 text-right">
                            {canAct(obl) && (
                              <div className="flex justify-end gap-2">
                                <Button
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSatisfy(obl.id);
                                  }}
                                  disabled={satisfyMutation.isPending}
                                >
                                  Satisfy
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setWaiveTarget(obl.id);
                                  }}
                                >
                                  Waive
                                </Button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={page}
                pageSize={pageSize}
                totalItems={obligations.length}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Waive Dialog */}
      {waiveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-label="Waive Obligation"
        >
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Waive Obligation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">
                  Reason for waiver <span className="text-destructive">*</span>
                </label>
                <textarea
                  className={`mt-1 w-full rounded-md border px-3 py-2 text-sm ${waiveError ? 'border-red-500' : ''}`}
                  rows={3}
                  value={waiveReason}
                  onChange={(e) => {
                    setWaiveReason(e.target.value);
                    if (waiveError) setWaiveError('');
                  }}
                  placeholder="Provide a reason for waiving this obligation..."
                  aria-label="Reason for waiver"
                  aria-required="true"
                  aria-invalid={!!waiveError}
                />
                {waiveError && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-1" role="alert">
                    {waiveError}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setWaiveTarget(null);
                    setWaiveReason('');
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleWaive}
                  disabled={!waiveReason.trim() || waiveMutation.isPending}
                >
                  Confirm Waiver
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Detail Panel */}
      <DetailPanel
        open={!!selectedObligation}
        onClose={() => setSelectedObligation(null)}
        title="Obligation Detail"
      >
        {selectedObligation && (
          <dl>
            <DetailRow label="Type" value={formatLabel(selectedObligation.obligationType)} />
            <DetailRow label="Amount" value={formatCurrency(selectedObligation.amountCents)} />
            <DetailRow label="Due Date" value={formatDate(selectedObligation.dueDate)} />
            <DetailRow
              label="Status"
              value={
                <Badge variant={statusVariant(selectedObligation.status)}>
                  {selectedObligation.status}
                </Badge>
              }
            />
            <DetailRow
              label="Period"
              value={
                selectedObligation.period
                  ? `${selectedObligation.period.periodType} ${formatDate(selectedObligation.period.startDate)}`
                  : 'N/A'
              }
            />
            {selectedObligation.satisfiedAt && (
              <DetailRow label="Satisfied At" value={formatDate(selectedObligation.satisfiedAt)} />
            )}
            {selectedObligation.notes && (
              <DetailRow label="Notes" value={selectedObligation.notes} />
            )}
            {selectedObligation.status === 'OVERDUE' &&
              selectedObligation.dueDate &&
              penaltyConfig && (
                <DetailRow
                  label="GIC Estimate"
                  value={(() => {
                    const daysOverdue = Math.max(
                      0,
                      Math.floor(
                        (Date.now() - new Date(selectedObligation.dueDate).getTime()) /
                          (1000 * 60 * 60 * 24),
                      ),
                    );
                    const dailyGic = selectedObligation.amountCents * penaltyConfig.gicDailyRate;
                    const totalGic = Math.round(dailyGic * daysOverdue);
                    return (
                      <div className="text-sm">
                        <p className="text-red-700 font-medium">
                          {formatCurrency(totalGic)} accrued
                        </p>
                        <p className="text-muted-foreground">
                          {daysOverdue} day{daysOverdue !== 1 ? 's' : ''} &times;{' '}
                          {(penaltyConfig.gicDailyRate * 100).toFixed(4)}% daily &times;{' '}
                          {formatCurrency(selectedObligation.amountCents)}
                        </p>
                        <p className="text-muted-foreground">
                          Continues at ~{formatCurrency(Math.round(dailyGic))}/day
                        </p>
                        <a
                          href={penaltyConfig.atoLinks.gicRates}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 underline text-xs"
                        >
                          ATO GIC Rate Schedule
                        </a>
                      </div>
                    );
                  })()}
                />
              )}
            <DetailRow label="Created" value={formatDate(selectedObligation.createdAt)} />
            <DetailRow label="Updated" value={formatDate(selectedObligation.updatedAt)} />
            <DetailRow label="Obligation ID" value={selectedObligation.id} mono />
          </dl>
        )}
      </DetailPanel>

      <LegalDisclaimer />
    </div>
  );
}
