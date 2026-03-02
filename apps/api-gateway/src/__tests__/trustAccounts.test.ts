// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trust Account Routes Tests
 *
 * Tests for designated tax (trust) account balance calculation,
 * summary aggregation, and funding via ledger entries.
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { trustAccountsRoutes } from '../routes/trustAccounts.js';

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(function () {
    return {
      emitAuditEvent: vi.fn().mockResolvedValue(undefined),
    };
  }),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

// Mock data
const MOCK_ORG_ID = 'corg00000000000000001';
const MOCK_USER_ID = 'cuser0000000000000001';
const MOCK_DATE = '2026-01-15T00:00:00.000Z';

const mockPaygwAccount = {
  id: 'caccount_paygw_001',
  organisationId: MOCK_ORG_ID,
  code: 'TAX-PAYGW',
  name: 'PAYGW Holding',
  accountType: 'TAX_OBLIGATION',
  isDesignatedTaxAccount: true,
  deletedAt: null,
  createdAt: MOCK_DATE,
  updatedAt: MOCK_DATE,
};

const mockGstAccount = {
  id: 'caccount_gst_001',
  organisationId: MOCK_ORG_ID,
  code: 'TAX-GST',
  name: 'GST Holding',
  accountType: 'TAX_OBLIGATION',
  isDesignatedTaxAccount: true,
  deletedAt: null,
  createdAt: MOCK_DATE,
  updatedAt: MOCK_DATE,
};

const mockSuperAccount = {
  id: 'caccount_super_001',
  organisationId: MOCK_ORG_ID,
  code: 'TAX-SUPER',
  name: 'Super Guarantee Holding',
  accountType: 'TAX_OBLIGATION',
  isDesignatedTaxAccount: true,
  deletedAt: null,
  createdAt: MOCK_DATE,
  updatedAt: MOCK_DATE,
};

const mockPeriod = {
  id: 'cperiod0000000000001',
  organisationId: MOCK_ORG_ID,
  periodType: 'QUARTERLY',
  startDate: new Date('2025-10-01'),
  endDate: new Date('2025-12-31'),
  status: 'OPEN',
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Mock Prisma methods
let mockAccountFindMany: ReturnType<typeof vi.fn>;
let mockLedgerGroupBy: ReturnType<typeof vi.fn>;
let mockAccountFindFirst: ReturnType<typeof vi.fn>;
let mockPeriodFindFirst: ReturnType<typeof vi.fn>;
let mockLedgerCreate: ReturnType<typeof vi.fn>;

function createApp(): FastifyInstance {
  const app = Fastify();

  // Reset mocks
  mockAccountFindMany = vi
    .fn()
    .mockResolvedValue([mockPaygwAccount, mockGstAccount, mockSuperAccount]);
  mockLedgerGroupBy = vi.fn().mockResolvedValue([
    { accountId: mockPaygwAccount.id, _sum: { amountCents: 40500 } },
    { accountId: mockGstAccount.id, _sum: { amountCents: 39000 } },
    { accountId: mockSuperAccount.id, _sum: { amountCents: 27000 } },
  ]);
  mockAccountFindFirst = vi.fn().mockResolvedValue(mockPaygwAccount);
  mockPeriodFindFirst = vi.fn().mockResolvedValue(mockPeriod);
  mockLedgerCreate = vi.fn().mockImplementation((args) => ({
    id: 'centry_fund_001',
    ...args.data,
    postedAt: MOCK_DATE,
    createdAt: MOCK_DATE,
    updatedAt: MOCK_DATE,
  }));

  app.decorate('prisma', {
    account: {
      findMany: mockAccountFindMany,
      findFirst: mockAccountFindFirst,
    },
    ledgerEntry: {
      groupBy: mockLedgerGroupBy,
      create: mockLedgerCreate,
    },
    period: {
      findFirst: mockPeriodFindFirst,
    },
    auditLog: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: 'audit_001' }),
    },
  });

  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: MOCK_ORG_ID,
      userId: MOCK_USER_ID,
      role: 'OWNER',
    };
  });

  app.register(trustAccountsRoutes);
  return app;
}

