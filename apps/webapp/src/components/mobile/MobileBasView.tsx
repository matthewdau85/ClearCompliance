// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Mobile BAS View
 *
 * Simplified Business Activity Statement view for mobile devices.
 * Shows key BAS fields in a vertical card layout with large touch targets,
 * expandable "Show All Fields" section, and sticky action buttons.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/utils';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { BasReturn } from '@/api/client';

export interface MobileBasViewProps {
  bas: BasReturn;
  onLodge?: () => void;
  onPay?: () => void;
  lodgeLoading?: boolean;
  isReadOnly?: boolean;
}

interface FieldDef {
  label: string;
  key: keyof BasReturn;
  /** True for percentage fields stored as basis points (divide by 100 for display) */
  isBasisPts?: boolean;
}

const KEY_FIELDS: FieldDef[] = [
  { label: 'W4 — Total PAYGW withheld', key: 'w4TotalPAYGWCents' },
  { label: 'W5 — Voluntary agreements', key: 'w5VoluntaryAgreementCents' },
  { label: 'G1 — Total sales', key: 'g1TotalSalesCents' },
  { label: 'G9 — GST on exports', key: 'g9ExportWithGSTCents' },
  { label: '1A — GST on sales', key: 'label1AGSTOnSalesCents' },
  { label: '1B — GST on purchases', key: 'label1BGSTPurchasesCents' },
  { label: '5A — PAYG instalment credit', key: 'label5AInstalmentCreditCents' },
];

const EXTRA_FIELDS: FieldDef[] = [
  { label: 'W1 — Gross payments', key: 'w1TotalSalaryWagesCents' },
  { label: 'W2 — Amount withheld', key: 'w2AmountWithheldCents' },
  { label: 'W3 — No ABN withholding', key: 'w3AbnWithholdingCents' },
  { label: 'G2 — Export sales', key: 'g2ExportSalesCents' },
  { label: 'G3 — Other GST-free sales', key: 'g3OtherGSTFreeCents' },
  { label: 'G4 — Input taxed sales', key: 'g4InputTaxedSalesCents' },
  { label: 'G7 — Adjustments', key: 'g7AdjustmentsCents' },
  { label: 'G10 — Capital purchases', key: 'g10CapitalPurchasesCents' },
  { label: 'G11 — Non-capital purchases', key: 'g11NonCapitalPurchasesCents' },
  { label: 'G13 — Input taxed purchases', key: 'g13InputTaxedPurchasesCents' },
  { label: 'G15 — Private use purchases', key: 'g15PrivateUsePurchasesCents' },
  { label: 'G18 — Purchase adjustments', key: 'g18AdjustmentsPurchCents' },
  { label: 'G20 — Total GST on purchases', key: 'g20PurchasesGSTCents' },
  { label: 'T1 — Instalment income', key: 't1InstalmentIncomeCents' },
  { label: 'T2 — Instalment rate', key: 't2InstalmentRateBasisPts', isBasisPts: true },
  { label: 'T4 — Estimated tax', key: 't4EstimatedTaxCents' },
  { label: 'T9 — Instalment amount', key: 't9InstalmentAmountCents' },
  { label: 'F1 — ATO FBT instalment', key: 'f1AtoInstalmentCents' },
  { label: 'F2 — Estimated total FBT', key: 'f2EstimatedTotalFBTCents' },
  { label: 'F3 — Varied FBT amount', key: 'f3VariedAmountCents' },
  { label: '5B — Variation credit', key: 'label5BVariationCreditCents' },
  { label: '6A — Deferred instalment', key: 'label6ADeferredInstalmentCents' },
  { label: '6B — Deferred credit', key: 'label6BDeferredCreditCents' },
  { label: '1C — Net WET payable', key: 'label1CNetWETPayableCents' },
  { label: '7C — Eligible fuel litres', key: 'label7CEligibleLitres' },
  { label: '7D — Fuel tax credit', key: 'label7DFuelTaxCreditCents' },
  { label: '7A — LCT payable', key: 'label7ALCTPayableCents' },
  { label: '7B — LCT refundable', key: 'label7BLCTRefundableCents' },
  { label: 'GST payable', key: 'gstPayableCents' },
];

const STATUS_VARIANTS: Record<string, 'default' | 'success' | 'warning' | 'secondary'> = {
  DRAFT: 'warning',
  PREPARED: 'secondary',
  LODGED: 'default',
  ATO_CONFIRMED: 'success',
  PAID: 'success',
};

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  PREPARED: 'Prepared',
  LODGED: 'Lodged',
  ATO_CONFIRMED: 'ATO Confirmed',
  PAID: 'Paid',
};

