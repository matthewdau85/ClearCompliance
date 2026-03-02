// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for Periods API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

/**
 * Hook to list all periods
 */
export function usePeriods(client: ApiClient) {
  return useQuery({
    queryKey: ['periods'],
    queryFn: () => client.listPeriods(),
  });
}

/**
 * Hook to get a single period
 */
export function usePeriod(client: ApiClient, periodId: string) {
  return useQuery({
    queryKey: ['periods', periodId],
    queryFn: () => client.getPeriod(periodId),
    enabled: !!periodId,
  });
}

/**
 * Hook to create a period
 */
export function useCreatePeriod(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      periodType: 'QUARTERLY' | 'MONTHLY';
      startDate: string;
      endDate: string;
    }) => client.createPeriod(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['periods'] });
      queryClient.invalidateQueries({ queryKey: ['nextActions'] });
    },
  });
}

/**
 * Hook to lock a period
 */
export function useLockPeriod(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ periodId, force }: { periodId: string; force?: boolean }) =>
      client.lockPeriod(periodId, force),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['periods'] });
      queryClient.invalidateQueries({ queryKey: ['periods', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['reconciliation', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['allocations', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['taxBalances'] });
      queryClient.invalidateQueries({ queryKey: ['nextActions'] });
      queryClient.invalidateQueries({ queryKey: ['ledger', variables.periodId] });
    },
  });
}

/**
 * Hook to reopen a period
 */
export function useReopenPeriod(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ periodId, reason }: { periodId: string; reason: string }) =>
      client.reopenPeriod(periodId, reason),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['periods'] });
      queryClient.invalidateQueries({ queryKey: ['periods', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['reconciliation', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['allocations', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['taxBalances'] });
      queryClient.invalidateQueries({ queryKey: ['nextActions'] });
      queryClient.invalidateQueries({ queryKey: ['ledger', variables.periodId] });
    },
  });
}
