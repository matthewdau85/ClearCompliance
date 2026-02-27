import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { organisationsRoutes } from './organisations.js';

const mockGenerateAccessToken = vi.fn().mockReturnValue('mock-jwt-token');

vi.mock('../services/authService.js', () => ({
  AuthService: vi.fn().mockImplementation(() => ({
    generateAccessToken: mockGenerateAccessToken,
  })),
}));

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(() => ({
    emitAuditEvent: vi.fn().mockResolvedValue(undefined),
  })),
}));

vi.mock('@clearcompliance/shared', async () => {
  const actual =
    await vi.importActual<typeof import('@clearcompliance/shared')>('@clearcompliance/shared');
  return {
    ...actual,
    loadConfigOrExit: () => ({
      nodeEnv: 'test',
      security: {
        jwtSecret: 'test-jwt-secret-that-is-at-least-48-bytes-long-for-testing',
        jwtSecretPrevious: undefined,
      },
    }),
  };
});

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

const HOME_ORG_ID = 'corg00000000000000001';
const CLIENT_ORG_ID = 'corg00000000000000002';
const USER_ID = 'cuser0000000000000001';

function createPrismaMock() {
  return {
    organisation: {
      findUnique: vi.fn().mockResolvedValue({
        id: HOME_ORG_ID,
        name: 'Agent Firm',
        organisationType: 'AGENT',
        abn: '12345678901',
        acn: null,
      }),
    },
    agentClientAccess: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
    },
  };
}

function createApp(
  prismaMock: ReturnType<typeof createPrismaMock>,
  role = 'ADMIN',
  homeOrgId?: string,
): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', prismaMock);
  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: HOME_ORG_ID,
      userId: USER_ID,
      role,
      homeOrgId,
    };
  });
  app.register(organisationsRoutes);
  return app;
}

