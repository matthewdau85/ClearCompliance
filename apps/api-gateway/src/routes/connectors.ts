/**
 * Connector Routes
 *
 * API endpoints for managing connector credentials, integrations, and sync operations.
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ConnectorCredentialService } from '../services/connectorCredentialService.js';
import { ConnectorIntegrationService } from '../services/connectorIntegrationService.js';
import { TransactionImportService } from '../services/transactionImportService.js';
import {
  Action,
  CreateConnectorCredentialRequestSchema,
  ConnectorCredentialResponseSchema,
  ConnectorCredentialListResponseSchema,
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
}

// ============================================================================
// Request/Response Schemas
// ============================================================================

const CreateIntegrationRequestSchema = z.object({
  connectorType: z.string(),
  displayName: z.string().min(1).max(100),
  credentialId: z.string().optional(),
  settings: z.record(z.unknown()).optional(),
});

const AuthorizeRequestSchema = z.object({
  redirectUri: z.string().url(),
  settings: z.record(z.unknown()).optional(),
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
  fastify.get('/connectors', async () => {
    const connectors = connectorRegistry.list();
    return { connectors };
  });

  /**
   * GET /connectors/:type
   * Get connector info by type
   */
  fastify.get('/connectors/:type', async (request, reply) => {
    const { type } = request.params as { type: string };
    const info = connectorRegistry.getInfo(type);

    if (!info) {
      return reply.status(404).send({ error: 'Connector type not found' });
    }

    return { connector: info };
  });

  // ---------------------------------------------------------------------------
  // CREDENTIALS
  // ---------------------------------------------------------------------------

  /**
   * POST /connectors/credentials
   * Store encrypted connector credential
   */
  fastify.post('/connectors/credentials', async (request, reply) => {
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
  });

  /**
   * GET /connectors/credentials
   * List all credentials (metadata only, no secrets)
   */
  fastify.get('/connectors/credentials', async (request) => {
    const auth = requireAuth(request);

    const service = new ConnectorCredentialService(fastify.prisma);

    const credentials = await service.listCredentials(auth.organisationId);

    const response = ConnectorCredentialListResponseSchema.parse({
      credentials,
    });

    return response;
  });

  /**
   * DELETE /connectors/credentials/:credentialId
   * Soft delete credential
   */
  fastify.delete('/connectors/credentials/:credentialId', async (request, reply) => {
    const auth = requireRole(request, Action.CONNECTOR_DELETE);
    const { credentialId } = request.params as { credentialId: string };

    const service = new ConnectorCredentialService(fastify.prisma);

    await service.deleteCredential(auth.organisationId, credentialId, auth.userId);

    return reply.status(204).send();
  });

  // ---------------------------------------------------------------------------
  // INTEGRATIONS
  // ---------------------------------------------------------------------------

  /**
   * GET /connectors/integrations
   * List organisation's connected integrations
   */
  fastify.get('/connectors/integrations', async (request) => {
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
  });

  /**
   * GET /connectors/integrations/:integrationId
   * Get integration details
   */
  fastify.get('/connectors/integrations/:integrationId', async (request, reply) => {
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
  });

  /**
   * POST /connectors/integrations
   * Create a new integration
   */
  fastify.post('/connectors/integrations', async (request, reply) => {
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
  });

  /**
   * POST /connectors/integrations/:integrationId/authorize
   * Start OAuth authorization flow
   */
  fastify.post('/connectors/integrations/:integrationId/authorize', async (request, reply) => {
    const auth = requireRole(request, Action.CONNECTOR_CREATE);
    const { integrationId } = request.params as { integrationId: string };
    const body = AuthorizeRequestSchema.parse(request.body);

    const integrationService = new ConnectorIntegrationService(fastify.prisma);
    const integration = await integrationService.getIntegration(auth.organisationId, integrationId);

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
  });

  /**
   * GET /connectors/callback/:type
   * OAuth callback handler
   */
  fastify.get('/connectors/callback/:type', async (request, reply) => {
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

      if (connector.handleOAuthCallback) {
        await connector.handleOAuthCallback(code, state);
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

      // Update status
      await fastify.prisma.connectorIntegration.update({
        where: { id: integration.id },
        data: {
          status: 'CONNECTED',
          externalTenantId: null, // Clear temporary state storage
        },
      });

      return reply.redirect(`/integrations/${integration.id}?success=true`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      fastify.log.error(
        { err, integrationId: integration?.id, connectorType: _type },
        'OAuth callback failed',
      );
      return reply.redirect(`/integrations?error=${encodeURIComponent(message)}`);
    }
  });

  /**
   * POST /connectors/integrations/:integrationId/sync
   * Trigger transaction sync
   */
  fastify.post('/connectors/integrations/:integrationId/sync', async (request, reply) => {
    const auth = requireRole(request, Action.CONNECTOR_CREATE);
    const { integrationId } = request.params as { integrationId: string };
    const body = SyncRequestSchema.parse(request.body);

    const integrationService = new ConnectorIntegrationService(fastify.prisma);
    const integration = await integrationService.getIntegration(auth.organisationId, integrationId);

    if (!integration) {
      return reply.status(404).send({ error: 'Integration not found' });
    }

    if (integration.status !== 'CONNECTED') {
      return reply.status(400).send({ error: 'Integration not connected' });
    }

    // Get tokens
    const tokens = await integrationService.getDecryptedTokens(auth.organisationId, integrationId);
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

      return reply.status(500).send({ error: message });
    }
  });

  /**
   * GET /connectors/integrations/:integrationId/sync-history
   * Get sync history
   */
  fastify.get('/connectors/integrations/:integrationId/sync-history', async (request) => {
    const auth = requireAuth(request);
    const { integrationId } = request.params as { integrationId: string };
    const { limit } = request.query as { limit?: string };

    const service = new ConnectorIntegrationService(fastify.prisma);
    const history = await service.getSyncHistory(
      auth.organisationId,
      integrationId,
      limit ? parseInt(limit, 10) : 20,
    );

    return { history };
  });

  /**
   * GET /connectors/integrations/:integrationId/import-stats
   * Get import statistics for integration
   */
  fastify.get('/connectors/integrations/:integrationId/import-stats', async (request) => {
    const auth = requireAuth(request);
    const { integrationId } = request.params as { integrationId: string };

    const service = new TransactionImportService(fastify.prisma);
    const stats = await service.getImportStats(auth.organisationId, integrationId);

    return { stats };
  });

  /**
   * DELETE /connectors/integrations/:integrationId
   * Disconnect integration
   */
  fastify.delete('/connectors/integrations/:integrationId', async (request, reply) => {
    const auth = requireRole(request, Action.CONNECTOR_DELETE);
    const { integrationId } = request.params as { integrationId: string };

    const service = new ConnectorIntegrationService(fastify.prisma);
    await service.disconnectIntegration(auth.organisationId, integrationId, auth.userId);

    return reply.status(204).send();
  });

  // ---------------------------------------------------------------------------
  // ACCOUNT MAPPINGS
  // ---------------------------------------------------------------------------

  /**
   * GET /connectors/integrations/:integrationId/accounts
   * Get external accounts from connector
   */
  fastify.get('/connectors/integrations/:integrationId/accounts', async (request, reply) => {
    const auth = requireAuth(request);
    const { integrationId } = request.params as { integrationId: string };

    const integrationService = new ConnectorIntegrationService(fastify.prisma);
    const integration = await integrationService.getIntegration(auth.organisationId, integrationId);

    if (!integration) {
      return reply.status(404).send({ error: 'Integration not found' });
    }

    if (integration.status !== 'CONNECTED') {
      return reply.status(400).send({ error: 'Integration not connected' });
    }

    // Get tokens and credentials
    const tokens = await integrationService.getDecryptedTokens(auth.organisationId, integrationId);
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
  });

  /**
   * POST /connectors/integrations/:integrationId/mappings
   * Add account mapping
   */
  fastify.post('/connectors/integrations/:integrationId/mappings', async (request, reply) => {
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
  });

  /**
   * GET /connectors/integrations/:integrationId/mappings
   * Get account mappings
   */
  fastify.get('/connectors/integrations/:integrationId/mappings', async (request) => {
    const auth = requireAuth(request);
    const { integrationId } = request.params as { integrationId: string };

    const service = new ConnectorIntegrationService(fastify.prisma);
    const mappings = await service.getAccountMappings(auth.organisationId, integrationId);

    return { mappings };
  });

  /**
   * DELETE /connectors/integrations/:integrationId/mappings/:mappingId
   * Delete account mapping
   */
  fastify.delete(
    '/connectors/integrations/:integrationId/mappings/:mappingId',
    async (request, reply) => {
      const auth = requireRole(request, Action.CONNECTOR_DELETE);
      const { mappingId } = request.params as { mappingId: string };

      const service = new ConnectorIntegrationService(fastify.prisma);
      await service.deleteAccountMapping(auth.organisationId, mappingId);

      return reply.status(204).send();
    },
  );
}
