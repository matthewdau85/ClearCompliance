// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Audit Log Page
 *
 * View audit trail with hash chain verification.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useMemo } from 'react';
import { Download } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useAuditLogs, useAuditChainVerification, useApiClient } from '@/api/hooks';
import { useToast, HelpPanel, DetailPanel, DetailRow } from '@/components/shared';
import { formatDate } from '@/lib/utils';
import type { AuditLogItem } from '@/api/client';

const ENTITY_TYPES = [
  'Period',
  'LedgerEntry',
  'Account',
  'Obligation',
  'Alert',
  'Incident',
  'BasReturn',
];

const ACTION_TYPES = ['CREATE', 'UPDATE', 'DELETE', 'LOCK', 'REOPEN'];

const actionColors: Record<string, 'default' | 'success' | 'warning' | 'destructive'> = {
  CREATE: 'success',
  UPDATE: 'warning',
  DELETE: 'destructive',
  LOCK: 'default',
  REOPEN: 'warning',
};

export function AuditPage() {
  const client = useApiClient();
  const { success: showSuccess, error: showError } = useToast();
  const [entityType, setEntityType] = useState('');
  const [entityId, setEntityId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(0);
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);
  const pageSize = 50;

  const { data, isLoading, error } = useAuditLogs(client, {
    entityType: entityType || undefined,
    entityId: entityId || undefined,
    limit: pageSize,
    offset: page * pageSize,
  });
  const chainVerification = useAuditChainVerification(client);

  const rawLogs = data?.auditLogs || [];

  // Client-side filtering for date range and action type
  const logs = useMemo(() => {
    let filtered = rawLogs;

    if (fromDate) {
      const from = new Date(fromDate);
      filtered = filtered.filter((log) => new Date(log.createdAt) >= from);
    }

    if (toDate) {
      const to = new Date(toDate + 'T23:59:59');
      filtered = filtered.filter((log) => new Date(log.createdAt) <= to);
    }

    if (actionFilter) {
      filtered = filtered.filter((log) => log.action === actionFilter);
    }

    return filtered;
  }, [rawLogs, fromDate, toDate, actionFilter]);

  const handleVerifyChain = async () => {
    const result = await chainVerification.refetch();
    if (result.data?.valid) {
      showSuccess('Chain Valid', `All ${result.data.totalEvents} audit log entries verified.`);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Audit Log</h1>
          <p className="text-muted-foreground">
            A permanent, tamper-evident record of all activity in your account.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpPanel pageId="audit" />
          <Button
            variant="outline"
            onClick={async () => {
              try {
                await client.downloadAuditLogCsv({
                  entityType: entityType || undefined,
                  entityId: entityId || undefined,
                });
              } catch (err) {
                showError(
                  'Export Failed',
                  err instanceof Error ? err.message : 'Failed to download CSV',
                );
              }
            }}
          >
            <Download className="h-4 w-4 mr-2" aria-hidden="true" />
            Download CSV
          </Button>
          <Button
            onClick={handleVerifyChain}
            disabled={chainVerification.isFetching}
            loading={chainVerification.isFetching}
            variant="outline"
          >
            Check Integrity
          </Button>
        </div>
      </div>

      {/* Chain Verification Result */}
      {chainVerification.data && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3" role="status" aria-live="polite">
              <Badge variant={chainVerification.data.valid ? 'success' : 'destructive'}>
                {chainVerification.data.valid ? 'RECORDS INTACT' : 'TAMPERING DETECTED'}
              </Badge>
              <span className="text-sm text-muted-foreground">
                {chainVerification.data.verifiedEvents} / {chainVerification.data.totalEvents}{' '}
                entries verified
              </span>
              {chainVerification.data.brokenAt && (
                <span className="text-sm text-destructive">
                  Broken at event: {chainVerification.data.brokenAt.eventId.slice(0, 16)}...
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="min-w-48">
              <label htmlFor="audit-entity-type" className="block text-sm font-medium mb-1">
                Record Type
              </label>
              <select
                id="audit-entity-type"
                value={entityType}
                onChange={(e) => {
                  setEntityType(e.target.value);
                  setPage(0);
                }}
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              >
                <option value="">All types</option>
                {ENTITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-48">
              <label htmlFor="audit-entity-id" className="block text-sm font-medium mb-1">
                Record ID
              </label>
              <input
                id="audit-entity-id"
                type="text"
                value={entityId}
                onChange={(e) => {
                  setEntityId(e.target.value);
                  setPage(0);
                }}
                placeholder="Filter by entity ID..."
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              />
            </div>
            <div className="min-w-48">
              <label htmlFor="audit-action" className="block text-sm font-medium mb-1">
                Action
              </label>
              <select
                id="audit-action"
                value={actionFilter}
                onChange={(e) => {
                  setActionFilter(e.target.value);
                  setPage(0);
                }}
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              >
                <option value="">All actions</option>
                {ACTION_TYPES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-40">
              <label htmlFor="audit-from-date" className="block text-sm font-medium mb-1">
                From
              </label>
              <input
                id="audit-from-date"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(0);
                }}
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              />
            </div>
            <div className="min-w-40">
              <label htmlFor="audit-to-date" className="block text-sm font-medium mb-1">
                To
              </label>
              <input
                id="audit-to-date"
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(0);
                }}
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Log Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Audit Events</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading audit logs...
            </p>
          ) : error ? (
            <p className="text-destructive">Error loading audit logs</p>
          ) : logs.length === 0 ? (
            <p className="text-muted-foreground">No audit log entries found.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full" aria-label="Audit events">
                  <caption className="sr-only">
                    Audit log events with timestamps, actions, and hash verification
                  </caption>
                  <thead>
                    <tr className="border-b">
                      <th className="py-3 text-left font-medium">Timestamp</th>
                      <th className="py-3 text-left font-medium">Action</th>
                      <th className="py-3 text-left font-medium">Entity</th>
                      <th className="py-3 text-left font-medium">Entity ID</th>
                      <th className="py-3 text-left font-medium">Changed By</th>
                      <th className="py-3 text-left font-medium">Hash</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <tr
                        key={log.id}
                        className="border-b cursor-pointer hover:bg-muted/50"
                        onClick={() => setSelectedLog(log)}
                      >
                        <td className="py-3 text-sm">{formatDate(log.createdAt)}</td>
                        <td className="py-3">
                          <Badge variant={actionColors[log.action] || 'default'}>
                            {log.action}
                          </Badge>
                        </td>
                        <td className="py-3 text-sm">{log.entityType}</td>
                        <td className="py-3 text-xs font-mono">{log.entityId.slice(0, 16)}...</td>
                        <td className="py-3 text-sm">{log.actorUserId || '—'}</td>
                        <td className="py-3 text-xs font-mono text-muted-foreground">
                          {log.currentHash.slice(0, 12)}...
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex justify-between items-center mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  aria-label="Previous page"
                >
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground" aria-live="polite">
                  Page {page + 1}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={logs.length < pageSize}
                  aria-label="Next page"
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Detail Panel */}
      <DetailPanel
        open={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        title="Audit Log Detail"
      >
        {selectedLog && (
          <dl>
            <DetailRow label="Timestamp" value={formatDate(selectedLog.createdAt)} />
            <DetailRow label="Changed By" value={selectedLog.actorUserId || 'System'} />
            <DetailRow
              label="Action"
              value={
                <Badge variant={actionColors[selectedLog.action] || 'default'}>
                  {selectedLog.action}
                </Badge>
              }
            />
            <DetailRow label="Entity Type" value={selectedLog.entityType} />
            <DetailRow label="Entity ID" value={selectedLog.entityId} mono />
            <DetailRow
              label="Details"
              value={
                selectedLog.changes ? (
                  <pre className="text-xs font-mono whitespace-pre-wrap text-left max-h-48 overflow-y-auto bg-muted/50 rounded p-2">
                    {JSON.stringify(JSON.parse(selectedLog.changes), null, 2)}
                  </pre>
                ) : (
                  <span className="text-muted-foreground">No details</span>
                )
              }
            />
            <DetailRow label="Current Hash" value={selectedLog.currentHash} mono />
            {selectedLog.previousHash && (
              <DetailRow label="Previous Hash" value={selectedLog.previousHash} mono />
            )}
            {selectedLog.requestId && (
              <DetailRow label="Request ID" value={selectedLog.requestId} mono />
            )}
          </dl>
        )}
      </DetailPanel>
    </div>
  );
}
