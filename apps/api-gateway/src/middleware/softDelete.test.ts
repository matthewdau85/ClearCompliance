// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi } from 'vitest';
import { softDeleteMiddleware } from './softDelete.js';

/**
 * Helper to build Prisma.MiddlewareParams-like objects for testing.
 * We cast to any since we're constructing minimal test fixtures.
 */
function makeParams(overrides: { model?: string; action?: string; args?: Record<string, any> }) {
  return {
    model: overrides.model ?? 'Account',
    action: overrides.action ?? 'findMany',
    args: overrides.args ?? {},
    dataPath: [],
    runInTransaction: false,
  } as any;
}

describe('softDeleteMiddleware', () => {
  it('should add deletedAt: null filter on findMany for soft-delete models', async () => {
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'Account',
      action: 'findMany',
      args: { where: { name: 'Test' } },
    });

    await softDeleteMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.deletedAt).toBeNull();
    expect(passedParams.args.where.name).toBe('Test');
    expect(passedParams.action).toBe('findMany');
  });

  it('should add deletedAt: null filter on findFirst for soft-delete models', async () => {
    const next = vi.fn().mockResolvedValue(null);

    const params = makeParams({
      model: 'Obligation',
      action: 'findFirst',
      args: { where: { id: 'obl-1' } },
    });

    await softDeleteMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.deletedAt).toBeNull();
    expect(passedParams.args.where.id).toBe('obl-1');
    expect(passedParams.action).toBe('findFirst');
  });

  it('should NOT add filter for non-soft-delete models (e.g., Period)', async () => {
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'Period',
      action: 'findMany',
      args: { where: { status: 'OPEN' } },
    });

    await softDeleteMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.deletedAt).toBeUndefined();
    expect(passedParams.args.where.status).toBe('OPEN');
  });

  it('should convert delete to update with deletedAt on soft-delete models', async () => {
    const next = vi.fn().mockResolvedValue({ id: 'acc-1' });

    const params = makeParams({
      model: 'Account',
      action: 'delete',
      args: { where: { id: 'acc-1' } },
    });

    await softDeleteMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.action).toBe('update');
    expect(passedParams.args.data.deletedAt).toBeInstanceOf(Date);
    expect(passedParams.args.where.id).toBe('acc-1');
  });

  it('should convert deleteMany to updateMany with deletedAt', async () => {
    const next = vi.fn().mockResolvedValue({ count: 3 });

    const params = makeParams({
      model: 'Alert',
      action: 'deleteMany',
      args: { where: { severity: 'LOW' } },
    });

    await softDeleteMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.action).toBe('updateMany');
    expect(passedParams.args.data.deletedAt).toBeInstanceOf(Date);
    expect(passedParams.args.where.severity).toBe('LOW');
  });

  it('should not filter when deletedAt is explicitly queried', async () => {
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'Incident',
      action: 'findMany',
      args: { where: { deletedAt: { not: null } } },
    });

    await softDeleteMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    // deletedAt should remain as the caller specified, not overwritten to null
    expect(passedParams.args.where.deletedAt).toEqual({ not: null });
  });

  it('should pass through for non-soft-delete model operations', async () => {
    const next = vi.fn().mockResolvedValue({ id: 'per-1' });

    const params = makeParams({
      model: 'Period',
      action: 'delete',
      args: { where: { id: 'per-1' } },
    });

    await softDeleteMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    // Action should NOT be converted for non-soft-delete models
    expect(passedParams.action).toBe('delete');
    expect(passedParams.args.where.id).toBe('per-1');
  });

  it('should handle findMany with no args', async () => {
    const next = vi.fn().mockResolvedValue([]);

    const params = makeParams({
      model: 'Account',
      action: 'findMany',
      args: undefined as any,
    });

    await softDeleteMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.deletedAt).toBeNull();
  });

  it('should handle findUnique for soft-delete models', async () => {
    const next = vi.fn().mockResolvedValue({ id: 'acc-1' });

    const params = makeParams({
      model: 'Account',
      action: 'findUnique',
      args: { where: { id: 'acc-1' } },
    });

    await softDeleteMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.deletedAt).toBeNull();
  });

  it('should handle count for soft-delete models', async () => {
    const next = vi.fn().mockResolvedValue(5);

    const params = makeParams({
      model: 'Obligation',
      action: 'count',
      args: { where: { status: 'ACTIVE' } },
    });

    await softDeleteMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.args.where.deletedAt).toBeNull();
    expect(passedParams.args.where.status).toBe('ACTIVE');
  });

  it('should handle deleteMany with no existing args', async () => {
    const next = vi.fn().mockResolvedValue({ count: 0 });

    const params = makeParams({
      model: 'Incident',
      action: 'deleteMany',
      args: undefined as any,
    });

    await softDeleteMiddleware(params, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedParams = next.mock.calls[0][0];
    expect(passedParams.action).toBe('updateMany');
    expect(passedParams.args.data.deletedAt).toBeInstanceOf(Date);
  });
});
