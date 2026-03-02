// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for Ledger API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

/**
 * Hook to list ledger entries for a period
 */
export function useLedgerEntries(client: ApiClient, periodId: string) {
  return useQuery({
    queryKey: ['ledger', periodId],
    queryFn: () => client.listEntries(periodId),
    enabled: !!periodId,
  });
}

/**
 * Hook to post a ledger entry
 */
export function usePostEntry(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      accountId: string;
      periodId: string;
      entryType: string;
      amountCents: number;
      description?: string;
    }) => client.postEntry(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['ledger', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['allocations', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['reconciliation', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['taxBalances'] });
      queryClient.invalidateQueries({ queryKey: ['bas'] });
    },
  });
}

/**
 * Hook to list accounts
 */
export function useAccounts(client: ApiClient) {
  return useQuery({
    queryKey: ['accounts'],
    queryFn: () => client.listAccounts(),
  });
}
