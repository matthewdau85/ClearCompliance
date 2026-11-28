// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for the set-aside summary derivation.
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect } from 'vitest';
import { deriveSetAsideSummary } from './setAsideSummary';
import type { AllocationResult, TaxAccountBalance } from '@/api/client';

function allocation(
  overrides: Partial<AllocationResult> = {},
): AllocationResult {
  return {
    totalExpectedCents: 500000,
    totalAllocatedCents: 200000,
    totalGapCents: 300000,
    recommendations: [],
    ...overrides,
  };
}

describe('deriveSetAsideSummary', () => {
  it('returns zeroed summary when there is no allocation yet', () => {
    const s = deriveSetAsideSummary(null, []);
    expect(s.totalExpectedCents).toBe(0);
    expect(s.totalAllocatedCents).toBe(0);
    expect(s.totalStillToSetAsideCents).toBe(0);
    expect(s.isFullySetAside).toBe(false);
    expect(s.accounts).toEqual([]);
  });

  it('aggregates recommendations per target account with balances', () => {
    const s = deriveSetAsideSummary(
      allocation({
        recommendations: [
          {
            taxType: 'PAYGW',
            expectedAmountCents: 300000,
            currentAllocatedCents: 200000,
            recommendedAllocationCents: 100000,
            targetAccountId: 'acc-paygw',
            targetAccountCode: '2-300',
            sourceEntryIds: ['a', 'b'],
          },
          {
            taxType: 'GST',
            expectedAmountCents: 200000,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 200000,
            targetAccountId: 'acc-gst',
            targetAccountCode: '2-400',
            sourceEntryIds: ['c'],
          },
          {
            // Same account as the first row — aggregates, does not duplicate.
            taxType: 'PAYGW',
            expectedAmountCents: 0,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 0,
            targetAccountId: 'acc-paygw',
            targetAccountCode: '2-300',
            sourceEntryIds: [],
          },
        ],
      }),
      [
        { accountId: 'acc-paygw', accountCode: '2-300', balanceCents: 200000 },
        { accountId: 'acc-gst', accountCode: '2-400', balanceCents: 0 },
      ] as TaxAccountBalance[],
    );

    expect(s.totalAllocatedCents).toBe(200000);
    expect(s.totalStillToSetAsideCents).toBe(300000);
    expect(s.isFullySetAside).toBe(false);
    expect(s.accounts).toHaveLength(2);
    expect(s.accounts[0]).toMatchObject({
      accountCode: '2-300',
      expectedCents: 300000,
      allocatedCents: 200000,
      stillToSetAsideCents: 100000,
      balanceCents: 200000,
    });
    expect(s.accounts[1]).toMatchObject({
      accountCode: '2-400',
      stillToSetAsideCents: 200000,
      balanceCents: 0,
    });
  });

  it('is fully set aside when the gap is zero', () => {
    const s = deriveSetAsideSummary(
      allocation({ totalAllocatedCents: 500000, totalGapCents: 0 }),
      [],
    );
    expect(s.isFullySetAside).toBe(true);
  });

  it('surfaces money sitting in a tax account with no recommendation for the period', () => {
    const s = deriveSetAsideSummary(allocation(), [
      { accountId: 'acc-old', accountCode: '2-300', balanceCents: 75000 },
    ] as TaxAccountBalance[]);
    expect(s.accounts).toHaveLength(1);
    expect(s.accounts[0]).toMatchObject({
      accountCode: '2-300',
      balanceCents: 75000,
      expectedCents: 0,
      stillToSetAsideCents: 0,
    });
  });

  it('treats a missing balance row as zero balance, not as a missing account', () => {
    const s = deriveSetAsideSummary(
      allocation({
        recommendations: [
          {
            taxType: 'GST',
            expectedAmountCents: 10000,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 10000,
            targetAccountId: 'acc-new',
            targetAccountCode: '2-400',
            sourceEntryIds: ['x'],
          },
        ],
      }),
      [],
    );
    expect(s.accounts).toHaveLength(1);
    expect(s.accounts[0].balanceCents).toBe(0);
  });
});
