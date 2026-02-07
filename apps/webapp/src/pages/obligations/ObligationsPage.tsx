/**
 * Obligations Page
 *
 * Displays tax obligations with satisfy/waive workflow actions.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Pagination, paginateArray } from '@/components/ui/Pagination';
import { HelpPanel, useToast } from '@/components/shared';
import { useObligations, useSatisfyObligation, useWaiveObligation } from '@/api/hooks';
import { createDemoClient, type ObligationItem } from '@/api/client';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { formatCurrency, formatDate, exportCsv } from '@/lib/utils';

const client = createDemoClient();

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
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [waiveTarget, setWaiveTarget] = useState<string | null>(null);
  const [waiveReason, setWaiveReason] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const isReadOnly = useIsReadOnly();
  const { addToast } = useToast();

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
    if (!waiveTarget || !waiveReason.trim()) return;
    try {
      await waiveMutation.mutateAsync({
        id: waiveTarget,
        reason: waiveReason,
      });
      addToast({ type: 'success', title: 'Obligation waived' });
      setWaiveTarget(null);
      setWaiveReason('');
    } catch {
      addToast({ type: 'error', title: 'Failed to waive obligation' });
    }
  };

  const canAct = (obl: ObligationItem) =>
    !isReadOnly && (obl.status === 'PENDING' || obl.status === 'OVERDUE');

  return (
    <div className="space-y-6">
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
                {s}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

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
                      <tr key={obl.id} className="border-b last:border-0">
                        <td className="py-3 px-2">{obl.obligationType.replace(/_/g, ' ')}</td>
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
                                  onClick={() => handleSatisfy(obl.id)}
                                  disabled={satisfyMutation.isPending}
                                >
                                  Satisfy
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setWaiveTarget(obl.id)}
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
                  className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                  rows={3}
                  value={waiveReason}
                  onChange={(e) => setWaiveReason(e.target.value)}
                  placeholder="Provide a reason for waiving this obligation..."
                  aria-label="Reason for waiver"
                  aria-required="true"
                />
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
    </div>
  );
}
