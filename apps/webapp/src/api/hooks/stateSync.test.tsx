import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { useExecuteAllocations } from './useAllocations';
import { useReconcilePeriod } from './useReconciliation';
import { useCreateObligation, useUpdateObligation } from './useObligations';

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('mutation state-sync invalidations', () => {
  it('invalidates ledger, reconciliation, and tax balances after allocation execution', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const client = {
      executeAllocations: vi.fn().mockResolvedValue({ entriesCreated: 1 }),
    } as any;

    const { result } = renderHook(() => useExecuteAllocations(client), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({
        periodId: 'p1',
        allocations: [{ taxType: 'GST', amountCents: 100, targetAccountId: 'a1' }],
      });
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['allocations', 'p1'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['reconciliation', 'p1'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['ledger', 'p1'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['taxBalances'] });
  });

  it('invalidates reconciliation lock-related queries after reconciliation run', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const client = {
      reconcilePeriod: vi.fn().mockResolvedValue({}),
    } as any;

    const { result } = renderHook(() => useReconcilePeriod(client), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync('p2');
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['reconciliation', 'p2'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['canLock', 'p2'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['periods'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['periods', 'p2'] });
  });

  it('invalidates obligations after create and update', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const client = {
      createObligation: vi.fn().mockResolvedValue({}),
      updateObligation: vi.fn().mockResolvedValue({}),
    } as any;

    const { result: createResult } = renderHook(() => useCreateObligation(client), {
      wrapper: createWrapper(queryClient),
    });
    await act(async () => {
      await createResult.current.mutateAsync({
        periodId: 'p3',
        obligationType: 'GST_MONTHLY',
        dueDate: '2026-01-01',
        amountCents: 200,
      });
    });

    const { result: updateResult } = renderHook(() => useUpdateObligation(client), {
      wrapper: createWrapper(queryClient),
    });
    await act(async () => {
      await updateResult.current.mutateAsync({
        id: 'o1',
        data: { dueDate: '2026-01-02', amountCents: 300, version: 1 },
      });
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['obligations'] });
  });
});
