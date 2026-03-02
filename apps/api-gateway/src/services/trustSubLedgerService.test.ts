// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi } from 'vitest';

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }),
}));

import { TrustSubLedgerService } from './trustSubLedgerService.js';
import type { PrismaClient } from '@prisma/client';

const ORG_ID = 'corg00000000000000001';

function createMockPrisma(overrides?: Record<string, unknown>): PrismaClient {
  const prisma: Record<string, unknown> = {
    account: {
      findMany: vi.fn().mockResolvedValue([
        { id: 'acc-paygw', code: 'PAYGW-HOLD', name: 'PAYGW Holding' },
        { id: 'acc-gst', code: 'GST-HOLD', name: 'GST Holding' },
      ]),
    },
    ledgerEntry: {
      groupBy: vi.fn().mockResolvedValue([
        { accountId: 'acc-paygw', _sum: { amountCents: 50000 } },
        { accountId: 'acc-gst', _sum: { amountCents: 30000 } },
      ]),
    },
    trustHold: {
      aggregate: vi.fn().mockResolvedValue({ _sum: { amountCents: 0 } }),
      create: vi.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 'hold-1',
          ...data,
        }),
      ),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    outboundPayment: {
      findFirst: vi.fn().mockResolvedValue(null),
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

describe('TrustSubLedgerService', () => {
  describe('getAvailableBalance', () => {
    it('returns total balance across designated tax accounts', async () => {
      const prisma = createMockPrisma();
      const service = new TrustSubLedgerService(prisma);

      const result = await service.getAvailableBalance(ORG_ID);

      expect(result.totalBalanceCents).toBe(80000); // 50000 + 30000
      expect(result.heldCents).toBe(0);
      expect(result.availableCents).toBe(80000);
      expect(result.breakdown).toHaveLength(2);
    });

    it('subtracts active holds from available balance', async () => {
      const prisma = createMockPrisma({
        trustHold: {
          aggregate: vi.fn().mockResolvedValue({ _sum: { amountCents: 20000 } }),
          create: vi.fn(),
          updateMany: vi.fn(),
        },
      });
      const service = new TrustSubLedgerService(prisma);

      const result = await service.getAvailableBalance(ORG_ID);

      expect(result.totalBalanceCents).toBe(80000);
      expect(result.heldCents).toBe(20000);
      expect(result.availableCents).toBe(60000);
    });

    it('returns zero when no designated accounts exist', async () => {
      const prisma = createMockPrisma({
        account: { findMany: vi.fn().mockResolvedValue([]) },
      });
      const service = new TrustSubLedgerService(prisma);

      const result = await service.getAvailableBalance(ORG_ID);

      expect(result.totalBalanceCents).toBe(0);
      expect(result.availableCents).toBe(0);
      expect(result.breakdown).toHaveLength(0);
    });
  });

  describe('checkSufficientFunds', () => {
    it('returns sufficient=true when balance covers amount', async () => {
      const prisma = createMockPrisma();
      const service = new TrustSubLedgerService(prisma);

      const result = await service.checkSufficientFunds(ORG_ID, 50000);

      expect(result.sufficient).toBe(true);
      expect(result.shortfallCents).toBe(0);
    });

    it('returns sufficient=false with shortfall when balance insufficient', async () => {
      const prisma = createMockPrisma();
      const service = new TrustSubLedgerService(prisma);

      const result = await service.checkSufficientFunds(ORG_ID, 100000);

      expect(result.sufficient).toBe(false);
      expect(result.shortfallCents).toBe(20000); // 100000 - 80000
    });
  });

  describe('placeHold', () => {
    it('creates a trust hold with expiry', async () => {
      const prisma = createMockPrisma();
      const service = new TrustSubLedgerService(prisma);

      const result = await service.placeHold(ORG_ID, 'op-1', 'bas-1', 50000);

      expect(result.id).toBe('hold-1');
      expect(result.expiresAt).toBeInstanceOf(Date);
      expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });
  });

  describe('releaseHold', () => {
    it('releases an active hold with reason', async () => {
      const prisma = createMockPrisma();
      const service = new TrustSubLedgerService(prisma);

      await service.releaseHold('hold-1', 'PAYMENT_SETTLED');

      expect(prisma.trustHold.updateMany).toHaveBeenCalledWith({
        where: { id: 'hold-1', status: 'ACTIVE' },
        data: expect.objectContaining({
          status: 'RELEASED',
          releaseReason: 'PAYMENT_SETTLED',
        }),
      });
    });
  });

  describe('releaseHoldsForPayment', () => {
    it('releases all holds for a payment', async () => {
      const prisma = createMockPrisma();
      const service = new TrustSubLedgerService(prisma);

      const count = await service.releaseHoldsForPayment('op-1', 'PAYMENT_FAILED');

      expect(count).toBe(1);
      expect(prisma.trustHold.updateMany).toHaveBeenCalledWith({
        where: { outboundPaymentId: 'op-1', status: 'ACTIVE' },
        data: expect.objectContaining({
          status: 'RELEASED',
          releaseReason: 'PAYMENT_FAILED',
        }),
      });
    });
  });

  describe('releaseExpiredHolds', () => {
    it('releases holds past their expiry', async () => {
      const prisma = createMockPrisma();
      const service = new TrustSubLedgerService(prisma);

      const count = await service.releaseExpiredHolds();

      expect(count).toBe(1);
      expect(prisma.trustHold.updateMany).toHaveBeenCalledWith({
        where: {
          status: 'ACTIVE',
          expiresAt: { lt: expect.any(Date) },
        },
        data: expect.objectContaining({
          status: 'RELEASED',
          releaseReason: 'EXPIRED',
        }),
      });
    });
  });

  describe('hasActivePayment', () => {
    it('returns false when no active payment exists', async () => {
      const prisma = createMockPrisma();
      const service = new TrustSubLedgerService(prisma);

      const result = await service.hasActivePayment(ORG_ID, 'bas-1');

      expect(result).toBe(false);
    });

    it('returns true when active payment exists', async () => {
      const prisma = createMockPrisma({
        outboundPayment: {
          findFirst: vi.fn().mockResolvedValue({ id: 'op-1' }),
        },
      });
      const service = new TrustSubLedgerService(prisma);

      const result = await service.hasActivePayment(ORG_ID, 'bas-1');

      expect(result).toBe(true);
    });
  });
});
