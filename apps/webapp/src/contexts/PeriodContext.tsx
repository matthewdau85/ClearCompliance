/**
 * Period Context (UX-C1)
 *
 * Manages the currently selected period across the application.
 * Ensures mutations are bound to the selected period context.
 *
 * @module @clearcompliance/webapp
 */

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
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
  const [selectedPeriod, setSelectedPeriodState] = useState<Period | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['periods'],
    queryFn: () => client.listPeriods(),
  });

  const periods = data?.periods ?? [];

  // Reset selected period when demo data is swapped
  useEffect(() => {
    const handleReset = () => {
      setSelectedPeriodState(null);
    };
    window.addEventListener('demo-data-reset', handleReset);
    return () => window.removeEventListener('demo-data-reset', handleReset);
  }, []);

  // Restore selected period from localStorage on mount or when periods change
  useEffect(() => {
    const savedPeriodId = localStorage.getItem(SELECTED_PERIOD_KEY);
    if (savedPeriodId && periods.length > 0) {
      const period = periods.find((p: Period) => p.id === savedPeriodId);
      if (period) {
        setSelectedPeriodState(period);
      }
    }
  }, [periods]);

  const setSelectedPeriod = useCallback((period: Period | null) => {
    setSelectedPeriodState(period);
    if (period) {
      localStorage.setItem(SELECTED_PERIOD_KEY, period.id);
    } else {
      localStorage.removeItem(SELECTED_PERIOD_KEY);
    }
  }, []);

  const selectPeriodById = useCallback(
    (periodId: string) => {
      const period = periods.find((p: Period) => p.id === periodId);
      if (period) {
        setSelectedPeriod(period);
      }
    },
    [periods, setSelectedPeriod],
  );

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
