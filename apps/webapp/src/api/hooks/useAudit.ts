// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for Audit API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useAuditLogs(
  client: ApiClient,
  params?: { entityType?: string; entityId?: string; limit?: number; offset?: number },
) {
  return useQuery({
    queryKey: ['audit', params],
    queryFn: () => client.listAuditLogs(params),
  });
}

export function useAuditChainVerification(client: ApiClient) {
  return useQuery({
    queryKey: ['audit', 'verify'],
    queryFn: () => client.verifyAuditChain(),
    enabled: false, // Only run on demand
  });
}
