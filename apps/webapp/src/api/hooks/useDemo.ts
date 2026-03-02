// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
    onSuccess: async () => {
      // Clear stale application state that lives outside React Query
      localStorage.removeItem('clearcompliance:selectedPeriodId');
      localStorage.removeItem('cc_demo_progress');
      localStorage.removeItem('cc_demo_guide_dismissed');

      // Notify context providers that a full data reset occurred
      window.dispatchEvent(new CustomEvent('demo-data-reset'));
      window.dispatchEvent(new CustomEvent('demo-progress-updated'));

      // Invalidate all React Query caches — forces refetch on active queries
      // and marks inactive queries stale so they refetch on next mount
      await queryClient.invalidateQueries();
      await queryClient.refetchQueries({ type: 'active' });
    },
  });
}
