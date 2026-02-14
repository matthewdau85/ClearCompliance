/**
 * Incidents Page
 *
 * Displays security and compliance incidents with resolution workflow.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Pagination, paginateArray } from '@/components/ui/Pagination';
import { HelpPanel, useToast, DetailPanel, DetailRow } from '@/components/shared';
import { useIncidents, useResolveIncident, useApiClient } from '@/api/hooks';
import type { IncidentItem } from '@/api/client';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { formatDate } from '@/lib/utils';

const SEVERITY_OPTIONS = ['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const;

function severityVariant(severity: string): 'destructive' | 'warning' | 'default' | 'secondary' {
  switch (severity) {
    case 'CRITICAL':
    case 'HIGH':
      return 'destructive';
    case 'MEDIUM':
      return 'warning';
    default:
      return 'secondary';
  }
}

export function IncidentsPage() {
  const client = useApiClient();
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [showResolved, setShowResolved] = useState(false);
  const [resolveTarget, setResolveTarget] = useState<string | null>(null);
  const [resolution, setResolution] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [selectedIncident, setSelectedIncident] = useState<IncidentItem | null>(null);
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const isReadOnly = useIsReadOnly();
  const { addToast } = useToast();

  const queryParams = {
    ...(severityFilter !== 'ALL' && { severity: severityFilter }),
    resolved: showResolved ? undefined : false,
  };

  const { data, isLoading } = useIncidents(client, queryParams);
  const resolveMutation = useResolveIncident(client);

  const incidents = data?.incidents || [];

  const handleResolve = async () => {
    if (!resolveTarget || !resolution.trim()) return;
    try {
      await resolveMutation.mutateAsync({
        id: resolveTarget,
        data: {
          resolution,
          ...(rootCause.trim() && { rootCause }),
        },
      });
      addToast({ type: 'success', title: 'Incident resolved' });
      setResolveTarget(null);
      setResolution('');
      setRootCause('');
    } catch {
      addToast({ type: 'error', title: 'Failed to resolve incident' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Security Incidents</h1>
          <p className="text-muted-foreground">
            Track and resolve security and compliance incidents
          </p>
        </div>
        <HelpPanel pageId="incidents" />
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Severity:</span>
              {SEVERITY_OPTIONS.map((sev) => (
                <Button
                  key={sev}
                  variant={severityFilter === sev ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setSeverityFilter(sev);
                    setPage(0);
                  }}
                >
                  {sev}
                </Button>
              ))}
            </div>
            <Button
              variant={showResolved ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setShowResolved(!showResolved);
                setPage(0);
              }}
            >
              {showResolved ? 'Showing all' : 'Hide resolved'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Incident List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            Incidents
            {incidents.length > 0 && <Badge variant="secondary">{incidents.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-4" role="status" aria-busy="true">
              Loading incidents...
            </p>
          ) : incidents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No incidents found</div>
          ) : (
            <>
              <div className="space-y-4" role="list" aria-label="Security incidents">
                {paginateArray(incidents, page, pageSize).map((incident) => (
                  <div
                    key={incident.id}
                    className="cursor-pointer hover:bg-muted/50 rounded-lg transition-colors"
                    onClick={() => setSelectedIncident(incident)}
                  >
                    <IncidentCard
                      incident={incident}
                      isReadOnly={isReadOnly}
                      onResolve={() => setResolveTarget(incident.id)}
                    />
                  </div>
                ))}
              </div>
              <Pagination
                page={page}
                pageSize={pageSize}
                totalItems={incidents.length}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Resolve Dialog */}
      {resolveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-label="Resolve Incident"
        >
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Resolve Incident</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">
                  Resolution <span className="text-destructive">*</span>
                </label>
                <textarea
                  className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                  rows={3}
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  placeholder="Describe how this incident was resolved..."
                  aria-label="Resolution description"
                  aria-required="true"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Root Cause (optional)</label>
                <textarea
                  className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                  rows={2}
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  placeholder="Identified root cause..."
                  aria-label="Root cause"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setResolveTarget(null);
                    setResolution('');
                    setRootCause('');
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleResolve}
                  disabled={!resolution.trim() || resolveMutation.isPending}
                >
                  Confirm Resolution
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Detail Panel */}
      <DetailPanel
        open={!!selectedIncident}
        onClose={() => setSelectedIncident(null)}
        title={selectedIncident?.title || 'Incident Detail'}
      >
        {selectedIncident && (
          <dl>
            <DetailRow label="Title" value={selectedIncident.title} />
            <DetailRow
              label="Severity"
              value={
                <Badge variant={severityVariant(selectedIncident.severity)}>
                  {selectedIncident.severity}
                </Badge>
              }
            />
            <DetailRow label="Type" value={selectedIncident.incidentType.replace(/_/g, ' ')} />
            <DetailRow label="Description" value={selectedIncident.description} />
            <DetailRow
              label="Status"
              value={
                selectedIncident.resolvedAt ? (
                  <Badge variant="success">Resolved</Badge>
                ) : (
                  <Badge variant="warning">Open</Badge>
                )
              }
            />
            {selectedIncident.resolution && (
              <DetailRow label="Resolution" value={selectedIncident.resolution} />
            )}
            {selectedIncident.rootCause && (
              <DetailRow label="Root Cause" value={selectedIncident.rootCause} />
            )}
            <DetailRow label="Created" value={formatDate(selectedIncident.createdAt)} />
            {selectedIncident.resolvedAt && (
              <DetailRow label="Resolved" value={formatDate(selectedIncident.resolvedAt)} />
            )}
            <DetailRow label="Incident ID" value={selectedIncident.id} mono />
          </dl>
        )}
      </DetailPanel>
    </div>
  );
}

function IncidentCard({
  incident,
  isReadOnly,
  onResolve,
}: {
  incident: IncidentItem;
  isReadOnly: boolean;
  onResolve: () => void;
}) {
  const isResolved = !!incident.resolvedAt;

  return (
    <div className="rounded-lg border p-4 space-y-2" role="listitem">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <Badge variant={severityVariant(incident.severity)}>{incident.severity}</Badge>
          <span className="text-xs text-muted-foreground">
            {incident.incidentType.replace(/_/g, ' ')}
          </span>
        </div>
        <span className="text-xs text-muted-foreground">{formatDate(incident.createdAt)}</span>
      </div>
      <h3 className="font-medium">{incident.title}</h3>
      <p className="text-sm text-muted-foreground">{incident.description}</p>
      {isResolved ? (
        <div className="rounded bg-muted p-3 space-y-1 text-sm">
          <p>
            <span className="font-medium">Resolution:</span> {incident.resolution}
          </p>
          {incident.rootCause && (
            <p>
              <span className="font-medium">Root cause:</span> {incident.rootCause}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Resolved {formatDate(incident.resolvedAt!)}
          </p>
        </div>
      ) : (
        !isReadOnly && (
          <div className="pt-2">
            <Button size="sm" onClick={onResolve}>
              Resolve
            </Button>
          </div>
        )
      )}
    </div>
  );
}
