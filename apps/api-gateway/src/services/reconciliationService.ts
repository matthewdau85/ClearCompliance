/**
 * Reconciliation Service (Phase T)
 *
 * Compares expected tax obligations against actual allocations.
 *
 * The reconciliation engine:
 * 1. Gets expected allocations from AllocationService
 * 2. Gets actual balances from designated tax accounts
 * 3. Calculates variances
 * 4. Determines if period can be locked
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { AllocationService } from './allocationService.js';
import { LedgerService } from './ledgerService.js';
import { AuditLogService } from './auditLogService.js';

/**
 * Variance for a single tax type
 */
export interface ReconciliationVariance {
  /** Tax type (PAYGW, GST, SUPER) */
  taxType: string;
  /** Account ID */
  accountId: string;
  /** Account code */
  accountCode: string;
  /** Expected amount in cents */
  expectedCents: number;
  /** Actual amount in cents */
  actualCents: number;
  /** Variance in cents (actual - expected) */
  varianceCents: number;
  /** Variance as percentage of expected */
  variancePercent: number;
  /** Variance status */
  status: 'MATCHED' | 'UNDER' | 'OVER';
}

/**
 * Full reconciliation result
 */
export interface ReconciliationResult {
  /** Period ID */
  periodId: string;
  /** ISO timestamp when reconciliation was performed */
  reconciledAt: string;
  /** Overall status */
  status: 'BALANCED' | 'UNBALANCED';
  /** Whether period can be locked */
  canLock: boolean;
  /** Reason if canLock is false */
  lockBlockReason?: string;
  /** Variance details by tax type */
  variances: ReconciliationVariance[];
  /** Total expected amount in cents */
  totalExpectedCents: number;
  /** Total actual amount in cents */
  totalActualCents: number;
  /** Total variance in cents */
  totalVarianceCents: number;
  /** Variance threshold percent used */
  thresholdPercent: number;
}

/**
 * Configuration for reconciliation thresholds
 */
export interface ReconciliationConfig {
  /** Maximum allowed variance percent (e.g., 0.01 = 1%) */
  varianceThresholdPercent: number;
  /** Absolute tolerance in cents — variances below this are always treated as matched */
  varianceAbsoluteToleranceCents: number;
  /** Whether over-allocation is acceptable */
  allowOverAllocation: boolean;
}

/**
 * Default reconciliation configuration
 */
const DEFAULT_CONFIG: ReconciliationConfig = {
  varianceThresholdPercent: 0.01, // 1% variance allowed
  varianceAbsoluteToleranceCents: 500, // $5 absolute tolerance for rounding
  allowOverAllocation: true, // Over-allocation is OK
};

/**
 * Reconciliation Service
 *
 * Compares expected tax obligations against actual allocations
 * and determines if period can be safely locked.
 */
export class ReconciliationService {
  private allocationService: AllocationService;
  private ledgerService: LedgerService;
  private auditService: AuditLogService;

  constructor(
    private prisma: PrismaClient,
    private config: ReconciliationConfig = DEFAULT_CONFIG,
  ) {
    this.allocationService = new AllocationService(prisma);
    this.ledgerService = new LedgerService(prisma);
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Reconcile a period
   *
   * Compares expected allocations against actual balances
   * and returns a detailed reconciliation result.
   *
   * @param organisationId - Organisation ID
   * @param periodId - Period ID
   * @returns Reconciliation result
   */
  async reconcilePeriod(organisationId: string, periodId: string): Promise<ReconciliationResult> {
    // Verify period exists
    const period = await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    });

    if (!period) {
      throw new Error('Period not found');
    }

    if (period.status === 'ARCHIVED') {
      throw new Error('Cannot reconcile an archived period');
    }

    // Get expected allocations
    const allocations = await this.allocationService.calculateAllocations(organisationId, periodId);

    const variances: ReconciliationVariance[] = [];
    let totalExpected = 0;
    let totalActual = 0;

    // Batch all account balance queries into a single groupBy (avoids N+1)
    const accountIds = allocations.recommendations.map((r) => r.targetAccountId);
    const balanceRows = await this.prisma.ledgerEntry.groupBy({
      by: ['accountId'],
      where: { organisationId, periodId, accountId: { in: accountIds } },
      _sum: { amountCents: true },
    });
    const balanceMap = new Map(balanceRows.map((b) => [b.accountId, b._sum.amountCents ?? 0]));

