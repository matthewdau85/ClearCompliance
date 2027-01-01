import { describe, expect, it } from 'vitest';
import { availableAllocation } from './allocationAvailability';
import type { AllocationResult } from '../api/client';

const allocation: AllocationResult = {
  periodId: 'period-a',
  calculatedAt: '2027-01-01T00:00:00Z',
  recommendations: [],
  totalExpectedCents: 10000,
  totalAllocatedCents: 0,
  totalGapCents: 10000,
  pluginId: 'synthetic',
};
const query = {
  data: { allocation },
  isLoading: false,
  isFetching: false,
  isError: false,
};
describe('allocation availability', () => {
  it('accepts a successful calculation for the selected period', () => {
    expect(availableAllocation(query, 'period-a')).toBe(allocation);
  });
  it.each(['isLoading', 'isFetching', 'isError'] as const)(
    'does not expose cached totals when %s is true',
    (state) => {
      expect(availableAllocation({ ...query, [state]: true }, 'period-a')).toBeUndefined();
    },
  );
  it('rejects a wrong or absent period and missing data', () => {
    expect(availableAllocation(query, 'period-b')).toBeUndefined();
    expect(availableAllocation(query, '')).toBeUndefined();
    expect(availableAllocation({ ...query, data: undefined }, 'period-a')).toBeUndefined();
  });
  it('preserves a successful known zero', () => {
    const zero = { ...allocation, totalExpectedCents: 0, totalGapCents: 0 };
    expect(availableAllocation({ ...query, data: { allocation: zero } }, 'period-a')).toBe(zero);
  });
});
