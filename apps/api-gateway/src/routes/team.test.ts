import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { teamRoutes } from './team.js';
import { errorHandler } from '../middleware/errorHandler.js';

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(() => ({
    emitAuditEvent: vi.fn().mockResolvedValue(undefined),
  })),
}));

vi.mock('../services/emailService.js', () => ({
  EmailService: vi.fn().mockImplementation(() => ({
    sendTeamInvite: vi.fn().mockResolvedValue(undefined),
  })),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const ORG_ID = 'org-1';
const USER_ID = 'user-admin-1';
const NOW = new Date('2026-02-27T00:00:00.000Z');

function createPrismaMock() {
  return {
    user: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    organisation: {
      findUnique: vi.fn().mockResolvedValue({ id: ORG_ID, name: 'Test Org' }),
    },
  };
}

function createApp(
  prismaMock: ReturnType<typeof createPrismaMock>,
  role = 'ADMIN',
  userId = USER_ID,
): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', prismaMock);
  app.setErrorHandler(errorHandler);
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: ORG_ID, userId, role };
  });
  app.register(teamRoutes);
  return app;
}

const mockMember = {
  id: 'user-member-1',
  email: 'member@test.com',
  name: 'Test Member',
  role: 'MEMBER',
  isActive: true,
  mfaEnabled: false,
  mfaRequired: false,
  createdAt: NOW,
  updatedAt: NOW,
};

describe('Team Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  describe('GET /team/members', () => {
    it('returns list of team members', async () => {
      prismaMock.user.findMany.mockResolvedValue([mockMember]);

      const res = await app.inject({ method: 'GET', url: '/team/members' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.members).toHaveLength(1);
      expect(body.members[0].email).toBe('member@test.com');
      expect(body.members[0].role).toBe('MEMBER');
    });

    it('returns empty list when no members', async () => {
      prismaMock.user.findMany.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/team/members' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).members).toEqual([]);
    });

    it('queries users scoped to the organisation', async () => {
      prismaMock.user.findMany.mockResolvedValue([]);

      await app.inject({ method: 'GET', url: '/team/members' });

      expect(prismaMock.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { organisationId: ORG_ID },
          orderBy: { createdAt: 'asc' },
        }),
      );
    });
  });

  describe('POST /team/invite', () => {
    it('creates a new member and returns 201', async () => {
      prismaMock.user.findUnique.mockResolvedValueOnce(null); // No existing user
      prismaMock.user.create.mockResolvedValue({
        ...mockMember,
        id: 'user-new-1',
        email: 'new@test.com',
        name: 'New User',
      });
      // For inviter lookup
      prismaMock.user.findUnique.mockResolvedValueOnce({ email: 'admin@test.com' });

      const res = await app.inject({
        method: 'POST',
        url: '/team/invite',
        payload: {
          email: 'new@test.com',
          name: 'New User',
          role: 'MEMBER',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.member.email).toBe('new@test.com');
    });

    it('returns 409 when user email already exists', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ id: 'existing', email: 'exists@test.com' });

      const res = await app.inject({
        method: 'POST',
        url: '/team/invite',
        payload: {
          email: 'exists@test.com',
          name: 'Existing User',
          role: 'MEMBER',
        },
      });

      expect(res.statusCode).toBe(409);
      expect(JSON.parse(res.body).error).toBe('Conflict');
    });

    it('returns 403 when role hierarchy is violated', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/team/invite',
        payload: {
          email: 'new@test.com',
          name: 'New Owner',
          role: 'OWNER',
        },
      });

      // ADMIN cannot invite OWNER
      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.body).error).toBe('Forbidden');
    });

    it('rejects MEMBER role (no ORG_USERS_MANAGE permission)', async () => {
      const memberApp = createApp(prismaMock, 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'POST',
        url: '/team/invite',
        payload: {
          email: 'new@test.com',
          name: 'New User',
          role: 'MEMBER',
        },
      });

      expect(res.statusCode).toBe(403);
    });
  });

  describe('PATCH /team/members/:userId', () => {
    it('updates a member role', async () => {
      prismaMock.user.findFirst.mockResolvedValue({
        ...mockMember,
        id: 'user-member-1',
        role: 'MEMBER',
      });
      prismaMock.user.update.mockResolvedValue({
        ...mockMember,
        id: 'user-member-1',
        role: 'ADMIN',
      });

      const ownerApp = createApp(prismaMock, 'OWNER');
      await ownerApp.ready();

      const res = await ownerApp.inject({
        method: 'PATCH',
        url: '/team/members/user-member-1',
        payload: { role: 'ADMIN' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.member.role).toBe('ADMIN');
    });

    it('returns 400 when trying to change own role', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/team/members/${USER_ID}`,
        payload: { role: 'MEMBER' },
      });

      expect(res.statusCode).toBe(400);
      expect(JSON.parse(res.body).message).toContain('cannot change your own role');
    });

    it('returns 404 when target user not found', async () => {
      prismaMock.user.findFirst.mockResolvedValue(null);

      const res = await app.inject({
        method: 'PATCH',
        url: '/team/members/nonexistent',
        payload: { name: 'Updated Name' },
      });

      expect(res.statusCode).toBe(404);
      expect(JSON.parse(res.body).error).toBe('Not Found');
    });

    it('returns 403 when role hierarchy violated for role change', async () => {
      prismaMock.user.findFirst.mockResolvedValue({
        ...mockMember,
        id: 'user-owner-1',
        role: 'OWNER',
      });

      // ADMIN cannot change role of OWNER
      const res = await app.inject({
        method: 'PATCH',
        url: '/team/members/user-owner-1',
        payload: { role: 'MEMBER' },
      });

      expect(res.statusCode).toBe(403);
    });

    it('rejects MEMBER role (no ORG_USERS_MANAGE permission)', async () => {
      const memberApp = createApp(prismaMock, 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'PATCH',
        url: '/team/members/user-member-1',
        payload: { name: 'Updated' },
      });

      expect(res.statusCode).toBe(403);
    });
  });

  describe('DELETE /team/members/:userId', () => {
    it('removes a member', async () => {
      prismaMock.user.findFirst.mockResolvedValue({
        ...mockMember,
        id: 'user-member-1',
        role: 'MEMBER',
      });
      prismaMock.user.delete.mockResolvedValue({});

      const res = await app.inject({
        method: 'DELETE',
        url: '/team/members/user-member-1',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.success).toBe(true);
      expect(body.message).toBe('Member removed from organisation');
    });

    it('returns 400 when trying to remove self', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/team/members/${USER_ID}`,
      });

      expect(res.statusCode).toBe(400);
      expect(JSON.parse(res.body).message).toContain('cannot remove yourself');
    });

    it('returns 404 when target user not found', async () => {
      prismaMock.user.findFirst.mockResolvedValue(null);

      const res = await app.inject({
        method: 'DELETE',
        url: '/team/members/nonexistent',
      });

      expect(res.statusCode).toBe(404);
    });

    it('returns 403 when role hierarchy violated', async () => {
      prismaMock.user.findFirst.mockResolvedValue({
        ...mockMember,
        id: 'user-owner-1',
        role: 'OWNER',
      });

      // ADMIN cannot remove OWNER
      const res = await app.inject({
        method: 'DELETE',
        url: '/team/members/user-owner-1',
      });

      expect(res.statusCode).toBe(403);
    });

    it('rejects MEMBER role (no ORG_USERS_MANAGE permission)', async () => {
      const memberApp = createApp(prismaMock, 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'DELETE',
        url: '/team/members/user-member-1',
      });

      expect(res.statusCode).toBe(403);
    });
  });
});
