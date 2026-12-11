// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tour Overlay
 *
 * Full-screen SVG mask spotlight that highlights target elements
 * with a rounded cutout, plus renders the TourTooltip.
 *
 * @module @clearcompliance/webapp
 */

import { useEffect, useState } from 'react';
import { TourTooltip } from './TourTooltip';
import type { TourStep } from './tourSteps';

const PADDING = 8;
const BORDER_RADIUS = 8;

interface TourOverlayProps {
  step: TourStep;
  stepIndex: number;
  totalSteps: number;
  targetEl: HTMLElement | null;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
}

export function TourOverlay({
  step,
  stepIndex,
  totalSteps,
  targetEl,
  onNext,
  onPrev,
  onSkip,
}: TourOverlayProps) {
  const [spotlightRect, setSpotlightRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!targetEl) {
      setSpotlightRect(null);
      return;
    }

    const updateRect = () => {
      setSpotlightRect(targetEl.getBoundingClientRect());
    };

    updateRect();

    // Reposition on scroll/resize
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateRect);
      resizeObserver.observe(targetEl);
    }

    return () => {
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
      resizeObserver?.disconnect();
    };
  }, [targetEl]);

  // Spotlight cutout dimensions
  const cx = spotlightRect ? spotlightRect.left - PADDING : 0;
  const cy = spotlightRect ? spotlightRect.top - PADDING : 0;
  const cw = spotlightRect ? spotlightRect.width + PADDING * 2 : 0;
  const ch = spotlightRect ? spotlightRect.height + PADDING * 2 : 0;

  return (
    <div className="fixed inset-0 z-[60]">
      {/* SVG mask overlay */}
      <svg className="absolute inset-0 w-full h-full" aria-hidden="true">
        <defs>
          <mask id="tour-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {spotlightRect && (
              <rect
                x={cx}
                y={cy}
                width={cw}
                height={ch}
                rx={BORDER_RADIUS}
                ry={BORDER_RADIUS}
                fill="black"
                style={{ transition: 'all 300ms ease-in-out' }}
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(0,0,0,0.5)"
          mask="url(#tour-spotlight-mask)"
          onClick={onNext}
          className="cursor-pointer"
        />
      </svg>

      {/* Spotlight border ring */}
      {spotlightRect && (
        <div
          className="absolute border-2 border-blue-400 rounded-lg pointer-events-none"
          style={{
            left: cx,
            top: cy,
            width: cw,
            height: ch,
            transition: 'all 300ms ease-in-out',
            boxShadow: '0 0 0 2px rgba(59, 130, 246, 0.3)',
          }}
        />
      )}

      {/* Tooltip */}
      <TourTooltip
        step={step}
        stepIndex={stepIndex}
        totalSteps={totalSteps}
        targetEl={targetEl}
        onNext={onNext}
        onPrev={onPrev}
        onSkip={onSkip}
      />
    </div>
  );
}