    for (const recommendation of allocations.recommendations) {
      const actualBalance = balanceMap.get(recommendation.targetAccountId) ?? 0;

      const varianceCents = actualBalance - recommendation.expectedAmountCents;
      const variancePercent =
        recommendation.expectedAmountCents > 0
          ? varianceCents / recommendation.expectedAmountCents
          : actualBalance !== 0
            ? 1
            : 0;

      let status: 'MATCHED' | 'UNDER' | 'OVER' = 'MATCHED';
      if (varianceCents < 0) status = 'UNDER';
      else if (varianceCents > 0) status = 'OVER';

      variances.push({
        taxType: recommendation.taxType,
        accountId: recommendation.targetAccountId,
        accountCode: recommendation.targetAccountCode,
        expectedCents: recommendation.expectedAmountCents,
        actualCents: actualBalance,
        varianceCents,
        variancePercent,
        status,
      });

      totalExpected += recommendation.expectedAmountCents;
      totalActual += actualBalance;
    }

    const totalVariance = totalActual - totalExpected;

    // Determine if period can be locked
    let canLock = true;
    let status: 'BALANCED' | 'UNBALANCED' = 'BALANCED';
    let lockBlockReason: string | undefined;

    const underAllocated: string[] = [];

    for (const v of variances) {
      // Check absolute tolerance first — small rounding variances are always OK
      const absVariance = Math.abs(v.varianceCents);
      if (absVariance <= this.config.varianceAbsoluteToleranceCents) {
        // Within absolute tolerance — treat as matched regardless of percentage
        continue;
      }

      // Under-allocation beyond threshold blocks locking
      if (v.status === 'UNDER') {
        const underPercent = Math.abs(v.variancePercent);
        if (underPercent > this.config.varianceThresholdPercent) {
          canLock = false;
          status = 'UNBALANCED';
          const shortfallDollars = Math.abs(v.varianceCents / 100).toFixed(2);
          underAllocated.push(`${v.taxType}: $${shortfallDollars} under`);
        }
      }

      // Over-allocation check (only if configured to block)
      if (v.status === 'OVER' && !this.config.allowOverAllocation) {
        const overPercent = v.variancePercent;
        if (overPercent > this.config.varianceThresholdPercent) {
          canLock = false;
          status = 'UNBALANCED';
        }
      }
    }

    if (underAllocated.length > 0) {
      lockBlockReason = `Period has under-allocated tax accounts: ${underAllocated.join(', ')}`;
    }

    return {
      periodId,
      reconciledAt: new Date().toISOString(),
      status,
      canLock,
      lockBlockReason,
      variances,
      totalExpectedCents: totalExpected,
      totalActualCents: totalActual,
      totalVarianceCents: totalVariance,
      thresholdPercent: this.config.varianceThresholdPercent,
    };
  }

  /**
   * Check if period can be locked (quick check)
   *
   * Performs a reconciliation and returns a simple can/cannot lock result.
   *
   * @param organisationId - Organisation ID
   * @param periodId - Period ID
   * @returns Lock eligibility result
   */
  async canLockPeriod(
    organisationId: string,
    periodId: string,
  ): Promise<{ canLock: boolean; reason?: string }> {
    const result = await this.reconcilePeriod(organisationId, periodId);

    if (!result.canLock) {
      return {
        canLock: false,
        reason: result.lockBlockReason,
      };
    }

    return { canLock: true };
  }

  /**
   * Get reconciliation history for a period
   *
   * Returns all reconciliation-related audit events for a period.
   *
   * @param organisationId - Organisation ID
   * @param periodId - Period ID
   * @returns Reconciliation audit events
   */
  async getReconciliationHistory(organisationId: string, periodId: string) {
    const auditLogs = await this.auditService.listAuditLogs(organisationId, {
      entityType: 'Reconciliation',
    });

    // Filter to those related to this period
    return auditLogs.filter((log) => {
      if (!log.metadata) return false;
      try {
        const metadata = JSON.parse(log.metadata);
        return metadata.periodId === periodId;
      } catch {
        return false;
      }
    });
  }

  /**
   * Record a reconciliation event in the audit log
   *
   * @param organisationId - Organisation ID
   * @param periodId - Period ID
   * @param result - Reconciliation result
   * @param actorUserId - User who triggered the reconciliation
   */
  async recordReconciliation(
    organisationId: string,
    periodId: string,
    result: ReconciliationResult,
    actorUserId: string,
    requestId?: string,
  ): Promise<void> {
    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'Reconciliation',
      entityId: periodId,
      action: 'CREATE',
      actorUserId,
      requestId,
      metadata: {
        periodId,
        status: result.status,
        canLock: result.canLock,
        totalExpectedCents: result.totalExpectedCents,
        totalActualCents: result.totalActualCents,
        totalVarianceCents: result.totalVarianceCents,
        varianceCount: result.variances.length,
      },
    });
  }

  /**
   * Get the current configuration
   */
  getConfig(): ReconciliationConfig {
    return { ...this.config };
  }

  /**
   * Update the configuration (for testing or per-org overrides)
   */
  setConfig(config: Partial<ReconciliationConfig>): void {
    this.config = { ...this.config, ...config };
  }
}
