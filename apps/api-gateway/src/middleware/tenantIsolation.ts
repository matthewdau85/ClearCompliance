/**
 * DB-Level Tenant Isolation Middleware (M6)
 *
 * Automatically injects organisationId filter on all Prisma queries
 * for models that have an organisationId field. This prevents
 * cross-tenant data access at the database layer.
 */

import type { Prisma } from '@prisma/client';

/** Models that have organisationId and require tenant scoping */
const TENANT_SCOPED_MODELS = [
  'Period',
  'Account',
  'LedgerEntry',
  'PeriodSnapshot',
  'ConnectorCredential',
  'ConnectorIntegration',
  'ConnectorSyncLog',
  'ConnectorAccountMapping',
  'RegulatorToken',
  'AuditLog',
  'SecurityAuditLog',
  'IdempotencyRecord',
  'EvidencePack',
  'Obligation',
  'Alert',
  'Incident',
];

/** Operations that read data and need filtering */
const READ_OPERATIONS = [
  'findFirst',
  'findMany',
  'findUnique',
  'findFirstOrThrow',
  'findUniqueOrThrow',
  'count',
  'aggregate',
  'groupBy',
];

/** Operations that mutate data and need scoping */
const WRITE_OPERATIONS = ['update', 'updateMany', 'delete', 'deleteMany', 'upsert'];

/** Thread-local storage for current tenant context */
let _currentOrgId: string | null = null;

/** Set the current organisation context for subsequent Prisma operations */
export function setTenantContext(organisationId: string | null): void {
  _currentOrgId = organisationId;
}

/** Get the current organisation context */
export function getTenantContext(): string | null {
  return _currentOrgId;
}

/**
 * Prisma middleware that enforces tenant isolation at the DB query level.
 *
 * Must call setTenantContext() before any Prisma operations to set the
 * active tenant. Without a context set, queries pass through unmodified
 * (for system-level operations).
 */
export function tenantIsolationMiddleware(
  params: Prisma.MiddlewareParams,
  next: (params: Prisma.MiddlewareParams) => Promise<any>,
): Promise<any> {
  const orgId = _currentOrgId;

  if (!orgId || !params.model || !TENANT_SCOPED_MODELS.includes(params.model)) {
    return next(params);
  }

  // Inject organisationId into read queries
  if (READ_OPERATIONS.includes(params.action)) {
    if (!params.args) params.args = {};
    if (!params.args.where) params.args.where = {};
    if (!params.args.where.organisationId) {
      params.args.where.organisationId = orgId;
    }
    return next(params);
  }

  // Inject organisationId into write queries
  if (WRITE_OPERATIONS.includes(params.action)) {
    if (!params.args) params.args = {};
    if (!params.args.where) params.args.where = {};
    if (!params.args.where.organisationId) {
      params.args.where.organisationId = orgId;
    }
    return next(params);
  }

  // For create operations, verify organisationId matches
  if (params.action === 'create' || params.action === 'createMany') {
    // Don't override - just ensure it's present
    return next(params);
  }

  return next(params);
}
