// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Pull-to-Refresh Hook
 *
 * Adds pull-to-refresh behaviour to scrollable containers.
 * Triggers a callback when user pulls down past threshold at scroll top.
 * Shows a visual indicator during the pull gesture.
 *
 * @module @clearcompliance/webapp
 */

import { useRef, useEffect, useCallback, useState } from 'react';

interface PullToRefreshOptions {
  /** Callback to execute on pull-to-refresh */
  onRefresh: () => Promise<void> | void;
  /** Pull distance in px to trigger refresh (default: 80) */
  threshold?: number;
  /** Whether the hook is enabled (default: true) */
  enabled?: boolean;
}

interface PullToRefreshState {
  /** Whether a refresh is currently in progress */
  isRefreshing: boolean;
  /** Current pull distance in px (0 when not pulling) */
  pullDistance: number;
}

export function usePullToRefresh(
  containerRef: React.RefObject<HTMLElement | null>,
  options: PullToRefreshOptions,
): PullToRefreshState {
  const { onRefresh, threshold = 80, enabled = true } = options;
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const startY = useRef(0);
  const pulling = useRef(false);

  const handleTouchStart = useCallback(
    (e: TouchEvent) => {
      if (!enabled || isRefreshing) return;
      const container = containerRef.current;
      if (!container || container.scrollTop > 0) return;
      startY.current = e.touches[0].clientY;
      pulling.current = true;
    },
    [enabled, isRefreshing, containerRef],
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!pulling.current || !enabled || isRefreshing) return;
      const container = containerRef.current;
      if (!container || container.scrollTop > 0) {
        pulling.current = false;
        setPullDistance(0);
        return;
      }
      const delta = e.touches[0].clientY - startY.current;
      if (delta > 0) {
        // Dampen the pull distance for a rubber-band feel
        const dampened = Math.min(delta * 0.5, threshold * 1.5);
        setPullDistance(dampened);
      }
    },
    [enabled, isRefreshing, containerRef, threshold],
  );

  const handleTouchEnd = useCallback(async () => {
    if (!pulling.current) return;
    pulling.current = false;

    if (pullDistance >= threshold && !isRefreshing) {
      setIsRefreshing(true);
      setPullDistance(0);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
      }
    } else {
      setPullDistance(0);
    }
  }, [pullDistance, threshold, isRefreshing, onRefresh]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !enabled) return;

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: true });
    container.addEventListener('touchend', handleTouchEnd);

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
    };
  }, [containerRef, enabled, handleTouchStart, handleTouchMove, handleTouchEnd]);

  return { isRefreshing, pullDistance };
}
