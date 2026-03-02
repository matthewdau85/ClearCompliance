// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for AI API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useAiConsent(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.aiConsent(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orgSettings'] });
    },
  });
}

export function useAiChat(client: ApiClient) {
  return useMutation({
    mutationFn: (data: { message: string; sessionId?: string }) => client.aiChat(data),
  });
}

export function useAiChatHistory(client: ApiClient, sessionId: string) {
  return useQuery({
    queryKey: ['ai', 'chat', sessionId],
    queryFn: () => client.aiChatHistory(sessionId),
    enabled: !!sessionId,
  });
}

export function useAiAnomalies(client: ApiClient, acknowledged?: boolean) {
  return useQuery({
    queryKey: ['ai', 'anomalies', acknowledged],
    queryFn: () => client.aiListAnomalies(acknowledged),
  });
}

export function useAiScanAnomalies(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.aiScanAnomalies(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai', 'anomalies'] });
    },
  });
}

export function useAiAcknowledgeAnomaly(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => client.aiAcknowledgeAnomaly(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai', 'anomalies'] });
    },
  });
}

export function useAiForecast(client: ApiClient) {
  return useQuery({
    queryKey: ['ai', 'forecast'],
    queryFn: () => client.aiForecast(),
  });
}

export function useAiSearch(client: ApiClient) {
  return useMutation({
    mutationFn: (query: string) => client.aiSearch(query),
  });
}

export function useAiCategorize(client: ApiClient) {
  return useMutation({
    mutationFn: (data: { description: string; amountCents: number; date: string }) =>
      client.aiCategorize(data),
  });
}
