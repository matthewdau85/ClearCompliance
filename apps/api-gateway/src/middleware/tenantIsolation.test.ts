import { describe, it, expect, vi, beforeEach } from 'vitest';
import { tenantIsolationMiddleware, setTenantContext } from './tenantIsolation.js';

/**
 * Helper to build Prisma.MiddlewareParams-like objects for testing.
 * We cast to any since we're constructing minimal test fixtures.
 */
function makeParams(overrides: {
  model?: string;
  action?: string;
  args?: Record<string, any>;
}) {
  return {
    model: overrides.model ?? 'Period',
    action: overrides.action ?? 'findMany',
    args: overrides.args ?? {},
    dataPath: [],
    runInTransaction: false,
  } as any;
}

describe('tenantIsolationMiddleware', () => {
  beforeEach(() => {
    // Reset tenant context before each test
    setTenantContext(null);
  });

  it('should inject organisationId on findMany for tenant-scoped models', async () => {
    setTenantContext('org-tenant-1');
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'Period',
      action: 'findMany',
      args: { where: { status: 'OPEN' } },
    });

    await tenantIsolationMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.organisationId).toBe('org-tenant-1');
    expect(passedParams.args.where.status).toBe('OPEN');
  });

  it('should inject organisationId on findFirst for tenant-scoped models', async () => {
    setTenantContext('org-tenant-2');
    const next = vi.fn().mockResolvedValue(null);

    const params = makeParams({
      model: 'Account',
      action: 'findFirst',
      args: { where: { code: 'OPERATING-001' } },
    });

    await tenantIsolationMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.organisationId).toBe('org-tenant-2');
    expect(passedParams.args.where.code).toBe('OPERATING-001');
  });

  it('should inject organisationId on update for tenant-scoped models', async () => {
    setTenantContext('org-tenant-3');
    const next = vi.fn().mockResolvedValue({ id: 'entry-1' });

    const params = makeParams({
      model: 'LedgerEntry',
      action: 'update',
      args: {
        where: { id: 'entry-1' },
        data: { description: 'Updated' },
      },
    });

    await tenantIsolationMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.organisationId).toBe('org-tenant-3');
    expect(passedParams.args.where.id).toBe('entry-1');
    expect(passedParams.args.data.description).toBe('Updated');
  });

  it('should NOT inject for models without organisationId (e.g., User)', async () => {
    setTenantContext('org-tenant-4');
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'User',
      action: 'findMany',
      args: { where: { role: 'ADMIN' } },
    });

    await tenantIsolationMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.organisationId).toBeUndefined();
    expect(passedParams.args.where.role).toBe('ADMIN');
  });

  it('should not override explicitly provided organisationId', async () => {
    setTenantContext('org-tenant-5');
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'Alert',
      action: 'findMany',
      args: { where: { organisationId: 'org-explicit', severity: 'CRITICAL' } },
    });

    await tenantIsolationMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    // Should preserve the explicitly provided organisationId, not override it
    expect(passedParams.args.where.organisationId).toBe('org-explicit');
    expect(passedParams.args.where.severity).toBe('CRITICAL');
  });

  it('should pass through when no tenant context is set', async () => {
    // setTenantContext(null) is already called in beforeEach
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'Period',
      action: 'findMany',
      args: { where: { status: 'OPEN' } },
    });

    await tenantIsolationMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    // organisationId should NOT be injected when no tenant context is set
    expect(passedParams.args.where.organisationId).toBeUndefined();
    expect(passedParams.args.where.status).toBe('OPEN');
  });

  it('should handle count operations with tenant scoping', async () => {
    setTenantContext('org-tenant-6');
    const next = vi.fn().mockResolvedValue(42);

    const params = makeParams({
      model: 'Obligation',
      action: 'count',
      args: { where: { status: 'PENDING' } },
    });

    await tenantIsolationMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.organisationId).toBe('org-tenant-6');
    expect(passedParams.args.where.status).toBe('PENDING');
  });
});
