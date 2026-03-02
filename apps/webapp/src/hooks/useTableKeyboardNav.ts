// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { useState, useCallback, useEffect, useRef, type RefObject } from 'react';

/**
 * Keyboard navigation for table rows.
 *
 * Supports ArrowUp/Down, Home/End key navigation.
 * Returns the focused row index and a keydown handler for the tbody.
 */
export function useTableKeyboardNav(rowCount: number) {
  const [focusedRow, setFocusedRow] = useState(-1);
  const tbodyRef = useRef<HTMLTableSectionElement>(null);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (rowCount === 0) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setFocusedRow((prev) => Math.min(prev + 1, rowCount - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setFocusedRow((prev) => Math.max(prev - 1, 0));
          break;
        case 'Home':
          e.preventDefault();
          setFocusedRow(0);
          break;
        case 'End':
          e.preventDefault();
          setFocusedRow(rowCount - 1);
          break;
      }
    },
    [rowCount],
  );

  // Focus the active row when focusedRow changes
  useEffect(() => {
    if (focusedRow < 0 || !tbodyRef.current) return;
    const rows = tbodyRef.current.querySelectorAll<HTMLTableRowElement>('tr');
    if (rows[focusedRow]) {
      rows[focusedRow].focus();
    }
  }, [focusedRow]);

  return { focusedRow, handleKeyDown, setFocusedRow, tbodyRef };
}

/**
 * Props to spread on <tbody> for keyboard navigation.
 */
export function getTableNavProps(
  tbodyRef: RefObject<HTMLTableSectionElement | null>,
  handleKeyDown: (e: React.KeyboardEvent) => void,
) {
  return {
    ref: tbodyRef,
    tabIndex: 0,
    onKeyDown: handleKeyDown,
    role: 'rowgroup' as const,
  };
}
