// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Alerts Page
 *
 * Displays compliance alerts with filtering and acknowledgement.
 * Wires UX-C5 ComplianceAlert component to live backend data.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Pagination, paginateArray } from '@/components/ui/Pagination';
import {
  ComplianceAlert,
  type ComplianceAlertProps,
  type AlertSeverity,
  type AlertEvidence,
} from '@/components/shared/ComplianceAlert';
import { HelpPanel, useToast } from '@/components/shared';
import { useAlerts, useAcknowledgeAlert, useApiClient } from '@/api/hooks';
import type { AlertItem } from '@/api/client';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { formatLabel } from '@/lib/utils';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { AccessibleChart } from '@/components/ui/AccessibleChart';
import { CHART_COLORS as COLORS } from '@/lib/chartColors';

const SEVERITY_COLORS: Record<string, string> = {
  CRITICAL: COLORS.red,
  ERROR: COLORS.rose,
  WARNING: COLORS.amber,
  INFO: COLORS.blue,
};

const SEVERITY_OPTIONS = ['ALL', 'CRITICAL', 'ERROR', 'WARNING', 'INFO'] as const;

function mapAlertToProps(
  alert: AlertItem,
  isReadOnly: boolean,
  onAcknowledge: (id: string, reason: string) => Promise<void>,
): ComplianceAlertProps {
  const evidence: AlertEvidence[] = [];
  if (alert.evidence && typeof alert.evidence === 'object') {
    for (const [key, value] of Object.entries(alert.evidence)) {
      evidence.push({
        label: key,
        actual: String(value),
      });
    }
  }

  return {
    rule: {
      id: alert.ruleId || alert.alertType,
      name: alert.alertType.replace(/_/g, ' '),
      description: alert.title,
    },
    severity: alert.severity.toLowerCase() as AlertSeverity,
    evidence,
    remediation: alert.description,
    timestamp: alert.createdAt,
    acknowledged: alert.acknowledged,
    acknowledgedAt: alert.acknowledgedAt || undefined,
    acknowledgedReason: alert.acknowledgementReason || undefined,
    onAcknowledge:
      !isReadOnly && !alert.acknowledged
        ? (reason: string) => onAcknowledge(alert.id, reason)
        : undefined,
  };
}

export function AlertsPage() {
  const client = useApiClient();
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [showAcknowledged, setShowAcknowledged] = useState(false);
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const isReadOnly = useIsReadOnly();
  const { success: showSuccess, error: showError } = useToast();

  const queryParams = {
    ...(severityFilter !== 'ALL' && { severity: severityFilter }),
    acknowledged: showAcknowledged ? undefined : false,
  };

  const { data, isLoading, isError, refetch } = useAlerts(client, queryParams);
  const acknowledgeMutation = useAcknowledgeAlert(client);

  const alerts = data?.alerts || [];

  const handleAcknowledge = async (id: string, reason: string) => {
    try {
      await acknowledgeMutation.mutateAsync({ id, reason });
      showSuccess('Alert acknowledged', 'Acknowledgement was recorded in the audit trail.');
    } catch (error) {
      showError(
        'Acknowledge failed',
        error instanceof Error ? error.message : 'Failed to acknowledge alert',
      );
      throw error;
    }
  };

  const alertsBySeverity = useMemo(() => {
    const counts: Record<string, number> = {};
    alerts.forEach((a: any) => {
      counts[a.severity] = (counts[a.severity] || 0) + 1;
    });
    return ['CRITICAL', 'ERROR', 'WARNING', 'INFO']
      .filter((sev) => counts[sev])
      .map((sev) => ({
        name: formatLabel(sev),
        count: counts[sev],
        fill: SEVERITY_COLORS[sev] || COLORS.slate,
      }));
  }, [alerts]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Compliance Alerts</h1>
          <p className="text-muted-foreground">Monitor and acknowledge compliance alerts</p>
        </div>
        <HelpPanel pageId="alerts" />
      </div>

      {/* Filters */}
      <Card data-tour="alerts-filters">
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
                  {formatLabel(sev)}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant={showAcknowledged ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setShowAcknowledged(!showAcknowledged);
                  setPage(0);
                }}
              >
                {showAcknowledged ? 'Showing all' : 'Hide acknowledged'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Error State */}
      {isError && (
        <Card>
          <CardContent className="py-12">
            <div className="flex flex-col items-center justify-center text-center">
              <AlertTriangle className="h-8 w-8 text-destructive mb-3" />
              <p className="text-destructive font-medium">Failed to load alerts</p>
              <p className="text-muted-foreground text-sm mt-1">
                Please check your connection and try again.
              </p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => refetch()}>
                Try Again
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alert Severity Chart */}
      {!isError && alertsBySeverity.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Alerts by Severity</CardTitle>
          </CardHeader>
          <CardContent>
            <AccessibleChart
              label="Alerts by Severity"
              tableData={alertsBySeverity.map((d) => ({ label: d.name, value: d.count }))}
            >
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={alertsBySeverity} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value: any) => [value, 'Alerts']} />
                  <Bar dataKey="count" name="Alerts" radius={[0, 4, 4, 0]}>
                    {alertsBySeverity.map((entry, index) => (
                      <Cell key={index} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </AccessibleChart>
          </CardContent>
        </Card>
      ) : !isLoading ? (
        <Card>
          <CardContent className="py-6">
            <p className="text-sm text-muted-foreground text-center">No alert data to chart</p>
          </CardContent>
        </Card>
      ) : null}

      {/* Alert List */}
      {!isError && (
        <Card data-tour="alerts-list">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              Alerts
              {alerts.length > 0 && <Badge variant="secondary">{alerts.length}</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-muted-foreground py-4" role="status" aria-busy="true">
                Loading alerts...
              </p>
            ) : alerts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No compliance alerts</div>
            ) : (
              <>
                <div className="space-y-3" role="list" aria-label="Compliance alerts">
                  {paginateArray(alerts, page, pageSize).map((alert) => (
                    <div key={alert.id}>
                      <ComplianceAlert {...mapAlertToProps(alert, isReadOnly, handleAcknowledge)} />
                    </div>
                  ))}
                </div>
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  totalItems={alerts.length}
                  onPageChange={setPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
