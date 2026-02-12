/**
 * Organisation Management Routes
 *
 * Handles multi-org access for tax agents
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { sendError, sendSuccess } from '../lib/response.js';

const GetAccessibleOrganisationsResponseSchema = z.object({
  organisations: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      organisationType: z.enum(['CUSTOMER', 'AGENT']),
      abn: z.string().nullable(),
      acn: z.string().nullable(),
      isHomeOrganisation: z.boolean(),
      accessLevel: z.string().nullable(),
      accessGrantedAt: z.string().nullable(),
    }),
  ),
});

export type GetAccessibleOrganisationsResponse = z.infer<
  typeof GetAccessibleOrganisationsResponseSchema
>;

export async function organisationsRoutes(server: FastifyInstance) {
  /**
   * GET /organisations/accessible
   *
   * Returns list of all organisations the user can access:
   * - Their home organisation
   * - Any client organisations they have agent access to (if they're an AGENT role)
   */
  server.get(
    '/accessible',
    {
      onRequest: [authenticateJWT],
    },
    async (request, reply) => {
      try {
        const { userId, organisationId, role } = request.user!;

        // Get user's home organisation
        const homeOrg = await server.prisma.organisation.findUnique({
          where: { id: organisationId },
          select: {
            id: true,
            name: true,
            organisationType: true,
            abn: true,
            acn: true,
          },
        });

        if (!homeOrg) {
          return sendError(reply, 404, 'Organisation not found');
        }

        const organisations: GetAccessibleOrganisationsResponse['organisations'] = [
          {
            ...homeOrg,
            isHomeOrganisation: true,
            accessLevel: null,
            accessGrantedAt: null,
          },
        ];

        // If user is an AGENT, include client organisations they have access to
        if (role === 'AGENT') {
          const agentAccess = await server.prisma.agentClientAccess.findMany({
            where: {
              agentOrganisationId: organisationId,
              revokedAt: null, // Only active access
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
            orderBy: {
              grantedAt: 'desc',
            },
          });

          for (const access of agentAccess) {
            organisations.push({
              ...access.clientOrganisation,
              isHomeOrganisation: false,
              accessLevel: access.accessLevel,
              accessGrantedAt: access.grantedAt.toISOString(),
            });
          }
        }

        return sendSuccess(reply, { organisations });
      } catch (error) {
        server.log.error({ error }, 'Error fetching accessible organisations');
        return sendError(reply, 500, 'Internal server error');
      }
    },
  );

  /**
   * POST /organisations/switch/:targetOrgId
   *
   * Generates a new JWT token with the target organisation context.
   * Only works if:
   * - User is switching to their home org, OR
   * - User is an AGENT with active access to the target client org
   */
  server.post(
    '/switch/:targetOrgId',
    {
      onRequest: [authenticateJWT],
      schema: {
        params: z.object({
          targetOrgId: z.string().cuid(),
        }),
      },
    },
    async (request, reply) => {
      try {
        const { userId, organisationId: homeOrgId, role, email } = request.user!;
        const { targetOrgId } = request.params as { targetOrgId: string };

        // Check if switching to home org
        if (targetOrgId === homeOrgId) {
          // Generate new token with home org context
          const newToken = server.jwt.sign({
            userId,
            email,
            role,
            organisationId: homeOrgId,
          });

          return sendSuccess(reply, {
            accessToken: newToken,
            targetOrganisationId: homeOrgId,
            message: 'Switched to home organisation',
          });
        }

        // If not switching to home org, verify agent access
        if (role !== 'AGENT') {
          return sendError(reply, 403, 'Only AGENT users can switch to other organisations');
        }

        // Verify active agent access exists
        const access = await server.prisma.agentClientAccess.findUnique({
          where: {
            agent_client_unique: {
              agentOrganisationId: homeOrgId,
              clientOrganisationId: targetOrgId,
            },
          },
        });

        if (!access || access.revokedAt) {
          return sendError(reply, 403, 'You do not have access to this organisation');
        }

        // Verify target org exists
        const targetOrg = await server.prisma.organisation.findUnique({
          where: { id: targetOrgId },
        });

        if (!targetOrg) {
          return sendError(reply, 404, 'Target organisation not found');
        }

        // Generate new token with target org context
        const newToken = server.jwt.sign({
          userId,
          email,
          role,
          organisationId: targetOrgId,
        });

        return sendSuccess(reply, {
          accessToken: newToken,
          targetOrganisationId: targetOrgId,
          message: `Switched to ${targetOrg.name}`,
        });
      } catch (error) {
        server.log.error({ error }, 'Error switching organisation');
        return sendError(reply, 500, 'Internal server error');
      }
    },
  );
}
