import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  tenantIsolationMiddleware,
  setTenantContext,
  getTenantContext,
  TENANT_SCOPED_MODELS,
} from './tenantIsolation.js';

/**
 * Helper to build Prisma.MiddlewareParams-like objects for testing.
 * We cast to any since we're constructing minimal test fixtures.
 */
function makeParams(overrides: { model?: string; action?: string; args?: Record<string, any> }) {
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

  it('should throw when no tenant context is set for tenant-scoped models (default-deny)', () => {
    setTenantContext(null);
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'Period',
      action: 'findMany',
      args: { where: { status: 'OPEN' } },
    });

    expect(() => tenantIsolationMiddleware(params, next)).toThrow(
      'Tenant context required for Period queries',
    );

    expect(next).not.toHaveBeenCalled();
  });

  it('should pass through for non-tenant-scoped models when no context is set', async () => {
    setTenantContext(null);
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'User',
      action: 'findMany',
      args: { where: { role: 'ADMIN' } },
    });

    await tenantIsolationMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('should pass through for queries with no model name', async () => {
    setTenantContext(null);
    const next = vi.fn().mockResolvedValue([]);

    const params = {
      model: undefined,
      action: 'findMany',
      args: {},
      dataPath: [],
      runInTransaction: false,
    } as any;

    await tenantIsolationMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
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

  it('should use AsyncLocalStorage for request-scoped context', () => {
    setTenantContext('org-async-1');
    expect(getTenantContext()).toBe('org-async-1');

    setTenantContext('org-async-2');
    expect(getTenantContext()).toBe('org-async-2');

    setTenantContext(null);
    expect(getTenantContext()).toBeNull();
  });

  it('should scope all 16 expected models', () => {
    expect(TENANT_SCOPED_MODELS).toHaveLength(16);
    expect(TENANT_SCOPED_MODELS).toContain('Period');
    expect(TENANT_SCOPED_MODELS).toContain('Account');
    expect(TENANT_SCOPED_MODELS).toContain('LedgerEntry');
    expect(TENANT_SCOPED_MODELS).toContain('EvidencePack');
    expect(TENANT_SCOPED_MODELS).toContain('AuditLog');
    expect(TENANT_SCOPED_MODELS).toContain('Incident');
  });
});
