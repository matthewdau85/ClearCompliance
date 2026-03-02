// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Regulator Token Hooks
 *
 * React Query hooks for regulator token management.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useRegulatorTokens(client: ApiClient) {
  return useQuery({
    queryKey: ['regulator-tokens'],
    queryFn: () => client.listRegulatorTokens(),
  });
}

export function useIssueRegulatorToken(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; expiryDays?: number }) => client.issueRegulatorToken(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['regulator-tokens'] });
    },
  });
}

export function useRevokeRegulatorToken(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tokenId: string) => client.revokeRegulatorToken(tokenId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['regulator-tokens'] });
    },
  });
}
