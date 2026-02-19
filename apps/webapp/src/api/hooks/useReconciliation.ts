/**
 * React Query hooks for Reconciliation API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

/**
 * Hook to get reconciliation status
 */
export function useReconciliation(client: ApiClient, periodId: string) {
  return useQuery({
    queryKey: ['reconciliation', periodId],
    queryFn: () => client.getReconciliation(periodId),
    enabled: !!periodId,
  });
}

/**
 * Hook to perform reconciliation
 */
export function useReconcilePeriod(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (periodId: string) => client.reconcilePeriod(periodId),
    onSuccess: (data, periodId) => {
      queryClient.setQueryData(['reconciliation', periodId], data);
      queryClient.setQueryData(
        ['canLock', periodId],
        data?.reconciliation
          ? { canLock: data.reconciliation.canLock, reason: data.reconciliation.lockBlockReason }
          : undefined,
      );
      queryClient.invalidateQueries({ queryKey: ['reconciliation', periodId] });
      queryClient.invalidateQueries({ queryKey: ['canLock', periodId] });
      queryClient.invalidateQueries({ queryKey: ['periods'] });
      queryClient.invalidateQueries({ queryKey: ['periods', periodId] });
    },
  });
}

/**
 * Hook to check if period can be locked
 */
export function useCanLockPeriod(client: ApiClient, periodId: string) {
  return useQuery({
    queryKey: ['canLock', periodId],
    queryFn: () => client.canLockPeriod(periodId),
    enabled: !!periodId,
  });
}
