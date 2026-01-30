import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../middleware/auth.js';
import { ConnectorCredentialService } from '../services/connectorCredentialService.js';
import {
  CreateConnectorCredentialRequestSchema,
  ConnectorCredentialResponseSchema,
  ConnectorCredentialListResponseSchema,
} from '@clearcompliance/shared';

export async function connectorRoutes(fastify: FastifyInstance) {
  /**
   * POST /connectors/credentials
   * Store encrypted connector credential
   */
  fastify.post('/connectors/credentials', async (request, reply) => {
    const auth = requireAuth(request);
    const body = CreateConnectorCredentialRequestSchema.parse(request.body);

    const service = new ConnectorCredentialService(fastify.prisma);

    const credential = await service.createCredential(
      auth.organisationId,
      auth.userId,
      body.name,
      body.connectorType,
      body.secret,
      body.metadata ?? null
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
    const auth = requireAuth(request);
    const { credentialId } = request.params as { credentialId: string };

    const service = new ConnectorCredentialService(fastify.prisma);

    await service.deleteCredential(
      auth.organisationId,
      credentialId,
      auth.userId
    );

    return reply.status(204).send();
  });
}
