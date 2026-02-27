import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { agentClientRoutes } from './agentClients.js';

const mockListClients = vi.fn();
const mockGetClientAccess = vi.fn();
const mockGrantAccess = vi.fn();
const mockUpdateAccess = vi.fn();
const mockRevokeAccess = vi.fn();

vi.mock('../services/agentClientService.js', () => ({
  AgentClientService: vi.fn().mockImplementation(() => ({
    listClients: mockListClients,
    getClientAccess: mockGetClientAccess,
    grantAccess: mockGrantAccess,
    updateAccess: mockUpdateAccess,
    revokeAccess: mockRevokeAccess,
  })),
  AgentClientError: class AgentClientError extends Error {
    statusCode: number;
    constructor(message: string, statusCode: number) {
      super(message);
      this.statusCode = statusCode;
    }
  },
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: {
      organisationId: string;
      userId: string;
      role: string;
      homeOrgId?: string;
      accessLevel?: string;
    };
  }
}

const ORG_ID = 'corg00000000000000001';
const USER_ID = 'cuser0000000000000001';
const CLIENT_ORG_ID = 'corg00000000000000002';

function makeAccess(overrides: Record<string, unknown> = {}) {
  return {
    id: 'caccess0000000000001',
    agentOrganisationId: ORG_ID,
    clientOrganisationId: CLIENT_ORG_ID,
    accessLevel: 'FULL',
    grantedAt: '2026-01-15T00:00:00.000Z',
    revokedAt: null,
    ...overrides,
  };
}

function createApp(role = 'AGENT'): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: ORG_ID,
      userId: USER_ID,
      role,
      homeOrgId: ORG_ID,
    };
  });
  app.register(agentClientRoutes);
  return app;
}

describe('Agent Client Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  // =========================================================================
  // GET /organisations/clients
  // =========================================================================

  describe('GET /', () => {
    it('returns list of clients', async () => {
      const clients = [makeAccess(), makeAccess({ clientOrganisationId: 'corg00000000000000003' })];
      mockListClients.mockResolvedValue(clients);

      const res = await app.inject({ method: 'GET', url: '/' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.clients).toHaveLength(2);
    });

    it('returns empty list when no clients', async () => {
      mockListClients.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).clients).toEqual([]);
    });

    it('passes includeRevoked query parameter', async () => {
      mockListClients.mockResolvedValue([]);

      await app.inject({ method: 'GET', url: '/?includeRevoked=true' });
      expect(mockListClients).toHaveBeenCalledWith(ORG_ID, true);
    });

    it('handles AgentClientError', async () => {
      const { AgentClientError } = await import('../services/agentClientService.js');
      mockListClients.mockRejectedValue(new AgentClientError('Not authorized', 403));

      const res = await app.inject({ method: 'GET', url: '/' });
      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.body).error).toBe('Not authorized');
    });
  });

  // =========================================================================
  // GET /organisations/clients/:clientOrgId
  // =========================================================================

  describe('GET /:clientOrgId', () => {
    it('returns client access details', async () => {
      mockGetClientAccess.mockResolvedValue(makeAccess());

      const res = await app.inject({ method: 'GET', url: `/${CLIENT_ORG_ID}` });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.access.clientOrganisationId).toBe(CLIENT_ORG_ID);
    });

    it('returns 404 when client access not found', async () => {
      mockGetClientAccess.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/nonexistent' });
      expect(res.statusCode).toBe(404);
      expect(JSON.parse(res.body).error).toBe('Client access not found');
    });

    it('handles AgentClientError', async () => {
      const { AgentClientError } = await import('../services/agentClientService.js');
      mockGetClientAccess.mockRejectedValue(new AgentClientError('Forbidden', 403));

      const res = await app.inject({ method: 'GET', url: `/${CLIENT_ORG_ID}` });
      expect(res.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // POST /organisations/clients
  // =========================================================================

  describe('POST /', () => {
    it('grants agent access to a client organisation', async () => {
      const access = makeAccess();
      mockGrantAccess.mockResolvedValue(access);

      const res = await app.inject({
        method: 'POST',
        url: '/',
        payload: {
          clientOrganisationId: CLIENT_ORG_ID,
          accessLevel: 'FULL',
        },
      });
      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.access.accessLevel).toBe('FULL');
    });

    it('rejects invalid body', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/',
        payload: {},
      });
      expect(res.statusCode).toBe(400);
    });

    it('handles AgentClientError on grant', async () => {
      const { AgentClientError } = await import('../services/agentClientService.js');
      mockGrantAccess.mockRejectedValue(new AgentClientError('Already exists', 409));

      const res = await app.inject({
        method: 'POST',
        url: '/',
        payload: {
          clientOrganisationId: CLIENT_ORG_ID,
          accessLevel: 'FULL',
        },
      });
      expect(res.statusCode).toBe(409);
      expect(JSON.parse(res.body).error).toBe('Already exists');
    });
  });

  // =========================================================================
  // PATCH /organisations/clients/:clientOrgId
  // =========================================================================

  describe('PATCH /:clientOrgId', () => {
    it('updates access level', async () => {
      const updated = makeAccess({ accessLevel: 'READ_ONLY' });
      mockUpdateAccess.mockResolvedValue(updated);

      const res = await app.inject({
        method: 'PATCH',
        url: `/${CLIENT_ORG_ID}`,
        payload: { accessLevel: 'READ_ONLY' },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.access.accessLevel).toBe('READ_ONLY');
    });

    it('handles AgentClientError on update', async () => {
      const { AgentClientError } = await import('../services/agentClientService.js');
      mockUpdateAccess.mockRejectedValue(new AgentClientError('Access not found', 404));

      const res = await app.inject({
        method: 'PATCH',
        url: `/${CLIENT_ORG_ID}`,
        payload: { accessLevel: 'FULL' },
      });
      expect(res.statusCode).toBe(404);
    });
  });

  // =========================================================================
  // POST /organisations/clients/:clientOrgId/revoke
  // =========================================================================

  describe('POST /:clientOrgId/revoke', () => {
    it('revokes agent access', async () => {
      mockRevokeAccess.mockResolvedValue(undefined);

      const res = await app.inject({
        method: 'POST',
        url: `/${CLIENT_ORG_ID}/revoke`,
        payload: { reason: 'No longer needed' },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).message).toBe('Access revoked successfully');
    });

    it('handles AgentClientError on revoke', async () => {
      const { AgentClientError } = await import('../services/agentClientService.js');
      mockRevokeAccess.mockRejectedValue(new AgentClientError('Access not found', 404));

      const res = await app.inject({
        method: 'POST',
        url: `/${CLIENT_ORG_ID}/revoke`,
        payload: { reason: 'Revoke' },
      });
      expect(res.statusCode).toBe(404);
    });
  });

  // =========================================================================
  // Auth: non-AGENT role should be rejected
  // =========================================================================

  describe('Auth requirements', () => {
    it('rejects MEMBER role for agent:client:read action', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/' });
      expect(res.statusCode).toBe(403);
    });
  });
});
