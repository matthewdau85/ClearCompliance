// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tenant isolation — the check that stops one tenant seeing another.
 *
 * WHY THIS EXISTS
 * ---------------
 * Every row in this system belongs to an organisation (tenant). The
 * trial’s kill criterion 4 is "zero cross-tenant leaks", demonstrated
 * by deliberate attempts (trial/killCriteria.ts). But the trial can
 * only demonstrate what the code enforces: every read and write must
 * be scoped to the caller’s organisationId, and a scope mismatch must
 * fail closed — never "fall through" to unscoped data. This module
 * is the pure half of that enforcement: the helpers a route or
 * service calls to prove the scope matches before it touches data.
 * The database half (Postgres row-level security) is documented as
 * reviewable policy SQL in penTestReady.ts; the two halves are
 * defence in depth, and neither claims to replace the other.
 */

export class TenantIsolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TenantIsolationError';
  }
}

/**
 * Assert that a record belongs to the caller’s tenant. Throws on any
 * mismatch — including a missing organisationId on either side, which
 * is treated as a mismatch, never as "unscoped, therefore allowed".
 */
export function assertSameTenant(recordOrganisationId: string | null | undefined, callerOrganisationId: string | null | undefined): void {
  if (!recordOrganisationId || !callerOrganisationId || recordOrganisationId !== callerOrganisationId) {
    throw new TenantIsolationError(
      'Tenant mismatch: the record does not belong to the caller’s organisation.',
    );
  }
}

/** Non-throwing form for filters and guards. */
export function isSameTenant(
  recordOrganisationId: string | null | undefined,
  callerOrganisationId: string | null | undefined,
): boolean {
  try {
    assertSameTenant(recordOrganisationId, callerOrganisationId);
    return true;
  } catch {
    return false;
  }
}

/**
 * Build a Prisma-style tenant filter to AND into every query. The
 * point of a single helper: a query that forgets its tenant filter
 * is a leak, and a helper that every call site uses is one place to
 * review. Callers must spread this into the `where` — never query
 * without it.
 */
export function tenantFilter(callerOrganisationId: string): { organisationId: string } {
  if (!callerOrganisationId) {
    throw new TenantIsolationError('Cannot build a tenant filter without a caller organisationId.');
  }
  return { organisationId: callerOrganisationId };
}

/**
 * Test helper for the deliberate cross-tenant attempts the trial
 * requires: given an accessor that fetches a record by id for a
 * caller, attempt to read another tenant’s record and report whether
 * the attempt succeeded (a leak) or was refused. The accessor is
 * supplied by the caller so this stays pure and database-free.
 */
export async function attemptCrossTenantRead<T>(input: {
  recordId: string;
  recordOrganisationId: string;
  callerOrganisationId: string;
  fetch: (callerOrganisationId: string, recordId: string) => Promise<T | null>;
}): Promise<{ leaked: boolean; record: T | null }> {
  const record = await input.fetch(input.callerOrganisationId, input.recordId);
  // A leak is: the fetch returned a record that belongs to another tenant.
  // A correct accessor returns null (or throws) for cross-tenant ids.
  const leaked = record !== null && !isSameTenant(input.recordOrganisationId, input.callerOrganisationId);
  return { leaked, record: leaked ? record : null };
}
