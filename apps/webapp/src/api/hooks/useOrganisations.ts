// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Organisation API Hooks
 *
 * React Query hooks for multi-org access (tax agents managing client orgs).
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useAccessibleOrganisations(client: ApiClient) {
  return useQuery({
    queryKey: ['organisations', 'accessible'],
    queryFn: () => client.getAccessibleOrganisations(),
  });
}

export function useSwitchOrganisation(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (targetOrgId: string) => client.switchOrganisation(targetOrgId),
    onSuccess: () => {
      // Invalidate all queries when switching org context
      queryClient.invalidateQueries();
    },
  });
}
