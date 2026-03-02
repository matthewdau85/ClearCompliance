// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for Next Actions API (UX-C6)
 *
 * @module @clearcompliance/webapp
 */

import { useQuery } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export type { NextAction } from '../client';

/**
 * Hook to get prioritized next compliance actions
 */
export function useNextActions(client: ApiClient) {
  return useQuery({
    queryKey: ['nextActions'],
    queryFn: () => client.getNextActions(),
    // Refresh every 60 seconds
    refetchInterval: 60_000,
  });
}
