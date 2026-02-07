/**
 * Dashboard Page
 *
 * Overview of periods, allocations, and reconciliation status.
 * Includes UX-C4 Help Panel.
 *
 * @module @clearcompliance/webapp
 */

import { Link } from 'react-router-dom';
import { Calendar, DollarSign, CheckCircle, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { PeriodStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { HelpPanel, NextActionsWidget } from '@/components/shared';
import { usePeriods, useTaxAccountBalances, useAlerts } from '@/api/hooks';
import { createDemoClient } from '@/api/client';
import { formatCurrency, formatDate } from '@/lib/utils';

// Demo client for now
const client = createDemoClient();

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  trend?: 'up' | 'down' | 'neutral';
}

function StatCard({ title, value, description, icon: Icon }: StatCardProps) {
  return (
    <Card role="region" aria-label={`${title}: ${value}`}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </CardContent>
    </Card>
  );
}

export function Dashboard() {
  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const { data: balancesData, isLoading: balancesLoading } = useTaxAccountBalances(client);
  const { data: alertsData } = useAlerts(client, { acknowledged: false });

  const periods = periodsData?.periods || [];
  const balances = balancesData?.balances || [];

  const openPeriods = periods.filter((p) => p.status === 'OPEN');
  const lockedPeriods = periods.filter((p) => p.status === 'LOCKED');
  const totalTaxHeld = balances.reduce((sum, b) => sum + b.balanceCents, 0);
  const unacknowledgedAlerts = alertsData?.alerts?.length || 0;

  return (
    <div className="space-y-4" role="main" aria-label="Dashboard">
      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Overview of your compliance status and tax obligations.
          </p>
        </div>
        <HelpPanel pageId="dashboard" />
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Open Periods"
          value={openPeriods.length}
          description="Periods awaiting lock"
          icon={Calendar}
        />
        <StatCard
          title="Locked Periods"
          value={lockedPeriods.length}
          description="Finalized periods"
          icon={CheckCircle}
        />
        <StatCard
          title="Tax Holdings"
          value={formatCurrency(totalTaxHeld)}
          description="Total in designated accounts"
          icon={DollarSign}
        />
        <StatCard
          title="Alerts"
          value={unacknowledgedAlerts}
          description="Unacknowledged alerts"
          icon={AlertTriangle}
        />
      </div>

      {/* Next Actions (UX-C6) */}
      <NextActionsWidget />

      {/* Recent Periods */}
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
                {periods.slice(0, 5).map((period) => (
                  <div
                    key={period.id}
                    className="flex items-center justify-between border-b pb-2 last:border-0"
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
                  </div>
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

        {/* Tax Account Balances */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Tax Account Balances</CardTitle>
          </CardHeader>
          <CardContent>
            {balancesLoading ? (
              <p className="text-sm text-muted-foreground" role="status" aria-busy="true">
                Loading...
              </p>
            ) : balances.length === 0 ? (
              <p className="text-sm text-muted-foreground">No tax accounts found.</p>
            ) : (
              <div className="space-y-4">
                {balances.map((balance) => (
                  <div
                    key={balance.accountId}
                    className="flex items-center justify-between border-b pb-2 last:border-0"
                  >
                    <div>
                      <p className="font-medium">{balance.accountCode}</p>
                      <p className="text-sm text-muted-foreground">Designated Tax Account</p>
                    </div>
                    <span className="font-semibold">{formatCurrency(balance.balanceCents)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <nav aria-label="Quick actions" className="flex flex-wrap gap-4">
            <Link to="/periods">
              <Button>Manage Periods</Button>
            </Link>
            <Link to="/ledger">
              <Button variant="outline">View Ledger</Button>
            </Link>
            <Link to="/evidence">
              <Button variant="outline">Generate Evidence</Button>
            </Link>
          </nav>
        </CardContent>
      </Card>
    </div>
  );
}
