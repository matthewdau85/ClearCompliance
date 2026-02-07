/**
 * React Query hooks for demo data management
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useDemoDatasets(client: ApiClient) {
  return useQuery({
    queryKey: ['demo', 'datasets'],
    queryFn: () => client.listDemoDatasets(),
  });
}

export function useResetDemoData(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dataset: string) => client.resetDemoData(dataset),
    onSuccess: () => {
      // Invalidate everything — all data has changed
      queryClient.invalidateQueries();
    },
  });
}
