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

import { PaymentReconciliationService } from './paymentReconciliationService.js';
import type { PrismaClient } from '@prisma/client';

const ORG_ID = 'corg00000000000000001';

function createMockPrisma(submittedPayments: Array<Record<string, unknown>> = []): PrismaClient {
  const prisma: Record<string, unknown> = {
    outboundPayment: {
      findMany: vi.fn().mockResolvedValue(submittedPayments),
      findFirst: vi.fn().mockResolvedValue(null),
      findUnique: vi.fn().mockImplementation(({ where }: { where: { id: string } }) => {
        const p = submittedPayments.find((sp) => sp.id === where.id);
        return Promise.resolve(p ?? null);
      }),
      create: vi.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'op-new', ...data })),
      update: vi
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'op-1', status: data.status, ...data }),
        ),
      count: vi.fn().mockResolvedValue(0),
      groupBy: vi.fn().mockResolvedValue([]),
    },
    paymentEvent: {
      create: vi.fn().mockResolvedValue({}),
      findMany: vi.fn().mockResolvedValue([]),
    },
    trustHold: {
      create: vi.fn().mockResolvedValue({ id: 'hold-1', expiresAt: new Date() }),
      aggregate: vi.fn().mockResolvedValue({ _sum: { amountCents: 0 } }),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    account: { findMany: vi.fn().mockResolvedValue([]) },
    ledgerEntry: { groupBy: vi.fn().mockResolvedValue([]) },
    organisation: { findUnique: vi.fn().mockResolvedValue({ payToEnabled: false }) },
    payToAgreement: { findFirst: vi.fn().mockResolvedValue(null) },
    basReturn: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    auditLog: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({}),
    },
    $executeRaw: vi.fn().mockResolvedValue(0),
    $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return prisma as unknown as PrismaClient;
}

describe('PaymentReconciliationService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns empty result when no submitted payments exist', async () => {
    const prisma = createMockPrisma([]);
    const gateway = {
      provider: 'MOCK',
      initiatePayment: vi.fn(),
      queryPayment: vi.fn(),
      checkVelocity: vi.fn(),
    };
    const service = new PaymentReconciliationService(prisma, gateway);

    const result = await service.reconcileAll();

    expect(result.processed).toBe(0);
    expect(result.matched).toBe(0);
    expect(result.staleSubmitted).toBe(0);
  });

  it('reconciles a settled payment', async () => {
    const submittedPayment = {
      id: 'op-1',
      organisationId: ORG_ID,
      basReturnId: 'bas-1',
      amountCents: 250000,
      correlationId: 'OBP-1',
      status: 'SUBMITTED',
      externalRef: 'EXT-001',
      submittedAt: new Date(),
    };

    const prisma = createMockPrisma([submittedPayment]);
    const settledAt = new Date();
    const gateway = {
      provider: 'MOCK',
      initiatePayment: vi.fn(),
      queryPayment: vi.fn().mockResolvedValue({
        externalRef: 'EXT-001',
        status: 'SETTLED',
        settledAt,
      }),
      checkVelocity: vi.fn(),
    };
    const service = new PaymentReconciliationService(prisma, gateway);

    const result = await service.reconcileAll();

    expect(result.processed).toBe(1);
    expect(gateway.queryPayment).toHaveBeenCalledWith({ externalRef: 'EXT-001' });
  });

  it('flags stale payments submitted over 24h ago', async () => {
    const stalePayment = {
      id: 'op-stale',
      organisationId: ORG_ID,
      basReturnId: 'bas-stale',
      amountCents: 100000,
      correlationId: 'OBP-stale',
      status: 'SUBMITTED',
      externalRef: 'EXT-STALE',
      submittedAt: new Date(Date.now() - 30 * 60 * 60 * 1000), // 30 hours ago
    };

    const prisma = createMockPrisma([stalePayment]);
    const gateway = {
      provider: 'MOCK',
      initiatePayment: vi.fn(),
      queryPayment: vi.fn().mockResolvedValue({
        externalRef: 'EXT-STALE',
        status: 'PROCESSING',
      }),
      checkVelocity: vi.fn(),
    };
    const service = new PaymentReconciliationService(prisma, gateway);

    const result = await service.reconcileAll();

    expect(result.staleSubmitted).toBe(1);
    expect(result.details).toHaveLength(1);
    expect(result.details[0]!.issue).toContain('Stale');
  });

  it('reconciles a single payment by ID', async () => {
    const payment = {
      id: 'op-single',
      organisationId: ORG_ID,
      basReturnId: 'bas-1',
      amountCents: 50000,
      correlationId: 'OBP-single',
      status: 'SUBMITTED',
      externalRef: 'EXT-SINGLE',
    };

    const prisma = createMockPrisma([payment]);
    const gateway = {
      provider: 'MOCK',
      initiatePayment: vi.fn(),
      queryPayment: vi.fn().mockResolvedValue({
        externalRef: 'EXT-SINGLE',
        status: 'SETTLED',
        settledAt: new Date(),
      }),
      checkVelocity: vi.fn(),
    };
    const service = new PaymentReconciliationService(prisma, gateway);

    await service.reconcilePayment('op-single');

    expect(gateway.queryPayment).toHaveBeenCalledWith({ externalRef: 'EXT-SINGLE' });
  });

  it('skips reconciliation for payments without external ref', async () => {
    const payment = {
      id: 'op-noref',
      organisationId: ORG_ID,
      status: 'SUBMITTED',
      externalRef: null,
    };

    const prisma = createMockPrisma();
    (prisma.outboundPayment.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(payment);
    const gateway = {
      provider: 'MOCK',
      initiatePayment: vi.fn(),
      queryPayment: vi.fn(),
      checkVelocity: vi.fn(),
    };
    const service = new PaymentReconciliationService(prisma, gateway);

    await service.reconcilePayment('op-noref');

    expect(gateway.queryPayment).not.toHaveBeenCalled();
  });
});
