// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Bottom Sheet — mobile-native slide-up panel.
 *
 * Swipe-to-dismiss, drag handle, keyboard Escape, backdrop close.
 * Replaces the floating sub-menu overlay in MobileTabBar.
 *
 * @module @clearcompliance/webapp
 */

import { useRef, useEffect, useCallback, useState, type ReactNode } from 'react';
import { useFocusTrap } from '@/hooks/useFocusTrap';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

const DISMISS_THRESHOLD = 80;

export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [translateY, setTranslateY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startY = useRef(0);

  useFocusTrap(sheetRef, open, onClose);

  // Reset position when opening
  useEffect(() => {
    if (open) setTranslateY(0);
  }, [open]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    if (
      target.closest('[data-bottom-sheet-handle]') ||
      target.closest('[data-bottom-sheet-header]')
    ) {
      startY.current = e.touches[0].clientY;
      setIsDragging(true);
    }
  }, []);

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!isDragging) return;
      const delta = e.touches[0].clientY - startY.current;
      if (delta > 0) {
        setTranslateY(delta);
      }
    },
    [isDragging],
  );

  const handleTouchEnd = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);
    if (translateY > DISMISS_THRESHOLD) {
      onClose();
    } else {
      setTranslateY(0);
    }
  }, [isDragging, translateY, onClose]);

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/40 lg:hidden animate-in fade-in duration-150"
        onClick={onClose}
        aria-hidden="true"
      />
      {/* Sheet */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Bottom sheet'}
        className="fixed bottom-0 left-0 right-0 z-50 bg-background rounded-t-2xl shadow-xl lg:hidden"
        style={{
          transform: `translateY(${translateY}px)`,
          transition: isDragging ? 'none' : 'transform 200ms ease-out',
          maxHeight: '85vh',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)',
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Drag handle */}
        <div
          data-bottom-sheet-handle
          className="flex justify-center py-3 cursor-grab active:cursor-grabbing"
        >
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
        </div>

        {/* Header */}
        {title && (
          <div data-bottom-sheet-header className="px-4 pb-2">
            <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
          </div>
        )}

        {/* Content */}
        <div className="px-4 pb-4 overflow-y-auto" style={{ maxHeight: 'calc(85vh - 80px)' }}>
          {children}
        </div>
      </div>
    </>
  );
}
