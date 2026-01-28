/**
 * Period Types (Phase A)
 *
 * Corresponds to Prisma schema PeriodType and PeriodStatus enums.
 */

export type PeriodType = 'QUARTERLY' | 'MONTHLY';
export type PeriodStatus = 'OPEN' | 'LOCKED';

export interface Period {
  id: string;
  organisationId: string;
  periodType: PeriodType;
  startDate: Date;
  endDate: Date;
  status: PeriodStatus;
  version: number;
  lockedAt: Date | null;
  lockedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PeriodSnapshot {
  id: string;
  periodId: string;
  rootHash: string;
  canonicalManifest: string;
  createdAt: Date;
}

export interface PeriodManifest {
  periodId: string;
  organisationId: string;
  periodType: PeriodType;
  startDate: string; // ISO-8601 UTC
  endDate: string; // ISO-8601 UTC
  version: number;
  lockedAt: string; // ISO-8601 UTC
  lockedByUserId: string | null;
  snapshotCreatedAt: string; // ISO-8601 UTC
}
