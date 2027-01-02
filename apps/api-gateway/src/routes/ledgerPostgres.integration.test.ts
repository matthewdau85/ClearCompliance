// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import Fastify from 'fastify';
import jwt from 'jsonwebtoken';
import { expect, it, vi } from 'vitest';

it.skipIf(!process.env.AEGIS_TEST_DATABASE_URL)(
  'posts once, isolates tenants and rolls back failed audits in PostgreSQL',
  async () => {
    const url = process.env.AEGIS_TEST_DATABASE_URL!;
    const target = new URL(url);
    expect(target.hostname).toBe('localhost');
    // Historical migrations require public; permit it only inside an explicitly
    // named disposable local database. Never target an arbitrary public schema.
    const database = target.pathname.slice(1);
    const schema = target.searchParams.get('schema');
    expect([
      'aegis_rehearsal',
      'clearcompliance_test',
      'aegis_phase14_runtime',
      'aegis_phase15_public',
    ]).toContain(database);
    expect(
      schema === 'aegis_rehearsal' || (schema === 'public' && database !== 'aegis_phase14_runtime'),
    ).toBe(true);
    expect(process.env.NODE_ENV).toBe('test');
    const secret = randomUUID() + randomUUID();
    vi.stubEnv('JWT_SECRET', secret);
    vi.stubEnv('AEGIS_REHEARSAL', 'true');
    vi.stubEnv('DATABASE_URL', url);
    vi.stubEnv('TRUST_AUTH_HEADERS', 'false');
    const db = new PrismaClient({ datasourceUrl: url });
    const app = Fastify();
    let failAudit = false;
    let injected = false;
    db.$use(async (params, next) => {
      const result = await next(params);
      if (failAudit && params.model === 'AuditLog' && params.action === 'create') {
        injected = true;
        throw new Error('Simulated audit storage failure');
      }
      return result;
    });
    try {
      const { authMiddleware } = await import('../middleware/auth.js');
      const { idempotencyMiddleware } = await import('../middleware/idempotency.js');
      const { ledgersRoutes } = await import('./ledgers.js');
      const { allocationRoutes } = await import('./allocations.js');
      app.decorate('prisma', db);
      app.addHook('preHandler', authMiddleware);
      app.addHook('preHandler', idempotencyMiddleware);
      app.register(ledgersRoutes);
      app.register(allocationRoutes);
      async function fixture() {
        const { id: organisationId } = await db.organisation.create({
          data: { name: 'Synthetic rehearsal' },
        });
        const user = await db.user.create({
          data: { organisationId, email: randomUUID() + '@example.invalid', role: 'ADMIN' },
        });
        const account = await db.account.create({
          data: {
            organisationId,
            code: 'TAX-PAYGW',
            name: 'PAYGW',
            accountType: 'TAX_OBLIGATION',
            isDesignatedTaxAccount: true,
          },
        });
        const period = await db.period.create({
          data: {
            organisationId,
            periodType: 'QUARTERLY',
            startDate: new Date(Date.now() - 86400000),
            endDate: new Date(Date.now() + 86400000),
          },
        });
        return {
          organisationId,
          user,
          account,
          period,
          authorization:
            'Bearer ' + jwt.sign({ sub: user.id, org: organisationId }, secret, { expiresIn: 300 }),
        };
      }
      const a = await fixture(),
        b = await fixture();
      const where = { organisationId: a.organisationId };
      const counts = () =>
        Promise.all([
          db.ledgerEntry.count({ where }),
          db.auditLog.count({ where }),
          db.idempotencyRecord.count({ where }),
        ]);
      const post = (
        amountCents: number,
        accountId = a.account.id,
        authorization = a.authorization,
      ) =>
        app.inject({
          method: 'POST',
          url: '/ledger/entries',
          headers: { authorization, 'idempotency-key': 'synthetic-' + amountCents },
          payload: {
            accountId,
            periodId: a.period.id,
            entryType: 'FUNDING_ALLOCATED',
            amountCents,
          },
        });
      expect((await post(100, a.account.id, 'Bearer invalid')).statusCode).toBe(401);
      expect((await post(100, b.account.id)).statusCode).toBe(404);
      for (const accountId of [a.account.id, b.account.id]) {
        const preview = await app.inject({
          method: 'POST',
          url: '/allocations/validate-withdrawal',
          headers: { authorization: a.authorization, 'idempotency-key': randomUUID() },
          payload: { accountId, amountCents: 100, entryType: 'ADJUSTMENT' },
        });
        expect(preview.statusCode).toBe(200);
        expect(preview.json().allowed).toBe(false);
      }
      expect(await counts()).toEqual([0, 0, 0]);
      for (const [scenario, projectedGap] of [
        ['funded', 0],
        ['shortfall', 360000],
        ['correction', 30000],
        ['exception', null],
      ] as const) {
        const preview = await app.inject({
          method: 'POST',
          url: '/allocations/rehearse',
          headers: { authorization: a.authorization, 'idempotency-key': randomUUID() },
          payload: { scenario, decision: 'preview', withdrawalCents: 150000 },
        });
        expect(preview.statusCode, preview.body).toBe(200);
        expect(preview.json()).toMatchObject({ simulation: true, scenario, projectedGap });
      }
      const reversal = await app.inject({
        method: 'POST',
        url: '/ledger/entries',
        headers: { authorization: a.authorization, 'idempotency-key': randomUUID() },
        payload: {
          accountId: a.account.id,
          periodId: a.period.id,
          amountCents: -100,
          entryType: 'REVERSAL',
          metadata: { reversesEntryId: randomUUID() },
        },
      });
      expect(reversal.statusCode).toBe(403);
      expect(await counts()).toEqual([0, 0, 0]);
      failAudit = true;
      expect((await post(100)).statusCode).toBe(500);
      expect(injected).toBe(true);
      expect(await counts()).toEqual([0, 0, 0]);
      failAudit = false;
      const first = await post(100);
      expect(first.statusCode, first.body).toBe(201);
      expect((await post(100)).json().entry.id).toBe(first.json().entry.id);
      expect(await counts()).toEqual([1, 1, 1]);
      expect(await db.auditLog.findFirst({ where })).toMatchObject({
        actorUserId: a.user.id,
        entityId: first.json().entry.id,
      });
      const parallel = await Promise.all([post(200), post(200), post(200)]);
      expect(parallel.map((r) => r.statusCode)).toEqual([201, 201, 201]);
      expect(new Set(parallel.map((r) => r.json().entry.id)).size).toBe(1);
      expect(await counts()).toEqual([2, 2, 2]);
      const distinct = await Promise.all([post(300), post(400)]);
      expect(distinct.map((r) => r.statusCode)).toEqual([201, 201]);
      expect(await counts()).toEqual([4, 4, 4]);
      const { AuditLogService } = await import('../services/auditLogService.js');
      expect(await new AuditLogService(db).verifyChain(a.organisationId)).toMatchObject({
        valid: true,
        verifiedEvents: 4,
      });
      expect(await db.ledgerEntry.count({ where: { organisationId: b.organisationId } })).toBe(0);

      // Real PostgreSQL allocation lifecycle, including rollback and distinct runs.
      const c = await fixture();
      const gst = await db.account.create({
        data: {
          organisationId: c.organisationId,
          code: 'TAX-GST',
          name: 'GST',
          accountType: 'TAX_OBLIGATION',
          isDesignatedTaxAccount: true,
        },
      });
      const operating = await db.account.create({
        data: {
          organisationId: c.organisationId,
          code: 'OPERATING',
          name: 'Operating',
          accountType: 'OPERATING',
          isDesignatedTaxAccount: false,
        },
      });
      await db.ledgerEntry.create({
        data: {
          organisationId: c.organisationId,
          periodId: c.period.id,
          accountId: operating.id,
          entryType: 'GST_COLLECTED',
          amountCents: 10000,
          description: 'Synthetic source liability',
        },
      });
      const allocationPayload = {
        periodId: c.period.id,
        allocations: [{ taxType: 'GST', targetAccountId: gst.id, amountCents: 10000 }],
      };
      const execute = (payload = allocationPayload) =>
        app.inject({
          method: 'POST',
          url: '/allocations/execute',
          headers: { authorization: c.authorization, 'idempotency-key': randomUUID() },
          payload,
        });
      const reserveCount = () =>
        db.ledgerEntry.count({ where: { organisationId: c.organisationId, accountId: gst.id } });
      const allocationAuditCount = () =>
        db.auditLog.count({
          where: { organisationId: c.organisationId, entityType: 'Allocation' },
        });
      const crossTenant = await execute({
        ...allocationPayload,
        allocations: [{ ...allocationPayload.allocations[0]!, targetAccountId: b.account.id }],
      });
      expect(crossTenant.statusCode).toBe(422);
      expect(await reserveCount()).toBe(0);
      failAudit = true;
      injected = false;
      expect((await execute()).statusCode).toBe(500);
      expect(injected).toBe(true);
      expect(await reserveCount()).toBe(0);
      expect(await allocationAuditCount()).toBe(0);
      failAudit = false;
      const { AllocationService } = await import('../services/allocationService.js');
      const service = new AllocationService(db);
      const outcomes = await Promise.allSettled(
        ['distinct-run-a', 'distinct-run-b'].map((runId) =>
          service.executeAllocations(c.organisationId, {
            ...allocationPayload,
            actorUserId: c.user.id,
            runId,
          }),
        ),
      );
      expect(outcomes.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const refused = outcomes.find((r) => r.status === 'rejected');
      expect(refused).toMatchObject({
        status: 'rejected',
        reason: { reason: 'STALE_RECOMMENDATION' },
      });
      expect(await reserveCount()).toBe(1);
      expect(await allocationAuditCount()).toBe(1);
      const calculated = await service.calculateAllocations(c.organisationId, c.period.id);
      expect(calculated).toMatchObject({
        totalExpectedCents: 10000,
        totalAllocatedCents: 10000,
        totalGapCents: 0,
      });
      expect(await new AuditLogService(db).verifyChain(c.organisationId)).toMatchObject({
        valid: true,
        verifiedEvents: 1,
      });
    } finally {
      await app.close();
      await db.$disconnect();
      vi.unstubAllEnvs();
    }
  },
  30000,
);
