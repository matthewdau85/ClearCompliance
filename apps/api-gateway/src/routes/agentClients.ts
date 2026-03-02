// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Agent Client Management Routes
 *
 * CRUD for agent-to-client organisation access relationships.
 * All routes require AGENT role with appropriate capabilities.
 *
 * Registered under /v1/organisations/clients
 */

import type { FastifyInstance } from 'fastify';
import {
  GrantAgentAccessSchema,
  UpdateAgentAccessSchema,
  RevokeAgentAccessSchema,
} from '@clearcompliance/shared';
import { requireRole } from '../middleware/auth.js';
import { AgentClientService, AgentClientError } from '../services/agentClientService.js';

export async function agentClientRoutes(fastify: FastifyInstance) {
  /**
   * GET /organisations/clients
   *
   * List all client organisations for the authenticated agent's org.
   * Query: ?includeRevoked=true to include revoked access records.
   */
  fastify.get<{ Querystring: { includeRevoked?: string } }>(
    '/',
    {
      schema: {
        tags: ['agent-clients'],
        summary: 'List agent client organisations',
        querystring: {
          type: 'object',
          properties: {
            includeRevoked: { type: 'string', enum: ['true', 'false'] },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, 'agent:client:read');

      const homeOrgId = auth.homeOrgId ?? auth.organisationId;
      const includeRevoked = request.query.includeRevoked === 'true';
      const service = new AgentClientService(fastify.prisma);

      try {
        const clients = await service.listClients(homeOrgId, includeRevoked);
        return reply.send({ clients });
      } catch (err) {
        if (err instanceof AgentClientError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  /**
   * GET /organisations/clients/:clientOrgId
   *
   * Get details of a specific client access record.
   */
  fastify.get<{ Params: { clientOrgId: string } }>(
    '/:clientOrgId',
    {
      schema: {
        tags: ['agent-clients'],
        summary: 'Get client access details',
        params: {
          type: 'object',
          required: ['clientOrgId'],
          properties: { clientOrgId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, 'agent:client:read');

      const homeOrgId = auth.homeOrgId ?? auth.organisationId;
      const service = new AgentClientService(fastify.prisma);

      try {
        const access = await service.getClientAccess(homeOrgId, request.params.clientOrgId);

        if (!access) {
          return reply.status(404).send({ error: 'Client access not found' });
        }

        return reply.send({ access });
      } catch (err) {
        if (err instanceof AgentClientError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  /**
   * POST /organisations/clients
   *
   * Grant agent access to a client organisation.
   */
  fastify.post<{ Body: unknown }>(
    '/',
    {
      schema: {
        tags: ['agent-clients'],
        summary: 'Grant agent access to client organisation',
        body: {
          type: 'object',
          required: ['clientOrganisationId', 'accessLevel'],
          properties: {
            clientOrganisationId: { type: 'string' },
            accessLevel: { type: 'string', enum: ['FULL', 'READ_ONLY', 'LIMITED'] },
            expiresAt: { type: 'string', format: 'date-time', nullable: true },
            notes: { type: 'string', nullable: true },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, 'agent:client:grant');

      const parsed = GrantAgentAccessSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation Error',
          details: parsed.error.issues,
        });
      }

      const homeOrgId = auth.homeOrgId ?? auth.organisationId;
      const service = new AgentClientService(fastify.prisma);

      try {
        const access = await service.grantAccess(homeOrgId, parsed.data, auth.userId, request.id);

        return reply.status(201).send({ access });
      } catch (err) {
        if (err instanceof AgentClientError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  /**
   * PATCH /organisations/clients/:clientOrgId
   *
   * Update access level, expiry, or notes for a client relationship.
   */
  fastify.patch<{ Params: { clientOrgId: string }; Body: unknown }>(
    '/:clientOrgId',
    {
      schema: {
        tags: ['agent-clients'],
        summary: 'Update client access level or expiry',
        params: {
          type: 'object',
          required: ['clientOrgId'],
          properties: { clientOrgId: { type: 'string' } },
        },
        body: {
          type: 'object',
          properties: {
            accessLevel: { type: 'string', enum: ['FULL', 'READ_ONLY', 'LIMITED'] },
            expiresAt: { type: ['string', 'null'], format: 'date-time' },
            notes: { type: ['string', 'null'] },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, 'agent:client:update');

      const parsed = UpdateAgentAccessSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation Error',
          details: parsed.error.issues,
        });
      }

      const homeOrgId = auth.homeOrgId ?? auth.organisationId;
      const service = new AgentClientService(fastify.prisma);

      try {
        const access = await service.updateAccess(
          homeOrgId,
          request.params.clientOrgId,
          parsed.data,
          auth.userId,
          request.id,
        );

        return reply.send({ access });
      } catch (err) {
        if (err instanceof AgentClientError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  /**
   * POST /organisations/clients/:clientOrgId/revoke
   *
   * Revoke agent access to a client organisation.
   */
  fastify.post<{ Params: { clientOrgId: string }; Body: unknown }>(
    '/:clientOrgId/revoke',
    {
      schema: {
        tags: ['agent-clients'],
        summary: 'Revoke agent access to client organisation',
        params: {
          type: 'object',
          required: ['clientOrgId'],
          properties: { clientOrgId: { type: 'string' } },
        },
        body: {
          type: 'object',
          properties: {
            reason: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, 'agent:client:revoke');

      const parsed = RevokeAgentAccessSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation Error',
          details: parsed.error.issues,
        });
      }

      const homeOrgId = auth.homeOrgId ?? auth.organisationId;
      const service = new AgentClientService(fastify.prisma);

      try {
        await service.revokeAccess(
          homeOrgId,
          request.params.clientOrgId,
          auth.userId,
          parsed.data.reason,
          request.id,
        );

        return reply.send({ message: 'Access revoked successfully' });
      } catch (err) {
        if (err instanceof AgentClientError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        throw err;
      }
    },
  );
}
