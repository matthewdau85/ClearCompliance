// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tour Tooltip Positioning Hook
 *
 * Calculates optimal tooltip position relative to a target element,
 * handling all 4 directions with viewport-aware overflow prevention.
 *
 * @module @clearcompliance/webapp
 */

import { useCallback, useEffect, useState } from 'react';

export type Placement = 'top' | 'bottom' | 'left' | 'right';

interface PositionResult {
  tooltipStyle: React.CSSProperties;
  arrowStyle: React.CSSProperties;
  placement: Placement;
}

const GAP = 16;
const VIEWPORT_PAD = 16;
const TOOLTIP_MAX_W = 360;
const TOOLTIP_EST_H = 200;
const ARROW_SIZE = 8;
const ARROW_CLAMP_PAD = ARROW_SIZE * 2;

function computePosition(
  targetRect: DOMRect,
  tooltipW: number,
  tooltipH: number,
  preferredPlacement?: Placement,
): PositionResult {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const spaceTop = targetRect.top - VIEWPORT_PAD;
  const spaceBottom = vh - targetRect.bottom - VIEWPORT_PAD;
  const spaceLeft = targetRect.left - VIEWPORT_PAD;
  const spaceRight = vw - targetRect.right - VIEWPORT_PAD;

  const neededV = tooltipH + GAP;
  const neededH = tooltipW + GAP;

  // Build priority list starting with preferred placement
  const priorities: Placement[] = preferredPlacement
    ? [
        preferredPlacement,
        ...(['bottom', 'top', 'right', 'left'] as Placement[]).filter(
          (p) => p !== preferredPlacement,
        ),
      ]
    : ['bottom', 'top', 'right', 'left'];

  const fits: Record<Placement, boolean> = {
    top: spaceTop >= neededV,
    bottom: spaceBottom >= neededV,
    left: spaceLeft >= neededH,
    right: spaceRight >= neededH,
  };

  const placement = priorities.find((p) => fits[p]) ?? priorities[0];

  let top = 0;
  let left = 0;
  switch (placement) {
    case 'bottom': {
      top = targetRect.bottom + GAP;
      left = targetRect.left + targetRect.width / 2 - tooltipW / 2;
      break;
    }
    case 'top': {
      top = targetRect.top - tooltipH - GAP;
      left = targetRect.left + targetRect.width / 2 - tooltipW / 2;
      break;
    }
    case 'right': {
      top = targetRect.top + targetRect.height / 2 - tooltipH / 2;
      left = targetRect.right + GAP;
      break;
    }
    case 'left': {
      top = targetRect.top + targetRect.height / 2 - tooltipH / 2;
      left = targetRect.left - tooltipW - GAP;
      break;
    }
  }

  // Clamp to viewport
  left = Math.max(VIEWPORT_PAD, Math.min(left, vw - tooltipW - VIEWPORT_PAD));
  top = Math.max(VIEWPORT_PAD, Math.min(top, vh - tooltipH - VIEWPORT_PAD));

  // Responsive max width — never wider than viewport minus padding
  const maxW = Math.min(360, vw - VIEWPORT_PAD * 2);

  // Arrow positioning — point at the center of the target element
  const arrowStyles: React.CSSProperties = { position: 'absolute' };

  switch (placement) {
    case 'bottom': {
      const targetCenterX = targetRect.left + targetRect.width / 2 - left;
      arrowStyles.top = -ARROW_SIZE * 2;
      arrowStyles.left = Math.max(
        ARROW_CLAMP_PAD,
        Math.min(targetCenterX - ARROW_SIZE, tooltipW - ARROW_CLAMP_PAD * 2),
      );
      arrowStyles.borderLeft = `${ARROW_SIZE}px solid transparent`;
      arrowStyles.borderRight = `${ARROW_SIZE}px solid transparent`;
      arrowStyles.borderBottom = `${ARROW_SIZE}px solid white`;
      arrowStyles.borderTop = `${ARROW_SIZE}px solid transparent`;
      break;
    }
    case 'top': {
      const targetCenterX = targetRect.left + targetRect.width / 2 - left;
      arrowStyles.bottom = -ARROW_SIZE * 2;
      arrowStyles.left = Math.max(
        ARROW_CLAMP_PAD,
        Math.min(targetCenterX - ARROW_SIZE, tooltipW - ARROW_CLAMP_PAD * 2),
      );
      arrowStyles.borderLeft = `${ARROW_SIZE}px solid transparent`;
      arrowStyles.borderRight = `${ARROW_SIZE}px solid transparent`;
      arrowStyles.borderTop = `${ARROW_SIZE}px solid white`;
      arrowStyles.borderBottom = `${ARROW_SIZE}px solid transparent`;
      break;
    }
    case 'right': {
      const targetCenterY = targetRect.top + targetRect.height / 2 - top;
      arrowStyles.left = -ARROW_SIZE * 2;
      arrowStyles.top = Math.max(
        ARROW_CLAMP_PAD,
        Math.min(targetCenterY - ARROW_SIZE, tooltipH - ARROW_CLAMP_PAD * 2),
      );
      arrowStyles.borderTop = `${ARROW_SIZE}px solid transparent`;
      arrowStyles.borderBottom = `${ARROW_SIZE}px solid transparent`;
      arrowStyles.borderRight = `${ARROW_SIZE}px solid white`;
      arrowStyles.borderLeft = `${ARROW_SIZE}px solid transparent`;
      break;
    }
    case 'left': {
      const targetCenterY = targetRect.top + targetRect.height / 2 - top;
      arrowStyles.right = -ARROW_SIZE * 2;
      arrowStyles.top = Math.max(
        ARROW_CLAMP_PAD,
        Math.min(targetCenterY - ARROW_SIZE, tooltipH - ARROW_CLAMP_PAD * 2),
      );
      arrowStyles.borderTop = `${ARROW_SIZE}px solid transparent`;
      arrowStyles.borderBottom = `${ARROW_SIZE}px solid transparent`;
      arrowStyles.borderLeft = `${ARROW_SIZE}px solid white`;
      arrowStyles.borderRight = `${ARROW_SIZE}px solid transparent`;
      break;
    }
  }

  return {
    tooltipStyle: {
      position: 'fixed',
      top,
      left,
      maxWidth: maxW,
      zIndex: 61,
    },
    arrowStyle: arrowStyles,
    placement,
  };
}

