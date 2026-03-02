// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for ATO Monitor API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useAtoMonitorStatus(client: ApiClient) {
  return useQuery({
    queryKey: ['ato-monitor', 'status'],
    queryFn: () => client.getAtoMonitorStatus(),
  });
}

export function useAtoMonitorEvents(client: ApiClient, monitorId?: string, limit = 50) {
  return useQuery({
    queryKey: ['ato-monitor', 'events', monitorId, limit],
    queryFn: () => client.getAtoMonitorEvents(monitorId, limit),
  });
}

export function useTriggerAtoMonitorCheck(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id?: string) => client.triggerAtoMonitorCheck(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ato-monitor'] });
    },
  });
}

export function useAddAtoMonitorUrl(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { url: string; name: string; checkFrequency?: string }) =>
      client.addAtoMonitorUrl(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ato-monitor'] });
    },
  });
}

export function useUpdateAtoMonitorUrl(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { name?: string; checkFrequency?: string; enabled?: boolean };
    }) => client.updateAtoMonitorUrl(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ato-monitor'] });
    },
  });
}

export function useDeleteAtoMonitorUrl(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => client.deleteAtoMonitorUrl(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ato-monitor'] });
    },
  });
}

export function useSeedAtoMonitorDefaults(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.seedAtoMonitorDefaults(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ato-monitor'] });
    },
  });
}
