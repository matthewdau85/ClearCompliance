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

import { ATOPaymentRoutingService } from './atoPaymentRoutingService.js';
import type { PrismaClient } from '@prisma/client';

const ORG_ID = 'corg00000000000000001';
const basReturn = {
  id: 'bas-1',
  totalPayableCents: 250000,
  periodType: 'QUARTERLY',
  periodEnd: new Date('2026-03-31'),
};

function createMockPrisma(
  orgData: Record<string, unknown>,
  hasActiveAgreement = false,
): PrismaClient {
  const prisma: Record<string, unknown> = {
    organisation: {
      findUnique: vi.fn().mockResolvedValue({
        payToEnabled: false,
        atoBpayBillerCode: null,
        atoBpayCRN: null,
        atoNppPayeeId: null,
        abn: '12345678901',
        ...orgData,
      }),
    },
    payToAgreement: {
      findFirst: vi.fn().mockResolvedValue(hasActiveAgreement ? { id: 'agr-1' } : null),
    },
  };
  return prisma as unknown as PrismaClient;
}

describe('ATOPaymentRoutingService', () => {
  it('routes to PayTo when org has active agreement', async () => {
    const prisma = createMockPrisma({ payToEnabled: true }, true);
    const service = new ATOPaymentRoutingService(prisma);

    const route = await service.resolveRoute(ORG_ID, basReturn);

    expect(route.paymentMethod).toBe('PAYTO');
  });

  it('routes to BPAY when org has CRN configured', async () => {
    const prisma = createMockPrisma({
      atoBpayCRN: '123456789012',
      atoBpayBillerCode: '75556',
    });
    const service = new ATOPaymentRoutingService(prisma);

    const route = await service.resolveRoute(ORG_ID, basReturn);

    expect(route.paymentMethod).toBe('BPAY');
    expect(route.bpay?.billerCode).toBe('75556');
    expect(route.bpay?.crn).toBe('123456789012');
  });

  it('uses default BPAY biller code when not configured', async () => {
    const prisma = createMockPrisma({ atoBpayCRN: '123456789012' });
    const service = new ATOPaymentRoutingService(prisma);

    const route = await service.resolveRoute(ORG_ID, basReturn);

    expect(route.paymentMethod).toBe('BPAY');
    expect(route.bpay?.billerCode).toBe('75556');
  });

  it('routes to NPP when org has payee ID', async () => {
    const prisma = createMockPrisma({ atoNppPayeeId: 'ATO-NPP-001' });
    const service = new ATOPaymentRoutingService(prisma);

    const route = await service.resolveRoute(ORG_ID, basReturn);

    expect(route.paymentMethod).toBe('NPP_DIRECT_CREDIT');
    expect(route.npp?.payeeId).toBe('ATO-NPP-001');
    expect(route.npp?.reference).toContain('ABN12345678901');
  });

  it('falls back to EFT when no other method configured', async () => {
    const prisma = createMockPrisma({});
    const service = new ATOPaymentRoutingService(prisma);

    const route = await service.resolveRoute(ORG_ID, basReturn);

    expect(route.paymentMethod).toBe('EFT');
    expect(route.eft?.bsb).toBe('092-009');
    expect(route.eft?.accountName).toBe('Australian Taxation Office');
    expect(route.eft?.reference).toContain('BAS');
  });

  it('prefers PayTo over BPAY when both available', async () => {
    const prisma = createMockPrisma({ payToEnabled: true, atoBpayCRN: '123456789012' }, true);
    const service = new ATOPaymentRoutingService(prisma);

    const route = await service.resolveRoute(ORG_ID, basReturn);

    expect(route.paymentMethod).toBe('PAYTO');
  });

  it('falls through to BPAY when PayTo enabled but no active agreement', async () => {
    const prisma = createMockPrisma({ payToEnabled: true, atoBpayCRN: '123456789012' }, false);
    const service = new ATOPaymentRoutingService(prisma);

    const route = await service.resolveRoute(ORG_ID, basReturn);

    expect(route.paymentMethod).toBe('BPAY');
  });

  it('throws when organisation not found', async () => {
    const prisma = {
      organisation: { findUnique: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaClient;
    const service = new ATOPaymentRoutingService(prisma);

    await expect(service.resolveRoute(ORG_ID, basReturn)).rejects.toThrow('Organisation not found');
  });

  it('handles monthly period type in reference', async () => {
    const prisma = createMockPrisma({ atoNppPayeeId: 'ATO-NPP' });
    const service = new ATOPaymentRoutingService(prisma);

    const route = await service.resolveRoute(ORG_ID, {
      ...basReturn,
      periodType: 'MONTHLY',
      periodEnd: new Date('2026-01-31'),
    });

    expect(route.npp?.reference).toContain('Jan');
  });
});
