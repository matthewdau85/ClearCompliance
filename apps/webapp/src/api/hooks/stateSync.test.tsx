import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { useExecuteAllocations } from './useAllocations';
import { useReconcilePeriod } from './useReconciliation';
import {
  useCreateObligation,
  useUpdateObligation,
  useSatisfyObligation,
  useWaiveObligation,
} from './useObligations';
import { useUpdateOrgSettings } from './useOrgSettings';

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('mutation state-sync invalidations', () => {
  it('updates and invalidates allocation-related queries after allocation execution', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const client = {
      executeAllocations: vi.fn().mockResolvedValue({ entriesCreated: 1 }),
    } as any;

    queryClient.setQueryData(['allocations', 'p1'], {
      allocation: {
        recommendations: [
          {
            taxType: 'GST',
            expectedCents: 500,
            currentAllocatedCents: 100,
            gapCents: 400,
            recommendedAllocationCents: 400,
          },
        ],
      },
    });

    const { result } = renderHook(() => useExecuteAllocations(client), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({
        periodId: 'p1',
        allocations: [{ taxType: 'GST', amountCents: 400, targetAccountId: 'a1' }],
      });
    });

    expect(
      (queryClient.getQueryData(['allocations', 'p1']) as any).allocation.recommendations[0],
    ).toMatchObject({
      currentAllocatedCents: 500,
      gapCents: 0,
      recommendedAllocationCents: 0,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['allocations', 'p1'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['reconciliation', 'p1'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['ledger', 'p1'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['taxBalances'] });
  });

  it('sets and invalidates reconciliation lock-related queries after reconciliation run', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const client = {
      reconcilePeriod: vi.fn().mockResolvedValue({
        reconciliation: { canLock: true, lockBlockReason: null, status: 'BALANCED' },
      }),
    } as any;

    const { result } = renderHook(() => useReconcilePeriod(client), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync('p2');
    });

    expect((queryClient.getQueryData(['reconciliation', 'p2']) as any).reconciliation.status).toBe(
      'BALANCED',
    );
    expect(queryClient.getQueryData(['canLock', 'p2'])).toEqual({ canLock: true, reason: null });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['reconciliation', 'p2'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['canLock', 'p2'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['periods'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['periods', 'p2'] });
  });

  it('updates obligations cache instantly after satisfy and waive', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const client = {
      satisfyObligation: vi.fn().mockResolvedValue({
        obligation: { id: 'o1', status: 'SATISFIED' },
      }),
      waiveObligation: vi.fn().mockResolvedValue({
        obligation: { id: 'o1', status: 'WAIVED' },
      }),
    } as any;

    queryClient.setQueryData(['obligations', {}], {
      obligations: [{ id: 'o1', status: 'PENDING' }],
    });

    const { result: satisfyResult } = renderHook(() => useSatisfyObligation(client), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await satisfyResult.current.mutateAsync({ id: 'o1' });
    });

    expect((queryClient.getQueryData(['obligations', {}]) as any).obligations[0].status).toBe(
      'SATISFIED',
    );

    const { result: waiveResult } = renderHook(() => useWaiveObligation(client), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await waiveResult.current.mutateAsync({ id: 'o1', reason: 'duplicate entry' });
    });

    expect((queryClient.getQueryData(['obligations', {}]) as any).obligations[0].status).toBe(
      'WAIVED',
    );
  });

  it('applies optimistic org settings updates and keeps cache in sync on success', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const client = {
      updateOrgSettings: vi.fn().mockResolvedValue({
        settings: { learnModuleEnabled: false, payToEnabled: true },
      }),
    } as any;

    queryClient.setQueryData(['orgSettings'], {
      settings: { learnModuleEnabled: true, payToEnabled: false },
    });

    const { result } = renderHook(() => useUpdateOrgSettings(client), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ learnModuleEnabled: false, payToEnabled: true });
    });

    expect((queryClient.getQueryData(['orgSettings']) as any).settings).toMatchObject({
      learnModuleEnabled: false,
      payToEnabled: true,
    });
  });
  it('invalidates obligations after create and update', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const client = {
      createObligation: vi.fn().mockResolvedValue({}),
      updateObligation: vi.fn().mockResolvedValue({ obligation: { id: 'o1', status: 'PENDING' } }),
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
