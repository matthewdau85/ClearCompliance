// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tour Tooltip
 *
 * Floating card with step title, description, navigation buttons,
 * and a CSS arrow pointing at the spotlight target.
 *
 * @module @clearcompliance/webapp
 */

import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useTourPositioning } from './useTourPositioning';
import type { Placement } from './useTourPositioning';
import type { TourStep } from './tourSteps';

interface TourTooltipProps {
  step: TourStep;
  stepIndex: number;
  totalSteps: number;
  targetEl: HTMLElement | null;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
}

export function TourTooltip({
  step,
  stepIndex,
  totalSteps,
  targetEl,
  onNext,
  onPrev,
  onSkip,
}: TourTooltipProps) {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const { tooltipStyle, arrowStyle } = useTourPositioning(
    targetEl,
    tooltipRef,
    step.placement as Placement | undefined,
  );

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;

  // Move focus to tooltip when it appears or step changes
  useEffect(() => {
    tooltipRef.current?.focus();
  }, [stepIndex]);

  return (
    <div
      ref={tooltipRef}
      style={tooltipStyle}
      className="bg-white dark:bg-gray-900 rounded-lg shadow-2xl border border-gray-200 dark:border-gray-700 w-[340px] max-w-[calc(100vw-2rem)] animate-in fade-in duration-200"
      role="dialog"
      aria-label={step.title}
      tabIndex={-1}
    >
      {/* Arrow */}
      <div style={arrowStyle} className="w-0 h-0" aria-hidden="true" />

      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-3 pb-1">
        <span className="text-xs font-medium text-blue-600 dark:text-blue-400" aria-live="polite">
          Step {stepIndex + 1} of {totalSteps}
        </span>
        <button
          onClick={onSkip}
          className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-gray-400 hover:text-gray-600"
          aria-label="End tour"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Content */}
      <div className="px-4 pb-2">
        <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm">{step.title}</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 leading-relaxed">
          {step.content}
        </p>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between px-4 pb-3 pt-1">
        <button
          onClick={onSkip}
          className="text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
        >
          Skip tour
        </button>
        <div className="flex gap-2">
          {!isFirst && (
            <button
              onClick={onPrev}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
              aria-label={`Previous step: go back to step ${stepIndex}`}
            >
              <ChevronLeft className="h-3 w-3" />
              Back
            </button>
          )}
          <button
            onClick={onNext}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700"
            aria-label={isLast ? 'Finish tour' : `Next step: go to step ${stepIndex + 2}`}
          >
            {isLast ? 'Finish' : 'Next'}
            {!isLast && <ChevronRight className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {/* Step dots */}
      <div className="flex justify-center gap-1 pb-3">
        {Array.from({ length: totalSteps }, (_, i) => (
          <div
            key={i}
            className={`h-1 rounded-full transition-all ${
              i === stepIndex
                ? 'w-4 bg-blue-600'
                : i < stepIndex
                  ? 'w-1.5 bg-blue-300'
                  : 'w-1.5 bg-gray-300 dark:bg-gray-600'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
