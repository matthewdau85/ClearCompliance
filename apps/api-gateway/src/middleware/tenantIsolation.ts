// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * DB-Level Tenant Isolation Middleware (M6)
 *
 * Automatically injects organisationId filter on all Prisma queries
 * for models that have an organisationId field. This prevents
 * cross-tenant data access at the database layer.
 *
 * Uses AsyncLocalStorage for request-scoped tenant context,
 * ensuring concurrent requests cannot contaminate each other.
 */

import { AsyncLocalStorage } from 'node:async_hooks';
import type { Prisma } from '@prisma/client';

/** Models that have organisationId and require tenant scoping */
export const TENANT_SCOPED_MODELS = [
  'Period',
  'Account',
  'LedgerEntry',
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
  'User',
  'BasReturn',
  'LearnProgress',
  'LearnCertificate',
  'AiAnomalyAlert',
  'AiChatMessage',
  'PayToAgreement',
  'PayToPayment',
  'IngestSweepLog',
  'MfaSecret',
  'MfaRecoveryCode',
  'WebAuthnCredential',
  'OutboundPayment',
  'PaymentEvent',
  'TrustHold',
  'Subscription',
  'BillingInvoice',
  'RefundVerification',
  'SbrSubmission',
  'Employee',
  'StpEvent',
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

/** Models that contain sensitive data — blocked for LIMITED access agents */
const SENSITIVE_MODELS = ['ConnectorCredential', 'RegulatorToken', 'SecurityAuditLog'];

/** Request-scoped tenant context via AsyncLocalStorage */
const tenantStorage = new AsyncLocalStorage<string | null>();

/** Request-scoped access level for agent users */
const accessLevelStorage = new AsyncLocalStorage<string | null>();

/** Set the current organisation context for subsequent Prisma operations */
export function setTenantContext(organisationId: string | null): void {
  tenantStorage.enterWith(organisationId);
}

/**
 * Run a function within an isolated tenant context.
 *
 * Unlike `setTenantContext` (which uses `enterWith` and replaces the store
 * for the entire async execution chain), this creates a new isolated context
 * via `AsyncLocalStorage.run()`. This guarantees that concurrent calls
 * cannot leak tenant context to each other — critical for batch processing
 * where multiple orgs are processed in parallel.
 */
export function runWithTenantContext<T>(
  organisationId: string,
  fn: () => T | Promise<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    tenantStorage.run(organisationId, () => {
      try {
        const result = fn();
        if (result instanceof Promise) {
          result.then(resolve, reject);
        } else {
          resolve(result);
        }
      } catch (err) {
        reject(err);
      }
    });
  });
}

/** Get the current organisation context */
export function getTenantContext(): string | null {
  return tenantStorage.getStore() ?? null;
}

/** Set the agent access level for the current request */
export function setAccessLevel(level: string | null): void {
  accessLevelStorage.enterWith(level);
}

/** Get the agent access level for the current request */
export function getAccessLevel(): string | null {
  return accessLevelStorage.getStore() ?? null;
}

/**
 * Prisma middleware that enforces tenant isolation at the DB query level.
 *
 * Reads tenant context from AsyncLocalStorage (set by tenantContextMiddleware).
 * When a tenant context exists, all queries on tenant-scoped models are
 * automatically filtered by organisationId.
 *
 * Default-deny: if no tenant context is set and the model IS tenant-scoped,
 * the query is rejected. Non-tenant-scoped models (User, Organisation) pass
 * through unfiltered.
 *
 * Create enforcement: on create/createMany, if organisationId is missing it is
 * set from the tenant context. If present but does not match the context, the
 * operation is rejected to prevent cross-tenant writes.
 */
