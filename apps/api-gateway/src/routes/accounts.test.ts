// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { accountsRoutes } from './accounts.js';

const mockListAccounts = vi.fn();
const mockCreateAccount = vi.fn();
const mockGetAccount = vi.fn();
const mockUpdateAccount = vi.fn();

vi.mock('../services/accountService.js', () => ({
  AccountService: vi.fn().mockImplementation(function () {
    return {
      listAccounts: mockListAccounts,
      createAccount: mockCreateAccount,
      getAccount: mockGetAccount,
      updateAccount: mockUpdateAccount,
    };
  }),
}));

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

const MOCK_DATE = '2026-01-15T00:00:00.000Z';

function makeAccount(overrides: Record<string, unknown> = {}) {
  return {
    id: 'caccount000000000001',
    organisationId: 'corg00000000000000001',
    code: 'PAYGW-HOLDING',
    name: 'PAYGW Holding',
    accountType: 'TAX_OBLIGATION',
    isDesignatedTaxAccount: true,
    version: 1,
    createdAt: MOCK_DATE,
    ...overrides,
  };
}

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
  app.register(accountsRoutes);
  return app;
}

describe('Account Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  describe('GET /accounts', () => {
    it('returns list of accounts', async () => {
      const accounts = [
        makeAccount(),
        makeAccount({
          id: 'caccount000000000002',
          code: 'OPERATING',
          name: 'Operating',
          accountType: 'OPERATING',
          isDesignatedTaxAccount: false,
        }),
      ];
      mockListAccounts.mockResolvedValue(accounts);

      const res = await app.inject({ method: 'GET', url: '/accounts' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.accounts).toHaveLength(2);
      expect(body.accounts[0].code).toBe('PAYGW-HOLDING');
    });

    it('returns empty list when no accounts', async () => {
      mockListAccounts.mockResolvedValue([]);
      const res = await app.inject({ method: 'GET', url: '/accounts' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).accounts).toEqual([]);
    });
  });

  describe('POST /accounts', () => {
    it('creates a new account', async () => {
      const newAccount = makeAccount({
        id: 'caccount000000000003',
        code: 'GST-COLLECTED',
        name: 'GST Collected',
      });
      mockCreateAccount.mockResolvedValue(newAccount);

      const res = await app.inject({
        method: 'POST',
        url: '/accounts',
        payload: {
          code: 'GST-COLLECTED',
          name: 'GST Collected',
          accountType: 'TAX_OBLIGATION',
          isDesignatedTaxAccount: true,
        },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.account.code).toBe('GST-COLLECTED');
    });
  });

  describe('GET /accounts/:id', () => {
    it('returns a single account', async () => {
      mockGetAccount.mockResolvedValue(makeAccount());

      const res = await app.inject({ method: 'GET', url: '/accounts/caccount000000000001' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).account.id).toBe('caccount000000000001');
    });

    it('returns 404 when account not found', async () => {
      mockGetAccount.mockResolvedValue(null);
      const res = await app.inject({ method: 'GET', url: '/accounts/nonexistent' });
      expect(res.statusCode).toBe(404);
    });
  });

  describe('PATCH /accounts/:id', () => {
    it('updates an account with correct version', async () => {
      const updated = makeAccount({ name: 'Updated Name', version: 2 });
      mockUpdateAccount.mockResolvedValue(updated);

      const res = await app.inject({
        method: 'PATCH',
        url: '/accounts/caccount000000000001',
        payload: { name: 'Updated Name', version: 1 },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.account.name).toBe('Updated Name');
      expect(body.account.version).toBe(2);
    });

    it('returns 409 on version conflict', async () => {
      mockUpdateAccount.mockResolvedValue(null);

      const res = await app.inject({
        method: 'PATCH',
        url: '/accounts/caccount000000000001',
        payload: { name: 'Stale Update', version: 1 },
      });
      expect(res.statusCode).toBe(409);
      const body = JSON.parse(res.body);
      expect(body.error).toBe('Conflict');
    });
  });
});
