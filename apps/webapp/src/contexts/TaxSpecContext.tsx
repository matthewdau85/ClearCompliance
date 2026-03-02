// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tax Spec Context
 *
 * Provides the currently active tax specifications and their rates
 * to all components in the app. Fetches from /v1/tax/active-specs.
 */

import { createContext, useContext, useState, useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@/api/hooks';
import type { TaxSpec, PenaltyConfig } from '@/api/client';

interface TaxSpecContextValue {
  /** All active tax specs for the org */
  activeSpecs: TaxSpec[];
  /** Currently selected spec (most recent by default) */
  currentSpec: TaxSpec | null;
  /** Set the current spec by ID */
  setCurrentSpecId: (id: string) => void;
  /** Convenience: current GST rate as percentage (e.g. 10) */
  gstRate: number;
  /** Convenience: current Super Guarantee rate as percentage (e.g. 12) */
  superRate: number;
  /** Convenience: current FBT rate as percentage (e.g. 47) */
  fbtRate: number;
  /** Convenience: current Medicare Levy rate as percentage (e.g. 2) */
  medicareRate: number;
  /** Penalty and interest charge configuration from active spec */
  penaltyConfig: PenaltyConfig | null;
  /** Whether data is still loading */
  isLoading: boolean;
}

const defaultRates: TaxSpecContextValue = {
  activeSpecs: [],
  currentSpec: null,
  setCurrentSpecId: () => {},
  gstRate: 10,
  superRate: 12,
  fbtRate: 47,
  medicareRate: 2,
  penaltyConfig: null,
  isLoading: true,
};

const TaxSpecContext = createContext<TaxSpecContextValue>(defaultRates);

export function TaxSpecProvider({ children }: { children: ReactNode }) {
  const client = useApiClient();
  const [selectedSpecId, setSelectedSpecId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['activeTaxSpecs'],
    queryFn: () => client.getActiveTaxSpecs(),
    staleTime: 5 * 60 * 1000,
  });

  const activeSpecs = data?.specs ?? [];

  const currentSpec = useMemo(() => {
    if (activeSpecs.length === 0) return null;
    if (selectedSpecId) {
      const found = activeSpecs.find((s) => s.id === selectedSpecId);
      if (found) return found;
    }
    // Default to most recent spec (last in sorted order by effectiveFrom)
    return (
      [...activeSpecs].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null
    );
  }, [activeSpecs, selectedSpecId]);

  const value = useMemo<TaxSpecContextValue>(() => {
    const rates = currentSpec?.rates;
    return {
      activeSpecs,
      currentSpec,
      setCurrentSpecId: setSelectedSpecId,
      gstRate: rates ? rates.gst * 100 : 10,
      superRate: rates ? rates.super * 100 : 12,
      fbtRate: rates?.fbt != null ? rates.fbt * 100 : 47,
      medicareRate: rates?.medicareLevy != null ? rates.medicareLevy * 100 : 2,
      penaltyConfig: currentSpec?.penaltyConfig ?? null,
      isLoading,
    };
  }, [activeSpecs, currentSpec, isLoading]);

  return <TaxSpecContext.Provider value={value}>{children}</TaxSpecContext.Provider>;
}

export function useTaxSpec() {
  return useContext(TaxSpecContext);
}
