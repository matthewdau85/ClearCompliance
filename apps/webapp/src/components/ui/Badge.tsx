/**
 * Badge Component
 *
 * @module @clearcompliance/webapp
 */

import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-secondary text-secondary-foreground',
        success: 'bg-green-100 text-green-800',
        warning: 'bg-yellow-100 text-yellow-800',
        destructive: 'bg-destructive text-destructive-foreground',
        outline: 'border border-input bg-background',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

/**
 * Status badge for period status
 */
export function PeriodStatusBadge({ status }: { status: 'OPEN' | 'LOCKED' }) {
  return (
    <Badge variant={status === 'LOCKED' ? 'success' : 'warning'}>
      {status}
    </Badge>
  );
}

/**
 * Status badge for reconciliation status
 */
export function ReconciliationStatusBadge({
  status,
}: {
  status: 'BALANCED' | 'UNBALANCED';
}) {
  return (
    <Badge variant={status === 'BALANCED' ? 'success' : 'destructive'}>
      {status}
    </Badge>
  );
}

/**
 * Status badge for variance status
 */
export function VarianceStatusBadge({
  status,
}: {
  status: 'MATCHED' | 'UNDER' | 'OVER';
}) {
  const variants: Record<string, 'success' | 'destructive' | 'warning'> = {
    MATCHED: 'success',
    UNDER: 'destructive',
    OVER: 'warning',
  };

  return <Badge variant={variants[status]}>{status}</Badge>;
}
