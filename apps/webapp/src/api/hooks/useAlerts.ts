/**
 * React Query hooks for Alerts API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export type { AlertItem } from '../client';

export function useAlerts(
  client: ApiClient,
  params?: { severity?: string; acknowledged?: boolean; periodId?: string },
) {
  return useQuery({
    queryKey: ['alerts', params],
    queryFn: () => client.listAlerts(params),
    refetchInterval: 60_000,
  });
}

export function useAcknowledgeAlert(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      client.acknowledgeAlert(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });
}
