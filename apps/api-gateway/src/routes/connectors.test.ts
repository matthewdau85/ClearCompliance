// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { connectorRoutes } from './connectors.js';

const mockCreateCredential = vi.fn();
const mockListCredentials = vi.fn();
const mockDeleteCredential = vi.fn();

const mockListIntegrations = vi.fn();
const mockGetIntegration = vi.fn();
const mockCreateIntegration = vi.fn();
const mockDisconnectIntegration = vi.fn();
const mockGetSyncHistory = vi.fn();
const mockAddAccountMapping = vi.fn();
const mockGetAccountMappings = vi.fn();
const mockDeleteAccountMapping = vi.fn();

const mockGetImportStats = vi.fn();
const mockUpdateExternalIds = vi.fn();
const mockGetDecryptedTokens = vi.fn();

const mockGetDecryptedSecret = vi.fn();

vi.mock('../services/connectorCredentialService.js', () => ({
  ConnectorCredentialService: vi.fn().mockImplementation(function () {
    return {
      createCredential: mockCreateCredential,
      listCredentials: mockListCredentials,
      deleteCredential: mockDeleteCredential,
      getDecryptedSecret: mockGetDecryptedSecret,
    };
  }),
}));

vi.mock('../services/connectorIntegrationService.js', () => ({
  ConnectorIntegrationService: vi.fn().mockImplementation(function () {
    return {
      listIntegrations: mockListIntegrations,
      getIntegration: mockGetIntegration,
      createIntegration: mockCreateIntegration,
      disconnectIntegration: mockDisconnectIntegration,
      getSyncHistory: mockGetSyncHistory,
      addAccountMapping: mockAddAccountMapping,
      getAccountMappings: mockGetAccountMappings,
      deleteAccountMapping: mockDeleteAccountMapping,
      updateExternalIds: mockUpdateExternalIds,
      getDecryptedTokens: mockGetDecryptedTokens,
    };
  }),
}));

vi.mock('../services/transactionImportService.js', () => ({
  TransactionImportService: vi.fn().mockImplementation(function () {
    return {
      getImportStats: mockGetImportStats,
    };
  }),
}));

// Mock the connectors package
vi.mock('@clearcompliance/connectors', () => {
  const mockRegistry = {
    _connectors: new Map<string, { info: any }>(),
    register(type: string, _factory: any, info: any) {
      this._connectors.set(type, { info });
    },
    has(type: string) {
      return this._connectors.has(type);
    },
    list() {
      return Array.from(this._connectors.entries()).map(([type, c]) => ({
        type,
        ...c.info,
      }));
    },
    getInfo(type: string) {
      const c = this._connectors.get(type);
      return c ? { type, ...c.info } : null;
    },
    _mockTenants: [] as Array<{ tenantId: string; tenantName: string; tenantType: string }>,
    create(_type: string, _config: unknown) {
      return {
        initialize: vi.fn().mockResolvedValue(undefined),
        getTenants: () => [...mockRegistry._mockTenants],
      };
    },
  };

  const connectorInfo = (name: string, category: string) => ({
    info: { name, category, description: `${name} connector`, requiredCredentials: [] },
    factory: () => ({}),
  });

  return {
    connectorRegistry: mockRegistry,
    BasiqConnector: connectorInfo('Basiq', 'BANKING'),
    ANZConnector: connectorInfo('ANZ Bank', 'BANKING'),
    CBAConnector: connectorInfo('CBA Bank', 'BANKING'),
    WestpacConnector: connectorInfo('Westpac Bank', 'BANKING'),
    NABConnector: connectorInfo('NAB Bank', 'BANKING'),
    XeroConnector: connectorInfo('Xero', 'ACCOUNTING'),
    MYOBConnector: connectorInfo('MYOB', 'ACCOUNTING'),
    QuickBooksConnector: connectorInfo('QuickBooks', 'ACCOUNTING'),
    ReckonConnector: connectorInfo('Reckon', 'ACCOUNTING'),
    KeyPayConnector: connectorInfo('KeyPay', 'PAYROLL'),
    EmploymentHeroConnector: connectorInfo('Employment Hero', 'PAYROLL'),
    SquareConnector: connectorInfo('Square', 'POS'),
    LightspeedConnector: connectorInfo('Lightspeed', 'POS'),
    STPConnector: connectorInfo('ATO STP', 'TAX'),
    BASConnector: connectorInfo('ATO BAS', 'TAX'),
    PayToConnector: connectorInfo('PayTo', 'PAYMENT_GATEWAY'),
    MockDataConnector: connectorInfo('Mock Data Generator', 'BANK_FEED'),
  };
});

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const ORG_ID = 'corg00000000000000001';
const USER_ID = 'cuser0000000000000001';
const MOCK_DATE = '2026-01-15T00:00:00.000Z';

