import Fastify from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { sbrRoutes } from './sbr.js';

describe('SBR route safety fence', () => {
  const apps: Array<ReturnType<typeof Fastify>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  it.each([
    ['GET', '/sbr/submissions'],
    ['POST', '/sbr/queue/bas'],
    ['POST', '/sbr/queue/stp'],
    ['POST', '/sbr/credentials'],
    ['DELETE', '/sbr/credentials'],
    ['POST', '/sbr/callback'],
    ['POST', '/sbr/preview/stp-xml'],
  ] as const)('%s %s fails closed while SBR is disabled', async (method, url) => {
    const app = Fastify() as any;
    apps.push(app);
    app.decorate('prisma', {});
    await app.register(sbrRoutes);
    await app.ready();

    const response = await app.inject({ method, url, payload: {} });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({
      code: 'SBR_CAPABILITY_DISABLED',
      error: 'SBR capability disabled',
    });
  });
});
