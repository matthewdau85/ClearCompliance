// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { ledgersRoutes } from './ledgers.js';

const mockPostEntry = vi.fn();
const mockListEntries = vi.fn();
const mockRecomputeBalances = vi.fn();

vi.mock('../services/ledgerService.js', () => {
  class LatePostingError extends Error {
    constructor(message: string) {
      super(message);
      this.name = 'LatePostingError';
    }
  }
  return {
    LedgerService: vi.fn().mockImplementation(function () {
      return {
        postEntry: mockPostEntry,
        listEntries: mockListEntries,
        recomputePeriodBalances: mockRecomputeBalances,
      };
    }),
    LatePostingError,
  };
});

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
    idempotencyKey?: string;
  }
}

const MOCK_DATE = '2026-01-15T00:00:00.000Z';

function createApp(): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: 'corg00000000000000001',
      userId: 'cuser0000000000000001',
      role: 'ADMIN',
    };
  });
  app.register(ledgersRoutes);
  return app;
}

function makeEntry(overrides: Record<string, unknown> = {}) {
  return {
    id: 'centry000000000000001',
    organisationId: 'corg00000000000000001',
    accountId: 'caccount000000000001',
    periodId: 'cperiod0000000000001',
    entryType: 'FUNDING_ALLOCATED',
    amountCents: 100000,
    description: 'Sales income',
    metadata: null,
    idempotencyKey: null,
    postedAt: MOCK_DATE,
    createdAt: MOCK_DATE,
    ...overrides,
  };
}

describe('Ledger Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  describe('POST /ledger/entries', () => {
    it('reserves reversals for system workflows', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/ledger/entries',
        payload: {
          accountId: 'caccount000000000001',
          periodId: 'cperiod0000000000001',
          entryType: 'REVERSAL',
          amountCents: -100,
          metadata: { reversesEntryId: 'example' },
        },
      });
      expect(res.statusCode).toBe(403);
      expect(mockPostEntry).not.toHaveBeenCalled();
    });

    it('posts a ledger entry', async () => {
      const entry = makeEntry();
      mockPostEntry.mockResolvedValue({ statusCode: 201, body: { entry } });

      const res = await app.inject({
        method: 'POST',
        url: '/ledger/entries',
        payload: {
          accountId: 'caccount000000000001',
          periodId: 'cperiod0000000000001',
          entryType: 'FUNDING_ALLOCATED',
          amountCents: 100000,
          description: 'Sales income',
        },
      });
      expect(res.statusCode).toBe(201);
    });

    it('returns 422 for locked period', async () => {
      mockPostEntry.mockRejectedValue(new Error('Cannot post to locked period'));

      const res = await app.inject({
        method: 'POST',
        url: '/ledger/entries',
        payload: {
          accountId: 'caccount000000000001',
          periodId: 'cperiod0000000000001',
          entryType: 'FUNDING_ALLOCATED',
          amountCents: 100000,
        },
      });
      expect(res.statusCode).toBe(422);
    });

    it('returns 404 when account not found', async () => {
      mockPostEntry.mockRejectedValue(new Error('Account not found'));

      const res = await app.inject({
        method: 'POST',
        url: '/ledger/entries',
        payload: {
          accountId: 'caccount000000000002',
          periodId: 'cperiod0000000000001',
          entryType: 'FUNDING_ALLOCATED',
          amountCents: 100000,
        },
      });
      expect(res.statusCode).toBe(404);
    });
  });

  describe('GET /periods/:periodId/ledger/entries', () => {
    it('returns entries for a period', async () => {
      mockListEntries.mockResolvedValue([
        makeEntry({
          id: 'centry000000000000001',
          entryType: 'FUNDING_ALLOCATED',
          amountCents: 50000,
        }),
        makeEntry({ id: 'centry000000000000002', entryType: 'ADJUSTMENT', amountCents: 20000 }),
      ]);

      const res = await app.inject({
        method: 'GET',
        url: '/periods/cperiod0000000000001/ledger/entries',
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.entries).toHaveLength(2);
    });

    it('returns empty list when no entries', async () => {
      mockListEntries.mockResolvedValue([]);

      const res = await app.inject({
        method: 'GET',
        url: '/periods/cperiod0000000000001/ledger/entries',
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).entries).toEqual([]);
    });
  });

  describe('POST /periods/:periodId/recompute', () => {
    it('recomputes period balances', async () => {
      // BalanceListResponseSchema expects z.record(string, MoneyAmountZod)
      mockRecomputeBalances.mockResolvedValue({
        caccount000000000001: 50000,
        caccount000000000002: 30000,
      });

      const res = await app.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/recompute',
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.balances).toBeDefined();
    });
  });
});
