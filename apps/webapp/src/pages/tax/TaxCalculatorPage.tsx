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

type TaxType =
  | 'PAYGW'
  | 'GST'
  | 'SUPER'
  | 'FBT'
  | 'MEDICARE'
  | 'PAYGI'
  | 'FTC'
  | 'WET'
  | 'LCT'
  | 'PAYROLL_TAX';

const TAX_TYPE_LABELS: Record<TaxType, string> = {
  PAYGW: 'PAYGW',
  GST: 'GST',
  SUPER: 'Super',
  FBT: 'FBT',
  MEDICARE: 'Medicare',
  PAYGI: 'PAYGI',
  FTC: 'FTC',
  WET: 'WET',
  LCT: 'LCT',
  PAYROLL_TAX: 'Payroll',
};

interface CalcResult {
  taxType: string;
  inputAmountCents: number;
  taxAmountCents: number;
  effectiveRate: number;
  breakdown?: Record<string, unknown>;
}

export function TaxCalculatorPage() {
  const client = useApiClient();
  const { gstRate, superRate, fbtRate, medicareRate } = useTaxSpec();
  const pageContext = getAtoPageContext({ gst: gstRate, super: superRate });
  const [taxType, setTaxType] = useState<TaxType>('PAYGW');
  const [amountDollars, setAmountDollars] = useState('');
  const [payPeriod, setPayPeriod] = useState<'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'QUARTERLY'>(
    'MONTHLY',
  );
  const [claimsTaxFree, setClaimsTaxFree] = useState(true);
  const [hasHelpDebt, setHasHelpDebt] = useState(false);
  const [hasSfssDebt, setHasSfssDebt] = useState(false);
  const [extraWithholding, setExtraWithholding] = useState('');
  const [isNonResident, setIsNonResident] = useState(false);
  const [isGstInclusive, setIsGstInclusive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [error, setError] = useState('');
  const [grossUpType, setGrossUpType] = useState<1 | 2>(2);
  const [medicareCategory, setMedicareCategory] = useState<'full' | 'half' | 'exempt'>('full');
  const [hasPrivateHealthInsurance, setHasPrivateHealthInsurance] = useState(false);
  const [paygiMethod, setPaygiMethod] = useState<'rate' | 'amount'>('rate');
  const [instalmentRate, setInstalmentRate] = useState('');
  const [instalmentAmountDollars, setInstalmentAmountDollars] = useState('');
  const [isVariedRate, setIsVariedRate] = useState(false);
  const [litres, setLitres] = useState('');
  const [fuelType, setFuelType] = useState<'DIESEL' | 'PETROL' | 'LPG'>('DIESEL');
  const [ftcUseType, setFtcUseType] = useState<'on-road' | 'off-road'>('off-road');
  const [claimProducerRebate, setClaimProducerRebate] = useState(false);
  const [isFuelEfficient, setIsFuelEfficient] = useState(false);
  const [jurisdiction, setJurisdiction] = useState<string>('NSW');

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
        options.claimsTaxFreeThreshold = isNonResident ? false : claimsTaxFree;
        options.hasHelpDebt = hasHelpDebt;
        options.hasSfssDebt = hasSfssDebt;
        if (extraWithholding && parseFloat(extraWithholding) > 0) {
          options.extraWithholdingCents = Math.round(parseFloat(extraWithholding) * 100);
        }
      } else if (taxType === 'GST') {
        options.isGstInclusive = isGstInclusive;
      } else if (taxType === 'FBT') {
        options.grossUpType = grossUpType;
      } else if (taxType === 'MEDICARE') {
        options.medicareCategory = medicareCategory;
        options.hasPrivateHealthInsurance = hasPrivateHealthInsurance;
      } else if (taxType === 'PAYGI') {
        options.paygiMethod = paygiMethod;
        if (paygiMethod === 'rate') {
          options.instalmentRate = parseFloat(instalmentRate) || 0;
          options.isVariedRate = isVariedRate;
        } else {
          options.instalmentAmountCents = Math.round(parseFloat(instalmentAmountDollars) * 100);
        }
      } else if (taxType === 'FTC') {
        options.litres = parseFloat(litres) || 0;
        options.fuelType = fuelType;
        options.ftcUseType = ftcUseType;
      } else if (taxType === 'WET') {
        options.claimProducerRebate = claimProducerRebate;
      } else if (taxType === 'LCT') {
        options.isFuelEfficient = isFuelEfficient;
      } else if (taxType === 'PAYROLL_TAX') {
        options.jurisdiction = jurisdiction;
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
            Calculate all 10 Australian tax types: PAYGW, GST, Super, FBT, Medicare, PAYGI, FTC,
            WET, LCT, and Payroll Tax.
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
              <div className="flex flex-wrap gap-2" role="group" aria-label="Tax type selection">
                {(Object.keys(TAX_TYPE_LABELS) as TaxType[]).map((t) => (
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
                    {TAX_TYPE_LABELS[t]}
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
                    : taxType === 'FBT'
                      ? 'Taxable Value ($)'
                      : taxType === 'MEDICARE'
                        ? 'Annual Income ($)'
                        : taxType === 'PAYGI'
                          ? 'Instalment Income ($)'
                          : taxType === 'FTC'
                            ? 'Fuel Cost ($)'
                            : taxType === 'WET'
                              ? 'Assessable Dealings ($)'
                              : taxType === 'LCT'
                                ? 'Car Value ($)'
                                : taxType === 'PAYROLL_TAX'
                                  ? 'Annual Payroll ($)'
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

                <div className="space-y-2">
                  <p className="text-sm font-medium">Employee Status</p>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={isNonResident}
                      onChange={(e) => {
                        setIsNonResident(e.target.checked);
                        if (e.target.checked) setClaimsTaxFree(false);
                      }}
                      className="rounded border"
                    />
                    Foreign resident (no tax-free threshold)
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={claimsTaxFree}
                      disabled={isNonResident}
                      onChange={(e) => setClaimsTaxFree(e.target.checked)}
                      className="rounded border"
                    />
                    Claims tax-free threshold (TFN declaration)
                  </label>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium">Study &amp; Training Loans (Schedule 8)</p>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={hasHelpDebt}
                      onChange={(e) => setHasHelpDebt(e.target.checked)}
                      className="rounded border"
                    />
                    Has HELP / HECS-HELP / VET Student debt
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={hasSfssDebt}
                      onChange={(e) => setHasSfssDebt(e.target.checked)}
                      className="rounded border"
                    />
                    Has SFSS (Student Financial Supplement Scheme) debt
                  </label>
                </div>

                <div>
                  <label htmlFor="extra-withholding" className="block text-sm font-medium mb-1">
                    Extra Withholding per Period ($)
                  </label>
                  <input
                    id="extra-withholding"
                    type="number"
                    step="1"
                    min="0"
                    value={extraWithholding}
                    onChange={(e) => setExtraWithholding(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Additional amount requested by employee on TFN declaration
                  </p>
                </div>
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

            {/* FBT Options */}
            {taxType === 'FBT' && (
              <div>
                <label htmlFor="gross-up-type" className="block text-sm font-medium mb-1">
                  Gross-up Type
                </label>
                <select
                  id="gross-up-type"
                  value={grossUpType}
                  onChange={(e) => setGrossUpType(Number(e.target.value) as 1 | 2)}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                >
                  <option value={1}>Type 1 (GST credits available)</option>
                  <option value={2}>Type 2 (no GST credits)</option>
                </select>
              </div>
            )}

            {/* Medicare Options */}
            {taxType === 'MEDICARE' && (
              <>
                <div>
                  <label htmlFor="medicare-category" className="block text-sm font-medium mb-1">
                    Category
                  </label>
                  <select
                    id="medicare-category"
                    value={medicareCategory}
                    onChange={(e) =>
                      setMedicareCategory(e.target.value as 'full' | 'half' | 'exempt')
                    }
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  >
                    <option value="full">Full rate (2%)</option>
                    <option value="half">Half rate (1%)</option>
                    <option value="exempt">Exempt</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={hasPrivateHealthInsurance}
                    onChange={(e) => setHasPrivateHealthInsurance(e.target.checked)}
                    className="rounded border"
                  />
                  Has private health insurance
                </label>
              </>
            )}

            {/* PAYGI Options */}
            {taxType === 'PAYGI' && (
              <>
                <div>
                  <label htmlFor="paygi-method" className="block text-sm font-medium mb-1">
                    Method
                  </label>
                  <select
                    id="paygi-method"
                    value={paygiMethod}
                    onChange={(e) => setPaygiMethod(e.target.value as 'rate' | 'amount')}
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  >
                    <option value="rate">Rate method</option>
                    <option value="amount">Amount method</option>
                  </select>
                </div>
                {paygiMethod === 'rate' ? (
                  <>
                    <div>
                      <label htmlFor="instalment-rate" className="block text-sm font-medium mb-1">
                        Instalment Rate (%)
                      </label>
                      <input
                        id="instalment-rate"
                        type="number"
                        step="0.01"
                        value={instalmentRate}
                        onChange={(e) => setInstalmentRate(e.target.value)}
                        placeholder="e.g. 4.00"
                        className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={isVariedRate}
                        onChange={(e) => setIsVariedRate(e.target.checked)}
                        className="rounded border"
                      />
                      Varied rate (no GDP uplift)
                    </label>
                  </>
                ) : (
                  <div>
                    <label htmlFor="instalment-amount" className="block text-sm font-medium mb-1">
                      Fixed Instalment Amount ($)
                    </label>
                    <input
                      id="instalment-amount"
                      type="number"
                      step="0.01"
                      value={instalmentAmountDollars}
                      onChange={(e) => setInstalmentAmountDollars(e.target.value)}
                      placeholder="e.g. 2000.00"
                      className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                    />
                  </div>
                )}
              </>
            )}

            {/* FTC Options */}
            {taxType === 'FTC' && (
              <>
                <div>
                  <label htmlFor="ftc-litres" className="block text-sm font-medium mb-1">
                    Litres of Fuel
                  </label>
                  <input
                    id="ftc-litres"
                    type="number"
                    step="0.1"
                    value={litres}
                    onChange={(e) => setLitres(e.target.value)}
                    placeholder="e.g. 5000"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  />
                </div>
                <div>
                  <label htmlFor="fuel-type" className="block text-sm font-medium mb-1">
                    Fuel Type
                  </label>
                  <select
                    id="fuel-type"
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value as 'DIESEL' | 'PETROL' | 'LPG')}
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  >
                    <option value="DIESEL">Diesel</option>
                    <option value="PETROL">Petrol</option>
                    <option value="LPG">LPG</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ftc-use-type" className="block text-sm font-medium mb-1">
                    Use Type
                  </label>
                  <select
                    id="ftc-use-type"
                    value={ftcUseType}
                    onChange={(e) => setFtcUseType(e.target.value as 'on-road' | 'off-road')}
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  >
                    <option value="off-road">Off-road / Heavy vehicle</option>
                    <option value="on-road">On-road (light vehicle)</option>
                  </select>
                </div>
              </>
            )}

            {/* WET Options */}
            {taxType === 'WET' && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={claimProducerRebate}
                  onChange={(e) => setClaimProducerRebate(e.target.checked)}
                  className="rounded border"
                />
                Claim producer rebate (capped at $350,000/year)
              </label>
            )}

            {/* LCT Options */}
            {taxType === 'LCT' && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isFuelEfficient}
                  onChange={(e) => setIsFuelEfficient(e.target.checked)}
                  className="rounded border"
                />
                Fuel-efficient vehicle (higher threshold)
              </label>
            )}

            {/* Payroll Tax Options */}
            {taxType === 'PAYROLL_TAX' && (
              <div>
                <label htmlFor="jurisdiction" className="block text-sm font-medium mb-1">
                  State / Territory
                </label>
                <select
                  id="jurisdiction"
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                >
                  <option value="NSW">New South Wales</option>
                  <option value="VIC">Victoria</option>
                  <option value="QLD">Queensland</option>
                  <option value="WA">Western Australia</option>
                  <option value="SA">South Australia</option>
                  <option value="TAS">Tasmania</option>
                  <option value="ACT">ACT</option>
                  <option value="NT">Northern Territory</option>
                </select>
              </div>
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
                  <p className="text-sm text-muted-foreground">Total Withholding</p>
                  <p className="text-2xl font-bold text-primary">
                    {formatCurrency(result.taxAmountCents)}
                  </p>
                </div>

                {/* PAYGW Breakdown */}
                {result.taxType === 'PAYGW' && result.breakdown && (
                  <div className="rounded-lg border p-4 space-y-2">
                    <p className="text-sm font-medium">Withholding Breakdown</p>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Base PAYGW (NAT 1004)</span>
                      <span>
                        {formatCurrency(
                          result.taxAmountCents -
                            ((result.breakdown.studyLoanRepaymentCents as number) ?? 0) -
                            ((result.breakdown.extraWithholdingCents as number) ?? 0),
                        )}
                      </span>
                    </div>
                    {((result.breakdown.studyLoanRepaymentCents as number) ?? 0) > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">STSL Component (Schedule 8)</span>
                        <span>
                          {formatCurrency(result.breakdown.studyLoanRepaymentCents as number)}
                        </span>
                      </div>
                    )}
                    {((result.breakdown.extraWithholdingCents as number) ?? 0) > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Extra Withholding</span>
                        <span>
                          {formatCurrency(result.breakdown.extraWithholdingCents as number)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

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
          Calculations use ATO-published rates (NAT 1004 for PAYGW, {gstRate}% GST, {superRate}%
          Super, {fbtRate}% FBT, {medicareRate}% Medicare, 29% WET, 33% LCT). Fuel Tax Credits and
          Payroll Tax use current financial year rates. Results are for estimation only — consult
          your tax agent for compliance purposes.
        </p>
      </div>

      <LegalDisclaimer />
    </div>
  );
}
