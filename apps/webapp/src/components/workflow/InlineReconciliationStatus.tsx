// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Inline Reconciliation Status
 *
 * Shows BALANCED/UNBALANCED badge, top 3 variances, and link
 * to full reconciliation page. Used in workflow step 3.
 *
 * @module @clearcompliance/webapp
 */

import { Link } from 'react-router-dom';
import { Scale, CheckCircle, AlertTriangle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatCurrency, formatLabel } from '@/lib/utils';

interface Variance {
  taxType: string;
  varianceCents: number;
  status: string;
}

interface InlineReconciliationStatusProps {
  periodId: string;
  status: 'BALANCED' | 'UNBALANCED' | 'NOT_RUN';
  totalVarianceCents: number;
  topVariances: Variance[];
}

export function InlineReconciliationStatus({
  periodId,
  status,
  totalVarianceCents,
  topVariances,
}: InlineReconciliationStatusProps) {
  return (
    <section className="space-y-3" aria-label="Reconciliation status">
      <h3 className="sr-only">Reconciliation Status</h3>
      {/* Status badge */}
      <div className="flex items-center gap-3">
        {status === 'BALANCED' ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400 px-3 py-1 text-sm font-medium">
            <CheckCircle className="h-4 w-4" />
            Balanced
          </span>
        ) : status === 'UNBALANCED' ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-400 px-3 py-1 text-sm font-medium">
            <AlertTriangle className="h-4 w-4" />
            Unbalanced
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted text-muted-foreground px-3 py-1 text-sm font-medium">
            <Scale className="h-4 w-4" />
            Not Yet Run
          </span>
        )}
        {totalVarianceCents !== 0 && (
          <span className="text-sm text-muted-foreground">
            Total variance: {formatCurrency(totalVarianceCents)}
          </span>
        )}
      </div>

      {/* Top variances table */}
      {topVariances.length > 0 && (
        <table
          className="w-full text-sm rounded-lg border bg-background"
          aria-label="Top variances"
        >
          <caption className="sr-only">Top reconciliation variances by tax type</caption>
          <thead>
            <tr className="border-b">
              <th
                scope="col"
                className="text-left px-3 py-2 text-xs font-medium text-muted-foreground"
              >
                Tax Type
              </th>
              <th
                scope="col"
                className="text-right px-3 py-2 text-xs font-medium text-muted-foreground"
              >
                Variance
              </th>
              <th
                scope="col"
                className="text-right px-3 py-2 text-xs font-medium text-muted-foreground"
              >
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {topVariances.map((v) => (
              <tr key={v.taxType} className="border-b last:border-0">
                <td className="px-3 py-2 font-medium">{formatLabel(v.taxType)}</td>
                <td className="px-3 py-2 text-right">{formatCurrency(v.varianceCents)}</td>
                <td
                  className={`px-3 py-2 text-right ${
                    v.status === 'MATCHED' ? 'text-green-600' : 'text-amber-600'
                  }`}
                >
                  {formatLabel(v.status)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Link to full reconciliation */}
      <Link to={`/reconciliation?periodId=${periodId}&from=workflow`}>
        <Button size="sm" variant="outline">
          <Scale className="mr-1.5 h-3 w-3" />
          {status === 'NOT_RUN' ? 'Run Reconciliation' : 'Full Reconciliation'}
          <ArrowRight className="ml-1.5 h-3 w-3" />
        </Button>
      </Link>
    </section>
  );
}
