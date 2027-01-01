// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Inline Ledger Summary
 *
 * Condensed view of ledger data for the workflow step panel.
 * Shows entry count, total debits/credits, allocation gap indicator,
 * and a link to the full ledger page.
 *
 * @module @clearcompliance/webapp
 */

import { Link } from 'react-router-dom';
import { BookOpen, AlertTriangle, CheckCircle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';

interface InlineLedgerSummaryProps {
  periodId: string;
  entryCount: number;
  totalDebitsCents: number;
  totalCreditsCents: number;
  allocationGapCents: number | null;
  isAllocationComplete: boolean;
}

export function InlineLedgerSummary({
  periodId,
  entryCount,
  totalDebitsCents,
  totalCreditsCents,
  allocationGapCents,
  isAllocationComplete,
}: InlineLedgerSummaryProps) {
  const complete = allocationGapCents !== null && isAllocationComplete;
  return (
    <section className="space-y-3" aria-label="Ledger summary">
      <h3 className="sr-only">Ledger Summary</h3>
      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-lg border bg-background p-3">
          <p className="text-xs text-muted-foreground">Entries</p>
          <p className="text-lg font-semibold">{entryCount}</p>
        </div>
        <div className="rounded-lg border bg-background p-3">
          <p className="text-xs text-muted-foreground">Total Debits</p>
          <p className="text-lg font-semibold text-green-600">{formatCurrency(totalDebitsCents)}</p>
        </div>
        <div className="rounded-lg border bg-background p-3">
          <p className="text-xs text-muted-foreground">Total Credits</p>
          <p className="text-lg font-semibold text-red-600">{formatCurrency(totalCreditsCents)}</p>
        </div>
        <div className="rounded-lg border bg-background p-3">
          <p className="text-xs text-muted-foreground">Allocation Gap</p>
          <div className="flex items-center gap-1.5">
            {complete ? (
              <CheckCircle className="h-4 w-4 text-green-500" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            )}
            <p
              className={`text-lg font-semibold ${complete ? 'text-green-600' : 'text-amber-600'}`}
            >
              {allocationGapCents === null ? 'Unavailable' : formatCurrency(allocationGapCents)}
            </p>
          </div>
        </div>
      </div>

      {/* Allocation warning */}
      {allocationGapCents === null && (
        <p role="alert" className="rounded-md border border-amber-500 p-2 text-sm">
          Allocation unavailable. The allocation gap has not been established.
        </p>
      )}
      {!complete && allocationGapCents !== null && allocationGapCents !== 0 && (
        <div className="flex items-center gap-2 p-2 rounded-md bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
          <p className="text-xs text-amber-700 dark:text-amber-400">
            Allocation gap of {formatCurrency(allocationGapCents)} needs resolution before
            reconciliation.
          </p>
        </div>
      )}

      {/* Links to full pages */}
      <div className="flex flex-wrap gap-2">
        <Link to={`/ledger?periodId=${periodId}&from=workflow`}>
          <Button size="sm" variant="outline">
            <BookOpen className="mr-1.5 h-3 w-3" />
            Full Ledger
            <ArrowRight className="ml-1.5 h-3 w-3" />
          </Button>
        </Link>
        <Link to={`/allocations?periodId=${periodId}&from=workflow`}>
          <Button size="sm" variant="outline">
            Allocate Taxes
            <ArrowRight className="ml-1.5 h-3 w-3" />
          </Button>
        </Link>
      </div>
    </section>
  );
}
