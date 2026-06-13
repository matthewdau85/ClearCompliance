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
import { isSimulationMode } from '@clearcompliance/shared';
import { AllocationService } from './allocationService.js';
import { AuditLogService } from './auditLogService.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('auto-sweep');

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

    // SIMULATION_MODE: the sweep only writes internal buffer/ledger entries
    // (the buffer math), which is exactly what the trial is meant to exercise —
    // no real money leaves the business here. We record the fence state on the
    // audit event for an honest evidence trail. (Real fund movement toward the
    // ATO happens only via the outbound-payment / PayTo paths, which are fenced.)
    const simulation = isSimulationMode();
    if (simulation) {
      logger.info(
        { periodId, entriesCreated: execResult.entriesCreated },
        'SIMULATION_MODE: auto-sweep recorded buffer allocations only (no real transfer)',
      );
    }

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
        simulated: simulation,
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
   * Creates REVERSAL ledger entries to offset the exact entries the prior sweep
   * created, then emits a DELETE audit event so the double-sweep guard allows a
   * fresh sweep on the next lock cycle.
   *
   * C8 FIX (was a silent no-op):
   *   - The old code only looked for `FUNDING_ALLOCATED` entries, but a sweep
   *     creates PAYGW_WITHHELD, GST_COLLECTED, SUPER_CONTRIBUTED, FBT_INSTALMENT,
   *     PAYG_INSTALMENT, FUEL_TAX_CREDIT, WET_PAYABLE, LCT_PAYABLE (and only
   *     FUNDING_ALLOCATED for the Medicare edge case). So almost every reopen
   *     reversed nothing, leaving the period double-funded / wedged.
   *   - We now reverse the precise entries recorded in the sweep's audit
   *     metadata (`entryIds`), which is correct-by-construction regardless of
   *     how the entry types evolve, and never touches non-sweep ledger rows.
   *   - Each negative entry is routed through the one-way withdrawal guard
   *     (REVERSAL is an allowed withdrawal type) instead of bypassing it.
   *   - Idempotent: an entry already reversed is skipped.
   */
  async reverseSweep(
    organisationId: string,
    periodId: string,
    actorUserId: string,
    requestId?: string,
  ): Promise<{ reversed: boolean; reversalCount: number }> {
    // Only reverse if the most recent sweep marker is an un-reversed CREATE.
    const lastSweepEvent = await this.prisma.auditLog.findFirst({
      where: {
        organisationId,
        entityType: 'AutoSweep',
        entityId: periodId,
        action: { in: ['CREATE', 'DELETE'] },
      },
      orderBy: { createdAt: 'desc' },
      select: { action: true, metadata: true },
    });

    if (!lastSweepEvent || lastSweepEvent.action !== 'CREATE') {
      // No sweep to reverse, or already reversed (last marker is DELETE).
      return { reversed: false, reversalCount: 0 };
    }

    // The entries this sweep actually created (recorded at sweep time).
    const meta = (lastSweepEvent.metadata ?? {}) as { entryIds?: unknown };
    const sweptEntryIds = Array.isArray(meta.entryIds)
      ? (meta.entryIds.filter((v) => typeof v === 'string') as string[])
      : [];

    if (sweptEntryIds.length === 0) {
      // Nothing recorded as created (e.g. all obligations were already funded).
      // Still emit the DELETE marker so a future lock can re-sweep cleanly.
      await this.auditService.emitAuditEvent({
        organisationId,
        entityType: 'AutoSweep',
        entityId: periodId,
        action: 'DELETE',
        actorUserId,
        requestId,
        metadata: {
          reason: 'Period reopened — no sweep entries to reverse',
          reversedEntryCount: 0,
        },
      });
      return { reversed: true, reversalCount: 0 };
    }

    const existingEntries = await this.prisma.ledgerEntry.findMany({
      where: {
        organisationId,
        periodId,
        id: { in: sweptEntryIds },
        amountCents: { gt: 0 },
      },
    });

    let reversalCount = 0;

    for (const entry of existingEntries) {
      // Idempotency: skip if this entry has already been reversed.
      const alreadyReversed = await this.prisma.ledgerEntry.findFirst({
        where: { organisationId, reversedEntryId: entry.id, entryType: 'REVERSAL' },
        select: { id: true },
      });
      if (alreadyReversed) continue;

      // Route the negative entry through the one-way guard rather than bypassing
      // it. REVERSAL is an allowed withdrawal type; any other negative entry on a
      // designated tax account would (correctly) be refused.
      const validation = await this.allocationService.validateTaxAccountWithdrawal(
        organisationId,
        entry.accountId,
        -entry.amountCents,
        'REVERSAL',
      );
      if (!validation.allowed) {
        logger.error(
          { entryId: entry.id, accountId: entry.accountId, reason: validation.reason },
          'reverseSweep: withdrawal guard refused reversal entry — skipping',
        );
        continue;
      }

      await this.prisma.ledgerEntry.create({
        data: {
          organisationId,
          periodId,
          accountId: entry.accountId,
          entryType: 'REVERSAL',
          amountCents: -entry.amountCents,
          description: `Reversal of auto-sweep allocation (period reopened)`,
          reversedEntryId: entry.id,
        },
      });
      reversalCount++;
    }

    // Emit audit event marking sweep as reversed (clears the double-sweep guard).
    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'AutoSweep',
      entityId: periodId,
      action: 'DELETE',
      actorUserId,
      requestId,
      metadata: {
        reason: 'Period reopened — previous sweep reversed',
        reversedEntryCount: reversalCount,
        candidateEntryCount: existingEntries.length,
      },
    });

    return { reversed: true, reversalCount };
  }
}
