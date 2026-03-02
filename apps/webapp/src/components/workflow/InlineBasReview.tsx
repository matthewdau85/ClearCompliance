// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Inline BAS Review
 *
 * Read-only BAS field grid with adjustment inputs for the 14 adjustable
 * fields (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C).
 * Used in workflow step 4 for in-page BAS review.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, ArrowRight, CheckCircle, Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { useApiClient, useUpdateBasAdjustments } from '@/api/hooks';

interface BasFieldValue {
  label: string;
  key: string;
  valueCents: number;
  adjustable?: boolean;
}

interface InlineBasReviewProps {
  basId: string;
  status: string;
  totalPayableCents: number;
  gstPayableCents: number;
  w4TotalPAYGWCents: number;
  label1AGSTOnSalesCents: number;
  label1BGSTPurchasesCents: number;
  t9InstalmentAmountCents: number;
  /** Called after adjustment save to refresh data */
  onAdjustmentSaved?: () => void;
}

const KEY_FIELDS: BasFieldValue[] = [
  { label: 'W4 — PAYGW Total', key: 'w4', valueCents: 0 },
  { label: '1A — GST on Sales', key: '1a', valueCents: 0 },
  { label: '1B — GST on Purchases', key: '1b', valueCents: 0 },
  { label: 'GST Payable', key: 'gst', valueCents: 0 },
  { label: 'T9 — PAYG Instalment', key: 't9', valueCents: 0 },
];

const ADJUSTABLE_FIELDS: Array<{
  label: string;
  apiKey: string;
  description: string;
}> = [
  {
    label: 'G2 — Export Sales',
    apiKey: 'g2ExportSalesCents',
    description: 'GST-free export sales',
  },
  {
    label: 'G3 — Other GST-Free',
    apiKey: 'g3OtherGSTFreeCents',
    description: 'Other GST-free supplies',
  },
  {
    label: 'G4 — Input Taxed Sales',
    apiKey: 'g4InputTaxedSalesCents',
    description: 'Input taxed sales',
  },
  {
    label: 'G7 — Adjustments',
    apiKey: 'g7AdjustmentsCents',
    description: 'GST adjustments on sales',
  },
  {
    label: 'G9 — Export w/ GST',
    apiKey: 'g9ExportWithGSTCents',
    description: 'Exports including GST',
  },
  {
    label: 'G10 — Capital Purchases',
    apiKey: 'g10CapitalPurchasesCents',
    description: 'Capital purchases',
  },
  {
    label: 'G13 — Input Taxed Purch.',
    apiKey: 'g13InputTaxedPurchasesCents',
    description: 'Input taxed purchases',
  },
  {
    label: 'G15 — Private Use',
    apiKey: 'g15PrivateUsePurchasesCents',
    description: 'Private/domestic use',
  },
  {
    label: 'G18 — Adj. Purchases',
    apiKey: 'g18AdjustmentsPurchCents',
    description: 'GST adjustments on purchases',
  },
  {
    label: '5A — Instalment Credit',
    apiKey: 'label5AInstalmentCreditCents',
    description: 'PAYG instalment credit',
  },
  {
    label: '5B — Variation Credit',
    apiKey: 'label5BVariationCreditCents',
    description: 'PAYG variation credit',
  },
  {
    label: '6A — Deferred Instalment',
    apiKey: 'label6ADeferredInstalmentCents',
    description: 'Deferred PAYG instalment',
  },
  {
    label: '6B — Deferred Credit',
    apiKey: 'label6BDeferredCreditCents',
    description: 'Deferred credit claim',
  },
  {
    label: '7C — Fuel Tax Litres',
    apiKey: 'label7CEligibleLitres',
    description: 'Eligible fuel litres',
  },
];

