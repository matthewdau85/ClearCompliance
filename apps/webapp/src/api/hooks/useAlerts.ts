// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for Alerts API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient, AlertItem } from '../client';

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
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey: ['alerts'] });
      const previous = queryClient.getQueriesData<{ alerts: AlertItem[] }>({
        queryKey: ['alerts'],
      });

      for (const [queryKey, data] of previous) {
        if (!data?.alerts) continue;
        const keyParams = (Array.isArray(queryKey) ? queryKey[1] : undefined) as
          | { acknowledged?: boolean }
          | undefined;
        const nextAlerts =
          keyParams?.acknowledged === false
            ? data.alerts.filter((a) => a.id !== id)
            : data.alerts.map((a) => (a.id === id ? { ...a, acknowledged: true } : a));
        queryClient.setQueryData(queryKey, { ...data, alerts: nextAlerts });
      }

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (!context?.previous) return;
      for (const [queryKey, data] of context.previous) {
        queryClient.setQueryData(queryKey, data);
      }
    },
    onSuccess: ({ alert }) => {
      const queries = queryClient.getQueriesData<{ alerts: AlertItem[] }>({ queryKey: ['alerts'] });

      for (const [queryKey, data] of queries) {
        if (!data?.alerts) continue;

        const keyParams = (Array.isArray(queryKey) ? queryKey[1] : undefined) as
          | { acknowledged?: boolean }
          | undefined;

        const nextAlerts =
          keyParams?.acknowledged === false
            ? data.alerts.filter((a) => a.id !== alert.id)
            : data.alerts.map((a) => (a.id === alert.id ? alert : a));

        queryClient.setQueryData(queryKey, { ...data, alerts: nextAlerts });
      }

      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });
}