describe('Organisation Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  // =========================================================================
  // GET /accessible
  // =========================================================================

  describe('GET /accessible', () => {
    it('returns home organisation for non-AGENT user', async () => {
      const res = await app.inject({ method: 'GET', url: '/accessible' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.organisations).toHaveLength(1);
      expect(body.organisations[0].isHomeOrganisation).toBe(true);
      expect(body.organisations[0].id).toBe(HOME_ORG_ID);
    });

    it('returns home + client organisations for AGENT user', async () => {
      prismaMock.agentClientAccess.findMany.mockResolvedValue([
        {
          clientOrganisation: {
            id: CLIENT_ORG_ID,
            name: 'Client Co',
            organisationType: 'COMPANY',
            abn: '98765432109',
            acn: null,
          },
          accessLevel: 'FULL',
          grantedAt: new Date('2026-01-01'),
          expiresAt: null,
          revokedAt: null,
        },
      ]);

      const agentApp = createApp(prismaMock, 'AGENT');
      await agentApp.ready();

      const res = await agentApp.inject({ method: 'GET', url: '/accessible' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.organisations).toHaveLength(2);
      expect(body.organisations[0].isHomeOrganisation).toBe(true);
      expect(body.organisations[1].isHomeOrganisation).toBe(false);
      expect(body.organisations[1].accessLevel).toBe('FULL');
    });

    it('skips expired client access', async () => {
      prismaMock.agentClientAccess.findMany.mockResolvedValue([
        {
          clientOrganisation: {
            id: CLIENT_ORG_ID,
            name: 'Expired Client',
            organisationType: 'COMPANY',
            abn: '11111111111',
            acn: null,
          },
          accessLevel: 'READ_ONLY',
          grantedAt: new Date('2025-01-01'),
          expiresAt: new Date('2025-12-31'),
          revokedAt: null,
        },
      ]);

      const agentApp = createApp(prismaMock, 'AGENT');
      await agentApp.ready();

      const res = await agentApp.inject({ method: 'GET', url: '/accessible' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      // Should only contain home org, expired client is skipped
      expect(body.organisations).toHaveLength(1);
    });

    it('returns 404 when home org not found', async () => {
      prismaMock.organisation.findUnique.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/accessible' });
      expect(res.statusCode).toBe(404);
      expect(JSON.parse(res.body).error).toBe('Not Found');
    });
  });

  // =========================================================================
  // POST /switch/:targetOrgId
  // =========================================================================

  describe('POST /switch/:targetOrgId', () => {
    it('switches to home organisation', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/switch/${HOME_ORG_ID}`,
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.accessToken).toBeDefined();
      expect(body.targetOrganisationId).toBe(HOME_ORG_ID);
      expect(body.accessLevel).toBeNull();
      expect(body.message).toContain('home organisation');
    });

    it('switches to client organisation for AGENT user', async () => {
      prismaMock.agentClientAccess.findUnique.mockResolvedValue({
        id: 'access-1',
        agentOrganisationId: HOME_ORG_ID,
        clientOrganisationId: CLIENT_ORG_ID,
        accessLevel: 'FULL',
        revokedAt: null,
        expiresAt: null,
      });
      prismaMock.organisation.findUnique.mockResolvedValue({
        id: CLIENT_ORG_ID,
        name: 'Client Co',
      });

      const agentApp = createApp(prismaMock, 'AGENT');
      await agentApp.ready();

      const res = await agentApp.inject({
        method: 'POST',
        url: `/switch/${CLIENT_ORG_ID}`,
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.targetOrganisationId).toBe(CLIENT_ORG_ID);
      expect(body.accessLevel).toBe('FULL');
      expect(body.message).toContain('Client Co');
    });

    it('rejects non-AGENT user switching to client org', async () => {
      const adminApp = createApp(prismaMock, 'ADMIN');
      await adminApp.ready();

      const res = await adminApp.inject({
        method: 'POST',
        url: `/switch/${CLIENT_ORG_ID}`,
      });
      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.body).message).toContain('Only AGENT users');
    });

    it('rejects when no access record exists', async () => {
      prismaMock.agentClientAccess.findUnique.mockResolvedValue(null);

      const agentApp = createApp(prismaMock, 'AGENT');
      await agentApp.ready();

      const res = await agentApp.inject({
        method: 'POST',
        url: `/switch/${CLIENT_ORG_ID}`,
      });
      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.body).message).toContain('do not have access');
    });

    it('rejects when access is revoked', async () => {
      prismaMock.agentClientAccess.findUnique.mockResolvedValue({
        id: 'access-1',
        agentOrganisationId: HOME_ORG_ID,
        clientOrganisationId: CLIENT_ORG_ID,
        accessLevel: 'FULL',
        revokedAt: new Date(),
        expiresAt: null,
      });

      const agentApp = createApp(prismaMock, 'AGENT');
      await agentApp.ready();

      const res = await agentApp.inject({
        method: 'POST',
        url: `/switch/${CLIENT_ORG_ID}`,
      });
      expect(res.statusCode).toBe(403);
    });

    it('rejects when access is expired', async () => {
      prismaMock.agentClientAccess.findUnique.mockResolvedValue({
        id: 'access-1',
        agentOrganisationId: HOME_ORG_ID,
        clientOrganisationId: CLIENT_ORG_ID,
        accessLevel: 'FULL',
        revokedAt: null,
        expiresAt: new Date('2025-01-01'), // expired
      });

      const agentApp = createApp(prismaMock, 'AGENT');
      await agentApp.ready();

      const res = await agentApp.inject({
        method: 'POST',
        url: `/switch/${CLIENT_ORG_ID}`,
      });
      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.body).message).toContain('expired');
    });

    it('returns 404 when target organisation not found', async () => {
      prismaMock.agentClientAccess.findUnique.mockResolvedValue({
        id: 'access-1',
        agentOrganisationId: HOME_ORG_ID,
        clientOrganisationId: CLIENT_ORG_ID,
        accessLevel: 'FULL',
        revokedAt: null,
        expiresAt: null,
      });
      prismaMock.organisation.findUnique.mockResolvedValue(null);

      const agentApp = createApp(prismaMock, 'AGENT');
      await agentApp.ready();

      const res = await agentApp.inject({
        method: 'POST',
        url: `/switch/${CLIENT_ORG_ID}`,
      });
      expect(res.statusCode).toBe(404);
      expect(JSON.parse(res.body).message).toContain('Target organisation not found');
    });
  });

  // =========================================================================
  // Auth requirements
  // =========================================================================

  describe('Auth requirements', () => {
    it('any authenticated user can list accessible organisations', async () => {
      const memberApp = createApp(createPrismaMock(), 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/accessible' });
      expect(res.statusCode).toBe(200);
    });

    it('any authenticated user can switch to home org', async () => {
      const memberApp = createApp(createPrismaMock(), 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'POST',
        url: `/switch/${HOME_ORG_ID}`,
      });
      expect(res.statusCode).toBe(200);
    });
  });
});
