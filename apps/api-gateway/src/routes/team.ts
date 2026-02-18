/**
 * Team Management Routes
 *
 * GET    /team/members          — List all users in the org
 * POST   /team/invite           — Invite a new user (create directly, mock mode)
 * PATCH  /team/members/:userId  — Update a member's role
 * DELETE /team/members/:userId  — Remove (deactivate) a member
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { Action, type Role } from '@clearcompliance/shared';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AuditLogService } from '../services/auditLogService.js';
import { EmailService } from '../services/emailService.js';

const InviteSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(200),
  role: z.enum(['OWNER', 'ADMIN', 'MEMBER', 'AGENT', 'REGULATOR_READONLY']),
});

const UpdateMemberSchema = z.object({
  role: z.enum(['OWNER', 'ADMIN', 'MEMBER', 'AGENT', 'REGULATOR_READONLY']).optional(),
  name: z.string().min(1).max(200).optional(),
});

export async function teamRoutes(fastify: FastifyInstance) {
  /**
   * GET /team/members
   *
   * List all users in the authenticated user's organisation.
   * Any authenticated user can list members.
   */
  fastify.get(
    '/team/members',
    {
      schema: {
        tags: ['team'],
        summary: 'List all team members in the organisation',
      },
    },
    async (request) => {
      const auth = requireAuth(request);

      const users = await fastify.prisma.user.findMany({
        where: { organisationId: auth.organisationId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: 'asc' },
      });

      const members = users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        createdAt: u.createdAt.toISOString(),
        updatedAt: u.updatedAt.toISOString(),
      }));

      return { members };
    },
  );

  /**
   * POST /team/invite
   *
   * Invite a new user to the organisation.
   * In mock mode, creates the User record directly (skip email token flow).
   * Sends a welcome email via EmailService (logged, not actually sent).
   * RBAC: OWNER or ADMIN only (ORG_USERS_MANAGE).
   */
  fastify.post(
    '/team/invite',
    {
      schema: {
        tags: ['team'],
        summary: 'Invite a new team member',
        body: {
          type: 'object',
          properties: {
            email: { type: 'string', format: 'email' },
            name: { type: 'string' },
            role: {
              type: 'string',
              enum: ['OWNER', 'ADMIN', 'MEMBER', 'AGENT', 'REGULATOR_READONLY'],
            },
          },
          required: ['email', 'name', 'role'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.ORG_USERS_MANAGE);
      const body = InviteSchema.parse(request.body);

      // Check if user with this email already exists
      const existing = await fastify.prisma.user.findUnique({
        where: { email: body.email },
      });

      if (existing) {
        return reply.status(409).send({
          error: 'Conflict',
          message: 'A user with this email already exists',
        });
      }

      // Create user directly (mock mode - skip email verification token)
      // Generate a temporary password hash (user will need to set password on first login)
      const tempPassword = `temp_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const passwordHash = await bcrypt.hash(tempPassword, 12);

      const user = await fastify.prisma.user.create({
        data: {
          email: body.email,
          name: body.name,
          passwordHash,
          role: body.role,
          organisationId: auth.organisationId,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      // Emit audit event
      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'User',
        entityId: user.id,
        action: 'CREATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: {
          invitedEmail: body.email,
          invitedRole: body.role,
          invitedName: body.name,
        },
      });

      // Send welcome/invite email via EmailService (logged, not actually sent)
      try {
        const emailService = new EmailService(fastify.prisma);

        // Get inviter's email and org name for the invite email
        const inviter = await fastify.prisma.user.findUnique({
          where: { id: auth.userId },
          select: { email: true },
        });
        const org = await fastify.prisma.organisation.findUnique({
          where: { id: auth.organisationId },
          select: { name: true },
        });

        await emailService.sendTeamInvite(
          body.email,
          org?.name ?? 'ClearCompliance',
          inviter?.email ?? 'Administrator',
          body.role,
          auth.organisationId,
          auth.userId,
        );
      } catch {
        // Email failure should not block user creation
        fastify.log.warn('Failed to send team invite email');
      }

      return reply.status(201).send({
        member: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        },
      });
    },
  );

  /**
   * PATCH /team/members/:userId
   *
   * Update a member's role.
   * RBAC: OWNER only (ORG_USERS_MANAGE, but additional check: must be OWNER).
   * Cannot change own role.
   */
  fastify.patch<{ Params: { userId: string } }>(
    '/team/members/:userId',
    {
      schema: {
        tags: ['team'],
        summary: 'Update a team member',
        body: {
          type: 'object',
          properties: {
            role: {
              type: 'string',
              enum: ['OWNER', 'ADMIN', 'MEMBER', 'AGENT', 'REGULATOR_READONLY'],
            },
            name: { type: 'string', minLength: 1, maxLength: 200 },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.ORG_USERS_MANAGE);
      const { userId } = request.params;
      const body = UpdateMemberSchema.parse(request.body);

      // Only OWNER can change roles
      if (body.role && auth.role !== 'OWNER') {
        return reply.status(403).send({
          error: 'Forbidden',
          message: 'Only the organisation owner can change member roles',
        });
      }

      // Cannot change own role
      if (body.role && userId === auth.userId) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'You cannot change your own role',
        });
      }

      // Verify user exists in the same org
      const existing = await fastify.prisma.user.findFirst({
        where: { id: userId, organisationId: auth.organisationId },
      });

      if (!existing) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'User not found in this organisation',
        });
      }

      const changes: Record<string, { old: unknown; new: unknown }> = {};
      const data: { role?: Role; name?: string } = {};

      if (body.role && body.role !== existing.role) {
        changes.role = { old: existing.role, new: body.role };
        data.role = body.role;
      }
      if (body.name !== undefined && body.name !== existing.name) {
        changes.name = { old: existing.name, new: body.name };
        data.name = body.name;
      }

      const user = await fastify.prisma.user.update({
        where: { id: userId },
        data,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      // Emit audit event
      if (Object.keys(changes).length > 0) {
        const auditService = new AuditLogService(fastify.prisma);
        await auditService.emitAuditEvent({
          organisationId: auth.organisationId,
          entityType: 'User',
          entityId: user.id,
          action: 'UPDATE',
          actorUserId: auth.userId,
          requestId: request.id,
          changes,
        });
      }

      return {
        member: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        },
      };
    },
  );

  /**
   * DELETE /team/members/:userId
   *
   * Remove (deactivate) a member from the organisation.
   * RBAC: OWNER only (ORG_USERS_MANAGE, but additional check: must be OWNER).
   * Cannot remove self.
   */
  fastify.delete<{ Params: { userId: string } }>(
    '/team/members/:userId',
    {
      schema: {
        tags: ['team'],
        summary: 'Remove a team member from the organisation',
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.ORG_USERS_MANAGE);

      // Only OWNER can remove members
      if (auth.role !== 'OWNER') {
        return reply.status(403).send({
          error: 'Forbidden',
          message: 'Only the organisation owner can remove members',
        });
      }

      const { userId } = request.params;

      // Cannot remove self
      if (userId === auth.userId) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'You cannot remove yourself from the organisation',
        });
      }

      // Verify user exists in the same org
      const existing = await fastify.prisma.user.findFirst({
        where: { id: userId, organisationId: auth.organisationId },
      });

      if (!existing) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'User not found in this organisation',
        });
      }

      // Delete the user record
      // Note: In production, you might want to soft-delete or deactivate instead.
      // For now we do a hard delete since User is not in the soft-delete list.
      await fastify.prisma.user.delete({
        where: { id: userId },
      });

      // Emit audit event
      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'User',
        entityId: userId,
        action: 'DELETE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: {
          removedEmail: existing.email,
          removedRole: existing.role,
        },
      });

      return { success: true, message: 'Member removed from organisation' };
    },
  );
}
