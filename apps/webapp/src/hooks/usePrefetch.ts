// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Prefetch Hook
 *
 * Prefetches page data on nav item hover using React Query's prefetchQuery.
 * Reduces perceived navigation latency by loading data before the user clicks.
 *
 * @module @clearcompliance/webapp
 */

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@/api/hooks';

/** Map of route paths to their primary query keys and fetch functions */
const PREFETCH_MAP: Record<string, { queryKey: string[]; fetcher: string }> = {
  '/': { queryKey: ['periods'], fetcher: 'listPeriods' },
  '/workflow': { queryKey: ['bas', 'workflow-status'], fetcher: 'getBasWorkflowStatus' },
  '/bas': { queryKey: ['bas'], fetcher: 'listBasReturns' },
  '/alerts': { queryKey: ['alerts'], fetcher: 'listAlerts' },
  '/obligations': { queryKey: ['obligations'], fetcher: 'listObligations' },
  '/periods': { queryKey: ['periods'], fetcher: 'listPeriods' },
  '/ledger': { queryKey: ['ledger'], fetcher: 'getLedgerEntries' },
  '/accounts': { queryKey: ['accounts'], fetcher: 'listAccounts' },
  '/reconciliation': { queryKey: ['reconciliation'], fetcher: 'getReconciliationStatus' },
  '/allocations': { queryKey: ['allocations'], fetcher: 'listAllocations' },
  '/incidents': { queryKey: ['incidents'], fetcher: 'listIncidents' },
  '/integrations': { queryKey: ['integrations'], fetcher: 'listIntegrations' },
  '/team': { queryKey: ['team'], fetcher: 'listTeamMembers' },
  '/payto': { queryKey: ['payto', 'agreements'], fetcher: 'listPayToAgreements' },
  '/trust-accounts': { queryKey: ['trustAccounts'], fetcher: 'getTrustAccounts' },
};

export function usePrefetch() {
  const queryClient = useQueryClient();
  const client = useApiClient();

  const prefetch = useCallback(
    (path: string) => {
      const config = PREFETCH_MAP[path];
      if (!config) return;

      const fetcher = (client as any)[config.fetcher];
      if (typeof fetcher !== 'function') return;

      queryClient.prefetchQuery({
        queryKey: config.queryKey,
        queryFn: () => fetcher.call(client),
        staleTime: 30_000,
      });
    },
    [queryClient, client],
  );

  return prefetch;
}
