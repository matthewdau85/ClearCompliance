// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Period Types (Phase A)
 *
 * @deprecated Phase D: Use contracts/validators/enums.ts and contracts/responses/period.ts instead
 * These types are kept for backward compatibility during Phase D migration
 * Will be removed in Phase E
 *
 * Corresponds to Prisma schema PeriodType and PeriodStatus enums.
 */

/**
 * @deprecated Use PeriodTypeZod from @clearcompliance/shared contracts
 */
export type PeriodType = 'QUARTERLY' | 'MONTHLY';

/**
 * @deprecated Use PeriodStatusZod from @clearcompliance/shared contracts
 */
export type PeriodStatus = 'OPEN' | 'LOCKED';

/**
 * @deprecated Use PeriodSchema from @clearcompliance/shared contracts
 */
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

/**
 * @deprecated Use PeriodSnapshotSchema from @clearcompliance/shared contracts
 */
export interface PeriodSnapshot {
  id: string;
  periodId: string;
  rootHash: string;
  canonicalManifest: string;
  createdAt: Date;
}

/**
 * @deprecated Internal type - will be moved to service layer
 */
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
