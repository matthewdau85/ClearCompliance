// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Periods Page
 *
 * List and manage accounting periods with create functionality.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, PeriodStatusBadge } from '@/components/ui/Badge';
import { usePeriods, useCreatePeriod, useAiAnomalies } from '@/api/hooks';
import { useApiClient } from '@/api/context';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { useTaxSpec } from '@/contexts/TaxSpecContext';
import {
  useToast,
  HelpPanel,
  ATOBanner,
  DetailPanel,
  DetailRow,
  EmptyState,
} from '@/components/shared';
import { Calendar } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import type { Period } from '@/api/client';
import { useFocusTrap } from '@/hooks/useFocusTrap';

export function PeriodsPage() {
  const client = useApiClient();
  const isReadOnly = useIsReadOnly();
  const { penaltyConfig } = useTaxSpec();
  const { success: showSuccess, error: showError } = useToast();
  const { data, isLoading, error } = usePeriods(client);
  const createPeriod = useCreatePeriod(client);
  const { data: anomalyData } = useAiAnomalies(client, false);
  const periods = data?.periods || [];

  // Build a map of periodId -> unacknowledged anomaly count
  const anomalyCountByPeriod = new Map<string, number>();
  if (anomalyData?.anomalies) {
    for (const a of anomalyData.anomalies) {
      anomalyCountByPeriod.set(a.periodId, (anomalyCountByPeriod.get(a.periodId) || 0) + 1);
    }
  }

  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedPeriodId, setSelectedPeriodId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const createDialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(createDialogRef, !!showCreate, () => setShowCreate(false));

  const selectedPeriod = useMemo(
    () => periods.find((p) => p.id === selectedPeriodId) ?? null,
    [periods, selectedPeriodId],
  );

  // Auto-open detail panel when periodId is in URL search params
  useEffect(() => {
    const periodId = searchParams.get('periodId');
    if (periodId && periods.length > 0) {
      const match = periods.find((p) => p.id === periodId);
      if (match) {
        setSelectedPeriodId(match.id);
        // Clear the search param so it doesn't re-trigger on subsequent renders
        setSearchParams({}, { replace: true });
      }
    }
  }, [periods, searchParams, setSearchParams]);
  const [periodType, setPeriodType] = useState<'QUARTERLY' | 'MONTHLY'>('QUARTERLY');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const handleCreate = async () => {
    if (!startDate || !endDate) return;
    if (new Date(startDate) >= new Date(endDate)) {
      showError('Validation Error', 'Start date must be before end date.');
      return;
    }
    try {
      await createPeriod.mutateAsync({
        periodType,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
      });
      showSuccess('Period Created', `${periodType} period created successfully.`);
      setShowCreate(false);
      setStartDate('');
      setEndDate('');
    } catch (err) {
      showError('Create Failed', err instanceof Error ? err.message : 'Failed to create period');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between" data-tour="periods-header">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Periods</h1>
          <p className="text-muted-foreground">
            Manage your accounting periods and compliance cycles.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpPanel pageId="periods" />
          <Button onClick={() => setShowCreate(true)} disabled={isReadOnly}>
            Create Period
          </Button>
        </div>
      </div>

      {/* ATO Compliance Banner */}
      <ATOBanner
        variant="info"
        title="Tax Period Management"
        message="Accounting periods align with your tax reporting obligations. Once a period is locked, ledger entries cannot be modified to ensure data integrity for ATO reporting. The ATO requires accurate record-keeping for each BAS period, and locked periods provide an audit trail of your tax position at lodgment time."
        atoLink={{
          url: 'https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business',
          text: 'View ATO record-keeping requirements',
        }}
      />

      {/* Overdue Period Warning */}
      {(() => {
        const now = new Date();
        const overduePeriods = periods.filter(
          (p: Period) => p.status === 'OPEN' && p.endDate && new Date(p.endDate) < now,
        );
        if (overduePeriods.length === 0) return null;
        const penaltiesLink =
          penaltyConfig?.atoLinks?.penaltiesOverview ||
          'https://www.ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties';
        return (
          <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg dark:bg-amber-950/20 dark:border-amber-800">
            <div className="h-5 w-5 text-amber-600 mt-0.5 shrink-0">&#9888;</div>
            <div>
              <p className="font-medium text-amber-800 dark:text-amber-300">
                {overduePeriods.length} period{overduePeriods.length > 1 ? 's' : ''} past end date
                and not yet locked
              </p>
              <p className="text-sm text-amber-700 dark:text-amber-400">
                Delays in locking periods lead to delays in BAS preparation and lodgment, which may
                trigger failure-to-lodge penalties.{' '}
                <a
                  href={penaltiesLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-medium"
                >
                  ATO: Penalties Overview &rarr;
                </a>
              </p>
            </div>
          </div>
        );
      })()}

      {/* Create Period Modal */}
      {showCreate && (
        <div
          ref={createDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Create Period"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowCreate(false)} />
          <Card className="relative z-10 max-w-md w-full mx-4">
            <CardHeader>
              <CardTitle>Create Period</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label htmlFor="period-type" className="block text-sm font-medium mb-1">
                  Period Type
                </label>
                <select
                  id="period-type"
                  value={periodType}
                  onChange={(e) => setPeriodType(e.target.value as 'QUARTERLY' | 'MONTHLY')}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                >
                  <option value="QUARTERLY">Quarterly</option>
                  <option value="MONTHLY">Monthly</option>
                </select>
              </div>
              <div>
                <label htmlFor="start-date" className="block text-sm font-medium mb-1">
                  Start Date
                </label>
                <input
                  id="start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                />
              </div>
              <div>
                <label htmlFor="end-date" className="block text-sm font-medium mb-1">
                  End Date
                </label>
                <input
                  id="end-date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleCreate}
                  disabled={!startDate || !endDate || createPeriod.isPending}
                  loading={createPeriod.isPending}
                >
                  Create
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card data-tour="periods-table">
        <CardHeader>
          <CardTitle>All Periods</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading periods...
            </p>
          ) : error ? (
            <p className="text-destructive">Error loading periods</p>
          ) : periods.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No periods yet"
              description="Create your first accounting period to start tracking BAS, allocations and evidence."
              action={
                isReadOnly
                  ? undefined
                  : { label: 'Create Period', onClick: () => setShowCreate(true) }
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" aria-label="Periods">
                <caption className="sr-only">
                  Financial periods with type, date range, status, and version
                </caption>
                <thead>
                  <tr className="border-b">
                    <th className="py-3 text-left font-medium">Type</th>
                    <th className="py-3 text-left font-medium">Start Date</th>
                    <th className="py-3 text-left font-medium">End Date</th>
                    <th className="py-3 text-left font-medium">Status</th>
                    <th className="py-3 text-left font-medium">Version</th>
                    <th className="py-3 text-left font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {periods.map((period) => (
                    <tr
                      key={period.id}
                      className="border-b cursor-pointer hover:bg-muted/50"
                      onClick={() => setSelectedPeriodId(period.id)}
                    >
                      <td className="py-3">{period.periodType}</td>
                      <td className="py-3">{formatDate(period.startDate)}</td>
                      <td className="py-3">{formatDate(period.endDate)}</td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <PeriodStatusBadge status={period.status} />
                          {anomalyCountByPeriod.has(period.id) && (
                            <Badge className="bg-orange-100 text-orange-800">
                              {anomalyCountByPeriod.get(period.id)}{' '}
                              {anomalyCountByPeriod.get(period.id)! > 1 ? 'anomalies' : 'anomaly'}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="py-3">v{period.version}</td>
                      <td className="py-3" onClick={(e) => e.stopPropagation()}>
                        <Link to={`/periods/${period.id}`}>
                          <Button variant="ghost" size="sm">
                            View
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Panel */}
      <DetailPanel
        open={!!selectedPeriod}
        onClose={() => setSelectedPeriodId(null)}
        title="Period Detail"
      >
        {selectedPeriod && (
          <dl>
            <DetailRow label="Name" value={`${selectedPeriod.periodType} Period`} />
            <DetailRow label="Type" value={selectedPeriod.periodType} />
            <DetailRow
              label="Status"
              value={<PeriodStatusBadge status={selectedPeriod.status} />}
            />
            <DetailRow label="Start Date" value={formatDate(selectedPeriod.startDate)} />
            <DetailRow label="End Date" value={formatDate(selectedPeriod.endDate)} />
            <DetailRow label="Version" value={`v${selectedPeriod.version}`} />
            <DetailRow label="Locked" value={selectedPeriod.lockedAt ? 'Yes' : 'No'} />
            {selectedPeriod.lockedAt && (
              <DetailRow label="Locked At" value={formatDate(selectedPeriod.lockedAt)} />
            )}
            <DetailRow label="Created" value={formatDate(selectedPeriod.createdAt)} />
            <DetailRow label="Updated" value={formatDate(selectedPeriod.updatedAt)} />
            <DetailRow label="Period ID" value={selectedPeriod.id} mono />
          </dl>
        )}
      </DetailPanel>
    </div>
  );
}
