/**
 * Organisation Management Routes
 *
 * Handles multi-org access for tax agents: list accessible orgs and switch context.
 */

import type { FastifyInstance } from 'fastify';
import { loadConfigOrExit } from '@clearcompliance/shared';
import { requireAuth } from '../middleware/auth.js';
import { AuthService } from '../services/authService.js';
import { AuditLogService } from '../services/auditLogService.js';

const config = loadConfigOrExit();

export async function organisationsRoutes(fastify: FastifyInstance) {
  // Create AuthService once at registration time (6.4j optimisation)
  const jwtSecret = config.security.jwtSecret;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required for authentication');
  }
  const cachedAuthService = new AuthService(
    fastify.prisma,
    jwtSecret,
    '15m',
    7,
    config.security.jwtSecretPrevious,
  );
  /**
   * GET /organisations/accessible
   *
   * Returns all organisations the user can access:
   * - Their home organisation (always)
   * - Client organisations with active agent access (AGENT role only)
   */
  fastify.get(
    '/accessible',
    {
      schema: {
        tags: ['organisations'],
        summary: 'List accessible organisations for current user',
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const homeOrgId = auth.homeOrgId ?? auth.organisationId;

      const homeOrg = await fastify.prisma.organisation.findUnique({
        where: { id: homeOrgId },
        select: {
          id: true,
          name: true,
          organisationType: true,
          abn: true,
          acn: true,
        },
      });

      if (!homeOrg) {
        return reply.status(404).send({ error: 'Not Found', message: 'Organisation not found' });
      }

      const organisations: Array<{
        id: string;
        name: string;
        organisationType: string;
        abn: string | null;
        acn: string | null;
        isHomeOrganisation: boolean;
        accessLevel: string | null;
        accessGrantedAt: string | null;
      }> = [
        {
          ...homeOrg,
          isHomeOrganisation: true,
          accessLevel: null,
          accessGrantedAt: null,
        },
      ];

      if (auth.role === 'AGENT') {
        const agentAccess = await fastify.prisma.agentClientAccess.findMany({
          where: {
            agentOrganisationId: homeOrgId,
            revokedAt: null,
          },
          include: {
            clientOrganisation: {
              select: {
                id: true,
                name: true,
                organisationType: true,
                abn: true,
                acn: true,
              },
            },
          },
          orderBy: { grantedAt: 'desc' },
        });

        for (const access of agentAccess) {
          // Skip expired access
          if (access.expiresAt && access.expiresAt < new Date()) continue;

          organisations.push({
            ...access.clientOrganisation,
            isHomeOrganisation: false,
            accessLevel: access.accessLevel,
            accessGrantedAt: access.grantedAt.toISOString(),
          });
        }
      }

      return reply.send({ organisations });
    },
  );

  /**
   * POST /organisations/switch/:targetOrgId
   *
   * Generates a new JWT with the target organisation context.
   * Requires AGENT role + active AgentClientAccess for non-home orgs.
   */
  fastify.post<{ Params: { targetOrgId: string } }>(
    '/switch/:targetOrgId',
    {
      schema: {
        tags: ['organisations'],
        summary: 'Switch active organisation context',
        params: {
          type: 'object',
          properties: {
            targetOrgId: { type: 'string' },
          },
          required: ['targetOrgId'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const homeOrgId = auth.homeOrgId ?? auth.organisationId;
      const { targetOrgId } = request.params;

      const authService = cachedAuthService;

      // Switching back to home org
      if (targetOrgId === homeOrgId) {
        const token = authService.generateAccessToken(auth.userId, homeOrgId, auth.role);
        return reply.send({
          accessToken: token,
          targetOrganisationId: homeOrgId,
          accessLevel: null,
          message: 'Switched to home organisation',
        });
      }

      // Switching to client org — requires AGENT role
      if (auth.role !== 'AGENT') {
        return reply.status(403).send({
          error: 'Forbidden',
          message: 'Only AGENT users can switch to other organisations',
        });
      }

      const access = await fastify.prisma.agentClientAccess.findUnique({
        where: {
          agent_client_unique: {
            agentOrganisationId: homeOrgId,
            clientOrganisationId: targetOrgId,
          },
        },
      });

      if (!access || access.revokedAt) {
        return reply
          .status(403)
          .send({ error: 'Forbidden', message: 'You do not have access to this organisation' });
      }

      // Check expiry
      if (access.expiresAt && access.expiresAt < new Date()) {
        return reply
          .status(403)
          .send({ error: 'Forbidden', message: 'Access to this organisation has expired' });
      }

      const targetOrg = await fastify.prisma.organisation.findUnique({
        where: { id: targetOrgId },
        select: { id: true, name: true },
      });

      if (!targetOrg) {
        return reply
          .status(404)
          .send({ error: 'Not Found', message: 'Target organisation not found' });
      }

      // Generate JWT with client org context + agent's home org for auth middleware
      const token = authService.generateAccessToken(auth.userId, targetOrgId, auth.role, {
        homeOrg: homeOrgId,
        accessLevel: access.accessLevel,
      });

      // Audit the org switch in the client's audit log
      try {
        const auditService = new AuditLogService(fastify.prisma);
        await auditService.emitAuditEvent({
          organisationId: targetOrgId,
          entityType: 'AgentClientAccess',
          entityId: access.id,
          action: 'ACCESS',
          actorUserId: auth.userId,
          requestId: request.id,
          metadata: {
            eventType: 'ORG_SWITCH',
            agentOrganisationId: homeOrgId,
            accessLevel: access.accessLevel,
          },
        });
      } catch {
        // Audit failure should not block the switch
        fastify.log.warn('Failed to emit audit event for org switch');
      }

      return reply.send({
        accessToken: token,
        targetOrganisationId: targetOrgId,
        accessLevel: access.accessLevel,
        message: `Switched to ${targetOrg.name}`,
      });
    },
  );
}
