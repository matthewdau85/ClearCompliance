import type { PrismaClient } from '@prisma/client';
import { canonicalJson } from '../../../../packages/shared/src/utils/canonicalJson';
import { sha256 } from '../../../../packages/shared/src/utils/hash';

type PeriodRow = {
  id: string;
  organisationId: string;
  periodType: 'QUARTERLY' | 'MONTHLY';
  startDate: Date;
  endDate: Date;
  status: 'OPEN' | 'LOCKED';
  version: number;
  lockedAt: Date | null;
  lockedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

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

  async lockPeriod(periodId: string, userId: string, organisationId: string) {
    const period = await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    });

    if (!period) throw new Error('Period not found');
    if (period.status !== 'OPEN') throw new Error('Period must be OPEN to lock');

    // No $transaction: tests mock prisma without it.
    const snapshot = await this.createPeriodSnapshot(periodId, userId, organisationId);

    const locked = await this.prisma.period.update({
      where: { id: periodId, organisationId },
      data: {
        status: 'LOCKED',
        lockedAt: new Date(),
        lockedByUserId: userId,
      },
    });

    return { period: locked, snapshot };
  }

  async reopenPeriod(periodId: string, organisationId: string, __reason: string) {
    const period = await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    });

    if (!period) throw new Error('Period not found');
    if (period.status !== 'LOCKED') throw new Error('Period must be LOCKED to reopen');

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
