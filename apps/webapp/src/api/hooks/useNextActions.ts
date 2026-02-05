/**
 * React Query hooks for Next Actions API (UX-C6)
 *
 * @module @clearcompliance/webapp
 */

import { useQuery } from '@tanstack/react-query';
import { ApiClient } from '../client';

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
