/**
 * Period State Machine Component (UX-C2)
 *
 * Displays the finite state machine for a period, including:
 * - Current state (highlighted)
 * - Blocking conditions preventing transitions
 * - Valid transitions with blocked/available status
 *
 * @module @clearcompliance/webapp
 */

import { ArrowRight, Circle, Lock, Unlock, AlertTriangle, CheckCircle } from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { cn, formatCurrency } from '@/lib/utils';

export interface ReconciliationVariance {
  taxType: string;
  accountCode: string;
  expectedCents: number;
  actualCents: number;
  varianceCents: number;
  variancePercent: number;
  status: 'MATCHED' | 'UNDER' | 'OVER';
}

export interface StateTransition {
  targetState: 'OPEN' | 'LOCKED';
  blocked: boolean;
  reason?: string;
}

export interface PeriodStateMachineProps {
  currentState: 'OPEN' | 'LOCKED';
  version: number;
  blockers: ReconciliationVariance[];
  canTransitionTo: StateTransition[];
}

function StateNode({
  state,
  isCurrent,
  icon: Icon,
}: {
  state: string;
  isCurrent: boolean;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-2 rounded-lg border-2 px-6 py-4 transition-colors',
        isCurrent
          ? 'border-primary bg-primary/5 text-primary'
          : 'border-muted bg-muted/30 text-muted-foreground'
      )}
    >
      <Icon className={cn('h-6 w-6', isCurrent && 'text-primary')} />
      <span className="text-sm font-semibold">{state}</span>
      {isCurrent && (
        <Badge variant="default" className="text-[10px] px-1.5 py-0">
          Current
        </Badge>
      )}
    </div>
  );
}

function TransitionArrow({ blocked }: { blocked: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <ArrowRight
        className={cn(
          'h-5 w-5',
          blocked ? 'text-muted-foreground opacity-40' : 'text-primary'
        )}
      />
      {blocked && (
        <AlertTriangle className="h-3 w-3 text-yellow-500" />
      )}
    </div>
  );
}

export function PeriodStateMachine({
  currentState,
  version,
  blockers,
  canTransitionTo,
}: PeriodStateMachineProps) {
  const underBlockers = blockers.filter((b) => b.status === 'UNDER');
  const lockTransition = canTransitionTo.find((t) => t.targetState === 'LOCKED');
  const isLockBlocked = lockTransition?.blocked ?? true;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Circle className="h-4 w-4" />
          Period State
          <span className="text-sm font-normal text-muted-foreground ml-auto">
            v{version}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* State Diagram */}
        <div className="flex items-center justify-center gap-6">
          <StateNode
            state="OPEN"
            isCurrent={currentState === 'OPEN'}
            icon={Unlock}
          />
          <TransitionArrow blocked={currentState === 'OPEN' && isLockBlocked} />
          <StateNode
            state="LOCKED"
            isCurrent={currentState === 'LOCKED'}
            icon={Lock}
          />
        </div>

        {/* Blocking Conditions */}
        {currentState === 'OPEN' && underBlockers.length > 0 && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-medium text-red-800 flex items-center gap-2 mb-2">
              <AlertTriangle className="h-4 w-4" />
              Blocking Conditions
            </p>
            <ul className="space-y-1">
              {underBlockers.map((b) => (
                <li key={b.taxType} className="text-sm text-red-700 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 flex-shrink-0" />
                  {b.taxType} under-allocated by {formatCurrency(Math.abs(b.varianceCents))}
                  <span className="text-red-500 text-xs">
                    ({Math.abs(b.variancePercent).toFixed(1)}% variance)
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* No Blockers - All Clear */}
        {currentState === 'OPEN' && underBlockers.length === 0 && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4">
            <p className="text-sm text-green-800 flex items-center gap-2">
              <CheckCircle className="h-4 w-4" />
              No blocking conditions. Period is ready to lock.
            </p>
          </div>
        )}

        {/* Valid Transitions */}
        <div>
          <p className="text-sm font-medium mb-2">Valid Transitions</p>
          <div className="flex flex-wrap gap-2">
            {canTransitionTo.map((t) => (
              <div
                key={t.targetState}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm',
                  t.blocked
                    ? 'border-muted bg-muted/30 text-muted-foreground'
                    : 'border-primary/30 bg-primary/5 text-primary'
                )}
              >
                {t.targetState === 'LOCKED' ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <Unlock className="h-3.5 w-3.5" />
                )}
                <span className="font-medium">{t.targetState}</span>
                {t.blocked && t.reason && (
                  <span className="text-xs opacity-70">({t.reason})</span>
                )}
                {!t.blocked && (
                  <CheckCircle className="h-3 w-3 text-green-600" />
                )}
              </div>
            ))}
            {canTransitionTo.length === 0 && (
              <p className="text-sm text-muted-foreground">No transitions available</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