export function tenantIsolationMiddleware(
  params: Prisma.MiddlewareParams,
  next: (params: Prisma.MiddlewareParams) => Promise<any>,
): Promise<any> {
  const orgId = tenantStorage.getStore() ?? null;

  // Non-tenant-scoped models always pass through
  if (!params.model || !TENANT_SCOPED_MODELS.includes(params.model)) {
    return next(params);
  }

  // Enforce agent access level restrictions
  const accessLevel = accessLevelStorage.getStore() ?? null;
  if (accessLevel) {
    const isWrite =
      WRITE_OPERATIONS.includes(params.action) ||
      params.action === 'create' ||
      params.action === 'createMany';

    if (accessLevel === 'READ_ONLY' && isWrite) {
      throw new Error('Read-only access: write operations not permitted');
    }

    if (accessLevel === 'LIMITED') {
      if (isWrite) {
        throw new Error('Limited access: write operations not permitted');
      }
      if (SENSITIVE_MODELS.includes(params.model)) {
        throw new Error('Limited access: operation not permitted on sensitive data');
      }
    }
  }

  // Special case: allow User queries without tenant context for authentication flows
  // (signup email check, login email lookup). These queries must include the email filter.
  if (params.model === 'User' && !orgId) {
    const isAuthQuery =
      (params.action === 'findUnique' || params.action === 'findFirst') &&
      params.args?.where?.email;
    const isCreateWithOrg = params.action === 'create' && params.args?.data?.organisationId;

    if (isAuthQuery || isCreateWithOrg) {
      return next(params);
    }
  }

  // Default-deny: tenant-scoped models require a tenant context
  if (!orgId) {
    throw new Error(
      `Tenant context required for ${params.model} queries. ` +
        `Call setTenantContext() before accessing tenant-scoped data.`,
    );
  }

  // Inject organisationId into read queries
  if (READ_OPERATIONS.includes(params.action)) {
    if (!params.args) params.args = {};
    if (!params.args.where) params.args.where = {};
    if (!params.args.where.organisationId) {
      params.args.where.organisationId = orgId;
    } else if (params.args.where.organisationId !== orgId) {
      // SECURITY: reject cross-tenant reads with mismatched explicit organisationId
      throw new Error(
        `Tenant isolation violation on ${params.model}.${params.action}: ` +
          `where.organisationId "${params.args.where.organisationId}" does not match ` +
          `tenant context "${orgId}".`,
      );
    }
    return next(params);
  }

  // Inject organisationId into write queries
  if (WRITE_OPERATIONS.includes(params.action)) {
    if (!params.args) params.args = {};
    if (!params.args.where) params.args.where = {};
    if (!params.args.where.organisationId) {
      params.args.where.organisationId = orgId;
    } else if (params.args.where.organisationId !== orgId) {
      // SECURITY: reject cross-tenant writes with mismatched explicit organisationId
      throw new Error(
        `Tenant isolation violation on ${params.model}.${params.action}: ` +
          `where.organisationId "${params.args.where.organisationId}" does not match ` +
          `tenant context "${orgId}".`,
      );
    }
    return next(params);
  }

  // Enforce organisationId on create operations
  if (params.action === 'create') {
    if (!params.args) params.args = {};
    if (!params.args.data) params.args.data = {};

    if (!params.args.data.organisationId) {
      // Missing: auto-set from tenant context
      params.args.data.organisationId = orgId;
    } else if (params.args.data.organisationId !== orgId) {
      // Mismatch: reject cross-tenant write
      throw new Error(
        `Tenant isolation violation on ${params.model}.create: ` +
          `data.organisationId "${params.args.data.organisationId}" does not match ` +
          `tenant context "${orgId}".`,
      );
    }
    return next(params);
  }

  // Enforce organisationId on createMany operations
  if (params.action === 'createMany') {
    if (!params.args) params.args = {};
    if (!params.args.data) params.args.data = [];

    const records = Array.isArray(params.args.data) ? params.args.data : [params.args.data];
    for (const record of records) {
      if (!record.organisationId) {
        record.organisationId = orgId;
      } else if (record.organisationId !== orgId) {
        throw new Error(
          `Tenant isolation violation on ${params.model}.createMany: ` +
            `data.organisationId "${record.organisationId}" does not match ` +
            `tenant context "${orgId}".`,
        );
      }
    }
    return next(params);
  }

  return next(params);
}
