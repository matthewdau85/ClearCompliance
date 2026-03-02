// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Next Actions Widget (UX-C6)
 *
 * Displays prioritized compliance actions on the dashboard.
 * Actions are computed from:
 * - Open periods with reconciliation issues
 * - Locked periods without evidence packs
 * - Periods approaching deadlines
 *
 * @module @clearcompliance/webapp
 */

import { useNavigate } from 'react-router-dom';
import { Target, ArrowRight, AlertTriangle, FileCheck, Calculator } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';
import { useNextActions, useApiClient, type NextAction } from '@/api/hooks';

const priorityStyles: Record<
  string,
  { badge: 'destructive' | 'warning' | 'secondary'; bg: string }
> = {
  high: { badge: 'destructive', bg: 'border-l-red-500' },
  medium: { badge: 'warning', bg: 'border-l-yellow-500' },
  low: { badge: 'secondary', bg: 'border-l-slate-300' },
};

const actionIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  reconcile: Calculator,
  evidence: FileCheck,
  default: AlertTriangle,
};

function getActionIcon(actionId: string): React.ComponentType<{ className?: string }> {
  if (actionId.startsWith('reconcile')) return actionIcons.reconcile;
  if (actionId.startsWith('evidence')) return actionIcons.evidence;
  return actionIcons.default;
}

function NextActionItem({ action }: { action: NextAction }) {
  const navigate = useNavigate();
  const styles = priorityStyles[action.priority] ?? priorityStyles.low;
  const Icon = getActionIcon(action.id);

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-lg border border-l-4 p-3 transition-colors hover:bg-accent/50 cursor-pointer',
        styles.bg,
      )}
      onClick={() => navigate(action.targetPath)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(action.targetPath);
        }
      }}
    >
      <Icon className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <p className="text-sm font-medium truncate">{action.title}</p>
          <Badge variant={styles.badge} className="text-[10px] px-1.5 py-0 flex-shrink-0">
            {action.priority}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground line-clamp-2">{action.description}</p>
      </div>
      <ArrowRight className="h-4 w-4 text-muted-foreground mt-1 flex-shrink-0" />
    </div>
  );
}

export function NextActionsWidget() {
  const client = useApiClient();
  const { data, isLoading } = useNextActions(client);
  const actions = data?.actions ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Target className="h-5 w-5" />
          Next Actions
        </CardTitle>
        <CardDescription>Prioritized compliance actions requiring attention</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-lg bg-muted animate-pulse" />
            ))}
          </div>
        ) : actions.length === 0 ? (
          <div className="text-center py-6">
            <Target className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              No outstanding actions. All compliance tasks are up to date.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {actions.map((action) => (
              <NextActionItem key={action.id} action={action} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
