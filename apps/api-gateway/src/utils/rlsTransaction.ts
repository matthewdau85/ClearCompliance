// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Database-level tenant enforcement via PostgreSQL Row-Level Security (RLS).
 *
 * WHY THIS FILE EXISTS (gap 4, audit fix B1):
 * The RLS policies created by migrations 20260205100000,
 * 20260214000000 and 20260220100000 key off the `app.current_org` session
 * variable — but no application code ever set it. The policies are
 * fail-open (`COALESCE(NULLIF(current_setting('app.current_org', true),
 * ''), "organisationId")`), so with the variable unset the predicate
 * reduces to `organisationId = organisationId` and the policy permits
 * everything. Until this file, tenant isolation rested entirely on the
 * Prisma middleware in `middleware/tenantIsolation.ts` (default-deny,
 * AsyncLocalStorage) — the DB layer added nothing. The two tables that
 * carry TFNs (`employees`, `stp_events`) did not even have a policy.
 *
 * WHAT THIS HELPER DOES:
 * Runs a caller-supplied function inside a Prisma interactive transaction
 * whose FIRST statement is `SELECT set_config('app.current_org', $org,
 * true)` — the transaction-local form of `SET LOCAL`. Because a Prisma
 * interactive transaction pins all of its queries to a single pooled
 * connection, the setting applies to exactly this transaction and cannot
 * leak to another request's queries on the same pool. With the variable
 * set, the existing (fail-open) policies become real predicates
 * (`organisationId = '<org>'`) and the database itself blocks
 * cross-tenant reads and writes inside the transaction — even if the
 * Prisma middleware is bypassed (e.g. by a raw query).
 *
 * FAIL-CLOSED AT THE APP LAYER: a missing, empty or non-string
 * organisationId throws BEFORE any database call is made. There is no
 * code path through this helper that runs a tenant query without the
 * variable set.
 *
 * NOTE (security hardening PR, Nov 2026): this helper is IDENTICAL to the
 * one in draft PR #145 (`fix/gap4-rls-tfn`), which wires it into the TFN
 * paths. The two PRs overlap deliberately so each is independently
 * reviewable against main; merge #145 first, then rebase this PR and drop
 * the duplicate helper/migration. This PR extends the wiring to the ledger
 * posting path (see LedgerService.postEntry).
 *
 * WHAT IT DOES NOT DO (honest limits — see
 * docs/assessments/RLS_ACTIVATION_PLAN.md):
 *  - It only protects the operations the caller wraps. It is wired into
 *    the TFN paths (`TfnService`) today; the rest of the codebase still
 *    relies on the Prisma middleware alone.
 *  - It does not make the policies fail-closed. The parked migration in
 *    `_migrations_hold/20261129000000_rls_fail_closed_policies` does
 *    that, and must NOT be applied until every session sets the variable
 *    (activation checklist in the closure doc).
 *  - `set_config(..., true)` is transaction-local: calling it outside a
 *    transaction is a no-op in Postgres, which is why this helper always
 *    wraps the call in `$transaction` instead of issuing a bare SET.
 */

import type { Prisma, PrismaClient } from '@prisma/client';

/** Minimal surface this helper needs from a Prisma client. */
export interface RlsCapablePrisma {
  $transaction: PrismaClient['$transaction'];
}

/**
 * Run `fn` inside an interactive transaction with `app.current_org` set
 * to `organisationId` for the whole transaction.
 *
 * @param prisma - Prisma client (or transaction client) to run on.
 * @param organisationId - Tenant to scope the transaction to. Must be a
 *   non-empty string; anything else throws before any DB call.
 * @param fn - Work to run inside the transaction. Receives the transaction
 *   client — ALL queries in `fn` must use `tx`, never the shared client,
 *   or they run outside the RLS-scoped transaction.
 */
export async function withTenantTransaction<T>(
  prisma: RlsCapablePrisma,
  organisationId: string | null | undefined,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  if (typeof organisationId !== 'string' || organisationId.trim() === '') {
    throw new Error(
      'RLS enforcement requires a tenant context: organisationId must be a non-empty string. ' +
        'Refusing to run a tenant query without app.current_org set.',
    );
  }

  return prisma.$transaction(async (tx) => {
    // FIRST statement in the transaction, on the transaction's connection.
    // is_local=true => transaction-local (SET LOCAL semantics): the value
    // vanishes at COMMIT/ROLLBACK and cannot leak to the next pool user.
    // Parameterised ($1) — the org id is never interpolated into SQL.
    await tx.$executeRaw`SELECT set_config('app.current_org', ${organisationId}, true)`;
    return fn(tx);
  });
}
