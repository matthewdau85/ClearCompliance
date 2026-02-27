import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { trustAccountsRoutes } from './trustAccounts.js';
import { errorHandler } from '../middleware/errorHandler.js';

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(() => ({
    emitAuditEvent: vi.fn().mockResolvedValue(undefined),
  })),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const ORG_ID = 'org-1';
const USER_ID = 'user-1';

function createPrismaMock() {
  return {
    account: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    ledgerEntry: {
      groupBy: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
    },
    period: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
  };
}

function createApp(
  prismaMock: ReturnType<typeof createPrismaMock>,
  role = 'ADMIN',
): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', prismaMock);
  app.setErrorHandler(errorHandler);
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: ORG_ID, userId: USER_ID, role };
  });
  app.register(trustAccountsRoutes);
  return app;
}

const mockAccount = {
  id: 'acc-1',
  organisationId: ORG_ID,
  code: 'PAYGW-HOLDING',
  name: 'PAYGW Holding',
  accountType: 'TAX_OBLIGATION',
  isDesignatedTaxAccount: true,
  version: 1,
  createdAt: new Date().toISOString(),
};

describe('Trust Account Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  describe('GET /trust-accounts', () => {
    it('returns trust accounts with balances', async () => {
      prismaMock.account.findMany.mockResolvedValue([mockAccount]);
      prismaMock.ledgerEntry.groupBy.mockResolvedValue([
        { accountId: 'acc-1', _sum: { amountCents: 50000 } },
      ]);

      const res = await app.inject({ method: 'GET', url: '/trust-accounts' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.trustAccounts).toHaveLength(1);
      expect(body.trustAccounts[0].code).toBe('PAYGW-HOLDING');
      expect(body.trustAccounts[0].balanceCents).toBe(50000);
    });

    it('returns 0 balance when no ledger entries', async () => {
      prismaMock.account.findMany.mockResolvedValue([mockAccount]);
      prismaMock.ledgerEntry.groupBy.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/trust-accounts' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.trustAccounts[0].balanceCents).toBe(0);
    });

    it('returns empty list when no designated tax accounts', async () => {
      prismaMock.account.findMany.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/trust-accounts' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).trustAccounts).toEqual([]);
    });

    it('filters by periodId when provided', async () => {
      prismaMock.account.findMany.mockResolvedValue([mockAccount]);
      prismaMock.ledgerEntry.groupBy.mockResolvedValue([]);

      await app.inject({ method: 'GET', url: '/trust-accounts?periodId=period-1' });

      expect(prismaMock.ledgerEntry.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            periodId: 'period-1',
          }),
        }),
      );
    });

    it('allows MEMBER role access (PAYTO_READ permission)', async () => {
      prismaMock.account.findMany.mockResolvedValue([]);
      prismaMock.ledgerEntry.groupBy.mockResolvedValue([]);

      const memberApp = createApp(prismaMock, 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/trust-accounts' });
      expect(res.statusCode).toBe(200);
    });
  });

  describe('GET /trust-accounts/summary', () => {
    it('returns summary with total balance and breakdown', async () => {
      const accounts = [
        { ...mockAccount, id: 'acc-1', code: 'PAYGW-HOLDING', name: 'PAYGW Holding' },
        {
          ...mockAccount,
          id: 'acc-2',
          code: 'GST-HOLDING',
          name: 'GST Holding',
        },
      ];
      prismaMock.account.findMany.mockResolvedValue(accounts);
      prismaMock.ledgerEntry.groupBy.mockResolvedValue([
        { accountId: 'acc-1', _sum: { amountCents: 40000 } },
        { accountId: 'acc-2', _sum: { amountCents: 30000 } },
      ]);

      const res = await app.inject({ method: 'GET', url: '/trust-accounts/summary' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.summary.totalBalanceCents).toBe(70000);
      expect(body.summary.breakdown).toHaveLength(2);
      expect(body.summary.breakdown[0].code).toBe('PAYGW-HOLDING');
      expect(body.summary.breakdown[0].balanceCents).toBe(40000);
    });

    it('returns zero total when no accounts', async () => {
      prismaMock.account.findMany.mockResolvedValue([]);
      prismaMock.ledgerEntry.groupBy.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/trust-accounts/summary' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.summary.totalBalanceCents).toBe(0);
      expect(body.summary.breakdown).toEqual([]);
    });

    it('allows MEMBER role access (PAYTO_READ permission)', async () => {
      prismaMock.account.findMany.mockResolvedValue([]);
      prismaMock.ledgerEntry.groupBy.mockResolvedValue([]);

      const memberApp = createApp(prismaMock, 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/trust-accounts/summary' });
      expect(res.statusCode).toBe(200);
    });
  });

  describe('POST /trust-accounts/fund', () => {
    it('creates a funding entry and returns 201', async () => {
      prismaMock.account.findFirst.mockResolvedValue(mockAccount);
      prismaMock.period.findFirst.mockResolvedValue({
        id: 'period-1',
        organisationId: ORG_ID,
        status: 'OPEN',
      });
      const mockEntry = {
        id: 'entry-1',
        organisationId: ORG_ID,
        accountId: 'acc-1',
        periodId: 'period-1',
        entryType: 'FUNDING_ALLOCATED',
        amountCents: 25000,
        description: 'Trust account funding - PAYGW-HOLDING',
      };
      prismaMock.ledgerEntry.create.mockResolvedValue(mockEntry);

      const res = await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: 'acc-1',
          amountCents: 25000,
          periodId: 'period-1',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.entry.entryType).toBe('FUNDING_ALLOCATED');
      expect(body.entry.amountCents).toBe(25000);
    });

    it('returns 404 when account not found', async () => {
      prismaMock.account.findFirst.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: 'nonexistent',
          amountCents: 25000,
          periodId: 'period-1',
        },
      });

      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.body);
      expect(body.error.code).toBe('NOT_FOUND');
      expect(body.error.message).toContain('Designated tax account not found');
    });

    it('returns 404 when period not found', async () => {
      prismaMock.account.findFirst.mockResolvedValue(mockAccount);
      prismaMock.period.findFirst.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: 'acc-1',
          amountCents: 25000,
          periodId: 'nonexistent',
        },
      });

      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.body);
      expect(body.error.message).toContain('Period not found');
    });

    it('returns 422 when period is not OPEN', async () => {
      prismaMock.account.findFirst.mockResolvedValue(mockAccount);
      prismaMock.period.findFirst.mockResolvedValue({
        id: 'period-1',
        organisationId: ORG_ID,
        status: 'LOCKED',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: 'acc-1',
          amountCents: 25000,
          periodId: 'period-1',
        },
      });

      expect(res.statusCode).toBe(422);
      const body = JSON.parse(res.body);
      expect(body.error.code).toBe('UNPROCESSABLE');
      expect(body.error.message).toContain('Only OPEN periods');
    });

    it('rejects MEMBER role (no PAYTO_MANAGE permission)', async () => {
      const memberApp = createApp(prismaMock, 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'POST',
        url: '/trust-accounts/fund',
        payload: {
          accountId: 'acc-1',
          amountCents: 25000,
          periodId: 'period-1',
        },
      });

      expect(res.statusCode).toBe(403);
    });
  });
});
