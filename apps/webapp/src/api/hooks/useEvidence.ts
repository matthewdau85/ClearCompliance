/**
 * React Query hooks for Evidence API
 *
 * @module @clearcompliance/webapp
 */

import { useMutation, useQuery } from '@tanstack/react-query';
import type { ApiClient } from '../client';

/**
 * Hook to generate an evidence pack
 */
export function useGenerateEvidence(client: ApiClient) {
  return useMutation({
    mutationFn: (periodId: string) => client.generateEvidence(periodId),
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
