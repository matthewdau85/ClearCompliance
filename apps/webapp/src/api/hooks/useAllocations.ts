/**
 * React Query hooks for Allocations API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

/**
 * Hook to calculate allocation recommendations
 */
export function useCalculateAllocations(client: ApiClient, periodId: string) {
  return useQuery({
    queryKey: ['allocations', periodId],
    queryFn: () => client.calculateAllocations(periodId),
    enabled: !!periodId,
  });
}

/**
 * Hook to execute allocations
 */
export function useExecuteAllocations(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      periodId: string;
      allocations: Array<{
        taxType: string;
        amountCents: number;
        targetAccountId: string;
      }>;
    }) => client.executeAllocations(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['allocations', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['reconciliation', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['ledger', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['taxBalances'] });
    },
  });
}

/**
 * Hook to get tax account balances
 */
export function useTaxAccountBalances(client: ApiClient) {
  return useQuery({
    queryKey: ['taxBalances'],
    queryFn: () => client.getTaxAccountBalances(),
  });
}
