// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trust Account Hooks
 *
 * React Query hooks for trust account endpoints.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useTrustAccounts(client: ApiClient) {
  return useQuery({
    queryKey: ['trustAccounts'],
    queryFn: () => client.getTrustAccounts(),
  });
}

export function useTrustAccountSummary(client: ApiClient) {
  return useQuery({
    queryKey: ['trustAccountSummary'],
    queryFn: () => client.getTrustAccountSummary(),
  });
}

export function useFundTrustAccount(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      accountId: string;
      amountCents: number;
      description?: string;
      periodId: string;
    }) => client.fundTrustAccount(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['trustAccounts'] });
      queryClient.invalidateQueries({ queryKey: ['trustAccountSummary'] });
      queryClient.invalidateQueries({ queryKey: ['ledger', variables.periodId] });
      queryClient.invalidateQueries({ queryKey: ['taxBalances'] });
    },
  });
}