function formatFieldValue(bas: BasReturn, field: FieldDef): string {
  const raw = bas[field.key];
  if (typeof raw !== 'number') return '--';
  if (field.isBasisPts) return `${(raw / 100).toFixed(2)}%`;
  if (field.key === 'label7CEligibleLitres') return `${raw.toLocaleString('en-AU')} L`;
  return formatCurrency(raw);
}

function FieldRow({ bas, field }: { bas: BasReturn; field: FieldDef }) {
  return (
    <div
      className="flex items-center justify-between py-3 px-4 min-h-[48px] border-b border-border last:border-b-0"
      role="row"
    >
      <span className="text-sm text-muted-foreground" role="rowheader">
        {field.label}
      </span>
      <span className="text-sm font-medium text-foreground tabular-nums" role="cell">
        {formatFieldValue(bas, field)}
      </span>
    </div>
  );
}

export function MobileBasView({
  bas,
  onLodge,
  onPay,
  lodgeLoading,
  isReadOnly,
}: MobileBasViewProps) {
  const [showAll, setShowAll] = useState(false);

  const canLodge = bas.status === 'DRAFT' && !isReadOnly;
  // TODO: BasReturn.status union (shared contract) is 'DRAFT' | 'LODGED' | 'PAID' | 'REJECTED'
  // and does not include 'ATO_CONFIRMED', yet the status maps above treat it as a display state.
  // Cast to string to preserve the "can pay once ATO-confirmed" behaviour until the shared
  // status enum is reconciled with the backend.
  const canPay =
    (bas.status === 'LODGED' || (bas.status as string) === 'ATO_CONFIRMED') &&
    !isReadOnly &&
    bas.totalPayableCents > 0;

  return (
    <div className="flex flex-col gap-4 pb-28">
      {/* Status header */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Business Activity Statement</h2>
            <Badge variant={STATUS_VARIANTS[bas.status] ?? 'secondary'}>
              {STATUS_LABELS[bas.status] ?? bas.status}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {bas.periodStart && bas.periodEnd
              ? `${new Date(bas.periodStart).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })} — ${new Date(bas.periodEnd).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}`
              : `Period ${bas.periodId}`}
          </p>
        </CardContent>
      </Card>

      {/* Total payable — prominent card */}
      <Card className="border-primary/50 bg-primary/5 dark:bg-primary/10">
        <CardContent className="p-4">
          <div className="flex flex-col items-center gap-1 text-center">
            <span className="text-sm font-medium text-muted-foreground">
              Label 9 — Total Payable
            </span>
            <span
              className="text-3xl font-bold tabular-nums text-foreground"
              aria-label={`Total payable: ${formatCurrency(bas.totalPayableCents)}`}
            >
              {formatCurrency(bas.totalPayableCents)}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Key fields */}
      <Card>
        <CardContent className="p-0">
          <div role="table" aria-label="Key BAS fields">
            <div className="px-4 py-3 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground">Key Fields</h3>
            </div>
            <div role="rowgroup">
              {KEY_FIELDS.map((field) => (
                <FieldRow key={String(field.key)} bas={bas} field={field} />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Expandable additional fields */}
      <div>
        <Button
          variant="outline"
          className="w-full justify-between min-h-[48px]"
          onClick={() => setShowAll((prev) => !prev)}
          aria-expanded={showAll}
          aria-controls="bas-extra-fields"
        >
          <span>{showAll ? 'Hide Additional Fields' : 'Show All Fields'}</span>
          {showAll ? (
            <ChevronUp className="h-4 w-4 ml-2 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 ml-2 shrink-0" aria-hidden="true" />
          )}
        </Button>

        {showAll && (
          <Card className="mt-2" id="bas-extra-fields">
            <CardContent className="p-0">
              <div role="table" aria-label="Additional BAS fields">
                <div role="rowgroup">
                  {EXTRA_FIELDS.map((field) => (
                    <FieldRow key={String(field.key)} bas={bas} field={field} />
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Sticky bottom action bar */}
      {!isReadOnly && (
        <div
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-background/95 backdrop-blur-sm"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)' }}
          role="toolbar"
          aria-label="BAS actions"
        >
          <div className="flex gap-3 px-4 pt-3">
            <Button
              variant="default"
              className="flex-1 min-h-[48px] text-base"
              onClick={onLodge}
              disabled={!canLodge}
              loading={lodgeLoading}
              aria-label="Lodge this BAS return"
            >
              Lodge
            </Button>
            <Button
              variant="secondary"
              className="flex-1 min-h-[48px] text-base"
              onClick={onPay}
              disabled={!canPay}
              aria-label="Pay this BAS return"
            >
              Pay
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