export function useTourPositioning(
  targetEl: HTMLElement | null,
  tooltipRef: React.RefObject<HTMLElement | null>,
  preferredPlacement?: Placement,
): PositionResult {
  const [result, setResult] = useState<PositionResult>({
    tooltipStyle: {
      position: 'fixed',
      top: -9999,
      left: -9999,
      maxWidth: TOOLTIP_MAX_W,
      zIndex: 61,
    },
    arrowStyle: { position: 'absolute' },
    placement: 'bottom',
  });

  const update = useCallback(() => {
    if (!targetEl) return;
    const targetRect = targetEl.getBoundingClientRect();
    const tooltipEl = tooltipRef.current;
    const tooltipW = tooltipEl ? tooltipEl.offsetWidth : TOOLTIP_MAX_W;
    const tooltipH = tooltipEl ? tooltipEl.offsetHeight : TOOLTIP_EST_H;
    setResult(computePosition(targetRect, tooltipW, tooltipH, preferredPlacement));
  }, [targetEl, tooltipRef, preferredPlacement]);

  useEffect(() => {
    if (!targetEl) return;

    // Initial position
    update();

    // Recalculate after a frame (tooltip may have rendered with new dimensions)
    const raf = requestAnimationFrame(update);

    // Reposition on scroll/resize
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);

    // Watch for layout shifts on the target
    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(update);
      resizeObserver.observe(targetEl);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      resizeObserver?.disconnect();
    };
  }, [targetEl, update]);

  return result;
}
