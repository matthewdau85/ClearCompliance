// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
      queryClient.invalidateQueries({ queryKey: ['nextActions'] });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
    },
  });
}

export function useLodgeBas(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ basId, autoPayOnLodge }: { basId: string; autoPayOnLodge?: boolean }) =>
      client.lodgeBas(basId, { autoPayOnLodge }),
    onSuccess: () => {
      // Broad invalidation — lodging BAS touches nearly every domain
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
      queryClient.invalidateQueries({ queryKey: ['nextActions'] });
      queryClient.invalidateQueries({ queryKey: ['taxBalances'] });
      queryClient.invalidateQueries({ queryKey: ['periods'] });
      queryClient.invalidateQueries({ queryKey: ['reconciliation'] });
      queryClient.invalidateQueries({ queryKey: ['evidence'] });
      queryClient.invalidateQueries({ queryKey: ['audit'] });
      queryClient.invalidateQueries({ queryKey: ['paytoAgreements'] });
      queryClient.invalidateQueries({ queryKey: ['paytoPayments'] });
    },
  });
}

export function useConfirmAtoLodgment(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ basId, atoReferenceNumber }: { basId: string; atoReferenceNumber: string }) =>
      client.confirmAtoLodgment(basId, { atoReferenceNumber }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
      queryClient.invalidateQueries({ queryKey: ['nextActions'] });
    },
  });
}

export function useBasWorkflowStatus(client: ApiClient, periodId?: string) {
  return useQuery({
    queryKey: ['bas', 'workflow-status', periodId],
    queryFn: () => client.getBasWorkflowStatus(periodId),
  });
}

export function useUpdateBasAdjustments(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      basId,
      overrides,
    }: {
      basId: string;
      overrides: Record<string, number | string>;
    }) => client.updateBasAdjustments(basId, overrides),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['allocations'] });
      queryClient.invalidateQueries({ queryKey: ['reconciliation'] });
      queryClient.invalidateQueries({ queryKey: ['taxBalances'] });
    },
  });
}
