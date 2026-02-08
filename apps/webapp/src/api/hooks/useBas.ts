/**
 * React Query hooks for BAS API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useBasReturns(client: ApiClient, periodId?: string) {
  return useQuery({
    queryKey: ['bas', periodId],
    queryFn: () => client.listBasReturns(periodId),
  });
}

export function useBasReturn(client: ApiClient, basId: string) {
  return useQuery({
    queryKey: ['bas', 'detail', basId],
    queryFn: () => client.getBasReturn(basId),
    enabled: !!basId,
  });
}

export function usePrepareBas(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { periodId: string; autoPayOnLodge?: boolean }) => client.prepareBas(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bas'] });
    },
  });
}

export function useLodgeBas(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ basId, autoPayOnLodge }: { basId: string; autoPayOnLodge?: boolean }) =>
      client.lodgeBas(basId, { autoPayOnLodge }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
    },
  });
}

export function useConfirmAtoLodgement(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ basId, atoReferenceNumber }: { basId: string; atoReferenceNumber: string }) =>
      client.confirmAtoLodgement(basId, { atoReferenceNumber }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bas'] });
    },
  });
}
