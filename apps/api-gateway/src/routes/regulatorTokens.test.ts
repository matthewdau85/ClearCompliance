// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { regulatorTokenRoutes } from './regulatorTokens.js';

const mockIssueToken = vi.fn();
const mockListTokens = vi.fn();
const mockRevokeToken = vi.fn();

vi.mock('../services/regulatorTokenService.js', () => ({
  RegulatorTokenService: vi.fn().mockImplementation(function () {
    return {
      issueToken: mockIssueToken,
      listTokens: mockListTokens,
      revokeToken: mockRevokeToken,
    };
  }),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const ORG_ID = 'corg00000000000000001';
const USER_ID = 'cuser0000000000000001';
const MOCK_DATE = new Date('2026-01-15T00:00:00.000Z');
const MOCK_EXPIRY = new Date('2026-01-22T00:00:00.000Z');

function makeToken(overrides: Record<string, unknown> = {}) {
  return {
    id: 'cregtoken000000000001',
    organisationId: ORG_ID,
    name: 'ATO Audit Token',
    issuedByUserId: USER_ID,
    issuedAt: MOCK_DATE,
    expiresAt: MOCK_EXPIRY,
    revokedAt: null,
    lastUsedAt: null,
    useCount: 0,
    isValid: true,
    ...overrides,
  };
}

function createApp(role = 'OWNER'): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: ORG_ID, userId: USER_ID, role };
  });
  app.register(regulatorTokenRoutes);
  return app;
}

describe('Regulator Token Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  describe('POST /regulator-tokens', () => {
    it('issues a new regulator token', async () => {
      mockIssueToken.mockResolvedValue({
        id: 'cregtoken000000000001',
        organisationId: ORG_ID,
        name: 'ATO Audit Token',
        plaintext: 'rgtr_abc123',
        expiresAt: MOCK_EXPIRY,
        issuedAt: MOCK_DATE,
      });

      const res = await app.inject({
        method: 'POST',
        url: '/regulator-tokens',
        payload: { name: 'ATO Audit Token', expiryDays: 7 },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.token.name).toBe('ATO Audit Token');
      expect(body.token.plaintext).toBe('rgtr_abc123');
      expect(body.warning).toContain('cannot be retrieved again');
    });

    it('uses default expiry when not specified', async () => {
      mockIssueToken.mockResolvedValue({
        id: 'cregtoken000000000002',
        organisationId: ORG_ID,
        name: 'Default Expiry Token',
        plaintext: 'rgtr_def456',
        expiresAt: MOCK_EXPIRY,
        issuedAt: MOCK_DATE,
      });

      const res = await app.inject({
        method: 'POST',
        url: '/regulator-tokens',
        payload: { name: 'Default Expiry Token' },
      });

      expect(res.statusCode).toBe(201);
      expect(mockIssueToken).toHaveBeenCalled();
      const call = mockIssueToken.mock.calls[0];
      expect(call[0]).toBe(ORG_ID);
      expect(call[1]).toBe(USER_ID);
      expect(call[2]).toBe('Default Expiry Token');
      expect(call[3]).toBe(7);
    });

    it('rejects empty name', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/regulator-tokens',
        payload: { name: '' },
      });

      // Zod validation error surfaces as 500 (no error handler installed)
      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });
  });

  describe('GET /regulator-tokens', () => {
    it('returns list of tokens', async () => {
      mockListTokens.mockResolvedValue([
        makeToken(),
        makeToken({
          id: 'cregtoken000000000002',
          name: 'Backup Token',
          isValid: false,
          revokedAt: MOCK_DATE,
        }),
      ]);

      const res = await app.inject({ method: 'GET', url: '/regulator-tokens' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.tokens).toHaveLength(2);
      expect(body.tokens[0].name).toBe('ATO Audit Token');
      expect(body.tokens[1].isValid).toBe(false);
    });

    it('returns empty list when no tokens', async () => {
      mockListTokens.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/regulator-tokens' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).tokens).toEqual([]);
    });
  });

  describe('DELETE /regulator-tokens/:tokenId', () => {
    it('revokes a token', async () => {
      mockRevokeToken.mockResolvedValue(undefined);

      const res = await app.inject({
        method: 'DELETE',
        url: '/regulator-tokens/cregtoken000000000001',
      });

      expect(res.statusCode).toBe(204);
      expect(mockRevokeToken).toHaveBeenCalled();
      const call = mockRevokeToken.mock.calls[0];
      expect(call[0]).toBe(ORG_ID);
      expect(call[1]).toBe('cregtoken000000000001');
      expect(call[2]).toBe(USER_ID);
    });

    it('returns 500 when token not found', async () => {
      mockRevokeToken.mockRejectedValue(new Error('Token not found'));

      const res = await app.inject({
        method: 'DELETE',
        url: '/regulator-tokens/nonexistent',
      });

      expect(res.statusCode).toBe(500);
    });
  });
});
