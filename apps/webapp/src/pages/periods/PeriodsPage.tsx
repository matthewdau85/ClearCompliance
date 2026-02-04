/**
 * Periods Page
 *
 * List and manage accounting periods.
 *
 * @module @clearcompliance/webapp
 */

import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PeriodStatusBadge } from '@/components/ui/Badge';
import { usePeriods } from '@/api/hooks';
import { createDemoClient } from '@/api/client';
import { formatDate } from '@/lib/utils';

const client = createDemoClient();

export function PeriodsPage() {
  const { data, isLoading, error } = usePeriods(client);
  const periods = data?.periods || [];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Periods</h1>
          <p className="text-muted-foreground">
            Manage your accounting periods and compliance cycles.
          </p>
        </div>
        <Button>Create Period</Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Periods</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Loading periods...</p>
          ) : error ? (
            <p className="text-destructive">Error loading periods</p>
          ) : periods.length === 0 ? (
            <p className="text-muted-foreground">No periods found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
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
                    <tr key={period.id} className="border-b">
                      <td className="py-3">{period.periodType}</td>
                      <td className="py-3">{formatDate(period.startDate)}</td>
                      <td className="py-3">{formatDate(period.endDate)}</td>
                      <td className="py-3">
                        <PeriodStatusBadge status={period.status} />
                      </td>
                      <td className="py-3">v{period.version}</td>
                      <td className="py-3">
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
    </div>
  );
}
