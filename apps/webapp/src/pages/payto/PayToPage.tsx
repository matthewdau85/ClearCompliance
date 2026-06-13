// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PayTo Management Page
 *
 * Manage PayTo agreements and view payment history.
 * Supports creating mandates, revoking agreements, and submitting payments.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  usePayToAgreements,
  useCreatePayToAgreement,
  useUpdatePayToAgreement,
  usePayToPayments,
  useApiClient,
} from '@/api/hooks';
import {
  useToast,
  ATOBanner,
  LegalDisclaimer,
  ATO_PAGE_CONTEXT,
  DetailPanel,
  DetailRow,
  SimulatedBadge,
} from '@/components/shared';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { formatCurrency, formatLabel, formatDate } from '@/lib/utils';
import { SIMULATION_MODE } from '@/lib/trialConfig';
// PayToAgreement and PayToPayment types inferred from hook return values
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { AccessibleChart } from '@/components/ui/AccessibleChart';
import { CHART_COLORS as COLORS } from '@/lib/chartColors';

const STATUS_PIE_COLORS = [COLORS.green, COLORS.amber, COLORS.red, COLORS.slate, COLORS.purple];

const statusVariant: Record<string, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  ACTIVE: 'success',
  PENDING: 'warning',
  REVOKED: 'destructive',
  SETTLED: 'success',
  FAILED: 'destructive',
};

const PROVIDERS = ['MONOOVA', 'ZEPTO', 'MOCK'] as const;
const FREQUENCIES = ['QUARTERLY', 'MONTHLY', 'AD_HOC'] as const;

