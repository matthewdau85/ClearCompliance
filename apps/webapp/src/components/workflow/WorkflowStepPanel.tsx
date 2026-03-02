// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Workflow Step Panel
 *
 * Expandable/collapsible panel for BAS workflow steps.
 * When a step is "current", clicking it reveals the inline
 * content (ledger summary, reconciliation status, BAS review, etc.).
 *
 * Uses ARIA expand/collapse patterns and smooth CSS transitions.
 *
 * @module @clearcompliance/webapp
 */

import { useRef, useEffect, useState } from 'react';
import { CheckCircle, Circle, Loader2, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/Card';
import type { StepStatus } from '@/pages/workflow/BasWorkflowPage';

interface WorkflowStepPanelProps {
  stepNumber: number;
  title: string;
  subtitle: string;
  description: string;
  status: StepStatus;
  detail: string;
  icon: React.ComponentType<{ className?: string }>;
  expanded: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
  /** Action buttons displayed on the right */
  actions?: React.ReactNode;
  /** Extra status indicators (loading, results) */
  statusExtra?: React.ReactNode;
  /** Optional node rendered after the title (e.g. tooltip) */
  titleExtra?: React.ReactNode;
}

function StepIcon({ status }: { status: StepStatus }) {
  if (status === 'complete') return <CheckCircle className="h-6 w-6 text-green-500" />;
  if (status === 'current') return <Loader2 className="h-6 w-6 text-primary animate-spin" />;
  return <Circle className="h-6 w-6 text-muted-foreground/40" aria-hidden="true" />;
}

export function StepConnector({ status }: { status: StepStatus }) {
  return (
    <div
      className={`hidden md:block absolute top-8 left-8 w-0.5 h-full -bottom-4 ${
        status === 'complete' ? 'bg-green-400' : 'bg-muted'
      }`}
    />
  );
}

export function WorkflowStepPanel({
  stepNumber,
  title,
  subtitle,
  description,
  status,
  detail,
  icon: Icon,
  expanded,
  onToggle,
  children,
  actions,
  statusExtra,
  titleExtra,
}: WorkflowStepPanelProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState(0);

  // Use ResizeObserver to track actual content height so dynamic children
  // (e.g. InlineBasReview adjustments toggle) are never clipped.
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;

    const update = () => setContentHeight(el.scrollHeight);
    update();

    // ResizeObserver is unavailable in jsdom/test environments
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [expanded, children]);

  const canExpand = !!children && status !== 'pending';
  const panelId = `workflow-step-${stepNumber}-panel`;
  const headerId = `workflow-step-${stepNumber}-header`;

  return (
    <div className="relative">
      <Card
        className={cn(
          'transition-all',
          status === 'current'
            ? 'border-primary ring-1 ring-primary/20 shadow-sm'
            : status === 'complete'
              ? 'border-green-200 dark:border-green-800/50 bg-green-50/30 dark:bg-green-950/10'
              : 'opacity-60',
        )}
        aria-label={`Step ${stepNumber}: ${title} — ${status === 'complete' ? 'Complete' : status === 'current' ? 'In progress' : 'Pending'}`}
      >
        <CardContent className="pt-6">
          {/* Header — clickable to toggle expand */}
          <div
            id={headerId}
            role={canExpand ? 'button' : undefined}
            tabIndex={canExpand ? 0 : undefined}
            aria-expanded={canExpand ? expanded : undefined}
            aria-controls={canExpand ? panelId : undefined}
            onClick={canExpand ? onToggle : undefined}
            onKeyDown={
              canExpand
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onToggle();
                    }
                  }
                : undefined
            }
            className={cn('flex items-start gap-4', canExpand && 'cursor-pointer select-none')}
          >
            {/* Step indicator */}
            <div className="flex-shrink-0 mt-0.5">
              <StepIcon status={status} />
            </div>

            {/* Step content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <Icon className="h-4 w-4 text-muted-foreground" />
                <h3 className="font-semibold">
                  Step {stepNumber}: {title}
                </h3>
                {titleExtra}
                {status === 'complete' && (
                  <span className="inline-flex items-center rounded-full bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400 px-2 py-0.5 text-xs font-medium">
                    Done
                  </span>
                )}
                {status === 'current' && (
                  <span className="inline-flex items-center rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs font-medium">
                    In Progress
                  </span>
                )}
                {canExpand && (
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 text-muted-foreground transition-transform duration-200',
                      expanded && 'rotate-180',
                    )}
                  />
                )}
              </div>
              <p className="text-sm text-muted-foreground mb-1">{subtitle}</p>
              <p className="text-sm text-muted-foreground mb-2">{description}</p>
              <p className="text-xs text-muted-foreground">{detail}</p>
              {statusExtra}
            </div>

            {/* Action buttons */}
            {actions && (
              <div
                className="flex-shrink-0 flex flex-col gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                {actions}
              </div>
            )}
          </div>

          {/* Expandable content */}
          {children && (
            <div
              id={panelId}
              role="region"
              aria-labelledby={headerId}
              className="overflow-hidden transition-all duration-300 ease-in-out"
              style={{
                maxHeight: expanded ? `${contentHeight}px` : '0px',
                opacity: expanded ? 1 : 0,
              }}
            >
              <div ref={contentRef} className="pt-4 pl-10 border-t mt-4">
                {children}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
