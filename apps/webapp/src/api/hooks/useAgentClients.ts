// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Agent Client Management Hooks
 *
 * React Query hooks for managing agent-to-client org access.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useAgentClients(client: ApiClient, includeRevoked = false) {
  return useQuery({
    queryKey: ['agent-clients', { includeRevoked }],
    queryFn: () => client.getAgentClients(includeRevoked),
  });
}

export function useAgentClientAccess(client: ApiClient, clientOrgId: string) {
  return useQuery({
    queryKey: ['agent-clients', clientOrgId],
    queryFn: () => client.getAgentClientAccess(clientOrgId),
    enabled: !!clientOrgId,
  });
}

export function useGrantAgentAccess(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      clientOrganisationId: string;
      accessLevel?: 'FULL' | 'READ_ONLY' | 'LIMITED';
      expiresAt?: string;
      notes?: string;
    }) => client.grantAgentAccess(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agent-clients'] });
      queryClient.invalidateQueries({ queryKey: ['organisations', 'accessible'] });
    },
  });
}

export function useUpdateAgentAccess(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      clientOrgId,
      data,
    }: {
      clientOrgId: string;
      data: {
        accessLevel?: 'FULL' | 'READ_ONLY' | 'LIMITED';
        expiresAt?: string | null;
        notes?: string;
      };
    }) => client.updateAgentAccess(clientOrgId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agent-clients'] });
    },
  });
}

export function useRevokeAgentAccess(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ clientOrgId, reason }: { clientOrgId: string; reason?: string }) =>
      client.revokeAgentAccess(clientOrgId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agent-clients'] });
      queryClient.invalidateQueries({ queryKey: ['organisations', 'accessible'] });
    },
  });
}