export function PayToPage() {
  const client = useApiClient();
  const isReadOnly = useIsReadOnly();
  const { success, error: showError } = useToast();

  const { data: agreementsData, isLoading: loadingAgreements } = usePayToAgreements(client);
  const { data: paymentsData, isLoading: loadingPayments } = usePayToPayments(client);
  const createAgreement = useCreatePayToAgreement(client);
  const updateAgreement = useUpdatePayToAgreement(client);

  const agreements = agreementsData?.agreements ?? [];
  const payments = paymentsData?.payments ?? [];

  // Detail panel state — store IDs, derive objects from cache
  const [selectedAgreementId, setSelectedAgreementId] = useState<string | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const selectedAgreement = useMemo(
    () => agreements.find((a) => a.id === selectedAgreementId) ?? null,
    [agreements, selectedAgreementId],
  );
  const selectedPayment = useMemo(
    () => payments.find((p) => p.id === selectedPaymentId) ?? null,
    [payments, selectedPaymentId],
  );

  // Form state
  const [provider, setProvider] = useState<string>('MONOOVA');
  const [debtorName, setDebtorName] = useState('');
  const [bsb, setBsb] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [frequency, setFrequency] = useState<string>('QUARTERLY');

  // Payment status distribution for pie chart
  const paymentStatusData = useMemo(() => {
    const counts: Record<string, number> = {};
    payments.forEach((p) => {
      counts[p.status] = (counts[p.status] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name: formatLabel(name), value }));
  }, [payments]);

  // Monthly payment amounts for bar chart
  const monthlyPaymentData = useMemo(() => {
    const byMonth: Record<string, number> = {};
    payments.forEach((p) => {
      const date = new Date(p.createdAt);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      byMonth[key] = (byMonth[key] || 0) + p.amountCents;
    });
    return Object.entries(byMonth)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, amountCents]) => ({
        month,
        amount: amountCents / 100,
      }));
  }, [payments]);

  const handleCreate = async () => {
    if (!debtorName || !bsb || !accountNumber || !maxAmount) {
      showError('Validation Error', 'All fields are required');
      return;
    }
    try {
      await createAgreement.mutateAsync({
        provider,
        debtorName,
        debtorBSB: bsb,
        debtorAccountNumber: accountNumber,
        maxAmountCents: Math.round(parseFloat(maxAmount) * 100),
        frequency,
      });
      success('Agreement Created', 'PayTo agreement has been created successfully');
      setDebtorName('');
      setBsb('');
      setAccountNumber('');
      setMaxAmount('');
    } catch (err) {
      showError('Failed to Create', err instanceof Error ? err.message : 'Unknown error');
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      await updateAgreement.mutateAsync({ id, data: { status: 'REVOKED' } });
      success('Agreement Revoked', 'The PayTo agreement has been revoked');
    } catch (err) {
      showError('Failed to Revoke', err instanceof Error ? err.message : 'Unknown error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          PayTo Agreements
          <SimulatedBadge />
        </h1>
        <p className="text-muted-foreground">
          {SIMULATION_MODE
            ? 'Preview automatic payments for your ATO tax bills using PayTo. During the simulation trial these agreements are mocked — no real direct debit is created and no money moves.'
            : 'Set up automatic payments for your ATO tax bills using PayTo.'}
        </p>
      </div>

      <ATOBanner
        variant="info"
        title={ATO_PAGE_CONTEXT.payto.title}
        message={ATO_PAGE_CONTEXT.payto.message}
        atoLink={ATO_PAGE_CONTEXT.payto.atoLink}
      />

      {/* Agreements Card */}
      <Card>
        <CardHeader>
          <CardTitle>Active Agreements</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingAgreements ? (
            <p className="text-muted-foreground text-sm">Loading agreements...</p>
          ) : agreements.length === 0 ? (
            <p className="text-muted-foreground text-sm">No PayTo agreements found.</p>
          ) : (
            <div className="space-y-3">
              {agreements.map((agreement) => (
                <div
                  key={agreement.id}
                  className="flex items-center justify-between p-3 border rounded-lg cursor-pointer hover:bg-muted/50"
                  onClick={() => setSelectedAgreementId(agreement.id)}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{agreement.debtorName}</span>
                      <Badge variant={statusVariant[agreement.status] || 'secondary'}>
                        {formatLabel(agreement.status)}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground flex flex-wrap gap-x-1 gap-y-0.5">
                      <span>Provider: {formatLabel(agreement.provider)}</span>
                      <span className="hidden sm:inline">|</span>
                      <span>
                        BSB: {agreement.debtorBSB} / Account: {agreement.debtorAccountNumber}
                      </span>
                      <span className="hidden sm:inline">|</span>
                      <span>Max: {formatCurrency(agreement.maxAmountCents)}</span>
                      <span className="hidden sm:inline">|</span>
                      <span>Frequency: {formatLabel(agreement.frequency)}</span>
                    </div>
                  </div>
                  {!isReadOnly && agreement.status === 'ACTIVE' && (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRevoke(agreement.id);
                      }}
                      disabled={updateAgreement.isPending}
                    >
                      Revoke
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Agreement — OWNER/ADMIN only */}
      {!isReadOnly && (
        <Card>
          <CardHeader>
            <CardTitle>Create Agreement</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Provider</label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                >
                  {PROVIDERS.map((p) => (
                    <option key={p} value={p}>
                      {formatLabel(p)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Debtor Name</label>
                <input
                  type="text"
                  value={debtorName}
                  onChange={(e) => setDebtorName(e.target.value)}
                  placeholder="Business name"
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">BSB</label>
                <input
                  type="text"
                  value={bsb}
                  onChange={(e) => setBsb(e.target.value)}
                  placeholder="063-021"
                  maxLength={7}
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Account Number</label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="12345678"
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Max Amount ($)</label>
                <input
                  type="number"
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  placeholder="500000.00"
                  min="0"
                  step="0.01"
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Frequency</label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                >
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f}>
                      {formatLabel(f)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-4">
              <Button onClick={handleCreate} disabled={createAgreement.isPending}>
                {createAgreement.isPending ? 'Creating...' : 'Create Agreement'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payments Table */}
      <Card>
        <CardHeader>
          <CardTitle>Payment History</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingPayments ? (
            <p className="text-muted-foreground text-sm">Loading payments...</p>
          ) : payments.length === 0 ? (
            <p className="text-muted-foreground text-sm">No PayTo payments found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="PayTo payments">
                <caption className="sr-only">
                  PayTo payment history with date, amount, BAS reference, and status
                </caption>
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-2 font-medium">Date</th>
                    <th className="pb-2 font-medium">Amount</th>
                    <th className="pb-2 font-medium">BAS Ref</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 font-medium">Payment Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="border-b cursor-pointer hover:bg-muted/50"
                      onClick={() => setSelectedPaymentId(payment.id)}
                    >
                      <td className="py-2">
                        {new Date(payment.createdAt).toLocaleDateString('en-AU')}
                      </td>
                      <td className="py-2">{formatCurrency(payment.amountCents)}</td>
                      <td className="py-2 text-muted-foreground">{payment.basReturnId || '-'}</td>
                      <td className="py-2">
                        <Badge variant={statusVariant[payment.status] || 'secondary'}>
                          {formatLabel(payment.status)}
                        </Badge>
                      </td>
                      <td className="py-2 text-muted-foreground font-mono text-xs">
                        {payment.paymentRef || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Charts */}
      {payments.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Payment Status Distribution */}
          <Card>
            <CardHeader>
              <CardTitle>Payment Status Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <AccessibleChart
                label="Payment Status Distribution"
                tableData={paymentStatusData.map((d) => ({ label: d.name, value: d.value }))}
              >
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={paymentStatusData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }: any) => {
                        const p = ((percent ?? 0) * 100).toFixed(0);
                        const n = name.length > 10 ? name.slice(0, 9) + '\u2026' : name;
                        return `${n} ${p}%`;
                      }}
                      style={{ fontSize: 10 }}
                      outerRadius={100}
                      dataKey="value"
                    >
                      {paymentStatusData.map((_entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={STATUS_PIE_COLORS[index % STATUS_PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </AccessibleChart>
            </CardContent>
          </Card>

          {/* Monthly Payment Amounts */}
          <Card>
            <CardHeader>
              <CardTitle>Payment Amounts by Month</CardTitle>
            </CardHeader>
            <CardContent>
              <AccessibleChart
                label="Payment Amounts by Month"
                tableData={monthlyPaymentData.map((d) => ({ label: d.month, value: d.amount }))}
              >
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={monthlyPaymentData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      formatter={(value: any) => [
                        `$${Number(value).toLocaleString('en-AU', { minimumFractionDigits: 2 })}`,
                        'Amount',
                      ]}
                    />
                    <Bar dataKey="amount" fill={COLORS.blue} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </AccessibleChart>
            </CardContent>
          </Card>
        </div>
      )}

      <LegalDisclaimer />

      {/* Agreement Detail Panel */}
      <DetailPanel
        open={!!selectedAgreement}
        onClose={() => setSelectedAgreementId(null)}
        title="Agreement Detail"
      >
        {selectedAgreement && (
          <dl>
            <DetailRow label="Debtor Name" value={selectedAgreement.debtorName} />
            <DetailRow
              label="Status"
              value={
                <Badge variant={statusVariant[selectedAgreement.status] || 'secondary'}>
                  {formatLabel(selectedAgreement.status)}
                </Badge>
              }
            />
            <DetailRow label="Provider" value={formatLabel(selectedAgreement.provider)} />
            <DetailRow label="BSB" value={selectedAgreement.debtorBSB} mono />
            <DetailRow label="Account Number" value={selectedAgreement.debtorAccountNumber} mono />
            <DetailRow
              label="Max Amount"
              value={formatCurrency(selectedAgreement.maxAmountCents)}
            />
            <DetailRow label="Frequency" value={formatLabel(selectedAgreement.frequency)} />
            <DetailRow label="Mandate ID" value={selectedAgreement.mandateId} mono />
            <DetailRow label="Created" value={formatDate(selectedAgreement.createdAt)} />
            <DetailRow label="Updated" value={formatDate(selectedAgreement.updatedAt)} />
            <DetailRow label="Agreement ID" value={selectedAgreement.id} mono />
          </dl>
        )}
      </DetailPanel>

      {/* Payment Detail Panel */}
      <DetailPanel
        open={!!selectedPayment}
        onClose={() => setSelectedPaymentId(null)}
        title="Payment Detail"
      >
        {selectedPayment && (
          <dl>
            <DetailRow label="Amount" value={formatCurrency(selectedPayment.amountCents)} />
            <DetailRow
              label="Status"
              value={
                <Badge variant={statusVariant[selectedPayment.status] || 'secondary'}>
                  {formatLabel(selectedPayment.status)}
                </Badge>
              }
            />
            <DetailRow label="Payment Ref" value={selectedPayment.paymentRef || '-'} mono />
            <DetailRow label="BAS Return ID" value={selectedPayment.basReturnId || '-'} mono />
            <DetailRow label="Agreement ID" value={selectedPayment.agreementId} mono />
            {selectedPayment.submittedAt && (
              <DetailRow label="Submitted At" value={formatDate(selectedPayment.submittedAt)} />
            )}
            {selectedPayment.settledAt && (
              <DetailRow label="Settled At" value={formatDate(selectedPayment.settledAt)} />
            )}
            {selectedPayment.failedReason && (
              <DetailRow label="Failed Reason" value={selectedPayment.failedReason} />
            )}
            <DetailRow label="Created" value={formatDate(selectedPayment.createdAt)} />
            <DetailRow label="Updated" value={formatDate(selectedPayment.updatedAt)} />
            <DetailRow label="Payment ID" value={selectedPayment.id} mono />
          </dl>
        )}
      </DetailPanel>
    </div>
  );
}