export function InlineBasReview({
  basId,
  status,
  totalPayableCents,
  gstPayableCents,
  w4TotalPAYGWCents,
  label1AGSTOnSalesCents,
  label1BGSTPurchasesCents,
  t9InstalmentAmountCents,
  onAdjustmentSaved,
}: InlineBasReviewProps) {
  const client = useApiClient();
  const updateAdjustments = useUpdateBasAdjustments(client);
  const [showAdjustments, setShowAdjustments] = useState(false);
  const [adjustments, setAdjustments] = useState<Record<string, string>>({});
  const [saveResult, setSaveResult] = useState<{ ok: boolean; message: string } | null>(null);

  const isDraft = status === 'DRAFT';

  const keyFieldValues: BasFieldValue[] = [
    { ...KEY_FIELDS[0], valueCents: w4TotalPAYGWCents },
    { ...KEY_FIELDS[1], valueCents: label1AGSTOnSalesCents },
    { ...KEY_FIELDS[2], valueCents: label1BGSTPurchasesCents },
    { ...KEY_FIELDS[3], valueCents: gstPayableCents },
    { ...KEY_FIELDS[4], valueCents: t9InstalmentAmountCents },
  ];

  const handleSaveAdjustments = async () => {
    setSaveResult(null);
    const overrides: Record<string, number> = {};
    for (const [key, val] of Object.entries(adjustments)) {
      const numVal = parseFloat(val);
      if (!isNaN(numVal)) {
        // Convert dollars to cents for cent-based fields
        overrides[key] = key === 'label7CEligibleLitres' ? numVal : Math.round(numVal * 100);
      }
    }
    if (Object.keys(overrides).length === 0) return;

    try {
      await updateAdjustments.mutateAsync({ basId, overrides });
      setSaveResult({ ok: true, message: 'Adjustments saved successfully' });
      setAdjustments({});
      onAdjustmentSaved?.();
    } catch (err) {
      setSaveResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to save adjustments',
      });
    }
  };

  return (
    <section className="space-y-4" aria-label="BAS review">
      <h3 className="sr-only">BAS Review</h3>
      {/* Key BAS fields — 2-column grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {keyFieldValues.map((field) => (
          <div key={field.key} className="rounded-lg border bg-background p-3">
            <p className="text-xs text-muted-foreground">{field.label}</p>
            <p className="text-lg font-semibold">{formatCurrency(field.valueCents)}</p>
          </div>
        ))}
        {/* Total payable — highlighted */}
        <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-3">
          <p className="text-xs text-muted-foreground font-medium">Label 9 — Total Payable</p>
          <p className="text-xl font-bold">{formatCurrency(totalPayableCents)}</p>
        </div>
      </div>

      {/* Adjustments section (DRAFT only) */}
      {isDraft && (
        <div>
          <button
            onClick={() => setShowAdjustments(!showAdjustments)}
            className="text-sm text-primary hover:underline font-medium"
          >
            {showAdjustments ? 'Hide adjustments' : 'Show adjustments (14 fields)'}
          </button>

          {showAdjustments && (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ADJUSTABLE_FIELDS.map((field) => (
                  <div key={field.apiKey} className="flex flex-col gap-1">
                    <label
                      htmlFor={`adj-${field.apiKey}`}
                      className="text-xs font-medium text-muted-foreground"
                    >
                      {field.label}
                    </label>
                    <input
                      id={`adj-${field.apiKey}`}
                      type="number"
                      step="0.01"
                      placeholder={field.description}
                      value={adjustments[field.apiKey] ?? ''}
                      onChange={(e) =>
                        setAdjustments((prev) => ({
                          ...prev,
                          [field.apiKey]: e.target.value,
                        }))
                      }
                      className="rounded-md border px-2 py-1.5 text-sm bg-background"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleSaveAdjustments}
                  disabled={updateAdjustments.isPending || Object.keys(adjustments).length === 0}
                >
                  {updateAdjustments.isPending ? (
                    <>
                      <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="mr-1.5 h-3 w-3" />
                      Save Adjustments
                    </>
                  )}
                </Button>
                {saveResult && (
                  <span className={`text-xs ${saveResult.ok ? 'text-green-600' : 'text-red-600'}`}>
                    {saveResult.ok && <CheckCircle className="inline h-3 w-3 mr-1" />}
                    {saveResult.message}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Link to full BAS page */}
      <Link to={`/bas?basId=${basId}&from=workflow`}>
        <Button size="sm" variant="outline">
          <Receipt className="mr-1.5 h-3 w-3" />
          Full BAS Detail
          <ArrowRight className="ml-1.5 h-3 w-3" />
        </Button>
      </Link>
    </section>
  );
}
