// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Shared Empty State Component
 *
 * Consistent empty state display across all pages.
 *
 * @module @clearcompliance/webapp
 */

import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

interface EmptyStateProps {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void } | { label: string; to: string };
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
      {Icon && <Icon className="h-12 w-12 text-muted-foreground/50 mb-4" aria-hidden="true" />}
      <h3 className="text-lg font-medium text-muted-foreground mb-1">{title}</h3>
      {description && <p className="text-sm text-muted-foreground max-w-sm">{description}</p>}
      {action && 'onClick' in action && (
        <Button variant="outline" className="mt-4" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
      {action && 'to' in action && (
        <Link to={action.to}>
          <Button variant="outline" className="mt-4">
            {action.label}
          </Button>
        </Link>
      )}
    </div>
  );
}