function makeCredential(overrides: Record<string, unknown> = {}) {
  return {
    id: 'ccred000000000000001',
    organisationId: ORG_ID,
    name: 'Basiq API Key',
    connectorType: 'BANK_FEED',
    keyVersion: 1,
    lastRotatedAt: null,
    isActive: true,
    createdAt: MOCK_DATE,
    updatedAt: MOCK_DATE,
    ...overrides,
  };
}

function makeIntegration(overrides: Record<string, unknown> = {}) {
  return {
    id: 'cinteg00000000000001',
    organisationId: ORG_ID,
    connectorType: 'XERO',
    displayName: 'Xero Production',
    status: 'CONNECTED',
    credentialId: 'ccred000000000000001',
    settings: '{}',
    createdByUserId: USER_ID,
    createdAt: MOCK_DATE,
    updatedAt: MOCK_DATE,
    isActive: true,
    accountMappings: [],
    ...overrides,
  };
}

function createApp(role = 'ADMIN'): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: ORG_ID, userId: USER_ID, role };
  });
  app.register(connectorRoutes);
  return app;
}

describe('Connector Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  // =========================================================================
  // AVAILABLE CONNECTORS
  // =========================================================================

  describe('GET /connectors', () => {
    it('returns list of available connector types', async () => {
      const res = await app.inject({ method: 'GET', url: '/connectors' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.connectors).toBeDefined();
      expect(Array.isArray(body.connectors)).toBe(true);
      expect(body.connectors.length).toBeGreaterThanOrEqual(5);
    });
  });

  describe('GET /connectors/:type', () => {
    it('returns connector info for valid type', async () => {
      const res = await app.inject({ method: 'GET', url: '/connectors/BASIQ' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.connector).toBeDefined();
      expect(body.connector.name).toBe('Basiq');
    });

    it('returns 404 for unknown connector type', async () => {
      const res = await app.inject({ method: 'GET', url: '/connectors/UNKNOWN' });
      expect(res.statusCode).toBe(404);
    });
  });

  // =========================================================================
  // CREDENTIALS
  // =========================================================================

  describe('POST /connectors/credentials', () => {
    it('creates a new credential', async () => {
      const cred = makeCredential();
      mockCreateCredential.mockResolvedValue({ ...cred, encryptedSecret: 'enc', metadata: null });

      const res = await app.inject({
        method: 'POST',
        url: '/connectors/credentials',
        payload: {
          name: 'Bank API Key',
          connectorType: 'BANK_FEED',
          secret: 'sk_test_123',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.credential.name).toBe('Basiq API Key');
      // Ensure secret is not in response
      expect(body.credential.encryptedSecret).toBeUndefined();
    });
  });

  describe('GET /connectors/credentials', () => {
    it('returns list of credentials', async () => {
      mockListCredentials.mockResolvedValue([makeCredential()]);

      const res = await app.inject({ method: 'GET', url: '/connectors/credentials' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.credentials).toHaveLength(1);
      expect(body.credentials[0].name).toBe('Basiq API Key');
    });

    it('returns empty list when no credentials', async () => {
      mockListCredentials.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/connectors/credentials' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).credentials).toEqual([]);
    });
  });

  describe('DELETE /connectors/credentials/:credentialId', () => {
    it('deletes a credential', async () => {
      mockDeleteCredential.mockResolvedValue(undefined);

      const res = await app.inject({
        method: 'DELETE',
        url: '/connectors/credentials/ccred000000000000001',
      });

      expect(res.statusCode).toBe(204);
      expect(mockDeleteCredential).toHaveBeenCalledWith(ORG_ID, 'ccred000000000000001', USER_ID);
    });
  });

  // =========================================================================
  // INTEGRATIONS
  // =========================================================================

  describe('GET /connectors/integrations', () => {
    it('returns list of integrations', async () => {
      mockListIntegrations.mockResolvedValue([makeIntegration()]);

      const res = await app.inject({ method: 'GET', url: '/connectors/integrations' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.integrations).toHaveLength(1);
      expect(body.integrations[0].displayName).toBe('Xero Production');
    });

    it('returns empty list when no integrations', async () => {
      mockListIntegrations.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/connectors/integrations' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).integrations).toEqual([]);
    });
  });

  describe('GET /connectors/integrations/:integrationId', () => {
    it('returns integration details', async () => {
      mockGetIntegration.mockResolvedValue(makeIntegration({ encryptedTokens: 'secret' }));

      const res = await app.inject({
        method: 'GET',
        url: '/connectors/integrations/cinteg00000000000001',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.integration.displayName).toBe('Xero Production');
      // Ensure tokens not exposed
      expect(body.integration.encryptedTokens).toBeUndefined();
    });

    it('returns 404 when integration not found', async () => {
      mockGetIntegration.mockResolvedValue(null);

      const res = await app.inject({
        method: 'GET',
        url: '/connectors/integrations/nonexistent',
      });

      expect(res.statusCode).toBe(404);
    });
  });

  describe('POST /connectors/integrations', () => {
    it('creates a new integration', async () => {
      mockCreateIntegration.mockResolvedValue(makeIntegration());

      const res = await app.inject({
        method: 'POST',
        url: '/connectors/integrations',
        payload: {
          connectorType: 'XERO',
          displayName: 'Xero Production',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.integration.connectorType).toBe('XERO');
    });

    it('returns 400 for unknown connector type', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/connectors/integrations',
        payload: {
          connectorType: 'NONEXISTENT',
          displayName: 'Bad Connector',
        },
      });

      expect(res.statusCode).toBe(400);
    });
  });

  describe('DELETE /connectors/integrations/:integrationId', () => {
    it('disconnects an integration', async () => {
      mockDisconnectIntegration.mockResolvedValue(undefined);

      const res = await app.inject({
        method: 'DELETE',
        url: '/connectors/integrations/cinteg00000000000001',
      });

      expect(res.statusCode).toBe(204);
      expect(mockDisconnectIntegration).toHaveBeenCalledWith(
        ORG_ID,
        'cinteg00000000000001',
        USER_ID,
      );
    });
  });

  // =========================================================================
  // SYNC HISTORY & IMPORT STATS
  // =========================================================================

  describe('GET /connectors/integrations/:integrationId/sync-history', () => {
    it('returns sync history', async () => {
      const history = [
        { id: 'csync000000000000001', status: 'SUCCESS', importedCount: 50, createdAt: MOCK_DATE },
      ];
      mockGetSyncHistory.mockResolvedValue(history);

      const res = await app.inject({
        method: 'GET',
        url: '/connectors/integrations/cinteg00000000000001/sync-history',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.history).toHaveLength(1);
      expect(body.history[0].status).toBe('SUCCESS');
    });
  });

  describe('GET /connectors/integrations/:integrationId/import-stats', () => {
    it('returns import statistics', async () => {
      mockGetImportStats.mockResolvedValue({
        totalImported: 150,
        totalSkipped: 5,
        totalFailed: 0,
        lastSyncAt: MOCK_DATE,
      });

      const res = await app.inject({
        method: 'GET',
        url: '/connectors/integrations/cinteg00000000000001/import-stats',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.stats.totalImported).toBe(150);
    });
  });

  // =========================================================================
  // ACCOUNT MAPPINGS
  // =========================================================================

  describe('POST /connectors/integrations/:integrationId/mappings', () => {
    it('adds an account mapping', async () => {
      const mapping = {
        id: 'cmap0000000000000001',
        integrationId: 'cinteg00000000000001',
        internalAccountId: 'caccount000000000001',
        externalAccountId: 'ext-123',
        externalAccountName: 'Checking Account',
      };
      mockAddAccountMapping.mockResolvedValue(mapping);

      const res = await app.inject({
        method: 'POST',
        url: '/connectors/integrations/cinteg00000000000001/mappings',
        payload: {
          internalAccountId: 'caccount000000000001',
          externalAccountId: 'ext-123',
          externalAccountName: 'Checking Account',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.mapping.externalAccountId).toBe('ext-123');
    });
  });

  describe('GET /connectors/integrations/:integrationId/mappings', () => {
    it('returns account mappings', async () => {
      mockGetAccountMappings.mockResolvedValue([
        {
          id: 'cmap0000000000000001',
          internalAccountId: 'caccount000000000001',
          externalAccountId: 'ext-123',
        },
      ]);

      const res = await app.inject({
        method: 'GET',
        url: '/connectors/integrations/cinteg00000000000001/mappings',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.mappings).toHaveLength(1);
    });
  });

  describe('DELETE /connectors/integrations/:integrationId/mappings/:mappingId', () => {
    it('deletes an account mapping', async () => {
      mockDeleteAccountMapping.mockResolvedValue(undefined);

      const res = await app.inject({
        method: 'DELETE',
        url: '/connectors/integrations/cinteg00000000000001/mappings/cmap0000000000000001',
      });

      expect(res.statusCode).toBe(204);
    });
  });

  // =========================================================================
  // TENANT SELECTION
  // =========================================================================

  describe('GET /connectors/integrations/:integrationId/tenants', () => {
    it('returns available tenants for a connected integration', async () => {
      mockGetIntegration.mockResolvedValue(
        makeIntegration({
          status: 'CONNECTED',
          externalTenantId: 'tenant-1',
          credentialId: null,
        }),
      );
      mockGetDecryptedTokens.mockResolvedValue({
        accessToken: 'at',
        refreshToken: 'rt',
      });

      // Set mock tenants on the registry
      const { connectorRegistry } = await import('@clearcompliance/connectors');
      (connectorRegistry as any)._mockTenants = [
        { tenantId: 'tenant-1', tenantName: 'Org Alpha', tenantType: 'ORGANISATION' },
        { tenantId: 'tenant-2', tenantName: 'Org Beta', tenantType: 'ORGANISATION' },
      ];

      const res = await app.inject({
        method: 'GET',
        url: '/connectors/integrations/cinteg00000000000001/tenants',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.tenants).toHaveLength(2);
      expect(body.tenants[0].tenantId).toBe('tenant-1');
      expect(body.tenants[1].tenantName).toBe('Org Beta');
      expect(body.currentTenantId).toBe('tenant-1');

      // Clean up
      (connectorRegistry as any)._mockTenants = [];
    });

    it('returns 404 when integration not found', async () => {
      mockGetIntegration.mockResolvedValue(null);

      const res = await app.inject({
        method: 'GET',
        url: '/connectors/integrations/nonexistent/tenants',
      });

      expect(res.statusCode).toBe(404);
    });

    it('returns 400 when integration not connected', async () => {
      mockGetIntegration.mockResolvedValue(makeIntegration({ status: 'PENDING_AUTHORIZATION' }));

      const res = await app.inject({
        method: 'GET',
        url: '/connectors/integrations/cinteg00000000000001/tenants',
      });

      expect(res.statusCode).toBe(400);
    });

    it('returns empty tenants when connector does not support getTenants', async () => {
      mockGetIntegration.mockResolvedValue(
        makeIntegration({ status: 'CONNECTED', credentialId: null }),
      );
      mockGetDecryptedTokens.mockResolvedValue({
        accessToken: 'at',
        refreshToken: 'rt',
      });

      // Temporarily override create to return connector without getTenants
      const { connectorRegistry } = await import('@clearcompliance/connectors');
      const origCreate = connectorRegistry.create;
      (connectorRegistry as any).create = () => ({
        initialize: vi.fn().mockResolvedValue(undefined),
      });

      const res = await app.inject({
        method: 'GET',
        url: '/connectors/integrations/cinteg00000000000001/tenants',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.tenants).toEqual([]);

      // Restore
      (connectorRegistry as any).create = origCreate;
    });
  });

  describe('PATCH /connectors/integrations/:integrationId/tenant', () => {
    it('updates selected tenant', async () => {
      mockGetIntegration.mockResolvedValue(makeIntegration());
      mockUpdateExternalIds.mockResolvedValue(undefined);

      const res = await app.inject({
        method: 'PATCH',
        url: '/connectors/integrations/cinteg00000000000001/tenant',
        payload: { tenantId: 'new-tenant-id' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.success).toBe(true);
      expect(body.tenantId).toBe('new-tenant-id');
      expect(mockUpdateExternalIds).toHaveBeenCalledWith(
        ORG_ID,
        'cinteg00000000000001',
        undefined,
        'new-tenant-id',
      );
    });

    it('returns 404 when integration not found', async () => {
      mockGetIntegration.mockResolvedValue(null);

      const res = await app.inject({
        method: 'PATCH',
        url: '/connectors/integrations/nonexistent/tenant',
        payload: { tenantId: 'some-tenant' },
      });

      expect(res.statusCode).toBe(404);
    });
  });
});
