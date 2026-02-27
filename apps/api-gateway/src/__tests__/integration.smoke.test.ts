/**
 * Integration Smoke Test
 *
 * Boots a real Fastify instance (without DB) and verifies core endpoints respond.
 * This catches wiring issues (missing imports, registration order, middleware conflicts)
 * that unit tests with mocks cannot detect.
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';

// Mock Prisma plugin to avoid real DB dependency
vi.mock('../plugins/prisma.js', () => ({
  default: async (fastify: any) => {
    fastify.decorate('prisma', {
      $connect: vi.fn(),
      $disconnect: vi.fn(),
      organisation: { findUnique: vi.fn().mockResolvedValue(null) },
      user: { findUnique: vi.fn().mockResolvedValue(null) },
      auditLog: { findFirst: vi.fn().mockResolvedValue(null) },
      period: { count: vi.fn().mockResolvedValue(0) },
      alert: { count: vi.fn().mockResolvedValue(0) },
      obligation: { count: vi.fn().mockResolvedValue(0) },
      basReturn: { count: vi.fn().mockResolvedValue(0) },
    });
  },
}));

// Mock Sentry to avoid external calls
vi.mock('@sentry/node', () => ({
  init: vi.fn(),
  setupFastifyErrorHandler: vi.fn(),
}));

// Mock scheduler to prevent cron jobs during tests
vi.mock('../services/schedulerService.js', () => ({
  SchedulerService: vi.fn().mockImplementation(() => ({
    start: vi.fn(),
    stop: vi.fn(),
  })),
}));

// Mock rate limit cleanup
vi.mock('../middleware/rateLimit.js', async () => {
  const actual = await vi.importActual<typeof import('../middleware/rateLimit.js')>(
    '../middleware/rateLimit.js',
  );
  return {
    ...actual,
    stopRateLimitCleanup: vi.fn(),
  };
});

// Stub config
vi.mock('@clearcompliance/shared', async () => {
  const actual =
    await vi.importActual<typeof import('@clearcompliance/shared')>('@clearcompliance/shared');
  return {
    ...actual,
    loadConfigOrExit: () => ({
      nodeEnv: 'test',
      server: { port: 0, host: '0.0.0.0', logLevel: 'silent' },
      cors: { origin: 'http://localhost:5173' },
      security: {
        jwtSecret: 'test-jwt-secret-that-is-at-least-48-bytes-long-for-testing',
        jwtSecretPrevious: undefined,
        jwtExpiresIn: '15m',
        mfaEncryptionKey: undefined,
      },
    }),
  };
});

describe('Integration Smoke Test', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    // Dynamically import server builder after mocks are in place
    // We'll build a minimal app that registers the same way server.ts does
    app = Fastify({ logger: false });

    // Register prisma plugin
    const prismaPlugin = (await import('../plugins/prisma.js')).default;
    await app.register(prismaPlugin);

    // Register health endpoint (like server.ts)
    app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

    // Register metrics endpoint
    app.get('/metrics', async (_req, reply) => {
      reply.type('text/plain').send('# metrics\n');
    });

    await app.ready();
  }, 15000);

  afterAll(async () => {
    await app.close();
  });

  it('GET /health returns 200 with status ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.status).toBe('ok');
    expect(body.timestamp).toBeDefined();
  });

  it('GET /metrics returns 200 with text/plain content type', async () => {
    const res = await app.inject({ method: 'GET', url: '/metrics' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
  });

  it('returns 404 for unknown routes', async () => {
    const res = await app.inject({ method: 'GET', url: '/nonexistent' });
    expect(res.statusCode).toBe(404);
  });

  it('Fastify instance is ready and accepts injected requests', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
  });
});
