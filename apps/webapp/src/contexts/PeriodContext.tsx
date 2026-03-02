// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Period Context (UX-C1)
 *
 * Manages the currently selected period across the application.
 * Ensures mutations are bound to the selected period context.
 *
 * Stores only the selected period ID in local state and derives the full
 * Period object from the React Query cache via useMemo, eliminating stale-copy
 * risk when period data is refetched after mutations.
 *
 * @module @clearcompliance/webapp
 */

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useEffect,
  type ReactNode,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@/api/context';

export interface Period {
  id: string;
  periodType: 'QUARTERLY' | 'MONTHLY';
  startDate: string;
  endDate: string;
  status: 'OPEN' | 'LOCKED' | 'ARCHIVED';
  version: number;
  lockedAt: string | null;
}

interface PeriodContextValue {
  selectedPeriod: Period | null;
  setSelectedPeriod: (period: Period | null) => void;
  selectPeriodById: (periodId: string) => void;
  periods: Period[];
  isLoading: boolean;
}

const PeriodContext = createContext<PeriodContextValue | null>(null);

const SELECTED_PERIOD_KEY = 'clearcompliance:selectedPeriodId';

export function PeriodProvider({ children }: { children: ReactNode }) {
  const client = useApiClient();

  // Store only the ID — the full object is derived from the query cache
  const [selectedPeriodId, setSelectedPeriodId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SELECTED_PERIOD_KEY);
    } catch {
      return null;
    }
  });

  const { data, isLoading } = useQuery({
    queryKey: ['periods'],
    queryFn: () => client.listPeriods(),
  });

  const periods = data?.periods ?? [];

  // Derive selectedPeriod from cache — always reflects latest query data
  const selectedPeriod = useMemo(() => {
    if (!selectedPeriodId || periods.length === 0) return null;
    return periods.find((p: Period) => p.id === selectedPeriodId) ?? null;
  }, [selectedPeriodId, periods]);

  // Reset selected period when demo data is swapped
  useEffect(() => {
    const handleReset = () => {
      setSelectedPeriodId(null);
    };
    window.addEventListener('demo-data-reset', handleReset);
    return () => window.removeEventListener('demo-data-reset', handleReset);
  }, []);

  const setSelectedPeriod = useCallback((period: Period | null) => {
    setSelectedPeriodId(period?.id ?? null);
    if (period) {
      localStorage.setItem(SELECTED_PERIOD_KEY, period.id);
    } else {
      localStorage.removeItem(SELECTED_PERIOD_KEY);
    }
  }, []);

  const selectPeriodById = useCallback((periodId: string) => {
    setSelectedPeriodId(periodId);
    localStorage.setItem(SELECTED_PERIOD_KEY, periodId);
  }, []);

  return (
    <PeriodContext.Provider
      value={{
        selectedPeriod,
        setSelectedPeriod,
        selectPeriodById,
        periods,
        isLoading,
      }}
    >
      {children}
    </PeriodContext.Provider>
  );
}

export function usePeriodContext() {
  const context = useContext(PeriodContext);
  if (!context) {
    throw new Error('usePeriodContext must be used within a PeriodProvider');
  }
  return context;
}

export function useSelectedPeriod() {
  const { selectedPeriod } = usePeriodContext();
  return selectedPeriod;
}
