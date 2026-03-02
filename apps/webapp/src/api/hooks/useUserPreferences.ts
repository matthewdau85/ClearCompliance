// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for User Preferences API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient, UserPreferences } from '../client';

export function useUserPreferences(client: ApiClient) {
  return useQuery({
    queryKey: ['user-preferences'],
    queryFn: () => client.getUserPreferences(),
  });
}

export function useUpdateUserPreferences(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<UserPreferences>) => client.updateUserPreferences(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-preferences'] });
    },
  });
}

export function useReEngagement(client: ApiClient) {
  return useQuery({
    queryKey: ['re-engagement'],
    queryFn: () => client.getReEngagement(),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
