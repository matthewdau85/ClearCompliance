/**
 * Tax Calculator Page
 *
 * Interactive calculator for PAYGW, GST, and Super tax calculations.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { HelpPanel, ATOBanner, LegalDisclaimer, getAtoPageContext } from '@/components/shared';
import { useApiClient } from '@/api/hooks';
import { useTaxSpec } from '@/contexts/TaxSpecContext';
import { formatCurrency } from '@/lib/utils';

type TaxType = 'PAYGW' | 'GST' | 'SUPER';

interface CalcResult {
  taxType: string;
  inputAmountCents: number;
  taxAmountCents: number;
  effectiveRate: number;
  breakdown?: Record<string, unknown>;
}

export function TaxCalculatorPage() {
  const client = useApiClient();
  const { gstRate, superRate } = useTaxSpec();
  const pageContext = getAtoPageContext({ gst: gstRate, super: superRate });
  const [taxType, setTaxType] = useState<TaxType>('PAYGW');
  const [amountDollars, setAmountDollars] = useState('');
  const [payPeriod, setPayPeriod] = useState<'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'QUARTERLY'>(
    'MONTHLY',
  );
  const [claimsTaxFree, setClaimsTaxFree] = useState(true);
  const [isGstInclusive, setIsGstInclusive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [error, setError] = useState('');

  const handleCalculate = async () => {
    if (!amountDollars || isNaN(parseFloat(amountDollars))) {
      setError('Enter a valid amount');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const amountCents = Math.round(parseFloat(amountDollars) * 100);
      const options: Record<string, unknown> = {};

      if (taxType === 'PAYGW') {
        options.payPeriod = payPeriod;
        options.claimsTaxFreeThreshold = claimsTaxFree;
      } else if (taxType === 'GST') {
        options.isGstInclusive = isGstInclusive;
      }

      const response = await client.calculateTax({
        taxType,
        amountCents,
        effectiveDate: new Date().toISOString().slice(0, 10),
        options,
      });

      setResult(response.calculation as CalcResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Calculation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tax Calculator</h1>
          <p className="text-muted-foreground">
            Calculate PAYGW withholding, GST, and Superannuation amounts.
          </p>
        </div>
        <HelpPanel pageId="tax" />
      </div>

      <ATOBanner
        variant="info"
        title={pageContext.taxCalculator.title}
        message={pageContext.taxCalculator.message}
        atoLink={pageContext.taxCalculator.atoLink}
      />

      <div className="grid gap-6 md:grid-cols-2">
        {/* Input Panel */}
        <Card>
          <CardHeader>
            <CardTitle>Calculation Input</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Tax Type */}
            <fieldset>
              <legend className="block text-sm font-medium mb-2">Tax Type</legend>
              <div className="flex gap-2" role="group" aria-label="Tax type selection">
                {(['PAYGW', 'GST', 'SUPER'] as TaxType[]).map((t) => (
                  <Button
                    key={t}
                    variant={taxType === t ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setTaxType(t);
                      setAmountDollars('');
                      setResult(null);
                    }}
                  >
                    {t}
                  </Button>
                ))}
              </div>
            </fieldset>

            {/* Amount */}
            <div>
              <label htmlFor="calc-amount" className="block text-sm font-medium mb-1">
                {taxType === 'PAYGW'
                  ? 'Gross Pay ($)'
                  : taxType === 'GST'
                    ? 'Sale Amount ($)'
                    : 'Base Salary ($)'}
              </label>
              <input
                id="calc-amount"
                type="number"
                step="0.01"
                value={amountDollars}
                onChange={(e) => setAmountDollars(e.target.value)}
                placeholder="e.g. 5000.00"
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                aria-required="true"
              />
            </div>

            {/* PAYGW Options */}
            {taxType === 'PAYGW' && (
              <>
                <div>
                  <label htmlFor="pay-period" className="block text-sm font-medium mb-1">
                    Pay Period
                  </label>
                  <select
                    id="pay-period"
                    value={payPeriod}
                    onChange={(e) => setPayPeriod(e.target.value as typeof payPeriod)}
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  >
                    <option value="WEEKLY">Weekly</option>
                    <option value="FORTNIGHTLY">Fortnightly</option>
                    <option value="MONTHLY">Monthly</option>
                    <option value="QUARTERLY">Quarterly</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={claimsTaxFree}
                    onChange={(e) => setClaimsTaxFree(e.target.checked)}
                    className="rounded border"
                  />
                  Claims tax-free threshold
                </label>
              </>
            )}

            {/* GST Options */}
            {taxType === 'GST' && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isGstInclusive}
                  onChange={(e) => setIsGstInclusive(e.target.checked)}
                  className="rounded border"
                />
                Amount is GST-inclusive
              </label>
            )}

            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}

            <Button
              onClick={handleCalculate}
              disabled={loading || !amountDollars}
              loading={loading}
            >
              Calculate
            </Button>
          </CardContent>
        </Card>

        {/* Result Panel */}
        <Card>
          <CardHeader>
            <CardTitle>Result</CardTitle>
          </CardHeader>
          <CardContent>
            {!result ? (
              <p className="text-muted-foreground text-sm">
                Enter an amount and click Calculate to see the result.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">Tax Type</p>
                  <Badge className="mt-1">{result.taxType}</Badge>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">Input Amount</p>
                  <p className="text-xl font-bold">{formatCurrency(result.inputAmountCents)}</p>
                </div>
                <div className="rounded-lg border p-4 bg-primary/5">
                  <p className="text-sm text-muted-foreground">Tax Amount</p>
                  <p className="text-2xl font-bold text-primary">
                    {formatCurrency(result.taxAmountCents)}
                  </p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">Effective Rate</p>
                  <p className="text-xl font-bold">{(result.effectiveRate * 100).toFixed(2)}%</p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">Net Amount</p>
                  <p className="text-xl font-bold">
                    {formatCurrency(result.inputAmountCents - result.taxAmountCents)}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div
        className="rounded-lg border border-blue-300 bg-blue-50 dark:bg-blue-950/20 dark:border-blue-700 p-4"
        role="note"
      >
        <p className="text-sm text-blue-800 dark:text-blue-300">
          Calculations use ATO-published rates (NAT 1004 Schedule 1 for PAYGW, {gstRate}% for GST,{' '}
          {superRate}% for Super Guarantee). Results are for estimation only — consult your tax
          agent for compliance purposes.
        </p>
      </div>

      <LegalDisclaimer />
    </div>
  );
}
