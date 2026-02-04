/**
 * React Query hooks for Evidence API
 *
 * @module @clearcompliance/webapp
 */

import { useMutation } from '@tanstack/react-query';
import { ApiClient } from '../client';

/**
 * Hook to generate an evidence pack
 */
export function useGenerateEvidence(client: ApiClient) {
  return useMutation({
    mutationFn: (periodId: string) => client.generateEvidence(periodId),
  });
}
