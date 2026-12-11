import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tenantIsolationMiddleware, setTenantContext, setAccessLevel } from './tenantIsolation.js';

const lookup = (): Parameters<typeof tenantIsolationMiddleware>[0] => ({
  model: 'RegulatorToken',
  action: 'findUnique',
  args: {
    where: { tokenHash: 'a'.repeat(64) },
    select: { id: true, organisationId: true, name: true, expiresAt: true, revokedAt: true },
  },
  dataPath: [],
  runInTransaction: false,
});

describe('Pre-authentication regulator-token lookup', () => {
  beforeEach(() => {
    setTenantContext(null);
    setAccessLevel(null);
  });

  it('permits the unique hashed-token lookup with an explicit metadata projection', async () => {
    const next = vi.fn().mockResolvedValue(null);
    const params = lookup();
    await tenantIsolationMiddleware(params, next);
    expect(next).toHaveBeenCalledExactlyOnceWith(params);
  });

  it.each(['findMany', 'findFirst', 'update', 'delete'] as const)(
    'rejects an unscoped %s',
    (action) => {
      const next = vi.fn();
      expect(() => tenantIsolationMiddleware({ ...lookup(), action }, next)).toThrow(
        'Tenant context required',
      );
      expect(next).not.toHaveBeenCalled();
    },
  );

  it('rejects an arbitrary token ID in place of the hash', () => {
    const params = lookup();
    const next = vi.fn();
    expect(() =>
      tenantIsolationMiddleware(
        { ...params, args: { ...params.args, where: { id: 'token-id' } } },
        next,
      ),
    ).toThrow('Tenant context required');
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects broad or secret-bearing projections and relation includes', () => {
    const params = lookup();
    for (const args of [
      { where: params.args.where },
      { ...params.args, select: { tokenHash: true } },
      { ...params.args, include: { organisation: true } },
      { ...params.args, where: { tokenHash: { contains: 'a' } } },
    ]) {
      const next = vi.fn();
      expect(() => tenantIsolationMiddleware({ ...params, args }, next)).toThrow(
        'Tenant context required',
      );
      expect(next).not.toHaveBeenCalled();
    }
  });

  it('continues enforcing the established tenant on subsequent lookups', async () => {
    setTenantContext('org-owner');
    const params = lookup();
    const next = vi.fn().mockResolvedValue(null);
    await tenantIsolationMiddleware(params, next);
    expect(next.mock.calls[0][0].args.where.organisationId).toBe('org-owner');
    expect(() =>
      tenantIsolationMiddleware(
        {
          ...lookup(),
          args: { where: { tokenHash: 'a'.repeat(64), organisationId: 'other-org' } },
        },
        next,
      ),
    ).toThrow('Tenant isolation violation');
  });
});
