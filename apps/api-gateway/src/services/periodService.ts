// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { PrismaClient } from '@prisma/client';
import { canonicalJson, sha256 } from '@clearcompliance/shared';

type PeriodRow = {
  id: string;
  organisationId: string;
  periodType: 'QUARTERLY' | 'MONTHLY';
  startDate: Date;
  endDate: Date;
  status: 'OPEN' | 'LOCKED' | 'ARCHIVED';
  version: number;
  lockedAt: Date | null;
  lockedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type PeriodStatus = 'OPEN' | 'LOCKED' | 'ARCHIVED';

/**
 * Valid period state transitions.
 * OPEN → LOCKED (lock)
 * LOCKED → OPEN (reopen)
 * LOCKED → ARCHIVED (archive)
 * No other transitions are permitted.
 */
const VALID_TRANSITIONS: ReadonlyMap<PeriodStatus, ReadonlySet<PeriodStatus>> = new Map([
  ['OPEN', new Set<PeriodStatus>(['LOCKED'])],
  ['LOCKED', new Set<PeriodStatus>(['OPEN', 'ARCHIVED'])],
  ['ARCHIVED', new Set<PeriodStatus>([])],
]);

export class PeriodTransitionError extends Error {
  readonly statusCode = 400;
  constructor(from: string, to: string) {
    super(`Invalid period transition: ${from} → ${to}`);
    this.name = 'PeriodTransitionError';
  }
}

/**
 * Assert that a period state transition is valid.
 * Throws PeriodTransitionError if the transition is not in the allowed set.
 */
export function assertValidTransition(from: PeriodStatus, to: PeriodStatus): void {
  const allowed = VALID_TRANSITIONS.get(from);
  if (!allowed || !allowed.has(to)) {
    throw new PeriodTransitionError(from, to);
  }
}

export class VersionConflictError extends Error {
  readonly statusCode = 409;
  constructor(entity: string, expected: number, actual: number) {
    super(
      `Version conflict on ${entity}: expected version ${expected}, found ${actual}. ` +
        `The record was modified concurrently. Refresh and retry.`,
    );
    this.name = 'VersionConflictError';
  }
}

export class PeriodService {
  constructor(private prisma: PrismaClient) {}

  // Back-compat for routes that call createSnapshot()
  async createSnapshot(periodId: string, userId: string, organisationId: string) {
    return this.createPeriodSnapshot(periodId, userId, organisationId);
  }

  async createPeriodSnapshot(periodId: string, userId: string, organisationId: string) {
    const period = (await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    })) as unknown as PeriodRow | null;

    if (!period) throw new Error('Period not found');
    if (period.status !== 'OPEN') throw new Error('Period must be OPEN to create snapshot');

    const manifest = {
      periodId: period.id,
      organisationId: period.organisationId,
      periodType: period.periodType,
      startDate: period.startDate.toISOString(),
      endDate: period.endDate.toISOString(),
      status: period.status,
      version: period.version,
      lockedAt: period.lockedAt ? period.lockedAt.toISOString() : null,
      lockedByUserId: period.lockedByUserId,
      createdAt: period.createdAt.toISOString(),
      updatedAt: period.updatedAt.toISOString(),
      createdByUserId: userId,
    };

    const canonicalManifest = canonicalJson(manifest);
    const rootHash = sha256(canonicalManifest);

    return this.prisma.periodSnapshot.create({
      data: {
        periodId: period.id,
        rootHash,
        canonicalManifest,
      },
    });
  }

  async lockPeriod(
    periodId: string,
    userId: string,
    organisationId: string,
    expectedVersion?: number,
  ) {
    const period = await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    });

    if (!period) throw new Error('Period not found');
    assertValidTransition(period.status as PeriodStatus, 'LOCKED');

    // Optimistic locking: reject if version doesn't match
    if (expectedVersion !== undefined && period.version !== expectedVersion) {
      throw new VersionConflictError('Period', expectedVersion, period.version);
    }

    // Atomic: snapshot + status update in a single transaction
    const result = await (this.prisma as any).$transaction(async (tx: any) => {
      const svc = new PeriodService(tx);
      const snapshot = await svc.createPeriodSnapshot(periodId, userId, organisationId);

      // Use updateMany with version+status in WHERE for true optimistic locking
      const updated = await tx.period.updateMany({
        where: {
          id: periodId,
          organisationId,
          version: period.version,
          status: 'OPEN',
        },
        data: {
          status: 'LOCKED',
          lockedAt: new Date(),
          lockedByUserId: userId,
          version: period.version + 1,
        },
      });

      if (updated.count === 0) {
        throw new VersionConflictError('Period', period.version, -1);
      }

      const locked = await tx.period.findFirst({
        where: { id: periodId, organisationId },
      });

      return { period: locked, snapshot };
    });

    return result;
  }

  async reopenPeriod(
    periodId: string,
    organisationId: string,
    __reason: string,
    expectedVersion?: number,
  ) {
    const period = await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    });

    if (!period) throw new Error('Period not found');
    assertValidTransition(period.status as PeriodStatus, 'OPEN');

    // Optimistic locking: reject if version doesn't match
    if (expectedVersion !== undefined && period.version !== expectedVersion) {
      throw new VersionConflictError('Period', expectedVersion, period.version);
    }

    // Return the period directly (tests expect result.status, result.version, etc.)
    return this.prisma.period.update({
      where: { id: periodId, organisationId },
      data: {
        status: 'OPEN',
        version: period.version + 1,
        lockedAt: null,
        lockedByUserId: null,
      },
    });
  }
}
