import { describe, it, expect, vi, beforeEach } from 'vitest';
import Fastify from 'fastify';
import { dsarExportRoutes } from './dsarExport.js';

// Mock auth middleware
vi.mock('../middleware/auth.js', () => ({
  requireAuth: () => ({
    organisationId: 'org-1',
    userId: 'user-1',
    role: 'MEMBER',
  }),
}));

// Mock audit log service
vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(() => ({
    emitAuditEvent: vi.fn().mockResolvedValue(undefined),
  })),
}));

function buildMockPrisma() {
  return {
    user: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'MEMBER',
        isActive: true,
        mfaEnabled: false,
        mfaMethod: null,
        lastActivityAt: new Date('2026-02-27'),
        lastLoginAt: new Date('2026-02-27'),
        preferences: { tourCompleted: true },
        organisationId: 'org-1',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-02-27'),
      }),
    },
    auditLog: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'audit-1',
          action: 'CREATE',
          entityType: 'Period',
          entityId: 'period-1',
          createdAt: new Date('2026-02-27'),
        },
      ]),
    },
    organisation: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'org-1',
        name: 'Test Org',
        createdAt: new Date('2026-01-01'),
      }),
    },
    $executeRaw: vi.fn().mockResolvedValue(0),
  };
}

describe('DSAR export routes', () => {
  let app: ReturnType<typeof Fastify>;
  let mockPrisma: ReturnType<typeof buildMockPrisma>;

  beforeEach(async () => {
    app = Fastify();
    mockPrisma = buildMockPrisma();
    app.decorate('prisma', mockPrisma);
    await app.register(dsarExportRoutes);
    await app.ready();
  });

  it('GET /users/me/export returns user data export', async () => {
    const res = await app.inject({ method: 'GET', url: '/users/me/export' });
    expect(res.statusCode).toBe(200);

    const body = JSON.parse(res.payload);
    expect(body.dataSubject.email).toBe('test@example.com');
    expect(body.dataSubject.name).toBe('Test User');
    expect(body.organisation.name).toBe('Test Org');
    expect(body.activityLog.totalActions).toBe(1);
    expect(body.metadata.exportFormat).toBe('JSON');
  });

  it('sets Content-Disposition header for download', async () => {
    const res = await app.inject({ method: 'GET', url: '/users/me/export' });
    expect(res.headers['content-disposition']).toContain('attachment');
    expect(res.headers['content-disposition']).toContain('dsar-export-user-1.json');
  });

  it('excludes sensitive fields (passwordHash, mfaSecret)', async () => {
    const res = await app.inject({ method: 'GET', url: '/users/me/export' });
    const body = JSON.parse(res.payload);
    expect(body.dataSubject.passwordHash).toBeUndefined();
    expect(body.dataSubject.mfaSecret).toBeUndefined();
  });

  it('returns 404 when user not found', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    const res = await app.inject({ method: 'GET', url: '/users/me/export' });
    expect(res.statusCode).toBe(404);
  });
});
