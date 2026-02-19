/**
 * React Query hooks for Obligations API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient, ObligationItem } from '../client';

export type { ObligationItem } from '../client';

function upsertObligationInCache(
  queryClient: ReturnType<typeof useQueryClient>,
  nextObligation: ObligationItem,
) {
  const obligationQueries = queryClient.getQueriesData<{ obligations: ObligationItem[] }>({
    queryKey: ['obligations'],
  });

  for (const [queryKey, previous] of obligationQueries) {
    if (!previous?.obligations) continue;
    queryClient.setQueryData(queryKey, {
      ...previous,
      obligations: previous.obligations.map((obligation) =>
        obligation.id === nextObligation.id ? nextObligation : obligation,
      ),
    });
  }
}

export function useObligations(client: ApiClient, params?: { periodId?: string; status?: string }) {
  return useQuery({
    queryKey: ['obligations', params],
    queryFn: () => client.listObligations(params),
    refetchInterval: 60_000,
  });
}

export function useSatisfyObligation(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data?: { evidencePackId?: string; notes?: string };
    }) => client.satisfyObligation(id, data),
    onSuccess: (result) => {
      upsertObligationInCache(queryClient, result.obligation);
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
    },
  });
}

export function useCreateObligation(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      obligationType: string;
      dueDate: string;
      amountCents: number;
      notes?: string;
    }) => client.createObligation(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
    },
  });
}

export function useUpdateObligation(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { dueDate: string; amountCents: number; notes?: string; version: number };
    }) => client.updateObligation(id, data),
    onSuccess: (result) => {
      upsertObligationInCache(queryClient, result.obligation);
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
    },
  });
}

export function useWaiveObligation(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      client.waiveObligation(id, reason),
    onSuccess: (result) => {
      upsertObligationInCache(queryClient, result.obligation);
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
    },
  });
}
