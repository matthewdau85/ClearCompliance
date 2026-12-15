// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * RLS cross-tenant integration tests — REAL POSTGRES ONLY.
 *
 * These tests prove the database itself (not just the Prisma middleware)
 * blocks cross-tenant access. They use RAW SQL deliberately: raw queries
 * bypass the Prisma middleware, so a pass here means the RLS policy —
 * not the middleware — did the blocking. That is the whole point of
 * this file.
 *
 * They are SKIPPED unless TEST_DATABASE_URL points at a real Postgres
 * database with the project migrations applied (staging). They must
 * NEVER run against a production database: they create and delete
 * organisations and employee rows.
 *
 * Run on staging:
 *   TEST_DATABASE_URL=postgresql://... vitest run rlsCrossTenant.test.ts
 *
 * BLOCKED FOR STAGING VERIFICATION: no staging Postgres exists in this
 * environment, so these tests have NOT been run. Do not merge this PR on
 * the strength of the mocked unit tests alone — the mocked tests prove
 * `withTenantTransaction` issues SET LOCAL; only these tests prove the
 * policies enforce it. See docs/assessments/RLS_ACTIVATION_PLAN.md §5.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { withTenantTransaction } from './rlsTransaction.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const describeOnPostgres = TEST_DATABASE_URL ? describe : describe.skip;

type EmployeeRow = { id: string };

describeOnPostgres('RLS cross-tenant (real Postgres)', () => {
  let prisma: PrismaClient;
  let orgA: string;
  let orgB: string;

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url: TEST_DATABASE_URL } } });
    const a = await prisma.organisation.create({ data: { name: 'rls-test-org-a' } });
    const b = await prisma.organisation.create({ data: { name: 'rls-test-org-b' } });
    orgA = a.id;
    orgB = b.id;
    // Seed one employee row for org A via raw SQL (bypasses middleware).
    await withTenantTransaction(prisma, orgA, async (tx) => {
      await tx.$executeRaw`
        INSERT INTO employees
          (id, "organisationId", "employeeNumber", "givenName", "familyName", "startDate", "tfnMasked")
        VALUES (gen_random_uuid()::text, ${orgA}, 'RLS-001', 'RLS', 'TestA', CURRENT_DATE, '*** 6782')`;
    });
  });

  afterAll(async () => {
    await prisma.$executeRaw`DELETE FROM employees WHERE "organisationId" IN (${orgA}, ${orgB})`;
    await prisma.organisation.deleteMany({ where: { id: { in: [orgA, orgB] } } });
    await prisma.$disconnect();
  });

  it('own-org transaction sees its own employee row', async () => {
    const rows = await withTenantTransaction(prisma, orgA, async (tx) =>
      tx.$queryRaw<EmployeeRow[]>`SELECT id FROM employees WHERE "organisationId" = ${orgA}`,
    );
    expect(rows.length).toBe(1);
  });

  it('cross-org transaction sees NO rows of the other org', async () => {
    const rows = await withTenantTransaction(prisma, orgB, async (tx) =>
      // Deliberately ask for org A's rows while scoped to org B.
      tx.$queryRaw<EmployeeRow[]>`SELECT id FROM employees WHERE "organisationId" = ${orgA}`,
    );
    expect(rows.length).toBe(0);
  });

  it('cross-org raw write is rejected by the policy WITH CHECK', async () => {
    await expect(
      withTenantTransaction(prisma, orgB, async (tx) =>
        tx.$executeRaw`
          INSERT INTO employees
            (id, "organisationId", "employeeNumber", "givenName", "familyName", "startDate", "tfnMasked")
          VALUES (gen_random_uuid()::text, ${orgA}, 'RLS-002', 'RLS', 'CrossWrite', CURRENT_DATE, '*** 6782')`,
      ),
    ).rejects.toThrow();
  });

  it('unscoped session sees rows (documents current FAIL-OPEN behaviour)', async () => {
    // No withTenantTransaction, no app.current_org: the fail-open predicate
    // reduces to organisationId = organisationId and the row is visible.
    // This test documents the CURRENT behaviour. It is expected to FAIL
    // once the fail-closed policies are activated — at that point delete
    // this test and replace it with an assertion that the unscoped read
    // returns zero rows. See RLS_ACTIVATION_PLAN.md §4.
    const rows = await prisma.$queryRaw<EmployeeRow[]>`
      SELECT id FROM employees WHERE "organisationId" = ${orgA}`;
    expect(rows.length).toBe(1);
  });
});
