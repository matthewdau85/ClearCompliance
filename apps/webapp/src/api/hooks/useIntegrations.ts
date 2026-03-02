// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for Integrations API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

/**
 * Hook to list available connectors
 */
export function useConnectors(client: ApiClient) {
  return useQuery({
    queryKey: ['connectors'],
    queryFn: () => client.listConnectors(),
  });
}

/**
 * Hook to list integrations
 */
export function useIntegrations(client: ApiClient) {
  return useQuery({
    queryKey: ['integrations'],
    queryFn: () => client.listIntegrations(),
  });
}

/**
 * Hook to get a single integration
 */
export function useIntegration(client: ApiClient, integrationId: string) {
  return useQuery({
    queryKey: ['integrations', integrationId],
    queryFn: () => client.getIntegration(integrationId),
    enabled: !!integrationId,
  });
}

/**
 * Hook to create an integration
 */
export function useCreateIntegration(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      connectorType: string;
      displayName: string;
      credentialId?: string;
      settings?: Record<string, unknown>;
    }) => client.createIntegration(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
    },
  });
}

/**
 * Hook to update an integration (displayName, isActive)
 */
export function useUpdateIntegration(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { displayName?: string; isActive?: boolean };
    }) => client.updateIntegration(id, data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      queryClient.invalidateQueries({ queryKey: ['integrations', variables.id] });
    },
  });
}

/**
 * Hook to authorize an integration (start OAuth flow)
 */
export function useAuthorizeIntegration(client: ApiClient) {
  return useMutation({
    mutationFn: ({
      integrationId,
      redirectUri,
      settings,
    }: {
      integrationId: string;
      redirectUri: string;
      settings?: Record<string, unknown>;
    }) => client.authorizeIntegration(integrationId, { redirectUri, settings }),
  });
}

/**
 * Hook to sync an integration
 */
export function useSyncIntegration(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      integrationId,
      fromDate,
      toDate,
      periodId,
    }: {
      integrationId: string;
      fromDate?: string;
      toDate?: string;
      periodId?: string;
    }) => client.syncIntegration(integrationId, { fromDate, toDate, periodId }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      queryClient.invalidateQueries({
        queryKey: ['integrations', variables.integrationId],
      });
      queryClient.invalidateQueries({
        queryKey: ['syncHistory', variables.integrationId],
      });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
      queryClient.invalidateQueries({ queryKey: ['taxBalances'] });
    },
  });
}

/**
 * Hook to get sync history
 */
export function useSyncHistory(client: ApiClient, integrationId: string) {
  return useQuery({
    queryKey: ['syncHistory', integrationId],
    queryFn: () => client.getSyncHistory(integrationId),
    enabled: !!integrationId,
  });
}

/**
 * Hook to disconnect an integration
 */
export function useDisconnectIntegration(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (integrationId: string) => client.disconnectIntegration(integrationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
    },
  });
}

/**
 * Hook to get external accounts from integration
 */
export function useExternalAccounts(client: ApiClient, integrationId: string) {
  return useQuery({
    queryKey: ['externalAccounts', integrationId],
    queryFn: () => client.getExternalAccounts(integrationId),
    enabled: !!integrationId,
  });
}

/**
 * Hook to get account mappings
 */
export function useAccountMappings(client: ApiClient, integrationId: string) {
  return useQuery({
    queryKey: ['accountMappings', integrationId],
    queryFn: () => client.getAccountMappings(integrationId),
    enabled: !!integrationId,
  });
}

/**
 * Hook to add account mapping
 */
export function useAddAccountMapping(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      integrationId,
      internalAccountId,
      externalAccountId,
      externalAccountName,
    }: {
      integrationId: string;
      internalAccountId: string;
      externalAccountId: string;
      externalAccountName?: string;
    }) =>
      client.addAccountMapping(integrationId, {
        internalAccountId,
        externalAccountId,
        externalAccountName,
      }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['accountMappings', variables.integrationId],
      });
      queryClient.invalidateQueries({
        queryKey: ['externalAccounts', variables.integrationId],
      });
    },
  });
}

/**
 * Hook to delete account mapping
 */
export function useDeleteAccountMapping(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ integrationId, mappingId }: { integrationId: string; mappingId: string }) =>
      client.deleteAccountMapping(integrationId, mappingId),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['accountMappings', variables.integrationId],
      });
      queryClient.invalidateQueries({
        queryKey: ['externalAccounts', variables.integrationId],
      });
    },
  });
}

/**
 * Hook to get import statistics
 */
export function useImportStats(client: ApiClient, integrationId: string) {
  return useQuery({
    queryKey: ['importStats', integrationId],
    queryFn: () => client.getImportStats(integrationId),
    enabled: !!integrationId,
  });
}
