// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Connector Routes
 *
 * API endpoints for managing connector credentials, integrations, and sync operations.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { setTenantContext } from '../middleware/tenantIsolation.js';
import { ConnectorCredentialService } from '../services/connectorCredentialService.js';
import { ConnectorIntegrationService } from '../services/connectorIntegrationService.js';
import { TransactionImportService } from '../services/transactionImportService.js';
import { PayToService } from '../services/paytoService.js';
import {
  Action,
  CreateConnectorCredentialRequestSchema,
  ConnectorCredentialResponseSchema,
  ConnectorCredentialListResponseSchema,
  loadConfigOrExit,
} from '@clearcompliance/shared';
import {
  connectorRegistry,
  BasiqConnector,
  XeroConnector,
  MYOBConnector,
  QuickBooksConnector,
  ReckonConnector,
  KeyPayConnector,
  EmploymentHeroConnector,
  ANZConnector,
  CBAConnector,
  WestpacConnector,
  NABConnector,
  STPConnector,
  BASConnector,
  SquareConnector,
  LightspeedConnector,
  PayToConnector,
  MockDataConnector,
} from '@clearcompliance/connectors';

// Register connectors on module load
registerConnectors();

function registerConnectors() {
  // Bank feeds
  if (!connectorRegistry.has('BASIQ')) {
    connectorRegistry.register('BASIQ', BasiqConnector.factory, BasiqConnector.info);
  }
  if (!connectorRegistry.has('BANK_ANZ')) {
    connectorRegistry.register('BANK_ANZ', ANZConnector.factory, ANZConnector.info);
  }
  if (!connectorRegistry.has('BANK_CBA')) {
    connectorRegistry.register('BANK_CBA', CBAConnector.factory, CBAConnector.info);
  }
  if (!connectorRegistry.has('BANK_WESTPAC')) {
    connectorRegistry.register('BANK_WESTPAC', WestpacConnector.factory, WestpacConnector.info);
  }
  if (!connectorRegistry.has('BANK_NAB')) {
    connectorRegistry.register('BANK_NAB', NABConnector.factory, NABConnector.info);
  }
  // Accounting
  if (!connectorRegistry.has('XERO')) {
    connectorRegistry.register('XERO', XeroConnector.factory, XeroConnector.info);
  }
  if (!connectorRegistry.has('MYOB')) {
    connectorRegistry.register('MYOB', MYOBConnector.factory, MYOBConnector.info);
  }
  if (!connectorRegistry.has('QUICKBOOKS')) {
    connectorRegistry.register('QUICKBOOKS', QuickBooksConnector.factory, QuickBooksConnector.info);
  }
  if (!connectorRegistry.has('RECKON')) {
    connectorRegistry.register('RECKON', ReckonConnector.factory, ReckonConnector.info);
  }
  // Payroll
  if (!connectorRegistry.has('KEYPAY')) {
    connectorRegistry.register('KEYPAY', KeyPayConnector.factory, KeyPayConnector.info);
  }
  if (!connectorRegistry.has('EMPLOYMENT_HERO')) {
    connectorRegistry.register(
      'EMPLOYMENT_HERO',
      EmploymentHeroConnector.factory,
      EmploymentHeroConnector.info,
    );
  }
  // POS
  if (!connectorRegistry.has('SQUARE')) {
    connectorRegistry.register('SQUARE', SquareConnector.factory, SquareConnector.info);
  }
  if (!connectorRegistry.has('LIGHTSPEED')) {
    connectorRegistry.register('LIGHTSPEED', LightspeedConnector.factory, LightspeedConnector.info);
  }
  // ATO
  if (!connectorRegistry.has('ATO_STP')) {
    connectorRegistry.register('ATO_STP', STPConnector.factory, STPConnector.info);
  }
  if (!connectorRegistry.has('ATO_BAS')) {
    connectorRegistry.register('ATO_BAS', BASConnector.factory, BASConnector.info);
  }
  // Payment gateways
  if (!connectorRegistry.has('PAYTO')) {
    connectorRegistry.register('PAYTO', PayToConnector.factory, PayToConnector.info);
  }
  // Mock (for testing ingest-sweep without real integrations)
  if (!connectorRegistry.has('MOCK_DATA')) {
    connectorRegistry.register('MOCK_DATA', MockDataConnector.factory, MockDataConnector.info);
  }
}

// ============================================================================
// Request/Response Schemas
// ============================================================================

const CreateIntegrationRequestSchema = z.object({
  connectorType: z.string(),
  displayName: z.string().min(1).max(100),
  credentialId: z.string().optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

const UpdateIntegrationRequestSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
});

