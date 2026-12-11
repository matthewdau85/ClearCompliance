// Proprietary and confidential. Unauthorized copying is prohibited.

import { afterEach, describe, expect, it, vi } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import { regulatorRoutes } from './regulator.js';
import {
  getTenantContext,
  setTenantContext,
  setAccessLevel,
  tenantIsolationMiddleware,
} from '../middleware/tenantIsolation.js';

vi.mock('../services/evidenceService.js', () => ({ EvidenceService: class {} }));
vi.mock('../services/regulatorTokenService.js', () => ({
  RegulatorTokenService: class {
    async validateToken(token: string) {
      await new Promise<void>((resolve) => setImmediate(resolve));
      const tenants: Record<string, string> = { rgtr_a: 'org-a', rgtr_b: 'org-b' };
      const organisationId = tenants[token];
      return organisationId
        ? { valid: true, token: { id: token, organisationId, name: 'Test token' } }
        : { valid: false, reason: 'Invalid token' };
    }
    async recordAccess(_id: string, organisationId: string) {
      expect(getTenantContext()).toBe(organisationId);
      await Promise.resolve();
    }
  },
}));

const apps: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  setTenantContext(null);
  setAccessLevel(null);
});

describe('regulator handler tenant scope across Fastify hooks', () => {
  it('isolates concurrent validated tenants and rejects missing or invalid tokens', async () => {
    const app = Fastify();
    apps.push(app);
    const queries: string[] = [];
    app.decorate('prisma', {
      period: {
        findMany: async (args: unknown) => {
          await new Promise<void>((resolve) => setImmediate(resolve));
          const organisationId = getTenantContext();
          expect(organisationId).not.toBeNull();
          const result = await tenantIsolationMiddleware(
            { model: 'Period', action: 'findMany', args } as any,
            async (params) => {
              expect(params.args.where.organisationId).toBe(organisationId);
              queries.push(organisationId!);
              return [];
            },
          );
          return result;
        },
      },
    } as any);
    app.addHook('preHandler', async () => {
      setTenantContext(null);
      setAccessLevel(null);
    });
    await app.register(regulatorRoutes);
    await app.ready();

    const responses = await Promise.all(
      ['a', 'b'].flatMap((tenant) =>
        Array.from({ length: 4 }, () =>
          app.inject({
            method: 'GET',
            url: '/regulator/periods',
            headers: { authorization: `Bearer rgtr_${tenant}`, 'x-organisation-id': 'forged' },
          }),
        ),
      ),
    );
    for (const response of responses) {
      expect(response.statusCode, response.body).toBe(200);
      expect(response.json()).toEqual({ periods: [] });
    }
    expect(queries.filter((org) => org === 'org-a')).toHaveLength(4);
    expect(queries.filter((org) => org === 'org-b')).toHaveLength(4);
    for (const authorization of [undefined, 'Bearer rgtr_invalid']) {
      const response = await app.inject({
        method: 'GET',
        url: '/regulator/periods',
        headers: authorization ? { authorization } : {},
      });
      expect(response.statusCode).toBe(401);
    }
    expect(queries).toHaveLength(8);
    expect(getTenantContext()).toBeNull();
  });
});
