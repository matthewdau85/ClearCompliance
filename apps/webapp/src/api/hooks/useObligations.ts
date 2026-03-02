// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for Obligations API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient, ObligationItem } from '../client';

export type { ObligationItem } from '../client';

export function useObligations(client: ApiClient, params?: { periodId?: string; status?: string }) {
  return useQuery({
    queryKey: ['obligations', params],
    queryFn: () => client.listObligations(params),
    refetchInterval: 60_000,
  });
}

function updateObligationQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  updated: ObligationItem,
) {
  const queries = queryClient.getQueriesData<{ obligations: ObligationItem[] }>({
    queryKey: ['obligations'],
  });

  for (const [queryKey, data] of queries) {
    if (!data?.obligations) continue;

    const keyParams = (Array.isArray(queryKey) ? queryKey[1] : undefined) as
      | { status?: string }
      | undefined;

    const statusFilter = keyParams?.status;
    const matchesFilter = !statusFilter || statusFilter === updated.status;

    const replaced = data.obligations.map((o) => (o.id === updated.id ? updated : o));
    const next = matchesFilter ? replaced : replaced.filter((o) => o.id !== updated.id);

    queryClient.setQueryData(queryKey, { ...data, obligations: next });
  }
}

export function useSatisfyObligation(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { version: number; evidencePackId?: string; notes?: string };
    }) => client.satisfyObligation(id, data),
    onSuccess: ({ obligation }) => {
      updateObligationQueries(queryClient, obligation);
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
      queryClient.invalidateQueries({ queryKey: ['nextActions'] });
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['periods'] });
    },
  });
}

export function useWaiveObligation(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason, version }: { id: string; reason: string; version: number }) =>
      client.waiveObligation(id, { reason, version }),
    onSuccess: ({ obligation }) => {
      updateObligationQueries(queryClient, obligation);
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
      queryClient.invalidateQueries({ queryKey: ['nextActions'] });
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['periods'] });
    },
  });
}
