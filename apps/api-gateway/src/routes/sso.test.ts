import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { ssoRoutes } from './sso.js';

const mockGetConfig = vi.fn();
const mockUpdateConfig = vi.fn();
const mockDeleteConfig = vi.fn();
const mockTestConnection = vi.fn();
const mockGenerateSpMetadata = vi.fn();

vi.mock('../services/ssoConfigService.js', () => ({
  SsoConfigService: vi.fn().mockImplementation(() => ({
    getConfig: mockGetConfig,
    updateConfig: mockUpdateConfig,
    deleteConfig: mockDeleteConfig,
    testConnection: mockTestConnection,
    generateSpMetadata: mockGenerateSpMetadata,
  })),
}));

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

function createApp(role = 'OWNER'): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: ORG_ID, userId: USER_ID, role };
  });
  app.register(ssoRoutes);
  return app;
}

const mockSsoConfig = {
  provider: 'SAML',
  enabled: true,
  samlMetadataUrl: 'https://idp.example.com/metadata',
  samlEntityId: 'https://idp.example.com',
  ssoOnlyMode: false,
  jitProvisioning: true,
  jitDefaultRole: 'MEMBER',
};

describe('SSO Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp('OWNER');
    await app.ready();
  });

  describe('GET /sso/config', () => {
    it('returns SSO config for OWNER', async () => {
      mockGetConfig.mockResolvedValue(mockSsoConfig);

      const res = await app.inject({ method: 'GET', url: '/sso/config' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.config.provider).toBe('SAML');
      expect(body.config.enabled).toBe(true);
    });

    it('returns SSO config for ADMIN', async () => {
      const adminApp = createApp('ADMIN');
      await adminApp.ready();
      mockGetConfig.mockResolvedValue(mockSsoConfig);

      const res = await adminApp.inject({ method: 'GET', url: '/sso/config' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).config.provider).toBe('SAML');
    });

    it('rejects MEMBER role', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/sso/config' });
      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.body).error).toBe('Forbidden');
    });

    it('returns null config when none exists', async () => {
      mockGetConfig.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/sso/config' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).config).toBeNull();
    });
  });

  describe('PATCH /sso/config', () => {
    it('updates SSO config for OWNER', async () => {
      const updatedConfig = { ...mockSsoConfig, enabled: false };
      mockUpdateConfig.mockResolvedValue(updatedConfig);

      const res = await app.inject({
        method: 'PATCH',
        url: '/sso/config',
        payload: { enabled: false },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.config.enabled).toBe(false);
    });

    it('rejects ADMIN role (OWNER-only)', async () => {
      const adminApp = createApp('ADMIN');
      await adminApp.ready();

      const res = await adminApp.inject({
        method: 'PATCH',
        url: '/sso/config',
        payload: { enabled: false },
      });

      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.body).message).toBe('OWNER role required');
    });

    it('rejects MEMBER role', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'PATCH',
        url: '/sso/config',
        payload: { enabled: false },
      });

      expect(res.statusCode).toBe(403);
    });

    it('returns 400 when update fails with error', async () => {
      mockUpdateConfig.mockRejectedValue(new Error('Invalid SAML metadata URL'));

      const res = await app.inject({
        method: 'PATCH',
        url: '/sso/config',
        payload: { samlMetadataUrl: 'bad-url' },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.error).toBe('Bad Request');
      expect(body.message).toBe('Invalid SAML metadata URL');
    });
  });

  describe('DELETE /sso/config', () => {
    it('removes SSO config for OWNER', async () => {
      mockDeleteConfig.mockResolvedValue(undefined);

      const res = await app.inject({ method: 'DELETE', url: '/sso/config' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.ok).toBe(true);
      expect(body.message).toBe('SSO configuration removed');
    });

    it('rejects ADMIN role (OWNER-only)', async () => {
      const adminApp = createApp('ADMIN');
      await adminApp.ready();

      const res = await adminApp.inject({ method: 'DELETE', url: '/sso/config' });
      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.body).message).toBe('OWNER role required');
    });
  });

  describe('POST /sso/test', () => {
    it('tests SSO connection for OWNER', async () => {
      const testResult = { success: true, message: 'IdP responded successfully' };
      mockTestConnection.mockResolvedValue(testResult);

      const res = await app.inject({ method: 'POST', url: '/sso/test' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.success).toBe(true);
    });

    it('tests SSO connection for ADMIN', async () => {
      const adminApp = createApp('ADMIN');
      await adminApp.ready();
      const testResult = { success: true, message: 'IdP responded successfully' };
      mockTestConnection.mockResolvedValue(testResult);

      const res = await adminApp.inject({ method: 'POST', url: '/sso/test' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).success).toBe(true);
    });

    it('rejects MEMBER role', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'POST', url: '/sso/test' });
      expect(res.statusCode).toBe(403);
    });
  });

  describe('GET /sso/metadata.xml', () => {
    it('returns SAML SP metadata XML (unauthenticated)', async () => {
      mockGenerateSpMetadata.mockReturnValue('<EntityDescriptor>...</EntityDescriptor>');

      const res = await app.inject({
        method: 'GET',
        url: '/sso/metadata.xml?orgId=org-1',
      });

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('application/xml');
      expect(res.body).toBe('<EntityDescriptor>...</EntityDescriptor>');
    });

    it('calls generateSpMetadata with correct baseUrl and orgId', async () => {
      mockGenerateSpMetadata.mockReturnValue('<EntityDescriptor />');

      await app.inject({
        method: 'GET',
        url: '/sso/metadata.xml?orgId=org-test',
      });

      expect(mockGenerateSpMetadata).toHaveBeenCalledWith(
        expect.stringContaining('://'),
        'org-test',
      );
    });
  });
});
