// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for Evidence API
 *
 * @module @clearcompliance/webapp
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

/**
 * Hook to generate an evidence pack
 */
export function useGenerateEvidence(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (periodId: string) => client.generateEvidence(periodId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evidence-packs'] });
    },
  });
}

/**
 * Hook to list previously generated evidence packs
 */
export function useEvidencePacks(client: ApiClient, periodId?: string) {
  return useQuery({
    queryKey: ['evidence-packs', periodId],
    queryFn: () => client.listEvidencePacks(periodId),
  });
}
