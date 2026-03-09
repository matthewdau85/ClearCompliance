// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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

  it('should NOT inject for models without organisationId (e.g., Organisation)', async () => {
    setTenantContext('org-tenant-4');
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'Organisation',
      action: 'findMany',
      args: { where: { name: 'Test Org' } },
    });

    await tenantIsolationMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.organisationId).toBeUndefined();
    expect(passedParams.args.where.name).toBe('Test Org');
  });

  it('should allow matching explicit organisationId on read', async () => {
    setTenantContext('org-tenant-5');
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'Alert',
      action: 'findMany',
      args: { where: { organisationId: 'org-tenant-5', severity: 'CRITICAL' } },
    });

    await tenantIsolationMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.organisationId).toBe('org-tenant-5');
    expect(passedParams.args.where.severity).toBe('CRITICAL');
  });

  it('should REJECT mismatched explicit organisationId on read (cross-tenant attack)', () => {
    setTenantContext('org-tenant-5');
    const next = vi.fn();

    const params = makeParams({
      model: 'Alert',
      action: 'findMany',
      args: { where: { organisationId: 'org-attacker', severity: 'CRITICAL' } },
    });

    expect(() => tenantIsolationMiddleware(params, next)).toThrow(
      'Tenant isolation violation on Alert.findMany',
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('should REJECT mismatched explicit organisationId on update (cross-tenant write)', () => {
    setTenantContext('org-safe');
    const next = vi.fn();

    const params = makeParams({
      model: 'Period',
      action: 'update',
      args: {
        where: { id: 'period-1', organisationId: 'org-victim' },
        data: { status: 'LOCKED' },
      },
    });

    expect(() => tenantIsolationMiddleware(params, next)).toThrow(
      'Tenant isolation violation on Period.update',
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('should REJECT mismatched explicit organisationId on delete (cross-tenant delete)', () => {
    setTenantContext('org-safe');
    const next = vi.fn();

    const params = makeParams({
      model: 'Account',
      action: 'delete',
      args: { where: { id: 'account-1', organisationId: 'org-victim' } },
    });

    expect(() => tenantIsolationMiddleware(params, next)).toThrow(
      'Tenant isolation violation on Account.delete',
    );
    expect(next).not.toHaveBeenCalled();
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
      model: 'Organisation',
      action: 'findMany',
      args: { where: { name: 'Test Org' } },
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

  it('should scope all 36 expected models', () => {
    expect(TENANT_SCOPED_MODELS).toHaveLength(36);
    expect(TENANT_SCOPED_MODELS).toContain('Period');
    expect(TENANT_SCOPED_MODELS).toContain('Account');
    expect(TENANT_SCOPED_MODELS).toContain('LedgerEntry');
    expect(TENANT_SCOPED_MODELS).toContain('EvidencePack');
    expect(TENANT_SCOPED_MODELS).toContain('AuditLog');
    expect(TENANT_SCOPED_MODELS).toContain('Incident');
    expect(TENANT_SCOPED_MODELS).toContain('User');
    expect(TENANT_SCOPED_MODELS).toContain('BasReturn');
    expect(TENANT_SCOPED_MODELS).toContain('LearnProgress');
    expect(TENANT_SCOPED_MODELS).toContain('LearnCertificate');
    expect(TENANT_SCOPED_MODELS).toContain('AiAnomalyAlert');
    expect(TENANT_SCOPED_MODELS).toContain('AiChatMessage');
    expect(TENANT_SCOPED_MODELS).toContain('PayToAgreement');
    expect(TENANT_SCOPED_MODELS).toContain('PayToPayment');
    expect(TENANT_SCOPED_MODELS).toContain('MfaSecret');
    expect(TENANT_SCOPED_MODELS).toContain('MfaRecoveryCode');
    expect(TENANT_SCOPED_MODELS).toContain('Subscription');
    expect(TENANT_SCOPED_MODELS).toContain('BillingInvoice');
    expect(TENANT_SCOPED_MODELS).toContain('WebAuthnCredential');
    expect(TENANT_SCOPED_MODELS).toContain('OutboundPayment');
    expect(TENANT_SCOPED_MODELS).toContain('PaymentEvent');
    expect(TENANT_SCOPED_MODELS).toContain('TrustHold');
    expect(TENANT_SCOPED_MODELS).toContain('RefundVerification');
    expect(TENANT_SCOPED_MODELS).toContain('SbrSubmission');
    expect(TENANT_SCOPED_MODELS).toContain('Employee');
    expect(TENANT_SCOPED_MODELS).toContain('StpEvent');
  });

  // ---------------------------------------------------------------
  // P0 hardening: create path enforcement
  // ---------------------------------------------------------------

  describe('create enforcement', () => {
    it('should auto-set organisationId from tenant context when missing on create', async () => {
      setTenantContext('org-create-1');
      const next = vi.fn().mockResolvedValue({ id: 'new-1', organisationId: 'org-create-1' });

      const params = makeParams({
        model: 'Period',
        action: 'create',
        args: { data: { periodType: 'QUARTERLY', status: 'OPEN' } },
      });

      await tenantIsolationMiddleware(params, next);

      expect(next).toHaveBeenCalledTimes(1);
      const passedParams = next.mock.calls[0][0];
      expect(passedParams.args.data.organisationId).toBe('org-create-1');
      expect(passedParams.args.data.periodType).toBe('QUARTERLY');
    });

    it('should allow create when organisationId matches tenant context', async () => {
      setTenantContext('org-create-2');
      const next = vi.fn().mockResolvedValue({ id: 'new-2' });

      const params = makeParams({
        model: 'Account',
        action: 'create',
        args: { data: { organisationId: 'org-create-2', code: 'ACC-001' } },
      });

      await tenantIsolationMiddleware(params, next);

      expect(next).toHaveBeenCalledTimes(1);
      const passedParams = next.mock.calls[0][0];
      expect(passedParams.args.data.organisationId).toBe('org-create-2');
    });

    it('should throw when create organisationId does not match tenant context', () => {
      setTenantContext('org-create-3');
      const next = vi.fn();

      const params = makeParams({
        model: 'LedgerEntry',
        action: 'create',
        args: { data: { organisationId: 'org-attacker', amountCents: 100 } },
      });

      expect(() => tenantIsolationMiddleware(params, next)).toThrow(
        'Tenant isolation violation on LedgerEntry.create',
      );
      expect(() => tenantIsolationMiddleware(params, next)).toThrow(
        'does not match tenant context "org-create-3"',
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should throw when no tenant context is set for create on tenant-scoped model', () => {
      setTenantContext(null);
      const next = vi.fn();

      const params = makeParams({
        model: 'Alert',
        action: 'create',
        args: { data: { severity: 'HIGH' } },
      });

      expect(() => tenantIsolationMiddleware(params, next)).toThrow(
        'Tenant context required for Alert queries',
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should handle create with empty args gracefully', async () => {
      setTenantContext('org-create-4');
      const next = vi.fn().mockResolvedValue({ id: 'new-4' });

      const params = makeParams({
        model: 'Incident',
        action: 'create',
        args: {},
      });

      await tenantIsolationMiddleware(params, next);

      expect(next).toHaveBeenCalledTimes(1);
      const passedParams = next.mock.calls[0][0];
      expect(passedParams.args.data.organisationId).toBe('org-create-4');
    });
  });

  describe('cross-tenant bypass attempts', () => {
    it('should block findUnique with wrong organisationId', () => {
      setTenantContext('org-legit');
      const next = vi.fn();

      const params = makeParams({
        model: 'LedgerEntry',
        action: 'findUnique',
        args: { where: { id: 'entry-1', organisationId: 'org-evil' } },
      });

      expect(() => tenantIsolationMiddleware(params, next)).toThrow('Tenant isolation violation');
    });

    it('should block updateMany with wrong organisationId', () => {
      setTenantContext('org-legit');
      const next = vi.fn();

      const params = makeParams({
        model: 'Obligation',
        action: 'updateMany',
        args: {
          where: { organisationId: 'org-evil', status: 'PENDING' },
          data: { status: 'WAIVED' },
        },
      });

      expect(() => tenantIsolationMiddleware(params, next)).toThrow('Tenant isolation violation');
    });

    it('should block deleteMany with wrong organisationId', () => {
      setTenantContext('org-legit');
      const next = vi.fn();

      const params = makeParams({
        model: 'AuditLog',
        action: 'deleteMany',
        args: { where: { organisationId: 'org-evil' } },
      });

      expect(() => tenantIsolationMiddleware(params, next)).toThrow('Tenant isolation violation');
    });

    it('should block count with wrong organisationId', () => {
      setTenantContext('org-legit');
      const next = vi.fn();

      const params = makeParams({
        model: 'BasReturn',
        action: 'count',
        args: { where: { organisationId: 'org-evil' } },
      });

      expect(() => tenantIsolationMiddleware(params, next)).toThrow('Tenant isolation violation');
    });

    it('should block aggregate with wrong organisationId', () => {
      setTenantContext('org-legit');
      const next = vi.fn();

      const params = makeParams({
        model: 'LedgerEntry',
        action: 'aggregate',
        args: { where: { organisationId: 'org-evil' } },
      });

      expect(() => tenantIsolationMiddleware(params, next)).toThrow('Tenant isolation violation');
    });
  });

  describe('createMany enforcement', () => {
    it('should auto-set organisationId on all records missing it in createMany', async () => {
      setTenantContext('org-many-1');
      const next = vi.fn().mockResolvedValue({ count: 2 });

      const params = makeParams({
        model: 'LedgerEntry',
        action: 'createMany',
        args: {
          data: [{ amountCents: 100 }, { amountCents: 200, organisationId: 'org-many-1' }],
        },
      });

      await tenantIsolationMiddleware(params, next);

      expect(next).toHaveBeenCalledTimes(1);
      const passedParams = next.mock.calls[0][0];
      expect(passedParams.args.data[0].organisationId).toBe('org-many-1');
      expect(passedParams.args.data[1].organisationId).toBe('org-many-1');
    });

    it('should throw on createMany when any record has mismatched organisationId', () => {
      setTenantContext('org-many-2');
      const next = vi.fn();

      const params = makeParams({
        model: 'Alert',
        action: 'createMany',
        args: {
          data: [
            { organisationId: 'org-many-2', severity: 'LOW' },
            { organisationId: 'org-attacker', severity: 'HIGH' },
          ],
        },
      });

      expect(() => tenantIsolationMiddleware(params, next)).toThrow(
        'Tenant isolation violation on Alert.createMany',
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should handle createMany with empty data array', async () => {
      setTenantContext('org-many-3');
      const next = vi.fn().mockResolvedValue({ count: 0 });

      const params = makeParams({
        model: 'Obligation',
        action: 'createMany',
        args: { data: [] },
      });

      await tenantIsolationMiddleware(params, next);

      expect(next).toHaveBeenCalledTimes(1);
    });
  });
});
