import type { AllocationResult } from '../api/client';

/** Never act on a failed, refreshing or wrong-period cached allocation. */
export function availableAllocation(
  query: {
    data?: { allocation: AllocationResult };
    isLoading: boolean;
    isFetching: boolean;
    isError: boolean;
  },
  periodId: string,
): AllocationResult | undefined {
  if (!periodId || query.isLoading || query.isFetching || query.isError) return undefined;
  const allocation = query.data?.allocation;
  return allocation?.periodId === periodId ? allocation : undefined;
}