describe('Trust Account Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  describe('GET /trust-accounts', () => {
    it('should return designated tax accounts with balances', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.trustAccounts).toHaveLength(3);
    });

    it('should compute balance from ledger entry sums', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts',
      });

      const body = JSON.parse(res.body);
      const paygw = body.trustAccounts.find((a: Record<string, unknown>) => a.code === 'TAX-PAYGW');
      const gst = body.trustAccounts.find((a: Record<string, unknown>) => a.code === 'TAX-GST');
      const superAcc = body.trustAccounts.find(
        (a: Record<string, unknown>) => a.code === 'TAX-SUPER',
      );

      expect(paygw.balanceCents).toBe(40500);
      expect(gst.balanceCents).toBe(39000);
      expect(superAcc.balanceCents).toBe(27000);
    });

    it('should default balance to 0 when no ledger entries exist for an account', async () => {
      // Only return balance for PAYGW, not for GST or SUPER
      mockLedgerGroupBy.mockResolvedValue([
        { accountId: mockPaygwAccount.id, _sum: { amountCents: 40500 } },
      ]);

      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts',
      });

      const body = JSON.parse(res.body);
      const gst = body.trustAccounts.find((a: Record<string, unknown>) => a.code === 'TAX-GST');
      expect(gst.balanceCents).toBe(0);
    });

    it('should handle null sum gracefully', async () => {
      mockLedgerGroupBy.mockResolvedValue([
        { accountId: mockPaygwAccount.id, _sum: { amountCents: null } },
      ]);

      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts',
      });

      const body = JSON.parse(res.body);
      const paygw = body.trustAccounts.find((a: Record<string, unknown>) => a.code === 'TAX-PAYGW');
      expect(paygw.balanceCents).toBe(0);
    });

    it('should return empty list when no designated tax accounts exist', async () => {
      mockAccountFindMany.mockResolvedValue([]);
      mockLedgerGroupBy.mockResolvedValue([]);

      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.trustAccounts).toEqual([]);
    });

    it('should filter accounts by organisationId and isDesignatedTaxAccount', async () => {
      await app.inject({
        method: 'GET',
        url: '/trust-accounts',
      });

      expect(mockAccountFindMany).toHaveBeenCalledWith({
        where: {
          organisationId: MOCK_ORG_ID,
          isDesignatedTaxAccount: true,
        },
        orderBy: { code: 'asc' },
      });
    });

    it('should query ledger entries only for designated account IDs', async () => {
      await app.inject({
        method: 'GET',
        url: '/trust-accounts',
      });

      expect(mockLedgerGroupBy).toHaveBeenCalledWith({
        by: ['accountId'],
        where: {
          organisationId: MOCK_ORG_ID,
          accountId: {
            in: [mockPaygwAccount.id, mockGstAccount.id, mockSuperAccount.id],
          },
        },
        _sum: { amountCents: true },
      });
    });
  });

  describe('GET /trust-accounts/summary', () => {
    it('should return total balance across all trust accounts', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts/summary',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      // 40500 + 39000 + 27000 = 106500
      expect(body.summary.totalBalanceCents).toBe(106500);
    });

    it('should return breakdown by account code', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts/summary',
      });

      const body = JSON.parse(res.body);
      const breakdown = body.summary.breakdown;

      expect(breakdown).toHaveLength(3);

      const paygw = breakdown.find((b: Record<string, unknown>) => b.code === 'TAX-PAYGW');
      expect(paygw.balanceCents).toBe(40500);
      expect(paygw.name).toBe('PAYGW Holding');

      const gst = breakdown.find((b: Record<string, unknown>) => b.code === 'TAX-GST');
      expect(gst.balanceCents).toBe(39000);

      const superBreak = breakdown.find((b: Record<string, unknown>) => b.code === 'TAX-SUPER');
      expect(superBreak.balanceCents).toBe(27000);
    });

    it('should return zero total when no accounts exist', async () => {
      mockAccountFindMany.mockResolvedValue([]);
      mockLedgerGroupBy.mockResolvedValue([]);

      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts/summary',
      });

      const body = JSON.parse(res.body);
      expect(body.summary.totalBalanceCents).toBe(0);
      expect(body.summary.breakdown).toEqual([]);
    });

    it('should handle accounts with zero balance in summary', async () => {
      mockLedgerGroupBy.mockResolvedValue([
        { accountId: mockPaygwAccount.id, _sum: { amountCents: 50000 } },
        // GST and SUPER have no entries
      ]);

      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts/summary',
      });

      const body = JSON.parse(res.body);
      // Total should only be PAYGW amount
      expect(body.summary.totalBalanceCents).toBe(50000);

      const gst = body.summary.breakdown.find((b: Record<string, unknown>) => b.code === 'TAX-GST');
      expect(gst.balanceCents).toBe(0);
    });

    it('should include accountId in breakdown entries', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts/summary',
      });

      const body = JSON.parse(res.body);
      const paygw = body.summary.breakdown.find(
        (b: Record<string, unknown>) => b.code === 'TAX-PAYGW',
      );
      expect(paygw.accountId).toBe(mockPaygwAccount.id);
    });
  });

  describe('POST /trust-accounts/fund', () => {
    it('should create a FUNDING_ALLOCATED ledger entry', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: mockPaygwAccount.id,
          amountCents: 25000,
          description: 'Monthly PAYGW funding',
          periodId: mockPeriod.id,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.entry).toBeDefined();
      expect(body.entry.entryType).toBe('FUNDING_ALLOCATED');
      expect(body.entry.amountCents).toBe(25000);
    });

    it('should use default description when not provided', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: mockPaygwAccount.id,
          amountCents: 25000,
          periodId: mockPeriod.id,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.entry.description).toContain('Trust account funding');
      expect(body.entry.description).toContain('TAX-PAYGW');
    });

    it('should verify account exists and is a designated tax account', async () => {
      await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: mockPaygwAccount.id,
          amountCents: 25000,
          periodId: mockPeriod.id,
        },
      });

      expect(mockAccountFindFirst).toHaveBeenCalledWith({
        where: {
          id: mockPaygwAccount.id,
          organisationId: MOCK_ORG_ID,
          isDesignatedTaxAccount: true,
        },
      });
    });

    it('should throw error when account not found', async () => {
      mockAccountFindFirst.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: 'nonexistent_account',
          amountCents: 25000,
          periodId: mockPeriod.id,
        },
      });

      expect(res.statusCode).toBe(404);
    });

    it('should verify period exists', async () => {
      await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: mockPaygwAccount.id,
          amountCents: 25000,
          periodId: mockPeriod.id,
        },
      });

      expect(mockPeriodFindFirst).toHaveBeenCalledWith({
        where: {
          id: mockPeriod.id,
          organisationId: MOCK_ORG_ID,
        },
      });
    });

    it('should throw error when period not found', async () => {
      mockPeriodFindFirst.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: mockPaygwAccount.id,
          amountCents: 25000,
          periodId: 'nonexistent_period',
        },
      });

      expect(res.statusCode).toBe(404);
    });

    it('should generate an idempotency key', async () => {
      await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: mockPaygwAccount.id,
          amountCents: 25000,
          periodId: mockPeriod.id,
        },
      });

      expect(mockLedgerCreate).toHaveBeenCalledTimes(1);
      const createCallData = mockLedgerCreate.mock.calls[0][0].data;
      expect(createCallData.idempotencyKey).toBeDefined();
      expect(typeof createCallData.idempotencyKey).toBe('string');
      expect(createCallData.idempotencyKey.length).toBeGreaterThan(0);
    });

    it('should set correct fields on ledger entry', async () => {
      await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: mockPaygwAccount.id,
          amountCents: 25000,
          description: 'Custom description',
          periodId: mockPeriod.id,
        },
      });

      const createCallData = mockLedgerCreate.mock.calls[0][0].data;
      expect(createCallData.organisationId).toBe(MOCK_ORG_ID);
      expect(createCallData.accountId).toBe(mockPaygwAccount.id);
      expect(createCallData.periodId).toBe(mockPeriod.id);
      expect(createCallData.entryType).toBe('FUNDING_ALLOCATED');
      expect(createCallData.amountCents).toBe(25000);
      expect(createCallData.description).toBe('Custom description');
    });

    it('should reject invalid payload (missing required fields)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          // missing accountId, amountCents, periodId
          description: 'Only description',
        },
      });

      // Fastify schema validation returns 400
      expect(res.statusCode).toBe(400);
    });

    it('should reject amountCents of zero or negative', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: mockPaygwAccount.id,
          amountCents: 0,
          periodId: mockPeriod.id,
        },
      });

      // Fastify schema validation minimum: 1
      expect(res.statusCode).toBe(400);
    });
  });

  describe('balance calculation accuracy', () => {
    it('should handle negative ledger balances (overpayment)', async () => {
      mockLedgerGroupBy.mockResolvedValue([
        { accountId: mockPaygwAccount.id, _sum: { amountCents: -5000 } },
      ]);

      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts',
      });

      const body = JSON.parse(res.body);
      const paygw = body.trustAccounts.find((a: Record<string, unknown>) => a.code === 'TAX-PAYGW');
      expect(paygw.balanceCents).toBe(-5000);
    });

    it('should handle large balances without overflow', async () => {
      mockLedgerGroupBy.mockResolvedValue([
        { accountId: mockPaygwAccount.id, _sum: { amountCents: 999999999 } },
      ]);

      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts',
      });

      const body = JSON.parse(res.body);
      const paygw = body.trustAccounts.find((a: Record<string, unknown>) => a.code === 'TAX-PAYGW');
      expect(paygw.balanceCents).toBe(999999999);
    });

    it('should correctly sum across multiple accounts in summary', async () => {
      mockAccountFindMany.mockResolvedValue([mockPaygwAccount, mockGstAccount]);
      mockLedgerGroupBy.mockResolvedValue([
        { accountId: mockPaygwAccount.id, _sum: { amountCents: 100 } },
        { accountId: mockGstAccount.id, _sum: { amountCents: 200 } },
      ]);

      const res = await app.inject({
        method: 'GET',
        url: '/trust-accounts/summary',
      });

      const body = JSON.parse(res.body);
      expect(body.summary.totalBalanceCents).toBe(300);
      expect(body.summary.breakdown).toHaveLength(2);
    });
  });
});
