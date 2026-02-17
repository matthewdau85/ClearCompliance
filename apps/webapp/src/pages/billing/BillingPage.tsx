/**
 * Billing Page
 *
 * Mock billing/subscription management page showing plan details,
 * feature limits, usage stats, pricing, and invoice history.
 *
 * @module @clearcompliance/webapp
 */

import { AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useSubscription, useBillingInvoices, useApiClient } from '@/api/hooks';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useState } from 'react';

function FeatureRow({ label, enabled }: { label: string; enabled: boolean }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-sm">{label}</span>
      {enabled ? (
        <svg
          className="w-5 h-5 text-green-500"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg
          className="w-5 h-5 text-muted-foreground"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      )}
    </div>
  );
}

function UsageBar({
  label,
  current,
  max,
  suffix,
}: {
  label: string;
  current: number;
  max: number;
  suffix?: string;
}) {
  const percent = Math.min((current / max) * 100, 100);
  const isHigh = percent >= 80;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span>{label}</span>
        <span className="font-medium">
          {current} / {max} {suffix || ''}
        </span>
      </div>
      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            isHigh ? 'bg-amber-500' : 'bg-blue-500'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function ComingSoonTooltip({ children }: { children: React.ReactNode }) {
  const [show, setShow] = useState(false);

  return (
    <div className="relative inline-block">
      <div
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onFocus={() => setShow(true)}
        onBlur={() => setShow(false)}
      >
        {children}
      </div>
      {show && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-foreground text-background text-xs rounded-md whitespace-nowrap z-50">
          Coming Soon
          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 w-2 h-2 bg-foreground rotate-45" />
        </div>
      )}
    </div>
  );
}

export function BillingPage() {
  const client = useApiClient();
  const {
    data: subData,
    isLoading: subLoading,
    isError: subError,
    refetch: refetchSub,
  } = useSubscription(client);
  const { data: invoiceData, isLoading: invoiceLoading } = useBillingInvoices(client);

  const subscription = subData?.subscription;
  const invoices = invoiceData?.invoices || [];

  if (subLoading) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Billing & Subscription</h1>
          <p className="text-muted-foreground">Manage your plan, usage, and invoices.</p>
        </div>
        <p className="text-muted-foreground" role="status" aria-busy="true">
          Loading subscription details...
        </p>
      </div>
    );
  }

  if (subError || !subscription) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Billing & Subscription</h1>
          <p className="text-muted-foreground">Manage your plan, usage, and invoices.</p>
        </div>
        <Card>
          <CardContent className="py-12">
            <div className="flex flex-col items-center justify-center text-center">
              <AlertTriangle className="h-8 w-8 text-destructive mb-3" />
              <p className="text-destructive font-medium">Unable to load subscription data</p>
              <p className="text-muted-foreground text-sm mt-1">
                Please check your connection and try again.
              </p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => refetchSub()}>
                Try Again
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Billing & Subscription</h1>
        <p className="text-muted-foreground">Manage your plan, usage, and invoices.</p>
      </div>

      {/* Plan Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Current Plan</CardTitle>
            <Badge variant={subscription.status === 'active' ? 'success' : 'warning'}>
              {subscription.status === 'active' ? 'Active' : subscription.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">{subscription.plan}</h2>
              <p className="text-sm text-muted-foreground">
                {formatDate(subscription.currentPeriodStart)} to{' '}
                {formatDate(subscription.currentPeriodEnd)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold">${subscription.pricing.monthlyAud}/mo</p>
              <p className="text-sm text-muted-foreground">
                or ${subscription.pricing.annualAud}/yr (save{' '}
                {Math.round(
                  ((subscription.pricing.monthlyAud * 12 - subscription.pricing.annualAud) /
                    (subscription.pricing.monthlyAud * 12)) *
                    100,
                )}
                %)
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <ComingSoonTooltip>
              <Button disabled>Upgrade Plan</Button>
            </ComingSoonTooltip>
            <ComingSoonTooltip>
              <Button variant="outline" disabled>
                Manage Payment Method
              </Button>
            </ComingSoonTooltip>
          </div>
        </CardContent>
      </Card>

      {/* Features + Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Features */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Plan Features</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y">
              <FeatureRow label="AI-Powered Insights" enabled={subscription.features.aiFeatures} />
              <FeatureRow label="PayTo Integration" enabled={subscription.features.payToEnabled} />
              <FeatureRow label="Evidence Packs" enabled={subscription.features.evidencePacks} />
              <FeatureRow
                label="Priority Support"
                enabled={subscription.features.prioritySupport}
              />
              <div className="flex items-center justify-between py-1.5">
                <span className="text-sm">Max Users</span>
                <span className="text-sm font-medium">{subscription.features.maxUsers}</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-sm">Max Clients</span>
                <span className="text-sm font-medium">{subscription.features.maxClients}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Usage Stats */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Usage This Month</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <UsageBar
              label="Team Members"
              current={subscription.usage.users}
              max={subscription.features.maxUsers}
            />
            <UsageBar
              label="Agent Clients"
              current={subscription.usage.clients}
              max={subscription.features.maxClients}
            />
            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Periods Created</span>
                <span className="font-medium">{subscription.usage.periodsThisMonth}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span>BAS Lodgements</span>
                <span className="font-medium">{subscription.usage.basLodgementsThisMonth}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Invoice History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Invoice History</CardTitle>
        </CardHeader>
        <CardContent>
          {invoiceLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading invoices...
            </p>
          ) : invoices.length === 0 ? (
            <p className="text-muted-foreground">No invoices yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" aria-label="Invoice history">
                <thead>
                  <tr className="border-b">
                    <th className="py-3 text-left font-medium text-sm">Date</th>
                    <th className="py-3 text-left font-medium text-sm">Description</th>
                    <th className="py-3 text-right font-medium text-sm">Amount</th>
                    <th className="py-3 text-left font-medium text-sm">Status</th>
                    <th className="py-3 text-left font-medium text-sm">Download</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="border-b">
                      <td className="py-3 text-sm">{formatDate(inv.date)}</td>
                      <td className="py-3 text-sm">{inv.description}</td>
                      <td className="py-3 text-sm text-right font-medium">
                        {formatCurrency(inv.amountCents)}
                      </td>
                      <td className="py-3">
                        <Badge variant={inv.status === 'PAID' ? 'success' : 'default'}>
                          {inv.status}
                        </Badge>
                      </td>
                      <td className="py-3">
                        <ComingSoonTooltip>
                          <Button variant="ghost" size="sm" disabled>
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                              />
                            </svg>
                          </Button>
                        </ComingSoonTooltip>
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
