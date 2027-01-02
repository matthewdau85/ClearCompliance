// Proprietary and confidential. Unauthorized copying is prohibited.
import { it, expect } from 'vitest';
import { rehearse, rehearsalInput } from './reserveRehearsal.js';
const sample = { scenario: 'funded', withdrawalCents: 150000, decision: 'preview' } as const;
it('keeps proposed and committed balances separate', () => {
  expect(rehearse(sample)).toMatchObject({
    due: 740000,
    available: 160000,
    projected: 750000,
    after: 900000,
    projectedGap: 0,
  });
  expect(rehearse({ ...sample, scenario: 'correction', decision: 'cancel' })).toMatchObject({
    due: 780000,
    projectedGap: 30000,
    remainingGap: 0,
  });
  expect(
    rehearse({ ...sample, scenario: 'shortfall', decision: 'override', reason: 'supplier' }),
  ).toMatchObject({ after: 380000, remainingGap: 360000 });
});
it('blocks incomplete and invalid decisions', () => {
  expect(rehearse({ ...sample, scenario: 'exception' })).toMatchObject({
    due: null,
    available: null,
    projectedGap: null,
  });
  expect(() =>
    rehearse({ ...sample, scenario: 'exception', decision: 'override', reason: 'payroll' }),
  ).toThrow();
  expect(() => rehearse({ ...sample, decision: 'override' })).toThrow();
  expect(() => rehearse({ ...sample, scenario: 'shortfall', withdrawalCents: 530001 })).toThrow();
  for (const withdrawalCents of [-1, 0.5, 900001])
    expect(rehearsalInput.safeParse({ ...sample, withdrawalCents }).success).toBe(false);
});
