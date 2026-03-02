// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Contextual Tooltip
 *
 * Renders a "?" icon that shows a popover with field-level help
 * on hover and focus. Uses aria-describedby for accessibility.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useRef, useEffect, useId } from 'react';
import { HelpCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TOOLTIP_CONTENT, type TooltipEntry } from '@/lib/tooltipContent';

interface ContextualTooltipProps {
  fieldId: string;
  className?: string;
}

export function ContextualTooltip({ fieldId, className }: ContextualTooltipProps) {
  const entry: TooltipEntry | undefined = TOOLTIP_CONTENT[fieldId];
  const [visible, setVisible] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tooltipId = useId();

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!entry) return null;

  const show = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setVisible(true);
  };

  const hide = () => {
    timeoutRef.current = setTimeout(() => setVisible(false), 150);
  };

  return (
    <span className={cn('relative inline-flex items-center', className)}>
      <button
        type="button"
        aria-describedby={visible ? tooltipId : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className="inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-foreground transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        aria-label={`Help: ${entry.title}`}
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {visible && (
        <div
          id={tooltipId}
          role="tooltip"
          onMouseEnter={show}
          onMouseLeave={hide}
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 rounded-lg border bg-popover p-3 text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 duration-150"
        >
          <p className="text-sm font-medium mb-1">{entry.title}</p>
          <p className="text-xs text-muted-foreground leading-relaxed">{entry.description}</p>
          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px">
            <div className="w-2.5 h-2.5 rotate-45 border-b border-r bg-popover" />
          </div>
        </div>
      )}
    </span>
  );
}
