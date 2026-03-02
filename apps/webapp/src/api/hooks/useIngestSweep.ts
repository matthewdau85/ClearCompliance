// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Ingest-Sweep Hooks
 *
 * React Query hooks for automated ingest-sweep endpoints.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useIngestSweepStatus(client: ApiClient) {
  return useQuery({
    queryKey: ['ingestSweepStatus'],
    queryFn: () => client.getIngestSweepStatus(),
  });
}

export function useTriggerIngestSweep(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.triggerIngestSweep(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ingestSweepStatus'] });
      queryClient.invalidateQueries({ queryKey: ['ingestSweepHistory'] });
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
      queryClient.invalidateQueries({ queryKey: ['taxBalances'] });
      queryClient.invalidateQueries({ queryKey: ['allocations'] });
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['reconciliation'] });
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
      queryClient.invalidateQueries({ queryKey: ['nextActions'] });
    },
  });
}

export function useIngestSweepHistory(client: ApiClient, limit?: number) {
  return useQuery({
    queryKey: ['ingestSweepHistory', limit],
    queryFn: () => client.getIngestSweepHistory(limit),
  });
}