const AuthorizeRequestSchema = z.object({
  redirectUri: z.string().url(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

const SyncRequestSchema = z.object({
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  periodId: z.string().optional(),
});

const AccountMappingRequestSchema = z.object({
  internalAccountId: z.string(),
  externalAccountId: z.string(),
  externalAccountName: z.string().optional(),
});

// ============================================================================
// Routes
// ============================================================================

export async function connectorRoutes(fastify: FastifyInstance) {
  // ---------------------------------------------------------------------------
  // AVAILABLE CONNECTORS
  // ---------------------------------------------------------------------------

  /**
   * GET /connectors
   * List available connector types
   */
  fastify.get(
    '/connectors',
    {
      schema: {
        tags: ['connectors'],
        summary: 'List available connectors',
        description:
          'List all available connector types (bank feeds, accounting, payroll, POS, ATO).',
      },
    },
    async () => {
      const connectors = connectorRegistry.list();
      return { connectors };
    },
  );

  /**
   * GET /connectors/:type
   * Get connector info by type
   */
  fastify.get(
    '/connectors/:type',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Get connector info',
        description: 'Get connector info by type identifier.',
        params: {
          type: 'object',
          required: ['type'],
          properties: { type: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const { type } = request.params as { type: string };
      const info = connectorRegistry.getInfo(type);

      if (!info) {
        return reply.status(404).send({ error: 'Connector type not found' });
      }

      return { connector: info };
    },
  );

  // ---------------------------------------------------------------------------
  // CREDENTIALS
  // ---------------------------------------------------------------------------

  /**
   * POST /connectors/credentials
   * Store encrypted connector credential
   */
  fastify.post(
    '/connectors/credentials',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Store connector credential',
        description: 'Store an encrypted connector credential.',
        body: {
          type: 'object',
          required: ['name', 'connectorType', 'secret'],
          properties: {
            name: { type: 'string' },
            connectorType: { type: 'string' },
            secret: { type: 'string' },
            metadata: { type: 'object' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.CONNECTOR_CREATE);
      const body = CreateConnectorCredentialRequestSchema.parse(request.body);

      const service = new ConnectorCredentialService(fastify.prisma);

      const credential = await service.createCredential(
        auth.organisationId,
        auth.userId,
        body.name,
        body.connectorType,
        body.secret,
        body.metadata ?? null,
      );

      // Remove encryptedSecret from response
      const { encryptedSecret, metadata, ...safeCredential } = credential;

      const response = ConnectorCredentialResponseSchema.parse({
        credential: safeCredential,
      });

      return reply.status(201).send(response);
    },
  );

  /**
   * GET /connectors/credentials
   * List all credentials (metadata only, no secrets)
   */
  fastify.get(
    '/connectors/credentials',
    {
      schema: {
        tags: ['connectors'],
        summary: 'List credentials',
        description: 'List all credentials (metadata only, no secrets).',
      },
    },
    async (request) => {
      const auth = requireAuth(request);

      const service = new ConnectorCredentialService(fastify.prisma);

      const credentials = await service.listCredentials(auth.organisationId);

      const response = ConnectorCredentialListResponseSchema.parse({
        credentials,
      });

      return response;
    },
  );

  /**
   * DELETE /connectors/credentials/:credentialId
   * Soft delete credential
   */
  fastify.delete(
    '/connectors/credentials/:credentialId',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Delete credential',
        description: 'Soft delete a connector credential.',
        params: {
          type: 'object',
          required: ['credentialId'],
          properties: { credentialId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.CONNECTOR_DELETE);
      const { credentialId } = request.params as { credentialId: string };

      const service = new ConnectorCredentialService(fastify.prisma);

      await service.deleteCredential(auth.organisationId, credentialId, auth.userId);

      return reply.status(204).send();
    },
  );

  // ---------------------------------------------------------------------------
  // INTEGRATIONS
  // ---------------------------------------------------------------------------

  /**
   * GET /connectors/integrations
   * List organisation's connected integrations
   */
  fastify.get(
    '/connectors/integrations',
    {
      schema: {
        tags: ['connectors'],
        summary: 'List integrations',
        description: 'List connected integrations for the organisation.',
        querystring: {
          type: 'object',
          properties: {
            connectorType: { type: 'string' },
            status: {
              type: 'string',
              enum: ['PENDING_AUTHORIZATION', 'CONNECTED', 'ERROR', 'EXPIRED', 'DISCONNECTED'],
            },
            isActive: { type: 'string', enum: ['true', 'false'] },
          },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const query = request.query as {
        connectorType?: string;
        status?: string;
        isActive?: string;
      };

      const service = new ConnectorIntegrationService(fastify.prisma);

      const integrations = await service.listIntegrations(auth.organisationId, {
        connectorType: query.connectorType,
        status: query.status as
          | 'PENDING_AUTHORIZATION'
          | 'CONNECTED'
          | 'ERROR'
          | 'EXPIRED'
          | 'DISCONNECTED'
          | undefined,
        isActive: query.isActive === 'true' ? true : query.isActive === 'false' ? false : undefined,
      });

      return { integrations };
    },
  );

  /**
   * GET /connectors/integrations/:integrationId
   * Get integration details
   */
  fastify.get(
    '/connectors/integrations/:integrationId',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Get integration details',
        description: 'Get details of a specific integration (sensitive tokens excluded).',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const { integrationId } = request.params as { integrationId: string };

      const service = new ConnectorIntegrationService(fastify.prisma);
      const integration = await service.getIntegration(auth.organisationId, integrationId);

      if (!integration) {
        return reply.status(404).send({ error: 'Integration not found' });
      }

      // Remove sensitive data
      const { encryptedTokens, ...safeIntegration } = integration;

      return { integration: safeIntegration };
    },
  );

  /**
   * POST /connectors/integrations
   * Create a new integration
   */
  fastify.post(
    '/connectors/integrations',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Create integration',
        description: 'Create a new connector integration.',
        body: {
          type: 'object',
          required: ['connectorType', 'displayName'],
          properties: {
            connectorType: { type: 'string' },
            displayName: { type: 'string' },
            credentialId: { type: 'string' },
            settings: { type: 'object' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.CONNECTOR_CREATE);
      const body = CreateIntegrationRequestSchema.parse(request.body);

      // Verify connector type exists
      if (!connectorRegistry.has(body.connectorType)) {
        return reply.status(400).send({ error: `Unknown connector type: ${body.connectorType}` });
      }

      const service = new ConnectorIntegrationService(fastify.prisma);

      const integration = await service.createIntegration(auth.organisationId, auth.userId, {
        connectorType: body.connectorType,
        displayName: body.displayName,
        credentialId: body.credentialId,
        settings: body.settings,
      });

      return reply.status(201).send({ integration });
    },
  );

  /**
   * PATCH /connectors/integrations/:integrationId
   * Update integration settings (displayName, isActive)
   */
  fastify.patch(
    '/connectors/integrations/:integrationId',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Update integration',
        description: 'Update integration display name and/or active status.',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
        body: {
          type: 'object',
          properties: {
            displayName: { type: 'string', minLength: 1, maxLength: 100 },
            isActive: { type: 'boolean' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.CONNECTOR_CREATE);
      const { integrationId } = request.params as { integrationId: string };
      const body = UpdateIntegrationRequestSchema.parse(request.body);

      if (body.displayName === undefined && body.isActive === undefined) {
        return reply.status(400).send({ error: 'At least one field must be provided' });
      }

      const service = new ConnectorIntegrationService(fastify.prisma);
      const integration = await service.updateIntegration(
        auth.organisationId,
        integrationId,
        auth.userId,
        body,
      );

      if (!integration) {
        return reply.status(404).send({ error: 'Integration not found' });
      }

      // Remove sensitive data
      const { encryptedTokens, ...safeIntegration } = integration;

      return { integration: safeIntegration };
    },
  );

  /**
   * POST /connectors/integrations/:integrationId/authorize
   * Start OAuth authorization flow
   */
  fastify.post(
    '/connectors/integrations/:integrationId/authorize',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Start OAuth authorization',
        description: 'Start OAuth authorization flow for an integration.',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['redirectUri'],
          properties: {
            redirectUri: { type: 'string', format: 'uri' },
            settings: { type: 'object' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.CONNECTOR_CREATE);
      const { integrationId } = request.params as { integrationId: string };
      const body = AuthorizeRequestSchema.parse(request.body);

      const integrationService = new ConnectorIntegrationService(fastify.prisma);
      const integration = await integrationService.getIntegration(
        auth.organisationId,
        integrationId,
      );

      if (!integration) {
        return reply.status(404).send({ error: 'Integration not found' });
      }

      // Get credentials if linked
      let credentials: Record<string, unknown> = {};
      if (integration.credentialId) {
        const credService = new ConnectorCredentialService(fastify.prisma);
        const secret = await credService.getDecryptedSecret(
          auth.organisationId,
          integration.credentialId,
        );
        try {
          credentials = JSON.parse(secret);
        } catch {
          credentials = { apiKey: secret };
        }
      }

      // Create connector instance
      const connector = connectorRegistry.create(integration.connectorType, {
        credentials,
        settings: {
          ...JSON.parse(integration.settings || '{}'),
          ...body.settings,
          redirectUri: body.redirectUri,
        },
      });

      await connector.initialize({
        credentials,
        settings: {
          ...JSON.parse(integration.settings || '{}'),
          ...body.settings,
          redirectUri: body.redirectUri,
        },
      });

      // Initiate connection
      const result = await connector.connect();

      if (result.status === 'PENDING_AUTHORIZATION' && result.authorizationUrl) {
        // Store PKCE code_verifier in settings for callback
        if (result.codeVerifier) {
          const currentSettings = JSON.parse(integration.settings || '{}');
          currentSettings._pkce = { codeVerifier: result.codeVerifier };
          await fastify.prisma.connectorIntegration.update({
            where: { id: integrationId, organisationId: auth.organisationId },
            data: { settings: JSON.stringify(currentSettings) },
          });
        }

        // Store state for verification on callback
        await integrationService.updateExternalIds(
          auth.organisationId,
          integrationId,
          undefined,
          result.state,
        );

        return {
          status: result.status,
          authorizationUrl: result.authorizationUrl,
          state: result.state,
        };
      }

      if (result.status === 'CONNECTED') {
        await integrationService.updateStatus(
          auth.organisationId,
          integrationId,
          'CONNECTED',
          auth.userId,
        );
      }

      return { status: result.status };
    },
  );

  /**
   * GET /connectors/callback/:type
   * OAuth callback handler
   */
  fastify.get(
    '/connectors/callback/:type',
    {
      schema: {
        tags: ['connectors'],
        summary: 'OAuth callback handler',
        description: 'Handles OAuth callback after authorization. Redirects to frontend.',
        params: {
          type: 'object',
          required: ['type'],
          properties: { type: { type: 'string' } },
        },
        querystring: {
          type: 'object',
          properties: {
            code: { type: 'string' },
            state: { type: 'string' },
            error: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const { type: _type } = request.params as { type: string };
      const { code, state, error } = request.query as {
        code?: string;
        state?: string;
        error?: string;
      };

      if (error) {
        // Redirect to frontend with error
        return reply.redirect(`/integrations?error=${encodeURIComponent(error)}`);
      }

      if (!code || !state) {
        return reply.redirect('/integrations?error=missing_params');
      }

      // Find integration by state (stored in externalTenantId temporarily)
      const integration = await fastify.prisma.connectorIntegration.findFirst({
        where: { externalTenantId: state },
        include: { credential: true },
      });

      if (!integration) {
        return reply.redirect('/integrations?error=invalid_state');
      }

      // The callback is public (no JWT), so no tenant context was established.
      // Now that we've found the integration by its state token, scope the rest
      // of the handler (decrypt secret, store tokens, update status) to its org.
      setTenantContext(integration.organisationId);

      try {
        // Get credentials
        let credentials: Record<string, unknown> = {};
        if (integration.credentialId) {
          const credService = new ConnectorCredentialService(fastify.prisma);
          const secret = await credService.getDecryptedSecret(
            integration.organisationId,
            integration.credentialId,
          );
          try {
            credentials = JSON.parse(secret);
          } catch {
            credentials = { apiKey: secret };
          }
        }

        // Create connector and handle callback
        const connector = connectorRegistry.create(integration.connectorType, {
          credentials,
          settings: JSON.parse(integration.settings || '{}'),
        });

        await connector.initialize({
          credentials,
          settings: JSON.parse(integration.settings || '{}'),
        });

        // Retrieve PKCE code_verifier from integration settings
        const integrationSettings = JSON.parse(integration.settings || '{}');
        const pkceData = integrationSettings._pkce as { codeVerifier?: string } | undefined;
        const codeVerifier = pkceData?.codeVerifier;

        if (connector.handleOAuthCallback) {
          await connector.handleOAuthCallback(code, state, codeVerifier);
        }

        // Store tokens if OAuth connector
        if ('getTokensForStorage' in connector) {
          const tokens = (
            connector as {
              getTokensForStorage: () => {
                accessToken: string | null;
                refreshToken: string | null;
                tokenExpiresAt: Date | null;
              };
            }
          ).getTokensForStorage();
          if (tokens.accessToken) {
            const integrationService = new ConnectorIntegrationService(fastify.prisma);
            await integrationService.updateTokens(integration.organisationId, integration.id, {
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken ?? undefined,
              tokenExpiresAt: tokens.tokenExpiresAt ?? undefined,
            });
          }
        }

        // Remove transient PKCE data from settings (kept in-memory; persisted below).
        delete integrationSettings._pkce;

        // Extract tenant ID from connector after OAuth (e.g. Xero populates tenants list)
        let resolvedTenantId: string | null = null;
        if (
          'getTenants' in connector &&
          typeof (connector as unknown as Record<string, unknown>).getTenants === 'function'
        ) {
          const tenants = (
            connector as { getTenants: () => Array<{ tenantId: string }> }
          ).getTenants();
          if (tenants.length > 0) {
            resolvedTenantId = tenants[0]!.tenantId;
            if (tenants.length > 1) {
              fastify.log.warn(
                { integrationId: integration.id, tenantCount: tenants.length },
                'Multiple tenants found during OAuth, using first',
              );
            }
          }
        }

        // Persist the tenant id into settings too — the sync path rebuilds the
        // connector from settings.tenantId (the externalTenantId column alone is
        // not read back into the connector), so without this sync can't address
        // the org and throws "No tenant selected".
        if (resolvedTenantId) {
          integrationSettings.tenantId = resolvedTenantId;
        }

        // Single write: connected status, resolved tenant (column + settings),
        // and PKCE removed — avoids one update clobbering another.
        await fastify.prisma.connectorIntegration.update({
          where: { id: integration.id, organisationId: integration.organisationId },
          data: {
            status: 'CONNECTED',
            externalTenantId: resolvedTenantId,
            settings: JSON.stringify(integrationSettings),
          },
        });

        return reply.redirect(`/integrations/${integration.id}?success=true`);
      } catch (err) {
        fastify.log.error(
          { err, integrationId: integration?.id, connectorType: _type },
          'OAuth callback failed',
        );
        return reply.redirect('/integrations?error=oauth_callback_failed');
      }
    },
  );

  /**
   * POST /connectors/integrations/:integrationId/sync
   * Trigger transaction sync
   */
  fastify.post(
    '/connectors/integrations/:integrationId/sync',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Trigger transaction sync',
        description:
          'Trigger a transaction sync for an integration, importing into ledger entries.',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
        body: {
          type: 'object',
          properties: {
            fromDate: { type: 'string', format: 'date-time' },
            toDate: { type: 'string', format: 'date-time' },
            periodId: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.CONNECTOR_CREATE);
      const { integrationId } = request.params as { integrationId: string };
      const body = SyncRequestSchema.parse(request.body);

      const integrationService = new ConnectorIntegrationService(fastify.prisma);
      const integration = await integrationService.getIntegration(
        auth.organisationId,
        integrationId,
      );

      if (!integration) {
        return reply.status(404).send({ error: 'Integration not found' });
      }

      if (integration.status !== 'CONNECTED') {
        return reply.status(400).send({ error: 'Integration not connected' });
      }

      // Get tokens
      const tokens = await integrationService.getDecryptedTokens(
        auth.organisationId,
        integrationId,
      );
      if (!tokens) {
        return reply.status(400).send({ error: 'No tokens available' });
      }

      // Get credentials if linked
      let credentials: Record<string, unknown> = { ...tokens };
      if (integration.credentialId) {
        const credService = new ConnectorCredentialService(fastify.prisma);
        const secret = await credService.getDecryptedSecret(
          auth.organisationId,
          integration.credentialId,
        );
        try {
          const parsed = JSON.parse(secret);
          credentials = { ...parsed, ...tokens };
        } catch {
          credentials = { apiKey: secret, ...tokens };
        }
      }

      // Create connector instance
      const connector = connectorRegistry.create(integration.connectorType, {
        credentials,
        settings: JSON.parse(integration.settings || '{}'),
      });

      await connector.initialize({
        credentials,
        settings: JSON.parse(integration.settings || '{}'),
      });

      // Fetch transactions
      const startTime = Date.now();
      const fromDate = body.fromDate
        ? new Date(body.fromDate)
        : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days ago
      const toDate = body.toDate ? new Date(body.toDate) : new Date();

      try {
        const result = await connector.fetchTransactions({ fromDate, toDate });

        // Import transactions into ledger entries
        const importService = new TransactionImportService(fastify.prisma);
        const importResult = await importService.importTransactions(
          auth.organisationId,
          auth.userId,
          {
            integrationId,
            transactions: result.transactions,
          },
        );

        // Determine overall status
        const status =
          importResult.failedCount > 0
            ? importResult.importedCount > 0
              ? 'PARTIAL'
              : 'FAILED'
            : 'SUCCESS';

        // Record sync result
        const syncLog = await integrationService.recordSyncResult(
          auth.organisationId,
          integrationId,
          {
            status,
            fetchedCount: importResult.fetchedCount,
            importedCount: importResult.importedCount,
            skippedCount: importResult.skippedCount,
            failedCount: importResult.failedCount,
            errors: importResult.errors.length > 0 ? importResult.errors : undefined,
            startedAt: new Date(startTime),
            durationMs: Date.now() - startTime,
          },
        );

        return {
          syncId: syncLog.id,
          status,
          fetchedCount: importResult.fetchedCount,
          importedCount: importResult.importedCount,
          skippedCount: importResult.skippedCount,
          failedCount: importResult.failedCount,
          errors: importResult.errors.slice(0, 5), // Return first 5 errors
          transactions: result.transactions.slice(0, 10), // Return first 10 for preview
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Sync failed';

        await integrationService.recordSyncResult(auth.organisationId, integrationId, {
          status: 'FAILED',
          fetchedCount: 0,
          importedCount: 0,
          skippedCount: 0,
          failedCount: 1,
          errors: [message],
          startedAt: new Date(startTime),
          durationMs: Date.now() - startTime,
        });

        return reply.status(500).send({ error: 'Transaction sync failed' });
      }
    },
  );

  /**
   * GET /connectors/integrations/:integrationId/sync-history
   * Get sync history
   */
  fastify.get(
    '/connectors/integrations/:integrationId/sync-history',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Get sync history',
        description: 'Get transaction sync history for an integration.',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
        querystring: {
          type: 'object',
          properties: { limit: { type: 'string' } },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const { integrationId } = request.params as { integrationId: string };
      const { limit } = request.query as { limit?: string };

      const service = new ConnectorIntegrationService(fastify.prisma);
      const history = await service.getSyncHistory(
        auth.organisationId,
        integrationId,
        Math.min(Math.max(1, parseInt(limit ?? '', 10) || 20), 100),
      );

      return { history };
    },
  );

  /**
   * GET /connectors/integrations/:integrationId/import-stats
   * Get import statistics for integration
   */
  fastify.get(
    '/connectors/integrations/:integrationId/import-stats',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Get import statistics',
        description: 'Get import statistics for an integration.',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const { integrationId } = request.params as { integrationId: string };

      const service = new TransactionImportService(fastify.prisma);
      const stats = await service.getImportStats(auth.organisationId, integrationId);

      return { stats };
    },
  );

  /**
   * DELETE /connectors/integrations/:integrationId
   * Disconnect integration
   */
  fastify.delete(
    '/connectors/integrations/:integrationId',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Disconnect integration',
        description: 'Disconnect and soft delete an integration.',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.CONNECTOR_DELETE);
      const { integrationId } = request.params as { integrationId: string };

      const service = new ConnectorIntegrationService(fastify.prisma);
      await service.disconnectIntegration(auth.organisationId, integrationId, auth.userId);

      return reply.status(204).send();
    },
  );

  // ---------------------------------------------------------------------------
  // ACCOUNT MAPPINGS
  // ---------------------------------------------------------------------------

  /**
   * GET /connectors/integrations/:integrationId/accounts
   * Get external accounts from connector
   */
  fastify.get(
    '/connectors/integrations/:integrationId/accounts',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Get external accounts',
        description: 'Get external accounts from a connected integration.',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const { integrationId } = request.params as { integrationId: string };

      const integrationService = new ConnectorIntegrationService(fastify.prisma);
      const integration = await integrationService.getIntegration(
        auth.organisationId,
        integrationId,
      );

      if (!integration) {
        return reply.status(404).send({ error: 'Integration not found' });
      }

      if (integration.status !== 'CONNECTED') {
        return reply.status(400).send({ error: 'Integration not connected' });
      }

      // Get tokens and credentials
      const tokens = await integrationService.getDecryptedTokens(
        auth.organisationId,
        integrationId,
      );
      let credentials: Record<string, unknown> = { ...tokens };

      if (integration.credentialId) {
        const credService = new ConnectorCredentialService(fastify.prisma);
        const secret = await credService.getDecryptedSecret(
          auth.organisationId,
          integration.credentialId,
        );
        try {
          credentials = { ...JSON.parse(secret), ...tokens };
        } catch {
          credentials = { apiKey: secret, ...tokens };
        }
      }

      // Create connector and fetch accounts
      const connector = connectorRegistry.create(integration.connectorType, {
        credentials,
        settings: JSON.parse(integration.settings || '{}'),
      });

      await connector.initialize({
        credentials,
        settings: JSON.parse(integration.settings || '{}'),
      });

      if (!connector.getAccounts) {
        return { externalAccounts: [], mappings: integration.accountMappings };
      }

      const externalAccounts = await connector.getAccounts();
      return { externalAccounts, mappings: integration.accountMappings };
    },
  );

  /**
   * POST /connectors/integrations/:integrationId/mappings
   * Add account mapping
   */
  fastify.post(
    '/connectors/integrations/:integrationId/mappings',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Add account mapping',
        description: 'Add an account mapping between internal and external accounts.',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['internalAccountId', 'externalAccountId'],
          properties: {
            internalAccountId: { type: 'string' },
            externalAccountId: { type: 'string' },
            externalAccountName: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.CONNECTOR_CREATE);
      const { integrationId } = request.params as { integrationId: string };
      const body = AccountMappingRequestSchema.parse(request.body);

      const service = new ConnectorIntegrationService(fastify.prisma);

      const mapping = await service.addAccountMapping(auth.organisationId, integrationId, {
        internalAccountId: body.internalAccountId,
        externalAccountId: body.externalAccountId,
        externalAccountName: body.externalAccountName,
      });

      return reply.status(201).send({ mapping });
    },
  );

  /**
   * GET /connectors/integrations/:integrationId/mappings
   * Get account mappings
   */
  fastify.get(
    '/connectors/integrations/:integrationId/mappings',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Get account mappings',
        description: 'Get account mappings for an integration.',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const { integrationId } = request.params as { integrationId: string };

      const service = new ConnectorIntegrationService(fastify.prisma);
      const mappings = await service.getAccountMappings(auth.organisationId, integrationId);

      return { mappings };
    },
  );

  /**
   * DELETE /connectors/integrations/:integrationId/mappings/:mappingId
   * Delete account mapping
   */
  fastify.delete(
    '/connectors/integrations/:integrationId/mappings/:mappingId',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Delete account mapping',
        description: 'Delete an account mapping.',
        params: {
          type: 'object',
          required: ['integrationId', 'mappingId'],
          properties: {
            integrationId: { type: 'string' },
            mappingId: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.CONNECTOR_DELETE);
      const { integrationId, mappingId } = request.params as {
        integrationId: string;
        mappingId: string;
      };

      const service = new ConnectorIntegrationService(fastify.prisma);
      await service.deleteAccountMapping(auth.organisationId, mappingId, integrationId);

      return reply.status(204).send();
    },
  );

  // ---------------------------------------------------------------------------
  // TENANT SELECTION (Xero multi-org support)
  // ---------------------------------------------------------------------------

  /**
   * GET /connectors/integrations/:integrationId/tenants
   * List available tenants (orgs) from a connected OAuth integration
   */
  fastify.get(
    '/connectors/integrations/:integrationId/tenants',
    {
      schema: {
        tags: ['connectors'],
        summary: 'List available tenants',
        description:
          'List available tenants (organisations) from a connected OAuth integration such as Xero.',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const { integrationId } = request.params as { integrationId: string };

      const integrationService = new ConnectorIntegrationService(fastify.prisma);
      const integration = await integrationService.getIntegration(
        auth.organisationId,
        integrationId,
      );

      if (!integration) {
        return reply.status(404).send({ error: 'Integration not found' });
      }

      if (integration.status !== 'CONNECTED') {
        return reply.status(400).send({ error: 'Integration not connected' });
      }

      // Get tokens and credentials
      const tokens = await integrationService.getDecryptedTokens(
        auth.organisationId,
        integrationId,
      );
      let credentials: Record<string, unknown> = { ...tokens };

      if (integration.credentialId) {
        const credService = new ConnectorCredentialService(fastify.prisma);
        const secret = await credService.getDecryptedSecret(
          auth.organisationId,
          integration.credentialId,
        );
        try {
          credentials = { ...JSON.parse(secret), ...tokens };
        } catch {
          credentials = { apiKey: secret, ...tokens };
        }
      }

      // Create connector instance
      const connector = connectorRegistry.create(integration.connectorType, {
        credentials,
        settings: JSON.parse(integration.settings || '{}'),
      });

      await connector.initialize({
        credentials,
        settings: JSON.parse(integration.settings || '{}'),
      });

      // Check if connector supports tenant listing
      if (
        !('getTenants' in connector) ||
        typeof (connector as unknown as Record<string, unknown>).getTenants !== 'function'
      ) {
        return { tenants: [], currentTenantId: integration.externalTenantId };
      }

      const tenants = (
        connector as {
          getTenants: () => Array<{ tenantId: string; tenantName: string; tenantType: string }>;
        }
      ).getTenants();

      return {
        tenants: tenants.map((t) => ({
          tenantId: t.tenantId,
          tenantName: t.tenantName,
          tenantType: t.tenantType,
        })),
        currentTenantId: integration.externalTenantId,
      };
    },
  );

  /**
   * PATCH /connectors/integrations/:integrationId/tenant
   * Select which tenant (org) to use for sync
   */
  fastify.patch(
    '/connectors/integrations/:integrationId/tenant',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Select tenant for integration',
        description: 'Select which tenant (organisation) to use for an integration.',
        params: {
          type: 'object',
          required: ['integrationId'],
          properties: { integrationId: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['tenantId'],
          properties: { tenantId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.CONNECTOR_CREATE);
      const { integrationId } = request.params as { integrationId: string };
      const { tenantId } = request.body as { tenantId: string };

      const integrationService = new ConnectorIntegrationService(fastify.prisma);
      const integration = await integrationService.getIntegration(
        auth.organisationId,
        integrationId,
      );

      if (!integration) {
        return reply.status(404).send({ error: 'Integration not found' });
      }

      await integrationService.updateExternalIds(
        auth.organisationId,
        integrationId,
        undefined,
        tenantId,
      );

      return { success: true, tenantId };
    },
  );

  /**
   * POST /connectors/webhooks/xero
   * Receive Xero webhook events (public endpoint — no auth required)
   */
  fastify.post(
    '/connectors/webhooks/xero',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Receive Xero webhook events',
      },
    },
    async (request, reply) => {
      const signature = request.headers['x-xero-signature'] as string | undefined;
      const rawBody = JSON.stringify(request.body);

      try {
        const config = loadConfigOrExit();
        const webhookKey = config.security.xeroWebhookKey;

        if (!webhookKey) {
          fastify.log.error('XERO_WEBHOOK_KEY not configured');
          return reply.status(200).send(); // Return 200 even on config error to not leak info
        }

        const connector = new XeroConnector();
        await connector.initialize({
          credentials: { clientId: 'webhook', clientSecret: 'webhook' },
          settings: { webhookKey },
        });

        await connector.handleWebhook({
          eventType: 'xero.webhook',
          timestamp: new Date(),
          data: request.body,
          signature,
          rawBody,
        });

        // Find and log affected integrations
        const eventData = request.body as {
          events?: Array<{ tenantId: string; eventType: string }>;
        };
        if (eventData.events) {
          const tenantIds = [...new Set(eventData.events.map((e) => e.tenantId))];
          for (const tenantId of tenantIds) {
            const integrations = await fastify.prisma.connectorIntegration.findMany({
              where: {
                connectorType: 'xero',
                externalTenantId: tenantId,
                status: 'CONNECTED',
              },
            });
            for (const integ of integrations) {
              fastify.log.info(
                { integrationId: integ.id, tenantId },
                'Xero webhook: sync trigger logged',
              );
            }
          }
        }

        return reply.status(200).send();
      } catch (err) {
        fastify.log.error({ err }, 'Xero webhook processing failed');
        // Return 200 to prevent Xero from disabling webhooks
        return reply.status(200).send();
      }
    },
  );

  /**
   * POST /connectors/webhooks/payto
   * Receive PayTo payment gateway webhook events (5.3a-c)
   *
   * Handles agreement lifecycle (PENDING → ACTIVE) and payment
   * settlement (SUBMITTED → SETTLED/FAILED/REVERSED) events.
   */
  fastify.post(
    '/connectors/webhooks/payto',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Receive PayTo payment gateway webhook events',
      },
    },
    async (request, reply) => {
      const signature = request.headers['x-payto-signature'] as string | undefined;
      const rawBody = JSON.stringify(request.body);

      try {
        const config = loadConfigOrExit();
        const webhookSecret = (config.security as any)?.payToWebhookSecret as string | undefined;

        // Fail-closed signature verification. A configured secret is mandatory in production,
        // and a valid signature is ALWAYS required when a secret is configured — an attacker
        // must not be able to bypass verification by simply omitting the signature header.
        if (!webhookSecret) {
          if (config.nodeEnv === 'production') {
            fastify.log.error('PayTo webhook: PAYTO_WEBHOOK_SECRET not configured — rejecting');
            return reply.status(503).send({ error: 'Webhook not configured' });
          }
          fastify.log.warn(
            'PayTo webhook: no secret configured (dev only) — signature NOT verified',
          );
        } else {
          if (!signature) {
            fastify.log.warn('PayTo webhook: missing signature header');
            return reply.status(401).send({ error: 'Signature required' });
          }
          const expected = createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
          let validSig = false;
          try {
            const sigBuf = Buffer.from(signature, 'hex');
            const expBuf = Buffer.from(expected, 'hex');
            validSig = sigBuf.length === expBuf.length && timingSafeEqual(sigBuf, expBuf);
          } catch {
            validSig = false;
          }
          if (!validSig) {
            fastify.log.warn('PayTo webhook: invalid signature');
            return reply.status(401).send({ error: 'Invalid signature' });
          }
        }

        const body = request.body as {
          eventType: string;
          mandateId?: string;
          paymentRef?: string;
          newStatus?: string;
          payload?: Record<string, unknown>;
        };

        fastify.log.info(
          { eventType: body.eventType, mandateId: body.mandateId, paymentRef: body.paymentRef },
          'PayTo webhook received',
        );

        const paytoService = new PayToService(fastify.prisma);

        if (body.eventType === 'agreement.status_changed' && body.mandateId && body.newStatus) {
          // Agreement lifecycle: PENDING → ACTIVE, ACTIVE → SUSPENDED, etc.
          await paytoService.handleAgreementWebhook(
            body.mandateId,
            body.newStatus as 'ACTIVE' | 'SUSPENDED' | 'REVOKED',
            body.payload ?? {},
          );
        } else if (
          body.eventType === 'payment.status_changed' &&
          body.paymentRef &&
          body.newStatus
        ) {
          // Payment settlement: SUBMITTED → SETTLED/FAILED/REVERSED
          await paytoService.handlePaymentWebhook(
            body.paymentRef,
            body.newStatus as 'SETTLED' | 'FAILED' | 'REVERSED',
            body.payload ?? {},
          );
        } else {
          fastify.log.info({ eventType: body.eventType }, 'PayTo webhook: unhandled event type');
        }

        return reply.status(200).send({ received: true });
      } catch (err) {
        fastify.log.error({ err }, 'PayTo webhook processing failed');
        return reply.status(200).send({ received: true }); // Return 200 to prevent webhook disabling
      }
    },
  );

  /**
   * GET /xero/launch
   * Deep link entry point for Xero App Store
   */
  fastify.get(
    '/xero/launch',
    {
      schema: {
        tags: ['connectors'],
        summary: 'Xero App Store launch endpoint',
      },
    },
    async (_request, reply) => {
      return reply.redirect('/integrations');
    },
  );
}
