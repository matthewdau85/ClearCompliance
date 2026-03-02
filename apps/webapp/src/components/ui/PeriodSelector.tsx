// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Styled Period Selector
 *
 * Custom dropdown replacing native <select> in ContextBar.
 * Shows period label with inline colored status badge.
 * Keyboard accessible (arrow keys, Enter, Escape).
 *
 * @module @clearcompliance/webapp
 */

import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Calendar, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Period } from '@/contexts/PeriodContext';

function formatPeriodLabel(period: Period): string {
  const startDate = new Date(period.startDate);
  const quarter = Math.ceil((startDate.getMonth() + 1) / 3);
  const year = startDate.getFullYear();

  if (period.periodType === 'QUARTERLY') {
    return `Q${quarter} ${year}`;
  }

  const monthName = startDate.toLocaleString('en-AU', { month: 'short' });
  return `${monthName} ${year}`;
}

function StatusDot({ status }: { status: 'OPEN' | 'LOCKED' | 'ARCHIVED' }) {
  return (
    <span
      className={cn(
        'inline-block h-2 w-2 rounded-full flex-shrink-0',
        status === 'OPEN' && 'bg-emerald-400',
        status === 'LOCKED' && 'bg-amber-400',
        status === 'ARCHIVED' && 'bg-slate-400',
      )}
      aria-hidden="true"
    />
  );
}

function StatusBadge({ status }: { status: 'OPEN' | 'LOCKED' | 'ARCHIVED' }) {
  return (
    <span
      className={cn(
        'px-1.5 py-0.5 text-[10px] rounded font-medium leading-none',
        status === 'OPEN' && 'bg-emerald-500/20 text-emerald-300',
        status === 'LOCKED' && 'bg-amber-500/20 text-amber-300',
        status === 'ARCHIVED' && 'bg-slate-500/20 text-slate-400',
      )}
    >
      {status}
    </span>
  );
}

interface PeriodSelectorProps {
  periods: Period[];
  selectedPeriod: Period | null;
  onSelect: (period: Period | null) => void;
  isLoading?: boolean;
}

export function PeriodSelector({
  periods,
  selectedPeriod,
  onSelect,
  isLoading,
}: PeriodSelectorProps) {
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Close on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Scroll focused item into view
  useEffect(() => {
    if (open && focusedIndex >= 0 && listRef.current) {
      const items = listRef.current.querySelectorAll('[role="option"]');
      items[focusedIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [focusedIndex, open]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setOpen(true);
        setFocusedIndex(0);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setFocusedIndex((prev) => Math.min(prev + 1, periods.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setFocusedIndex((prev) => Math.max(prev - 1, 0));
        break;
      case 'Enter':
        e.preventDefault();
        if (focusedIndex >= 0 && focusedIndex < periods.length) {
          onSelect(periods[focusedIndex]);
          setOpen(false);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        break;
    }
  };

  if (isLoading) {
    return <span className="text-slate-400 text-sm">Loading...</span>;
  }

  return (
    <div ref={containerRef} className="relative" onKeyDown={handleKeyDown}>
      {/* Trigger */}
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-700 hover:bg-slate-600 transition-colors text-sm text-white focus:ring-1 focus:ring-blue-500 focus:outline-none"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Select period"
      >
        <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        {selectedPeriod ? (
          <>
            <span>{formatPeriodLabel(selectedPeriod)}</span>
            <StatusDot status={selectedPeriod.status} />
          </>
        ) : (
          <span className="text-slate-400">Select Period...</span>
        )}
        <ChevronDown
          className={cn('h-3.5 w-3.5 text-slate-400 transition-transform', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      {/* Dropdown */}
      {open && (
        <ul
          ref={listRef}
          role="listbox"
          aria-label="Periods"
          className="absolute top-full left-0 mt-1 w-64 max-h-60 overflow-y-auto bg-slate-700 border border-slate-600 rounded-md shadow-lg z-50 py-1"
        >
          {periods.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-400">No periods available</li>
          ) : (
            periods.map((period, idx) => {
              const isSelected = selectedPeriod?.id === period.id;
              const isFocused = focusedIndex === idx;

              return (
                <li
                  key={period.id}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelect(period);
                    setOpen(false);
                  }}
                  onMouseEnter={() => setFocusedIndex(idx)}
                  className={cn(
                    'flex items-center justify-between px-3 py-2 text-sm cursor-pointer transition-colors',
                    isFocused && 'bg-slate-600',
                    isSelected && 'text-white',
                    !isSelected && 'text-slate-300',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span>{formatPeriodLabel(period)}</span>
                    <StatusBadge status={period.status} />
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
