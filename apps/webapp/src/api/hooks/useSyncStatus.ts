// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Sync Status Hook
 *
 * React Query hook for the mobile sync status indicator.
 */

import { useQuery } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useSyncStatus(client: ApiClient) {
  return useQuery({
    queryKey: ['syncStatus'],
    queryFn: () => client.getSyncStatus(),
    refetchInterval: 60_000, // Poll every 60s
    staleTime: 30_000,
  });
}
