// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
      queryClient.invalidateQueries({ queryKey: ['reconciliation', periodId] });
      queryClient.invalidateQueries({ queryKey: ['canLock', periodId] });
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['periods'] });
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
      queryClient.invalidateQueries({ queryKey: ['nextActions'] });
      queryClient.invalidateQueries({ queryKey: ['allocations', periodId] });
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
