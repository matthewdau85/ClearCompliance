// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for Incidents API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export type { IncidentItem } from '../client';

export function useIncidents(
  client: ApiClient,
  params?: { severity?: string; resolved?: boolean; incidentType?: string },
) {
  return useQuery({
    queryKey: ['incidents', params],
    queryFn: () => client.listIncidents(params),
    refetchInterval: 60_000,
  });
}

export function useResolveIncident(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { resolution: string; rootCause?: string } }) =>
      client.resolveIncident(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
    },
  });
}
