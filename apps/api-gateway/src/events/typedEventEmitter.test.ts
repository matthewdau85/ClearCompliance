// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }),
}));

import { domainEvents } from './typedEventEmitter.js';

describe('TypedEventEmitter', () => {
  beforeEach(() => {
    domainEvents.removeAllListeners();
  });

  it('emits and handles typed events', async () => {
    const handler = vi.fn();
    domainEvents.on('BAS_LODGED', handler);

    const payload = {
      basReturnId: 'bas-1',
      organisationId: 'org-1',
      totalPayableCents: 50000,
      paymentDueDate: new Date('2026-04-28'),
      periodId: 'period-1',
      periodType: 'QUARTERLY',
      autoPayOnLodge: true,
      actorUserId: 'user-1',
    };

    domainEvents.emit('BAS_LODGED', payload);

    // Handler is called asynchronously
    await new Promise((r) => setTimeout(r, 10));
    expect(handler).toHaveBeenCalledWith(payload);
  });

  it('handles multiple subscribers for the same event', async () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();
    domainEvents.on('BAS_LODGED', handler1);
    domainEvents.on('BAS_LODGED', handler2);

    domainEvents.emit('BAS_LODGED', {
      basReturnId: 'bas-1',
      organisationId: 'org-1',
      totalPayableCents: 50000,
      paymentDueDate: null,
      periodId: 'period-1',
      periodType: 'QUARTERLY',
      autoPayOnLodge: true,
      actorUserId: 'user-1',
    });

    await new Promise((r) => setTimeout(r, 10));
    expect(handler1).toHaveBeenCalledTimes(1);
    expect(handler2).toHaveBeenCalledTimes(1);
  });

  it('catches and logs handler errors without crashing', async () => {
    const badHandler = vi.fn().mockRejectedValue(new Error('handler boom'));
    const goodHandler = vi.fn();

    domainEvents.on('BAS_LODGED', badHandler);
    domainEvents.on('BAS_LODGED', goodHandler);

    domainEvents.emit('BAS_LODGED', {
      basReturnId: 'bas-1',
      organisationId: 'org-1',
      totalPayableCents: 10000,
      paymentDueDate: null,
      periodId: 'p-1',
      periodType: 'QUARTERLY',
      autoPayOnLodge: true,
      actorUserId: 'user-1',
    });

    await new Promise((r) => setTimeout(r, 50));
    expect(badHandler).toHaveBeenCalled();
    expect(goodHandler).toHaveBeenCalled();
  });

  it('does not call handler after off()', async () => {
    const handler = vi.fn();
    domainEvents.on('OUTBOUND_PAYMENT_SETTLED', handler);
    domainEvents.off('OUTBOUND_PAYMENT_SETTLED', handler);

    domainEvents.emit('OUTBOUND_PAYMENT_SETTLED', {
      outboundPaymentId: 'op-1',
      organisationId: 'org-1',
      basReturnId: 'bas-1',
      amountCents: 10000,
      settledAt: new Date(),
      correlationId: 'OBP-123',
    });

    await new Promise((r) => setTimeout(r, 10));
    expect(handler).not.toHaveBeenCalled();
  });

  it('removeAllListeners clears all subscriptions', async () => {
    const handler = vi.fn();
    domainEvents.on('BAS_LODGED', handler);
    domainEvents.on('OUTBOUND_PAYMENT_FAILED', handler);

    domainEvents.removeAllListeners();

    domainEvents.emit('BAS_LODGED', {
      basReturnId: 'bas-1',
      organisationId: 'org-1',
      totalPayableCents: 10000,
      paymentDueDate: null,
      periodId: 'p-1',
      periodType: 'QUARTERLY',
      autoPayOnLodge: true,
      actorUserId: 'user-1',
    });

    await new Promise((r) => setTimeout(r, 10));
    expect(handler).not.toHaveBeenCalled();
  });

  it('listenerCount returns correct count', () => {
    expect(domainEvents.listenerCount('BAS_LODGED')).toBe(0);

    const h1 = vi.fn();
    const h2 = vi.fn();
    domainEvents.on('BAS_LODGED', h1);
    domainEvents.on('BAS_LODGED', h2);

    expect(domainEvents.listenerCount('BAS_LODGED')).toBe(2);
  });

  it('handles different event types independently', async () => {
    const basHandler = vi.fn();
    const settledHandler = vi.fn();
    domainEvents.on('BAS_LODGED', basHandler);
    domainEvents.on('OUTBOUND_PAYMENT_SETTLED', settledHandler);

    domainEvents.emit('BAS_LODGED', {
      basReturnId: 'bas-1',
      organisationId: 'org-1',
      totalPayableCents: 50000,
      paymentDueDate: null,
      periodId: 'p-1',
      periodType: 'QUARTERLY',
      autoPayOnLodge: true,
      actorUserId: 'user-1',
    });

    await new Promise((r) => setTimeout(r, 10));
    expect(basHandler).toHaveBeenCalledTimes(1);
    expect(settledHandler).not.toHaveBeenCalled();
  });
});
