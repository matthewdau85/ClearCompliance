// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, beforeEach } from 'vitest';
import Fastify from 'fastify';
import { requestLoggerMiddleware, getRequestLog, clearRequestLog } from './requestLogger.js';

describe('requestLoggerMiddleware', () => {
  beforeEach(() => {
    clearRequestLog();
  });

  it('should log a completed request', async () => {
    const app = Fastify();
    app.addHook('preHandler', async (request) => {
      (request as any).auth = { organisationId: 'org-1', userId: 'user-1' };
      (request as any).requestId = 'req-123';
    });
    app.addHook('onResponse', requestLoggerMiddleware);
    app.get('/test', async () => ({ ok: true }));
    await app.ready();

    await app.inject({ method: 'GET', url: '/test' });

    const log = getRequestLog();
    expect(log).toHaveLength(1);
    expect(log[0].method).toBe('GET');
    expect(log[0].url).toBe('/test');
    expect(log[0].statusCode).toBe(200);
    expect(log[0].organisationId).toBe('org-1');
    expect(log[0].userId).toBe('user-1');
    expect(log[0].requestId).toBe('req-123');
    expect(log[0].durationMs).toBeGreaterThanOrEqual(0);
  });

  it('should skip health check requests', async () => {
    const app = Fastify();
    app.addHook('onResponse', requestLoggerMiddleware);
    app.get('/health', async () => ({ ok: true }));
    await app.ready();

    await app.inject({ method: 'GET', url: '/health' });

    expect(getRequestLog()).toHaveLength(0);
  });

  it('should log error responses', async () => {
    const app = Fastify();
    app.addHook('onResponse', requestLoggerMiddleware);
    app.get('/fail', async (_req, reply) => {
      reply.status(404);
      return { error: 'Not found' };
    });
    await app.ready();

    await app.inject({ method: 'GET', url: '/fail' });

    const log = getRequestLog();
    expect(log).toHaveLength(1);
    expect(log[0].statusCode).toBe(404);
  });

  it('should return most recent entries first', async () => {
    const app = Fastify();
    app.addHook('onResponse', requestLoggerMiddleware);
    app.get('/a', async () => ({ route: 'a' }));
    app.get('/b', async () => ({ route: 'b' }));
    await app.ready();

    await app.inject({ method: 'GET', url: '/a' });
    await app.inject({ method: 'GET', url: '/b' });

    const log = getRequestLog();
    expect(log).toHaveLength(2);
    expect(log[0].url).toBe('/b');
    expect(log[1].url).toBe('/a');
  });

  it('should respect limit parameter', async () => {
    const app = Fastify();
    app.addHook('onResponse', requestLoggerMiddleware);
    app.get('/x', async () => ({ ok: true }));
    await app.ready();

    await app.inject({ method: 'GET', url: '/x' });
    await app.inject({ method: 'GET', url: '/x' });
    await app.inject({ method: 'GET', url: '/x' });

    expect(getRequestLog(2)).toHaveLength(2);
  });

  it('should clear log', async () => {
    const app = Fastify();
    app.addHook('onResponse', requestLoggerMiddleware);
    app.get('/y', async () => ({ ok: true }));
    await app.ready();

    await app.inject({ method: 'GET', url: '/y' });
    expect(getRequestLog()).toHaveLength(1);

    clearRequestLog();
    expect(getRequestLog()).toHaveLength(0);
  });
});
