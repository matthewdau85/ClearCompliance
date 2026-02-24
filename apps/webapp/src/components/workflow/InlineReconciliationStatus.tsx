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
    <div className="space-y-3">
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
        <div className="rounded-lg border bg-background">
          <div className="grid grid-cols-3 gap-2 px-3 py-2 border-b text-xs font-medium text-muted-foreground">
            <span>Tax Type</span>
            <span className="text-right">Variance</span>
            <span className="text-right">Status</span>
          </div>
          {topVariances.map((v) => (
            <div
              key={v.taxType}
              className="grid grid-cols-3 gap-2 px-3 py-2 text-sm border-b last:border-0"
            >
              <span className="font-medium">{formatLabel(v.taxType)}</span>
              <span className="text-right">{formatCurrency(v.varianceCents)}</span>
              <span
                className={`text-right ${
                  v.status === 'MATCHED' ? 'text-green-600' : 'text-amber-600'
                }`}
              >
                {formatLabel(v.status)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Link to full reconciliation */}
      <Link to={`/reconciliation?periodId=${periodId}&from=workflow`}>
        <Button size="sm" variant="outline">
          <Scale className="mr-1.5 h-3 w-3" />
          {status === 'NOT_RUN' ? 'Run Reconciliation' : 'Full Reconciliation'}
          <ArrowRight className="ml-1.5 h-3 w-3" />
        </Button>
      </Link>
    </div>
  );
}
