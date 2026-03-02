// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
      queryClient.setQueryData<{ allocation: any }>(['allocations', variables.periodId], (old) => {
        if (!old?.allocation) return old;

        const recommendations = old.allocation.recommendations.map((rec: any) => {
          const executed = variables.allocations.find(
            (a) => a.taxType === rec.taxType && a.targetAccountId === rec.targetAccountId,
          );
          if (!executed) return rec;

          const nextCurrentAllocated = rec.currentAllocatedCents + executed.amountCents;
          const nextRecommended = Math.max(
            0,
            rec.recommendedAllocationCents - executed.amountCents,
          );

          return {
            ...rec,
            currentAllocatedCents: nextCurrentAllocated,
            recommendedAllocationCents: nextRecommended,
          };
        });

        const totalAllocatedCents = recommendations.reduce(
          (sum: number, rec: any) => sum + rec.currentAllocatedCents,
          0,
        );
        const totalGapCents = recommendations.reduce(
          (sum: number, rec: any) => sum + rec.recommendedAllocationCents,
          0,
        );

        return {
          ...old,
          allocation: {
            ...old.allocation,
            recommendations,
            totalAllocatedCents,
            totalGapCents,
          },
        };
      });

      queryClient.invalidateQueries({ queryKey: ['allocations', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['reconciliation', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['taxBalances'] });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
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
