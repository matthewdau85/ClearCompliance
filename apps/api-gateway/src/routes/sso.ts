// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * SSO Configuration Routes
 *
 * Manages SSO/SAML/OIDC configuration per organisation.
 * OWNER-only access for configuration changes.
 *
 * GET    /sso/config      — Get SSO configuration
 * PATCH  /sso/config      — Update SSO configuration
 * DELETE /sso/config      — Remove SSO configuration
 * POST   /sso/test        — Test SSO connection
 * GET    /sso/metadata.xml — SP metadata for SAML IdP registration
 */

import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../middleware/auth.js';
import { SsoConfigService } from '../services/ssoConfigService.js';
import { AuditLogService } from '../services/auditLogService.js';

export async function ssoRoutes(fastify: FastifyInstance) {
  const ssoService = new SsoConfigService(fastify.prisma);

  /**
   * GET /sso/config
   */
  fastify.get(
    '/sso/config',
    {
      schema: {
        tags: ['sso'],
        summary: 'Get SSO configuration for current organisation',
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      if (auth.role !== 'OWNER' && auth.role !== 'ADMIN') {
        return reply
          .status(403)
          .send({ error: 'Forbidden', message: 'OWNER or ADMIN role required' });
      }

      const config = await ssoService.getConfig(auth.organisationId);
      return reply.send({ config });
    },
  );

  /**
   * PATCH /sso/config
   */
  fastify.patch(
    '/sso/config',
    {
      schema: {
        tags: ['sso'],
        summary: 'Update SSO configuration',
        body: {
          type: 'object',
          properties: {
            provider: { type: 'string', enum: ['XERO', 'SAML', 'OIDC'] },
            enabled: { type: 'boolean' },
            samlMetadataUrl: { type: 'string' },
            samlEntityId: { type: 'string' },
            idpEntityId: { type: 'string' },
            samlSignRequest: { type: 'boolean' },
            oidcClientId: { type: 'string' },
            oidcTokenUrl: { type: 'string' },
            oidcAuthUrl: { type: 'string' },
            oidcJwksUrl: { type: 'string' },
            oidcScopes: { type: 'array', items: { type: 'string' } },
            ssoOnlyMode: { type: 'boolean' },
            jitProvisioning: { type: 'boolean' },
            jitDefaultRole: { type: 'string', enum: ['OWNER', 'ADMIN', 'MEMBER'] },
            attributeMapping: { type: 'object' },
            groupRoleMapping: { type: 'object' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      if (auth.role !== 'OWNER') {
        return reply.status(403).send({ error: 'Forbidden', message: 'OWNER role required' });
      }

      try {
        const config = await ssoService.updateConfig(
          auth.organisationId,
          request.body as Record<string, unknown>,
        );

        const auditService = new AuditLogService(fastify.prisma);
        await auditService.emitAuditEvent({
          organisationId: auth.organisationId,
          entityType: 'Organisation',
          entityId: auth.organisationId,
          action: 'UPDATE',
          actorUserId: auth.userId,
          requestId: request.id,
          metadata: { ssoProvider: config.provider, ssoEnabled: config.enabled },
        });

        return reply.send({ config });
      } catch (err) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: (err as Error).message,
        });
      }
    },
  );

  /**
   * DELETE /sso/config
   */
  fastify.delete(
    '/sso/config',
    {
      schema: {
        tags: ['sso'],
        summary: 'Remove SSO configuration',
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      if (auth.role !== 'OWNER') {
        return reply.status(403).send({ error: 'Forbidden', message: 'OWNER role required' });
      }

      await ssoService.deleteConfig(auth.organisationId);

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Organisation',
        entityId: auth.organisationId,
        action: 'DELETE',
        actorUserId: auth.userId,
        requestId: request.id,
      });

      return reply.send({ ok: true, message: 'SSO configuration removed' });
    },
  );

  /**
   * POST /sso/test
   */
  fastify.post(
    '/sso/test',
    {
      schema: {
        tags: ['sso'],
        summary: 'Test SSO connection to IdP',
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      if (auth.role !== 'OWNER' && auth.role !== 'ADMIN') {
        return reply
          .status(403)
          .send({ error: 'Forbidden', message: 'OWNER or ADMIN role required' });
      }

      const result = await ssoService.testConnection(auth.organisationId);
      return reply.send(result);
    },
  );

  /**
   * GET /sso/metadata.xml
   *
   * SAML SP metadata. Unauthenticated — IdP needs to access this during setup.
   */
  fastify.get(
    '/sso/metadata.xml',
    {
      schema: {
        tags: ['sso'],
        summary: 'SAML Service Provider metadata XML',
        querystring: {
          type: 'object',
          properties: {
            orgId: { type: 'string' },
          },
          required: ['orgId'],
        },
      },
    },
    async (request, reply) => {
      const { orgId } = request.query as { orgId: string };
      const protocol = request.headers['x-forwarded-proto'] || 'http';
      const host = request.headers['x-forwarded-host'] || request.headers.host || 'localhost:3210';
      const baseUrl = `${protocol}://${host}`;

      const xml = ssoService.generateSpMetadata(baseUrl, orgId);
      return reply.type('application/xml').send(xml);
    },
  );
}
