// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi } from 'vitest';
import { withTenantTransaction } from './rlsTransaction.js';

/**
 * Mock Prisma client whose $transaction hands the callback a fake
 * transaction client recording $executeRaw calls. Mirrors the mock in
 * services/tfnService.test.ts (which passes the shared client as `tx`).
 */
function createMockPrisma() {
  const rawCalls: unknown[][] = [];
  const tx = {
    $executeRaw: vi.fn().mockImplementation(async (...args: unknown[]) => {
      rawCalls.push(args);
      return 0;
    }),
    employee: {
      findFirst: vi.fn().mockResolvedValue({ id: 'emp_001' }),
    },
  };
  const prisma = {
    $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(tx)),
    _tx: tx,
    _rawCalls: rawCalls,
  };
  return prisma as unknown as Parameters<typeof withTenantTransaction>[0] & {
    _tx: typeof tx;
    _rawCalls: unknown[][];
  };
}

describe('withTenantTransaction', () => {
  it('sets app.current_org via set_config as the first statement in the transaction', async () => {
    const prisma = createMockPrisma();
    const tx = (prisma as unknown as { _tx: { $executeRaw: ReturnType<typeof vi.fn> } })._tx;

    const result = await withTenantTransaction(prisma, 'org-123', async (t) => {
      // The RLS-setting call must already have happened before fn runs.
      expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
      await t.employee.findFirst({ where: { id: 'emp_001' } });
      return 'done';
    });

    expect(result).toBe('done');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    // set_config is called with the org id as a bound parameter (template
    // tag), never interpolated into the SQL string.
    const call = tx.$executeRaw.mock.calls[0];
    expect(String(call[0][0])).toContain('set_config');
    expect(String(call[0][0])).toContain('app.current_org');
    expect(call).toContain('org-123');
    // Exactly one set_config call: it is issued once, before fn, not per query.
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('propagates the callback result and runs queries inside the transaction', async () => {
    const prisma = createMockPrisma();

    const result = await withTenantTransaction(prisma, 'org-abc', async (t) => {
      const row = await t.employee.findFirst({ where: { id: 'emp_001' } });
      return row;
    });

    expect(result).toEqual({ id: 'emp_001' });
  });

  it('propagates callback errors (transaction rolls back)', async () => {
    const prisma = createMockPrisma();

    await expect(
      withTenantTransaction(prisma, 'org-abc', async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    // The variable was still set first: the failure is the caller's, not a
    // missing RLS scope.
    const tx = (prisma as unknown as { _tx: { $executeRaw: ReturnType<typeof vi.fn> } })._tx;
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it.each([null, undefined, '', '   '])(
    'fails closed before any DB call when organisationId is %p',
    async (badOrg) => {
      const prisma = createMockPrisma();
      const fn = vi.fn().mockResolvedValue('never');

      await expect(withTenantTransaction(prisma, badOrg as never, fn)).rejects.toThrow(
        /RLS enforcement requires a tenant context/,
      );

      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(fn).not.toHaveBeenCalled();
    },
  );

  it('fails closed when organisationId is not a string', async () => {
    const prisma = createMockPrisma();

    await expect(
      withTenantTransaction(prisma, 123 as unknown as string, async () => 'never'),
    ).rejects.toThrow(/RLS enforcement requires a tenant context/);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('uses a different org value per call (no cross-request leakage via the helper)', async () => {
    const prisma = createMockPrisma();
    const tx = (prisma as unknown as { _tx: { $executeRaw: ReturnType<typeof vi.fn> } })._tx;

    await withTenantTransaction(prisma, 'org-A', async () => 'a');
    await withTenantTransaction(prisma, 'org-B', async () => 'b');

    expect(tx.$executeRaw.mock.calls[0]).toContain('org-A');
    expect(tx.$executeRaw.mock.calls[1]).toContain('org-B');
  });
});
