// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trust Accounts Page
 *
 * Overview of designated tax trust accounts with balances,
 * funding capabilities, and balance trend charts.
 *
 * @module @clearcompliance/webapp
 */

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import {
  useTrustAccounts,
  useTrustAccountSummary,
  useFundTrustAccount,
  usePeriods,
  useApiClient,
} from '@/api/hooks';
import { useToast, IrreversibleActionModal, SimulatedBadge, EmptyState } from '@/components/shared';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { useTaxSpec } from '@/contexts/TaxSpecContext';
import { formatCurrency } from '@/lib/utils';
import { SIMULATION_MODE, SIMULATED_ACTION_NOTE } from '@/lib/trialConfig';
import { Vault, Shield, Receipt, Users } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { AccessibleChart } from '@/components/ui/AccessibleChart';
import { CHART_COLORS as COLORS } from '@/lib/chartColors';

interface StatCardProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  description: string;
  color: string;
}

function StatCard({ icon: Icon, label, value, description, color }: StatCardProps) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-lg" style={{ backgroundColor: `${color}15` }}>
            <span style={{ color }}>
              <Icon className="h-6 w-6" />
            </span>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function TrustAccountsPage() {
  const client = useApiClient();
  const isReadOnly = useIsReadOnly();
  const { success, error: showError } = useToast();
  const { penaltyConfig } = useTaxSpec();

  const { data: accountsData, isLoading: loadingAccounts } = useTrustAccounts(client);
  const { data: summaryData, isLoading: loadingSummary } = useTrustAccountSummary(client);
  const { data: periodsData } = usePeriods(client);
  const fundAccount = useFundTrustAccount(client);

  const accounts = accountsData?.accounts ?? [];
  const summary = summaryData?.summary;
  const periods = periodsData?.periods ?? [];

  const [expandedAccountId, setExpandedAccountId] = useState<string | null>(null);

  // Fund dialog state
  const [showFundForm, setShowFundForm] = useState(false);
  const [fundAccountId, setFundAccountId] = useState('');
  const [fundAmount, setFundAmount] = useState('');
  const [fundPeriodId, setFundPeriodId] = useState('');
  const [showFundConfirm, setShowFundConfirm] = useState(false);

  // Create trust account state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createTaxType, setCreateTaxType] = useState('PAYGW');

  // Compute per-designation balances from summary accounts
  const paygwBalance = useMemo(
    () =>
      summary?.accounts.find((a) => a.code === '2310' || a.name.includes('PAYGW'))?.balanceCents ??
      0,
    [summary],
  );
  const gstBalance = useMemo(
    () =>
      summary?.accounts.find((a) => a.code === '2320' || a.name.includes('GST'))?.balanceCents ?? 0,
    [summary],
  );
  const superBalance = useMemo(
    () =>
      summary?.accounts.find((a) => a.code === '2330' || a.name.includes('Super'))?.balanceCents ??
      0,
    [summary],
  );

  // Area chart data from accounts
  const chartData = useMemo(() => {
    if (!accounts.length) return [];
    return accounts.map((a) => ({
      name: a.name.replace(' Tax Obligation', '').replace(' Guarantee', ''),
      balance: a.balanceCents / 100,
    }));
  }, [accounts]);

  const handleFundClick = () => {
    if (!fundAccountId || !fundAmount || !fundPeriodId) {
      showError('Validation Error', 'Please fill in all fields');
      return;
    }
    if (!(parseFloat(fundAmount) > 0)) {
      showError('Validation Error', 'Amount must be greater than zero');
      return;
    }
    setShowFundConfirm(true);
  };

  const handleFund = async () => {
    try {
      await fundAccount.mutateAsync({
        accountId: fundAccountId,
        amountCents: Math.round(parseFloat(fundAmount) * 100),
        periodId: fundPeriodId,
        description: 'Manual trust account funding',
      });
      success(
        SIMULATION_MODE ? 'Account Funded (simulated)' : 'Account Funded',
        SIMULATION_MODE
          ? 'Trust account balance updated in the simulation — no real money moved.'
          : 'Trust account has been funded successfully',
      );
      setShowFundConfirm(false);
      setShowFundForm(false);
      setFundAccountId('');
      setFundAmount('');
      setFundPeriodId('');
    } catch (err) {
      showError('Funding Failed', err instanceof Error ? err.message : 'Unknown error');
    }
  };

  const fundAccountName = accounts.find((a) => a.accountId === fundAccountId)?.name ?? '';

  const taxTypeToCode = (type: string): string => {
    switch (type) {
      case 'PAYGW':
        return '2310';
      case 'GST':
        return '2320';
      case 'SUPER':
        return '2330';
      default:
        return '2310';
    }
  };

  const handleCreate = async () => {
    if (!createName.trim()) {
      showError('Validation Error', 'Account name is required');
      return;
    }
    try {
      await client.createAccount({
        name: createName,
        code: taxTypeToCode(createTaxType),
        accountType: 'TAX_OBLIGATION',
        isDesignatedTaxAccount: true,
      });
      success('Account Created', `Trust account "${createName}" has been created`);
      setShowCreateForm(false);
      setCreateName('');
      setCreateTaxType('PAYGW');
    } catch (err) {
      showError('Creation Failed', err instanceof Error ? err.message : 'Unknown error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trust Accounts</h1>
          <p className="text-muted-foreground">
            Dedicated accounts where your tax funds are held until payment is due.
          </p>
        </div>
        {!isReadOnly && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setShowCreateForm(!showCreateForm);
                setShowFundForm(false);
              }}
            >
              {showCreateForm ? 'Cancel' : 'Create Account'}
            </Button>
            <Button
              onClick={() => {
                setShowFundForm(!showFundForm);
                setShowCreateForm(false);
              }}
            >
              {showFundForm ? 'Cancel' : 'Fund Account'}
            </Button>
          </div>
        )}
      </div>

      {/* Underfunding Warning — shown when trust balance is low */}
      {!loadingSummary && summary && summary.totalBalanceCents === 0 && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg dark:bg-amber-950/20 dark:border-amber-800">
          <Shield className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium text-amber-800 dark:text-amber-300">
              Trust account balances may not cover upcoming obligations
            </p>
            <p className="text-sm text-amber-700 dark:text-amber-400">
              Insufficient funds at payment time will incur the General Interest Charge
              {penaltyConfig
                ? ` (currently ${(penaltyConfig.gicAnnualRate * 100).toFixed(2)}% p.a.)`
                : ''}{' '}
              on any shortfall. Consider funding your trust accounts now.{' '}
              {penaltyConfig?.atoLinks?.paymentPlans && (
                <a
                  href={penaltyConfig.atoLinks.paymentPlans}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-medium"
                >
                  ATO: Payment Plans &rarr;
                </a>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Vault}
          label="Total Balance"
          value={loadingSummary ? '...' : formatCurrency(summary?.totalBalanceCents ?? 0)}
          description="Across all trust accounts"
          color={COLORS.blue}
        />
        <StatCard
          icon={Shield}
          label="PAYGW Held"
          value={loadingSummary ? '...' : formatCurrency(paygwBalance)}
          description="Pay As You Go Withholding"
          color={COLORS.green}
        />
        <StatCard
          icon={Receipt}
          label="GST Held"
          value={loadingSummary ? '...' : formatCurrency(gstBalance)}
          description="Goods & Services Tax"
          color={COLORS.amber}
        />
        <StatCard
          icon={Users}
          label="Super Held"
          value={loadingSummary ? '...' : formatCurrency(superBalance)}
          description="Superannuation Guarantee"
          color={COLORS.purple}
        />
      </div>

      {/* Create Trust Account Form */}
      {showCreateForm && !isReadOnly && (
        <Card>
          <CardHeader>
            <CardTitle>Create Trust Account</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Account Name</label>
                <input
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="e.g. PAYGW Trust Account"
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Tax Type</label>
                <select
                  value={createTaxType}
                  onChange={(e) => setCreateTaxType(e.target.value)}
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                >
                  <option value="PAYGW">PAYGW (2310)</option>
                  <option value="GST">GST (2320)</option>
                  <option value="SUPER">Super (2330)</option>
                </select>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Trust accounts are designated ledgers for setting aside tax funds. Linking a real bank
              account (BSB / account number) is not part of the simulation trial.
            </p>
            <div className="mt-4">
              <Button onClick={handleCreate}>Create Account</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Fund Form */}
      {showFundForm && !isReadOnly && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Fund Trust Account
              <SimulatedBadge />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Account</label>
                <select
                  value={fundAccountId}
                  onChange={(e) => setFundAccountId(e.target.value)}
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                >
                  <option value="">Select account...</option>
                  {accounts.map((a) => (
                    <option key={a.accountId} value={a.accountId}>
                      {a.code} - {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Amount ($)</label>
                <input
                  type="number"
                  value={fundAmount}
                  onChange={(e) => setFundAmount(e.target.value)}
                  placeholder="10000.00"
                  min="0"
                  step="0.01"
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Period</label>
                <select
                  value={fundPeriodId}
                  onChange={(e) => setFundPeriodId(e.target.value)}
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                >
                  <option value="">Select period...</option>
                  {periods
                    .filter((p) => p.status === 'OPEN')
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.periodType} {new Date(p.startDate).toLocaleDateString('en-AU')} -{' '}
                        {new Date(p.endDate).toLocaleDateString('en-AU')}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <div className="mt-4">
              <Button onClick={handleFundClick} disabled={fundAccount.isPending}>
                {fundAccount.isPending ? 'Processing...' : 'Fund Account'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Account Table */}
      <Card>
        <CardHeader>
          <CardTitle>Trust Account Balances</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingAccounts ? (
            <p className="text-muted-foreground text-sm">Loading accounts...</p>
          ) : accounts.length === 0 ? (
            <EmptyState
              icon={Vault}
              title="No trust accounts yet"
              description="Create a designated trust account to set aside PAYGW, GST or Super for each period."
              action={
                isReadOnly
                  ? undefined
                  : {
                      label: 'Create Account',
                      onClick: () => {
                        setShowCreateForm(true);
                        setShowFundForm(false);
                      },
                    }
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Trust accounts">
                <caption className="sr-only">
                  Trust account details with account code, name, and balance
                </caption>
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-2 font-medium">Code</th>
                    <th className="pb-2 font-medium">Name</th>
                    <th className="pb-2 font-medium text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account) => {
                    const isExpanded = expandedAccountId === account.accountId;
                    return (
                      <React.Fragment key={account.accountId}>
                        <tr
                          className={`border-b cursor-pointer hover:bg-muted/50 ${isExpanded ? 'bg-muted/30' : ''}`}
                          onClick={() =>
                            setExpandedAccountId(isExpanded ? null : account.accountId)
                          }
                        >
                          <td className="py-2 font-mono">{account.code}</td>
                          <td className="py-2">{account.name}</td>
                          <td className="py-2 text-right font-medium">
                            {formatCurrency(account.balanceCents)}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="border-b bg-muted/20">
                            <td colSpan={3} className="px-4 py-3">
                              <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-2 text-sm">
                                <div>
                                  <span className="text-muted-foreground text-xs">
                                    Account Name
                                  </span>
                                  <p className="font-medium">{account.name}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground text-xs">Balance</span>
                                  <p className="font-medium">
                                    {formatCurrency(account.balanceCents)}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground text-xs">
                                    Account Code
                                  </span>
                                  <p className="font-mono">{account.code}</p>
                                </div>
                                <div className="col-span-2 md:col-span-3">
                                  <span className="text-muted-foreground text-xs">Account ID</span>
                                  <p className="font-mono text-xs">{account.accountId}</p>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Balance Trend Chart */}
      {chartData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Trust Account Balances</CardTitle>
          </CardHeader>
          <CardContent>
            <AccessibleChart
              label="Trust Account Balances"
              tableData={chartData.map((d) => ({ label: d.name, value: d.balance }))}
            >
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    formatter={(value: any) => [
                      `$${Number(value).toLocaleString('en-AU', { minimumFractionDigits: 2 })}`,
                      'Balance',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="balance"
                    stroke={COLORS.blue}
                    fill={`${COLORS.blue}30`}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </AccessibleChart>
          </CardContent>
        </Card>
      )}

      {/* Fund confirmation (focus-trapped, simulated) */}
      <IrreversibleActionModal
        isOpen={showFundConfirm}
        onClose={() => setShowFundConfirm(false)}
        title={SIMULATION_MODE ? 'Confirm funding (simulated)' : 'Confirm funding'}
        description={fundAccountName ? `Funding ${fundAccountName}` : undefined}
        scope={{
          accountsCount: 1,
          totalCreditsCents: fundAmount ? Math.round(parseFloat(fundAmount) * 100) : 0,
        }}
        warningLevel="warning"
        warningMessage={
          SIMULATION_MODE
            ? `This will move ${fundAmount ? formatCurrency(Math.round(parseFloat(fundAmount) * 100)) : ''} into this trust account. ${SIMULATED_ACTION_NOTE}`
            : `This will move ${fundAmount ? formatCurrency(Math.round(parseFloat(fundAmount) * 100)) : ''} into this trust account.`
        }
        confirmLabel={fundAccount.isPending ? 'Processing...' : 'Fund Account'}
        onConfirm={handleFund}
      />
    </div>
  );
}
