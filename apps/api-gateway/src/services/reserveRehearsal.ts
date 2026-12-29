// Proprietary and confidential. Unauthorized copying is prohibited.
import { z } from 'zod';

export const rehearsalInput = z
  .object({
    scenario: z.enum(['funded', 'shortfall', 'correction', 'exception']),
    withdrawalCents: z.number().int().min(0).max(900000),
    decision: z.enum(['preview', 'cancel', 'retain', 'override']),
    reason: z.enum(['payroll', 'supplier', 'emergency']).optional(),
  })
  .strict();

export function rehearse(input: z.infer<typeof rehearsalInput>) {
  const { scenario, withdrawalCents, decision, reason } = input;
  const gstCollected = 620000,
    gstCredits = scenario === 'correction' ? 80000 : 120000;
  const paygw = scenario === 'exception' ? null : 240000;
  const reserve = scenario === 'shortfall' ? 530000 : 900000;
  const due = paygw === null ? null : gstCollected - gstCredits + paygw;
  if (withdrawalCents > reserve) throw new RangeError('Amount exceeds the simulated reserve');
  if (decision === 'override' && (!reason || !withdrawalCents || due === null))
    throw new RangeError('A complete estimate, amount and reason are required');
  const projected = reserve - withdrawalCents;
  const gap = (balance: number) => (due === null ? null : Math.max(0, due - balance));
  const after = decision === 'override' ? projected : reserve;
  return {
    simulation: true,
    version: 1,
    asOf: '2026-09-30',
    scenario,
    gstCollected,
    gstCredits,
    paygw,
    due,
    reserve,
    withdrawalCents,
    projected,
    projectedGap: gap(projected),
    decision,
    reason: decision === 'override' ? reason : null,
    after,
    remainingGap: gap(after),
    available: due === null ? null : Math.max(0, after - due),
  };
}
