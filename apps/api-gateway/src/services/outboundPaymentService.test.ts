// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// These tests exercise the REAL payment path (gateway submission/settlement), so
// the SIMULATION_MODE legal fence is explicitly disabled here. The fence itself
// defaults ON in production and is covered by its own test below.
beforeEach(() => {
  process.env.SIMULATION_MODE = 'false';
});
afterEach(() => {
  delete process.env.SIMULATION_MODE;
});

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }),
}));

vi.mock('../middleware/tenantIsolation.js', () => ({
  runWithTenantContext: vi.fn().mockImplementation((_orgId: string, fn: () => unknown) => fn()),
}));

vi.mock('../events/typedEventEmitter.js', () => ({
  domainEvents: {
    emit: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    removeAllListeners: vi.fn(),
  },
}));

import { OutboundPaymentService } from './outboundPaymentService.js';
import { domainEvents } from '../events/typedEventEmitter.js';
import type { PrismaClient } from '@prisma/client';
import type { DomainEventMap } from '../events/typedEventEmitter.js';

const ORG_ID = 'corg00000000000000001';

const basLodgedEvent: DomainEventMap['BAS_LODGED'] = {
  basReturnId: 'bas-1',
  organisationId: ORG_ID,
  totalPayableCents: 250000,
  paymentDueDate: new Date('2026-04-28'),
  periodId: 'period-1',
  periodType: 'QUARTERLY',
  autoPayOnLodge: true,
  actorUserId: 'user-1',
};

function createMockGateway() {
  return {
    provider: 'MOCK',
    initiatePayment: vi.fn().mockResolvedValue({
      externalRef: 'MOCK-EXT-001',
      status: 'SETTLED' as const,
      estimatedSettlement: new Date(),
      metadata: { provider: 'MOCK' },
    }),
    queryPayment: vi.fn().mockResolvedValue({
      externalRef: 'MOCK-EXT-001',
      status: 'SETTLED' as const,
      settledAt: new Date(),
    }),
    checkVelocity: vi.fn().mockResolvedValue({
      allowed: true,
      currentWindowTotal: 0,
      maxAllowed: 100_000_000,
    }),
  };
}

function createMockPrisma(overrides?: Record<string, unknown>): PrismaClient {
  let paymentCounter = 0;

  const prisma: Record<string, unknown> = {
    outboundPayment: {
      findFirst: vi.fn().mockResolvedValue(null),
      findUnique: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockImplementation(({ data }) => {
        paymentCounter++;
        return Promise.resolve({
          id: `op-${paymentCounter}`,
          correlationId: `OBP-test-${paymentCounter}`,
          status: data.status,
          ...data,
        });
      }),
      update: vi.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 'op-1',
          organisationId: ORG_ID,
          basReturnId: 'bas-1',
          amountCents: 250000,
          correlationId: 'OBP-test-1',
          periodId: 'period-1',
          timingStrategy: 'IMMEDIATE',
          status: data.status ?? 'SUBMITTED',
          ...data,
        }),
      ),
      count: vi.fn().mockResolvedValue(0),
      groupBy: vi.fn().mockResolvedValue([]),
    },
    paymentEvent: {
      create: vi.fn().mockResolvedValue({}),
      findMany: vi.fn().mockResolvedValue([]),
    },
    trustHold: {
      create: vi
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'hold-1', expiresAt: data.expiresAt, ...data }),
        ),
      aggregate: vi.fn().mockResolvedValue({ _sum: { amountCents: 0 } }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    account: {
      findMany: vi.fn().mockResolvedValue([
        { id: 'acc-paygw', code: 'PAYGW-HOLD', name: 'PAYGW' },
        { id: 'acc-gst', code: 'GST-HOLD', name: 'GST' },
      ]),
    },
    ledgerEntry: {
      groupBy: vi.fn().mockResolvedValue([
        { accountId: 'acc-paygw', _sum: { amountCents: 200000 } },
        { accountId: 'acc-gst', _sum: { amountCents: 100000 } },
      ]),
    },
    organisation: {
      findUnique: vi.fn().mockResolvedValue({
        payToEnabled: false,
        paymentTimingStrategy: 'IMMEDIATE',
        trustAccountBSB: '062-000',
        trustAccountNumber: '12345678',
        trustAccountName: 'APGMS Trust',
        atoBpayBillerCode: null,
        atoBpayCRN: null,
        atoNppPayeeId: null,
        abn: '12345678901',
      }),
    },
    payToAgreement: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    basReturn: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    auditLog: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({}),
    },
    $executeRaw: vi.fn().mockResolvedValue(0),
    $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    ...overrides,
  };
  return prisma as unknown as PrismaClient;
}

