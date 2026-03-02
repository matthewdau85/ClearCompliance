// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Billing Page
 *
 * Full billing/subscription management page with:
 * - Pricing plans grid with monthly/annual toggle
 * - Current subscription status and management
 * - Usage tracking with progress bars
 * - Invoice history table
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { AlertTriangle, Check, X, Clock, Download } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  useBillingPlans,
  useSubscription,
  useBillingInvoices,
  useUpdateSubscription,
  useCancelSubscription,
  useReactivateSubscription,
  useApiClient,
} from '@/api/hooks';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { BillingPlan } from '@/api/client';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function statusBadgeVariant(status: string): 'success' | 'warning' | 'destructive' | 'default' {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'TRIALING':
      return 'default';
    case 'PAST_DUE':
    case 'CANCELLED':
      return 'warning';
    case 'EXPIRED':
      return 'destructive';
    default:
      return 'default';
  }
}

function invoiceBadgeVariant(status: string): 'success' | 'warning' | 'destructive' | 'default' {
  switch (status) {
    case 'PAID':
      return 'success';
    case 'ISSUED':
    case 'DRAFT':
      return 'default';
    case 'OVERDUE':
      return 'warning';
    case 'VOID':
      return 'destructive';
    default:
      return 'default';
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function UsageBar({ label, current, max }: { label: string; current: number; max: number }) {
  const isUnlimited = max >= 9999;
  const percent = isUnlimited
    ? Math.min(10, (current / 100) * 100)
    : Math.min((current / max) * 100, 100);
  const isHigh = !isUnlimited && percent >= 80;
  const isNearLimit = !isUnlimited && percent >= 90;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span>{label}</span>
        <span className="font-medium">
          {current} / {isUnlimited ? 'Unlimited' : max}
        </span>
      </div>
      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            isNearLimit ? 'bg-red-500' : isHigh ? 'bg-amber-500' : 'bg-blue-500'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
      {isNearLimit && (
        <p className="text-xs text-amber-600">Approaching limit - consider upgrading your plan</p>
      )}
    </div>
  );
}

function FeatureIcon({ enabled }: { enabled: boolean }) {
  return enabled ? (
    <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
  ) : (
    <X className="w-4 h-4 text-muted-foreground flex-shrink-0" />
  );
}

function PlanCard({
  plan,
  isAnnual,
  isCurrent,
  isLoading,
  onSelect,
}: {
  plan: BillingPlan;
  isAnnual: boolean;
  isCurrent: boolean;
  isLoading: boolean;
  onSelect: () => void;
}) {
  const price = isAnnual ? plan.annualCents / 100 : plan.monthlyCents / 100;
  const features = plan.features;
  const isPopular = plan.slug === 'professional';
  const isUnlimited = plan.maxUsers >= 9999;

  return (
    <Card
      className={`relative flex flex-col ${
        isCurrent ? 'ring-2 ring-blue-500' : isPopular ? 'ring-1 ring-blue-300' : ''
      }`}
    >
      {isPopular && !isCurrent && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge variant="default" className="bg-blue-500 text-white">
            Most Popular
          </Badge>
        </div>
      )}
      {isCurrent && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge variant="success">Current Plan</Badge>
        </div>
      )}

      <CardHeader className="text-center pb-2 pt-6">
        <CardTitle className="text-lg">{plan.name}</CardTitle>
        <p className="text-sm text-muted-foreground mt-1">{plan.description}</p>
      </CardHeader>

      <CardContent className="flex flex-col flex-1 pt-0">
        {/* Price */}
        <div className="text-center mb-6">
          {price === 0 ? (
            <div className="text-3xl font-bold">Free</div>
          ) : (
            <>
              <div className="text-3xl font-bold">
                ${isAnnual ? Math.round(price / 12) : price}
                <span className="text-base font-normal text-muted-foreground">/mo</span>
              </div>
              {isAnnual && (
                <p className="text-sm text-muted-foreground mt-1">${price}/yr (billed annually)</p>
              )}
            </>
          )}
        </div>

        {/* Limits */}
        <div className="space-y-2 mb-4 pb-4 border-b">
          <div className="flex items-center justify-between text-sm">
            <span>Users</span>
            <span className="font-medium">{isUnlimited ? 'Unlimited' : plan.maxUsers}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span>Clients</span>
            <span className="font-medium">
              {plan.maxClients >= 9999 ? 'Unlimited' : plan.maxClients}
            </span>
          </div>
        </div>

        {/* Features */}
        <div className="space-y-2.5 flex-1 mb-6">
          <div className="flex items-center gap-2 text-sm">
            <FeatureIcon enabled={features.aiFeatures} />
            <span>AI-Powered Insights</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <FeatureIcon enabled={features.payTo} />
            <span>PayTo Integration</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <FeatureIcon enabled={features.evidencePacks} />
            <span>Evidence Packs</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <FeatureIcon enabled={features.prioritySupport} />
            <span>Priority Support</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <FeatureIcon enabled={features.apiAccess} />
            <span>API Access</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <FeatureIcon enabled={features.customBranding} />
            <span>Custom Branding</span>
          </div>
        </div>

        {/* Action button */}
        <div className="mt-auto">
          {isCurrent ? (
            <Button disabled className="w-full" variant="outline">
              Current Plan
            </Button>
          ) : (
            <Button
              className="w-full"
              variant={isPopular ? 'default' : 'outline'}
              onClick={onSelect}
              disabled={isLoading}
            >
              {isLoading ? 'Updating...' : 'Select Plan'}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function BillingPage() {
  const client = useApiClient();
  const [isAnnual, setIsAnnual] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const { data: plansData, isLoading: plansLoading } = useBillingPlans(client);
  const {
    data: subData,
    isLoading: subLoading,
    isError: subError,
    refetch: refetchSub,
  } = useSubscription(client);
  const { data: invoiceData, isLoading: invoiceLoading } = useBillingInvoices(client);

  const updateSub = useUpdateSubscription(client);
  const cancelSub = useCancelSubscription(client);
  const reactivateSub = useReactivateSubscription(client);

  const subscription = subData?.subscription;
  const plans = plansData?.plans || [];
  const invoices = invoiceData?.invoices || [];

  // ---------------------------------------------------------------------------
  // Loading / Error states
  // ---------------------------------------------------------------------------

  if (subLoading || plansLoading) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Billing & Subscription</h1>
          <p className="text-muted-foreground">Manage your plan, usage, and invoices.</p>
        </div>
        <p className="text-muted-foreground" role="status" aria-busy="true">
          Loading billing details...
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

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const handleSelectPlan = (planSlug: string) => {
    updateSub.mutate({
      planSlug,
      billingCycle: isAnnual ? 'ANNUAL' : 'MONTHLY',
    });
  };

  const handleCancel = () => {
    cancelSub.mutate(undefined, {
      onSuccess: () => setShowCancelConfirm(false),
    });
  };

  const handleReactivate = () => {
    reactivateSub.mutate();
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Billing & Subscription</h1>
        <p className="text-muted-foreground">Manage your plan, usage, and invoices.</p>
      </div>

      {/* ===== Current Subscription Section ===== */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Current Subscription</CardTitle>
            <Badge variant={statusBadgeVariant(subscription.status)}>{subscription.status}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">{subscription.plan}</h2>
              <p className="text-sm text-muted-foreground">
                {subscription.billingCycle === 'ANNUAL' ? 'Annual' : 'Monthly'} billing
              </p>
              <p className="text-sm text-muted-foreground">
                {formatDate(subscription.currentPeriodStart)} to{' '}
                {formatDate(subscription.currentPeriodEnd)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold">${subscription.pricing.monthlyAud}/mo</p>
              <p className="text-sm text-muted-foreground">
                or ${subscription.pricing.annualAud}/yr
              </p>
            </div>
          </div>

          {/* Trial countdown */}
          {subscription.status === 'TRIALING' && subscription.trialDaysRemaining !== null && (
            <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-950 rounded-md">
              <Clock className="w-4 h-4 text-blue-500" />
              <span className="text-sm">
                <strong>{subscription.trialDaysRemaining} days</strong> remaining in your trial.
                {subscription.trialDaysRemaining <= 7
                  ? ' Choose a plan to continue after your trial ends.'
                  : ''}
              </span>
            </div>
          )}

          {/* Cancelled notice */}
          {subscription.status === 'CANCELLED' && (
            <div className="flex items-center gap-2 p-3 bg-amber-50 dark:bg-amber-950 rounded-md">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span className="text-sm">
                Your subscription has been cancelled. Access continues until{' '}
                <strong>{formatDate(subscription.currentPeriodEnd)}</strong>.
              </span>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex gap-3">
            {subscription.status === 'CANCELLED' ? (
              <Button onClick={handleReactivate} disabled={reactivateSub.isPending}>
                {reactivateSub.isPending ? 'Reactivating...' : 'Reactivate Subscription'}
              </Button>
            ) : (
              <>
                {showCancelConfirm ? (
                  <div className="flex items-center gap-2 p-3 bg-destructive/10 rounded-md">
                    <span className="text-sm text-destructive">
                      Are you sure? You will lose access at the end of your billing period.
                    </span>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={handleCancel}
                      disabled={cancelSub.isPending}
                    >
                      {cancelSub.isPending ? 'Cancelling...' : 'Yes, Cancel'}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setShowCancelConfirm(false)}>
                      Keep Plan
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => setShowCancelConfirm(true)}
                    disabled={subscription.status === 'EXPIRED'}
                  >
                    Cancel Subscription
                  </Button>
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ===== Pricing Plans Section ===== */}
      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold">Plans</h2>

          {/* Monthly/Annual toggle */}
          <div className="flex items-center gap-3">
            <span className={`text-sm ${!isAnnual ? 'font-medium' : 'text-muted-foreground'}`}>
              Monthly
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isAnnual}
              aria-label="Toggle annual billing"
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                isAnnual ? 'bg-blue-500' : 'bg-muted'
              }`}
              onClick={() => setIsAnnual(!isAnnual)}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  isAnnual ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <span className={`text-sm ${isAnnual ? 'font-medium' : 'text-muted-foreground'}`}>
              Annual
            </span>
            {isAnnual && (
              <Badge variant="success" className="ml-1">
                Save 17%
              </Badge>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              isAnnual={isAnnual}
              isCurrent={plan.slug === subscription.planSlug}
              isLoading={updateSub.isPending}
              onSelect={() => handleSelectPlan(plan.slug)}
            />
          ))}
        </div>
      </div>

      {/* ===== Usage Section ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Limits */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Plan Limits</CardTitle>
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
          </CardContent>
        </Card>

        {/* Activity stats */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Usage This Month</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span>Periods Created</span>
              <span className="font-medium">{subscription.usage.periodsThisMonth}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span>BAS Lodgments</span>
              <span className="font-medium">{subscription.usage.basLodgmentsThisMonth}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span>Evidence Packs Generated</span>
              <span className="font-medium">{subscription.usage.evidencePacksGenerated}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span>Estimated Storage</span>
              <span className="font-medium">
                {formatBytes(subscription.usage.storageEstimateBytes)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ===== Plan Features ===== */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Your Plan Features</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-2">
            <div className="flex items-center gap-2 py-1.5 text-sm">
              <FeatureIcon enabled={subscription.features.aiFeatures} />
              <span>AI-Powered Insights</span>
            </div>
            <div className="flex items-center gap-2 py-1.5 text-sm">
              <FeatureIcon enabled={subscription.features.payToEnabled} />
              <span>PayTo Integration</span>
            </div>
            <div className="flex items-center gap-2 py-1.5 text-sm">
              <FeatureIcon enabled={subscription.features.evidencePacks} />
              <span>Evidence Packs</span>
            </div>
            <div className="flex items-center gap-2 py-1.5 text-sm">
              <FeatureIcon enabled={subscription.features.prioritySupport} />
              <span>Priority Support</span>
            </div>
            <div className="flex items-center gap-2 py-1.5 text-sm">
              <FeatureIcon enabled={subscription.features.apiAccess} />
              <span>API Access</span>
            </div>
            <div className="flex items-center gap-2 py-1.5 text-sm">
              <FeatureIcon enabled={subscription.features.customBranding} />
              <span>Custom Branding</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ===== Invoice History ===== */}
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
                <caption className="sr-only">
                  Invoice history with amounts, GST, and payment status
                </caption>
                <thead>
                  <tr className="border-b">
                    <th className="py-3 text-left font-medium text-sm">Invoice #</th>
                    <th className="py-3 text-left font-medium text-sm">Date</th>
                    <th className="py-3 text-left font-medium text-sm">Description</th>
                    <th className="py-3 text-right font-medium text-sm">Subtotal</th>
                    <th className="py-3 text-right font-medium text-sm">GST</th>
                    <th className="py-3 text-right font-medium text-sm">Total</th>
                    <th className="py-3 text-left font-medium text-sm">Status</th>
                    <th className="py-3 text-left font-medium text-sm">Download</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="border-b">
                      <td className="py-3 text-sm font-mono">{inv.invoiceNumber}</td>
                      <td className="py-3 text-sm">{formatDate(inv.issuedAt)}</td>
                      <td className="py-3 text-sm">{inv.description}</td>
                      <td className="py-3 text-sm text-right font-medium">
                        {formatCurrency(inv.amountCents)}
                      </td>
                      <td className="py-3 text-sm text-right text-muted-foreground">
                        {formatCurrency(inv.taxCents)}
                      </td>
                      <td className="py-3 text-sm text-right font-medium">
                        {formatCurrency(inv.totalCents)}
                      </td>
                      <td className="py-3">
                        <Badge variant={invoiceBadgeVariant(inv.status)}>{inv.status}</Badge>
                      </td>
                      <td className="py-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled
                          title="Download invoice (coming soon)"
                        >
                          <Download className="w-4 h-4" />
                        </Button>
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
