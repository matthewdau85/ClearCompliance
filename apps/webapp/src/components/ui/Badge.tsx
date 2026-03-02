// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

/**
 * Status badge for period status
 */
export function PeriodStatusBadge({ status }: { status: 'OPEN' | 'LOCKED' | 'ARCHIVED' }) {
  const variant = status === 'LOCKED' ? 'success' : status === 'ARCHIVED' ? 'secondary' : 'warning';
  return <Badge variant={variant}>{status}</Badge>;
}

/**
 * Status badge for reconciliation status
 */
export function ReconciliationStatusBadge({ status }: { status: 'BALANCED' | 'UNBALANCED' }) {
  return <Badge variant={status === 'BALANCED' ? 'success' : 'destructive'}>{status}</Badge>;
}

/**
 * Status badge for variance status
 */
export function VarianceStatusBadge({ status }: { status: 'MATCHED' | 'UNDER' | 'OVER' }) {
  const variants: Record<string, 'success' | 'destructive' | 'warning'> = {
    MATCHED: 'success',
    UNDER: 'destructive',
    OVER: 'warning',
  };

  return <Badge variant={variants[status]}>{status}</Badge>;
}

/**
 * Status badge for integration status
 */
export function IntegrationStatusBadge({
  status,
}: {
  status: 'PENDING_AUTHORIZATION' | 'CONNECTED' | 'ERROR' | 'EXPIRED' | 'DISCONNECTED';
}) {
  const variants: Record<string, 'success' | 'destructive' | 'warning' | 'secondary'> = {
    CONNECTED: 'success',
    PENDING_AUTHORIZATION: 'warning',
    ERROR: 'destructive',
    EXPIRED: 'destructive',
    DISCONNECTED: 'secondary',
  };

  const labels: Record<string, string> = {
    CONNECTED: 'Connected',
    PENDING_AUTHORIZATION: 'Pending',
    ERROR: 'Error',
    EXPIRED: 'Expired',
    DISCONNECTED: 'Disconnected',
  };

  return <Badge variant={variants[status]}>{labels[status]}</Badge>;
}