describe('OutboundPaymentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('initiatePayment', () => {
    it('completes the full happy path: create → hold → submit → settle', async () => {
      const prisma = createMockPrisma();
      const gateway = createMockGateway();
      const service = new OutboundPaymentService(prisma, gateway);

      const result = await service.initiatePayment(basLodgedEvent);

      expect(result.id).toBeDefined();
      expect(result.status).toBe('SETTLED');
      expect(result.correlationId).toBeDefined();

      // Payment was created
      expect(prisma.outboundPayment.create).toHaveBeenCalledTimes(1);

      // Gateway was called
      expect(gateway.initiatePayment).toHaveBeenCalledTimes(1);
      expect(gateway.initiatePayment).toHaveBeenCalledWith(
        expect.objectContaining({
          amountCents: 250000,
          debtorBSB: '062-000',
        }),
      );

      // Hold was placed then released
      expect(prisma.trustHold.create).toHaveBeenCalledTimes(1);
      expect(prisma.trustHold.updateMany).toHaveBeenCalled();

      // BAS return updated to PAID
      expect(prisma.basReturn.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'PAID' }),
        }),
      );

      // Domain event emitted
      expect(domainEvents.emit).toHaveBeenCalledWith(
        'OUTBOUND_PAYMENT_SETTLED',
        expect.objectContaining({ amountCents: 250000 }),
      );
    });

    it('SIMULATION_MODE blocks the real outbound payment (no gateway call, status SIMULATED)', async () => {
      // Turn the fence ON for this test only (the module default in this file is OFF).
      process.env.SIMULATION_MODE = 'true';
      const prisma = createMockPrisma();
      const gateway = createMockGateway();
      const service = new OutboundPaymentService(prisma, gateway);

      const result = await service.initiatePayment(basLodgedEvent);

      // Returns a clearly simulated result...
      expect(result.status).toBe('SIMULATED');
      // ...the payment gateway is NEVER called (no real money moves)...
      expect(gateway.initiatePayment).not.toHaveBeenCalled();
      // ...and the BAS return is NOT marked PAID.
      expect(prisma.basReturn.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'PAID' }) }),
      );
    });

    it('skips when active payment already exists (idempotency)', async () => {
      const prisma = createMockPrisma({
        outboundPayment: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'existing-op',
            status: 'SUBMITTED',
            correlationId: 'OBP-existing',
          }),
          create: vi.fn(),
          update: vi.fn(),
          findMany: vi.fn().mockResolvedValue([]),
          count: vi.fn().mockResolvedValue(0),
          groupBy: vi.fn().mockResolvedValue([]),
        },
      });
      const gateway = createMockGateway();
      const service = new OutboundPaymentService(prisma, gateway);

      const result = await service.initiatePayment(basLodgedEvent);

      expect(result.id).toBe('existing-op');
      expect(gateway.initiatePayment).not.toHaveBeenCalled();
    });

    it('fails when trust balance is insufficient', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          groupBy: vi
            .fn()
            .mockResolvedValue([{ accountId: 'acc-paygw', _sum: { amountCents: 10000 } }]),
        },
      });
      const gateway = createMockGateway();
      const service = new OutboundPaymentService(prisma, gateway);

      const result = await service.initiatePayment(basLodgedEvent);

      expect(result.status).toBe('FAILED');
      expect(gateway.initiatePayment).not.toHaveBeenCalled();

      expect(domainEvents.emit).toHaveBeenCalledWith(
        'OUTBOUND_PAYMENT_FAILED',
        expect.objectContaining({
          failureReason: 'Insufficient trust balance',
          retryable: true,
        }),
      );
    });

    it('fails when velocity check is denied', async () => {
      const prisma = createMockPrisma();
      const gateway = createMockGateway();
      gateway.checkVelocity.mockResolvedValue({
        allowed: false,
        reason: 'Daily limit exceeded',
        currentWindowTotal: 500000,
        maxAllowed: 100000,
      });
      const service = new OutboundPaymentService(prisma, gateway);

      const result = await service.initiatePayment(basLodgedEvent);

      expect(result.status).toBe('FAILED');
      expect(gateway.initiatePayment).not.toHaveBeenCalled();
    });

    it('records payment events at each state transition', async () => {
      const prisma = createMockPrisma();
      const gateway = createMockGateway();
      const service = new OutboundPaymentService(prisma, gateway);

      await service.initiatePayment(basLodgedEvent);

      // Should have created events for: CREATED, HOLD_PLACED, SUBMIT_ATTEMPT, SETTLED
      expect(prisma.paymentEvent.create).toHaveBeenCalledTimes(4);
    });
  });

  describe('confirmSettlement', () => {
    it('transitions SUBMITTED payment to SETTLED', async () => {
      const settledAt = new Date();
      const prisma = createMockPrisma({
        outboundPayment: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'op-1',
            organisationId: ORG_ID,
            basReturnId: 'bas-1',
            amountCents: 250000,
            correlationId: 'OBP-1',
            status: 'SUBMITTED',
          }),
          findFirst: vi.fn().mockResolvedValue(null),
          update: vi.fn().mockResolvedValue({ id: 'op-1', status: 'SETTLED' }),
          create: vi.fn(),
          findMany: vi.fn().mockResolvedValue([]),
          count: vi.fn().mockResolvedValue(0),
          groupBy: vi.fn().mockResolvedValue([]),
        },
      });
      const service = new OutboundPaymentService(prisma);

      await service.confirmSettlement('op-1', 'EXT-REF', settledAt);

      expect(prisma.outboundPayment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'SETTLED' }),
        }),
      );
      expect(prisma.basReturn.updateMany).toHaveBeenCalled();
    });

    it('skips already-settled payments', async () => {
      const prisma = createMockPrisma({
        outboundPayment: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'op-1',
            status: 'SETTLED',
          }),
          findFirst: vi.fn().mockResolvedValue(null),
          update: vi.fn(),
          create: vi.fn(),
          findMany: vi.fn().mockResolvedValue([]),
          count: vi.fn().mockResolvedValue(0),
          groupBy: vi.fn().mockResolvedValue([]),
        },
      });
      const service = new OutboundPaymentService(prisma);

      await service.confirmSettlement('op-1', 'EXT-REF', new Date());

      expect(prisma.outboundPayment.update).not.toHaveBeenCalled();
    });
  });

  describe('cancelPayment', () => {
    it('cancels a HELD payment', async () => {
      const prisma = createMockPrisma({
        outboundPayment: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'op-1',
            organisationId: ORG_ID,
            status: 'HELD',
          }),
          findFirst: vi.fn().mockResolvedValue(null),
          update: vi.fn().mockResolvedValue({ id: 'op-1', status: 'CANCELLED' }),
          create: vi.fn(),
          findMany: vi.fn().mockResolvedValue([]),
          count: vi.fn().mockResolvedValue(0),
          groupBy: vi.fn().mockResolvedValue([]),
        },
      });
      const service = new OutboundPaymentService(prisma);

      await service.cancelPayment('op-1', 'user-1', 'Manual cancellation');

      expect(prisma.outboundPayment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'CANCELLED' }),
        }),
      );
    });

    it('throws when payment not found', async () => {
      const prisma = createMockPrisma({
        outboundPayment: {
          findUnique: vi.fn().mockResolvedValue(null),
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn(),
          update: vi.fn(),
          findMany: vi.fn().mockResolvedValue([]),
          count: vi.fn().mockResolvedValue(0),
          groupBy: vi.fn().mockResolvedValue([]),
        },
      });
      const service = new OutboundPaymentService(prisma);

      await expect(service.cancelPayment('nonexistent', 'user-1', 'reason')).rejects.toThrow(
        'not found',
      );
    });

    it('throws when payment is already SUBMITTED', async () => {
      const prisma = createMockPrisma({
        outboundPayment: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'op-1',
            status: 'SUBMITTED',
          }),
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn(),
          update: vi.fn(),
          findMany: vi.fn().mockResolvedValue([]),
          count: vi.fn().mockResolvedValue(0),
          groupBy: vi.fn().mockResolvedValue([]),
        },
      });
      const service = new OutboundPaymentService(prisma);

      await expect(service.cancelPayment('op-1', 'user-1', 'reason')).rejects.toThrow(
        'Cannot cancel',
      );
    });
  });

  describe('getSummary', () => {
    it('returns aggregated stats by status group', async () => {
      const prisma = createMockPrisma({
        outboundPayment: {
          findFirst: vi.fn().mockResolvedValue(null),
          findMany: vi.fn().mockResolvedValue([]),
          create: vi.fn(),
          update: vi.fn(),
          count: vi.fn().mockResolvedValue(0),
          groupBy: vi.fn().mockResolvedValue([
            { status: 'SETTLED', _count: 5, _sum: { amountCents: 1250000 } },
            { status: 'SUBMITTED', _count: 2, _sum: { amountCents: 500000 } },
            { status: 'FAILED', _count: 1, _sum: { amountCents: 250000 } },
          ]),
        },
      });
      const service = new OutboundPaymentService(prisma);

      const summary = await service.getSummary(ORG_ID);

      expect(summary.settled.count).toBe(5);
      expect(summary.settled.totalCents).toBe(1250000);
      expect(summary.submitted.count).toBe(2);
      expect(summary.failed.count).toBe(1);
    });
  });
});
