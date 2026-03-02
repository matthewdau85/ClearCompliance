// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Regulator Portal Page
 *
 * Read-only view for regulatory oversight with real data.
 * Shows periods, audit trail, evidence packs, obligations, and alerts.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge, PeriodStatusBadge } from '@/components/ui/Badge';
import { HelpPanel, DetailPanel, DetailRow } from '@/components/shared';
import { usePeriods, useAlerts, useObligations, useAuditLogs, useApiClient } from '@/api/hooks';
import { formatDate, formatCurrency } from '@/lib/utils';
import type { Period, ObligationItem, AuditLogItem } from '@/api/client';

export function RegulatorPortalPage() {
  const client = useApiClient();
  const [selectedPeriod, setSelectedPeriod] = useState<Period | null>(null);
  const [selectedObligation, setSelectedObligation] = useState<ObligationItem | null>(null);
  const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLogItem | null>(null);

  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: alertsData, isLoading: alertsLoading } = useAlerts(client);
  const { data: obligationsData, isLoading: obligationsLoading } = useObligations(client);
  const { data: auditData, isLoading: auditLoading } = useAuditLogs(client, { limit: 10 });

  const periods = periodsData?.periods || [];
  const alerts = alertsData?.alerts || [];
  const obligations = obligationsData?.obligations || [];
  const auditLogs = auditData?.auditLogs || [];

  const openPeriods = periods.filter((p) => p.status === 'OPEN').length;
  const lockedPeriods = periods.filter((p) => p.status === 'LOCKED').length;
  const unacknowledgedAlerts = alerts.filter((a) => !a.acknowledged).length;
  const overdueObligations = obligations.filter((o) => o.status === 'OVERDUE').length;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Regulator Portal</h1>
          <p className="text-muted-foreground mt-1">
            Read-only regulatory oversight — all data is view-only
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpPanel pageId="regulator" />
          <span
            className="inline-flex items-center rounded-md bg-yellow-50 px-2 py-1 text-xs font-medium text-yellow-800 ring-1 ring-inset ring-yellow-600/20"
            role="status"
          >
            READ-ONLY ACCESS
          </span>
        </div>
      </div>

      {/* Compliance Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Compliance Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">Open Periods</p>
              <p className="text-2xl font-bold">{periodsLoading ? '...' : openPeriods}</p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">Evidence Packs</p>
              <p className="text-2xl font-bold">{periodsLoading ? '...' : lockedPeriods}</p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">Active Alerts</p>
              <p className="text-2xl font-bold">{alertsLoading ? '...' : unacknowledgedAlerts}</p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">Overdue Obligations</p>
              <p className="text-2xl font-bold">
                {obligationsLoading ? '...' : overdueObligations}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Periods */}
      <Card>
        <CardHeader>
          <CardTitle>Period Status</CardTitle>
        </CardHeader>
        <CardContent>
          {periodsLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading periods...
            </p>
          ) : periods.length === 0 ? (
            <p className="text-muted-foreground">No periods found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" aria-label="Period status">
                <caption className="sr-only">Period status overview with dates and version</caption>
                <thead>
                  <tr className="border-b">
                    <th className="py-3 text-left font-medium">Type</th>
                    <th className="py-3 text-left font-medium">Start</th>
                    <th className="py-3 text-left font-medium">End</th>
                    <th className="py-3 text-left font-medium">Status</th>
                    <th className="py-3 text-left font-medium">Version</th>
                  </tr>
                </thead>
                <tbody>
                  {periods.map((period) => (
                    <tr
                      key={period.id}
                      className="border-b cursor-pointer hover:bg-muted/50"
                      onClick={() => setSelectedPeriod(period)}
                    >
                      <td className="py-3">{period.periodType}</td>
                      <td className="py-3 text-sm">{formatDate(period.startDate)}</td>
                      <td className="py-3 text-sm">{formatDate(period.endDate)}</td>
                      <td className="py-3">
                        <PeriodStatusBadge status={period.status} />
                      </td>
                      <td className="py-3">v{period.version}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Obligations */}
      <Card>
        <CardHeader>
          <CardTitle>Obligations</CardTitle>
        </CardHeader>
        <CardContent>
          {obligationsLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading obligations...
            </p>
          ) : obligations.length === 0 ? (
            <p className="text-muted-foreground">No obligations found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" aria-label="Obligations">
                <caption className="sr-only">
                  Tax obligations with type, due date, amount, and status
                </caption>
                <thead>
                  <tr className="border-b">
                    <th className="py-3 text-left font-medium">Type</th>
                    <th className="py-3 text-left font-medium">Due Date</th>
                    <th className="py-3 text-right font-medium">Amount</th>
                    <th className="py-3 text-left font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {obligations.map((ob) => (
                    <tr
                      key={ob.id}
                      className="border-b cursor-pointer hover:bg-muted/50"
                      onClick={() => setSelectedObligation(ob)}
                    >
                      <td className="py-3 text-sm">{ob.obligationType}</td>
                      <td className="py-3 text-sm">{formatDate(ob.dueDate)}</td>
                      <td className="py-3 text-right text-sm">{formatCurrency(ob.amountCents)}</td>
                      <td className="py-3">
                        <Badge
                          variant={
                            ob.status === 'SATISFIED'
                              ? 'success'
                              : ob.status === 'OVERDUE'
                                ? 'destructive'
                                : 'default'
                          }
                        >
                          {ob.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Audit Events */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Audit Events</CardTitle>
        </CardHeader>
        <CardContent>
          {auditLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading audit events...
            </p>
          ) : auditLogs.length === 0 ? (
            <p className="text-muted-foreground">No audit events found.</p>
          ) : (
            <div className="space-y-2">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-lg border p-3 cursor-pointer hover:bg-muted/50"
                  onClick={() => setSelectedAuditLog(log)}
                >
                  <div className="flex items-center gap-3">
                    <Badge
                      variant={
                        log.action === 'CREATE'
                          ? 'success'
                          : log.action === 'DELETE'
                            ? 'destructive'
                            : 'default'
                      }
                    >
                      {log.action}
                    </Badge>
                    <span className="text-sm">{log.entityType}</span>
                    <span className="text-xs font-mono text-muted-foreground">
                      {log.entityId.slice(0, 16)}...
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">{formatDate(log.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Period Detail Panel */}
      <DetailPanel
        open={!!selectedPeriod}
        onClose={() => setSelectedPeriod(null)}
        title="Period Detail"
      >
        {selectedPeriod && (
          <dl>
            <DetailRow label="Period Type" value={selectedPeriod.periodType} />
            <DetailRow
              label="Status"
              value={<PeriodStatusBadge status={selectedPeriod.status} />}
            />
            <DetailRow label="Start Date" value={formatDate(selectedPeriod.startDate)} />
            <DetailRow label="End Date" value={formatDate(selectedPeriod.endDate)} />
            <DetailRow label="Version" value={`v${selectedPeriod.version}`} />
            {selectedPeriod.lockedAt && (
              <DetailRow label="Locked At" value={formatDate(selectedPeriod.lockedAt)} />
            )}
            {selectedPeriod.lockedByUserId && (
              <DetailRow label="Locked By" value={selectedPeriod.lockedByUserId} mono />
            )}
            <DetailRow label="Created" value={formatDate(selectedPeriod.createdAt)} />
            <DetailRow label="Updated" value={formatDate(selectedPeriod.updatedAt)} />
            <DetailRow label="Period ID" value={selectedPeriod.id} mono />
          </dl>
        )}
      </DetailPanel>

      {/* Obligation Detail Panel */}
      <DetailPanel
        open={!!selectedObligation}
        onClose={() => setSelectedObligation(null)}
        title="Obligation Detail"
      >
        {selectedObligation && (
          <dl>
            <DetailRow label="Type" value={selectedObligation.obligationType} />
            <DetailRow
              label="Status"
              value={
                <Badge
                  variant={
                    selectedObligation.status === 'SATISFIED'
                      ? 'success'
                      : selectedObligation.status === 'OVERDUE'
                        ? 'destructive'
                        : 'default'
                  }
                >
                  {selectedObligation.status}
                </Badge>
              }
            />
            <DetailRow label="Due Date" value={formatDate(selectedObligation.dueDate)} />
            <DetailRow label="Amount" value={formatCurrency(selectedObligation.amountCents)} />
            {selectedObligation.satisfiedAt && (
              <DetailRow label="Satisfied At" value={formatDate(selectedObligation.satisfiedAt)} />
            )}
            {selectedObligation.notes && (
              <DetailRow label="Notes" value={selectedObligation.notes} />
            )}
            {selectedObligation.period && (
              <DetailRow
                label="Period"
                value={`${selectedObligation.period.periodType} — ${formatDate(selectedObligation.period.startDate)} to ${formatDate(selectedObligation.period.endDate)}`}
              />
            )}
            <DetailRow label="Created" value={formatDate(selectedObligation.createdAt)} />
            <DetailRow label="Updated" value={formatDate(selectedObligation.updatedAt)} />
            <DetailRow label="Obligation ID" value={selectedObligation.id} mono />
          </dl>
        )}
      </DetailPanel>

      {/* Audit Log Detail Panel */}
      <DetailPanel
        open={!!selectedAuditLog}
        onClose={() => setSelectedAuditLog(null)}
        title="Audit Event Detail"
      >
        {selectedAuditLog && (
          <dl>
            <DetailRow
              label="Action"
              value={
                <Badge
                  variant={
                    selectedAuditLog.action === 'CREATE'
                      ? 'success'
                      : selectedAuditLog.action === 'DELETE'
                        ? 'destructive'
                        : 'default'
                  }
                >
                  {selectedAuditLog.action}
                </Badge>
              }
            />
            <DetailRow label="Entity Type" value={selectedAuditLog.entityType} />
            <DetailRow label="Entity ID" value={selectedAuditLog.entityId} mono />
            {selectedAuditLog.actorUserId && (
              <DetailRow label="Actor User ID" value={selectedAuditLog.actorUserId} mono />
            )}
            {selectedAuditLog.requestId && (
              <DetailRow label="Request ID" value={selectedAuditLog.requestId} mono />
            )}
            <DetailRow label="Current Hash" value={selectedAuditLog.currentHash} mono />
            {selectedAuditLog.previousHash && (
              <DetailRow label="Previous Hash" value={selectedAuditLog.previousHash} mono />
            )}
            {selectedAuditLog.changes && (
              <DetailRow label="Changes" value={selectedAuditLog.changes} />
            )}
            <DetailRow label="Created" value={formatDate(selectedAuditLog.createdAt)} />
            <DetailRow label="Audit Log ID" value={selectedAuditLog.id} mono />
          </dl>
        )}
      </DetailPanel>
    </div>
  );
}
