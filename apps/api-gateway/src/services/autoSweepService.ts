// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Auto Tax Sweep Service
 *
 * Automatically calculates and allocates tax obligations to designated
 * trust/tax accounts when a period is locked. Orchestrates the
 * AllocationService calculate→execute flow.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { AllocationService } from './allocationService.js';
import { AuditLogService } from './auditLogService.js';

export interface AutoSweepDetail {
  taxType: string;
  amountCents: number;
  targetAccountId: string;
  targetAccountCode: string;
  wasAlreadyAllocated: boolean;
}

export interface AutoSweepResult {
  periodId: string;
  swept: boolean;
  skippedReason?: string;
  entriesCreated: number;
  entryIds: string[];
  sweepDetails: AutoSweepDetail[];
}

export class AutoSweepService {
  private allocationService: AllocationService;
  private auditService: AuditLogService;

  constructor(private prisma: PrismaClient) {
    this.allocationService = new AllocationService(prisma);
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Sweep tax obligations for a period.
   *
   * 1. Check org.autoSweepEnabled — skip if false
   * 2. Calculate allocation recommendations
   * 3. Filter to recommendations with positive amounts
   * 4. Execute allocations (creates ledger entries)
   * 5. Audit the sweep
   */
  async sweep(
    organisationId: string,
    periodId: string,
    actorUserId: string,
    requestId?: string,
  ): Promise<AutoSweepResult> {
    // Check org setting
    const org = await this.prisma.organisation.findUnique({
      where: { id: organisationId },
      select: { autoSweepEnabled: true },
    });

    if (!org?.autoSweepEnabled) {
      return {
        periodId,
        swept: false,
        skippedReason: 'Auto-sweep is disabled for this organisation',
        entriesCreated: 0,
        entryIds: [],
        sweepDetails: [],
      };
    }

    // Double-sweep prevention: check if a sweep was already performed for this period.
    // Look for the most recent AutoSweep audit event — if it's a CREATE (not reversed
    // by a DELETE from reverseSweep), skip to prevent duplicate allocations.
    const lastSweepEvent = await this.prisma.auditLog.findFirst({
      where: {
        organisationId,
        entityType: 'AutoSweep',
        entityId: periodId,
        action: { in: ['CREATE', 'DELETE'] },
      },
      orderBy: { createdAt: 'desc' },
      select: { action: true },
    });

    if (lastSweepEvent?.action === 'CREATE') {
      return {
        periodId,
        swept: false,
        skippedReason: 'Auto-sweep already performed for this period (double-sweep prevention)',
        entriesCreated: 0,
        entryIds: [],
        sweepDetails: [],
      };
    }

    // Calculate recommended allocations
    const calcResult = await this.allocationService.calculateAllocations(organisationId, periodId);

    // Filter to recommendations that need allocation
    const toAllocate = calcResult.recommendations.filter((r) => r.recommendedAllocationCents > 0);

    if (toAllocate.length === 0) {
      return {
        periodId,
        swept: true,
        skippedReason: 'No allocations needed (all obligations already allocated)',
        entriesCreated: 0,
        entryIds: [],
        sweepDetails: calcResult.recommendations.map((r) => ({
          taxType: r.taxType,
          amountCents: 0,
          targetAccountId: r.targetAccountId,
          targetAccountCode: r.targetAccountCode,
          wasAlreadyAllocated: true,
        })),
      };
    }

    // Execute allocations
    const execResult = await this.allocationService.executeAllocations(organisationId, {
      periodId,
      allocations: toAllocate.map((r) => ({
        taxType: r.taxType,
        amountCents: r.recommendedAllocationCents,
        targetAccountId: r.targetAccountId,
      })),
      actorUserId,
      requestId,
    });

    // Build sweep details
    const sweepDetails: AutoSweepDetail[] = calcResult.recommendations.map((r) => {
      const wasAllocated = r.recommendedAllocationCents === 0;
      return {
        taxType: r.taxType,
        amountCents: wasAllocated ? 0 : r.recommendedAllocationCents,
        targetAccountId: r.targetAccountId,
        targetAccountCode: r.targetAccountCode,
        wasAlreadyAllocated: wasAllocated,
      };
    });

    // Audit the auto-sweep event
    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'AutoSweep',
      entityId: periodId,
      action: 'CREATE',
      actorUserId,
      requestId,
      metadata: {
        entriesCreated: execResult.entriesCreated,
        entryIds: execResult.entryIds,
        sweepDetails,
      },
    });

    return {
      periodId,
      swept: true,
      entriesCreated: execResult.entriesCreated,
      entryIds: execResult.entryIds,
      sweepDetails,
    };
  }

  /**
   * Reverse a previous sweep when a period is reopened.
   *
   * Creates REVERSAL ledger entries to offset the previous FUNDING_ALLOCATED
   * entries, and emits a DELETE audit event to clear the sweep record.
   * This allows the next lock cycle to create fresh allocations.
   */
  async reverseSweep(
    organisationId: string,
    periodId: string,
    actorUserId: string,
    requestId?: string,
  ): Promise<{ reversed: boolean; reversalCount: number }> {
    // Find existing FUNDING_ALLOCATED entries for this period
    const existingEntries = await this.prisma.ledgerEntry.findMany({
      where: {
        organisationId,
        periodId,
        entryType: 'FUNDING_ALLOCATED',
      },
    });

    if (existingEntries.length === 0) {
      return { reversed: false, reversalCount: 0 };
    }

    // Create reversal entries
    for (const entry of existingEntries) {
      await this.prisma.ledgerEntry.create({
        data: {
          organisationId,
          periodId,
          accountId: entry.accountId,
          entryType: 'REVERSAL',
          amountCents: -entry.amountCents,
          description: `Reversal of auto-sweep allocation (reopen)`,
          reversedEntryId: entry.id,
        },
      });
    }

    // Emit audit event marking sweep as reversed
    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'AutoSweep',
      entityId: periodId,
      action: 'DELETE',
      actorUserId,
      requestId,
      metadata: {
        reason: 'Period reopened — previous sweep reversed',
        reversedEntryCount: existingEntries.length,
      },
    });

    return { reversed: true, reversalCount: existingEntries.length };
  }
}
