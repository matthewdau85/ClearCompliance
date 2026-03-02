// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Business Status Service (Phase 8 / Control C8)
 *
 * Tracks business lifecycle status and enforces status-based restrictions.
 *
 * Business statuses:
 * - ACTIVE: Normal operation — all features available
 * - ADMINISTRATION: Business in external administration — response header set,
 *   restrictions may apply (advisory only in v1)
 * - CEASED: Business has ceased trading — blocks period creation
 *
 * The Organisation.businessStatus field is nullable; null is treated as ACTIVE.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';

export type BusinessStatus = 'ACTIVE' | 'ADMINISTRATION' | 'CEASED';

const VALID_STATUSES: ReadonlySet<string> = new Set(['ACTIVE', 'ADMINISTRATION', 'CEASED']);

/**
 * Valid business status transitions.
 * ACTIVE → ADMINISTRATION, CEASED
 * ADMINISTRATION → ACTIVE, CEASED
 * CEASED → (no outbound transitions — terminal state)
 */
const VALID_TRANSITIONS: ReadonlyMap<BusinessStatus, ReadonlySet<BusinessStatus>> = new Map([
  ['ACTIVE', new Set<BusinessStatus>(['ADMINISTRATION', 'CEASED'])],
  ['ADMINISTRATION', new Set<BusinessStatus>(['ACTIVE', 'CEASED'])],
  ['CEASED', new Set<BusinessStatus>([])],
]);

export class BusinessStatusError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BusinessStatusError';
  }
}

export class BusinessStatusService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Get the effective business status for an organisation.
   *
   * Returns 'ACTIVE' when the field is null (backward compatible).
   */
  async getStatus(organisationId: string): Promise<BusinessStatus> {
    const org = await this.prisma.organisation.findFirst({
      where: { id: organisationId },
      select: { id: true } as any,
    });

    if (!org) throw new Error('Organisation not found');

    return ((org as any).businessStatus as BusinessStatus) ?? 'ACTIVE';
  }

  /**
   * Update the business status with transition validation.
   *
   * @param organisationId - Organisation to update
   * @param newStatus - Target status
   * @returns Updated status
   */
  async updateStatus(
    organisationId: string,
    newStatus: BusinessStatus,
  ): Promise<{ previousStatus: BusinessStatus; currentStatus: BusinessStatus }> {
    if (!VALID_STATUSES.has(newStatus)) {
      throw new BusinessStatusError(`Invalid business status: ${newStatus}`);
    }

    const currentStatus = await this.getStatus(organisationId);

    if (currentStatus === newStatus) {
      return { previousStatus: currentStatus, currentStatus };
    }

    const allowed = VALID_TRANSITIONS.get(currentStatus);
    if (!allowed || !allowed.has(newStatus)) {
      throw new BusinessStatusError(`Invalid status transition: ${currentStatus} → ${newStatus}`);
    }

    await this.prisma.organisation.update({
      where: { id: organisationId },
      data: { businessStatus: newStatus } as any,
    });

    return { previousStatus: currentStatus, currentStatus: newStatus };
  }

  /**
   * Check if period creation is allowed for the organisation.
   *
   * CEASED organisations cannot create new periods.
   *
   * @throws BusinessStatusError if org is CEASED
   */
  async assertCanCreatePeriod(organisationId: string): Promise<void> {
    const status = await this.getStatus(organisationId);
    if (status === 'CEASED') {
      throw new BusinessStatusError('Cannot create period: organisation has ceased trading');
    }
  }

  /**
   * Check if the organisation is in administration.
   *
   * Used by route handlers to set advisory response headers.
   */
  async isInAdministration(organisationId: string): Promise<boolean> {
    const status = await this.getStatus(organisationId);
    return status === 'ADMINISTRATION';
  }
}
