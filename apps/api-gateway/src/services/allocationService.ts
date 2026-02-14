/**
 * Allocation Service (Phase S)
 *
 * Calculates and manages tax holding allocations.
 *
 * The allocation engine:
 * 1. Analyzes source transactions (payroll, sales)
 * 2. Calculates expected tax obligations
 * 3. Recommends allocations to designated tax accounts
 * 4. Enforces one-way rules on tax accounts
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { sha256 } from '@clearcompliance/shared';
import { TaxCalculationService } from './taxCalculationService.js';
import { AuditLogService } from './auditLogService.js';

/**
 * Allocation recommendation for a tax type
 */
export interface AllocationRecommendation {
  /** Tax type */
  taxType: 'PAYGW' | 'GST' | 'SUPER';
  /** Source entry IDs that generated this obligation */
  sourceEntryIds: string[];
  /** Expected tax amount in cents */
  expectedAmountCents: number;
  /** Currently allocated amount in cents */
  currentAllocatedCents: number;
  /** Recommended additional allocation in cents */
  recommendedAllocationCents: number;
  /** Target account ID for allocation */
  targetAccountId: string;
  /** Target account code */
  targetAccountCode: string;
}

/**
 * Result of allocation calculation
 */
export interface AllocationResult {
  /** Period ID */
  periodId: string;
  /** ISO timestamp when calculation was performed */
  calculatedAt: string;
  /** Allocation recommendations by tax type */
  recommendations: AllocationRecommendation[];
  /** Total expected tax obligations in cents */
  totalExpectedCents: number;
  /** Total currently allocated in cents */
  totalAllocatedCents: number;
  /** Gap between expected and allocated in cents */
  totalGapCents: number;
  /** Plugin ID used for calculations */
  pluginId: string;
}

/**
 * Input for executing allocations
 */
export interface ExecuteAllocationInput {
  /** Period ID */
  periodId: string;
  /** Allocations to execute */
  allocations: Array<{
    taxType: string;
    amountCents: number;
    targetAccountId: string;
  }>;
  /** User performing the allocation */
  actorUserId: string;
  /** Request ID for correlation */
  requestId?: string;
}

/**
 * Result of tax account withdrawal validation
 */
export interface WithdrawalValidationResult {
  /** Whether the withdrawal is allowed */
  allowed: boolean;
  /** Reason if not allowed */
  reason?: string;
}

/**
 * Allocation Service
 *
 * Calculates expected tax obligations and manages allocations
 * to designated tax accounts. Enforces one-way rules.
 */
export class AllocationService {
  private taxService: TaxCalculationService;
  private auditService: AuditLogService;

  constructor(private prisma: PrismaClient) {
    this.taxService = new TaxCalculationService();
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Calculate recommended allocations for a period
   *
   * Analyzes ledger entries and calculates expected tax obligations
   * based on source transactions (payroll gross, GST collected).
   *
   * @param organisationId - Organisation ID
   * @param periodId - Period ID
   * @returns Allocation recommendations
   */
  async calculateAllocations(organisationId: string, periodId: string): Promise<AllocationResult> {
    // Verify period exists
    const period = await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    });

    if (!period) {
      throw new Error('Period not found');
    }

    // Get all ledger entries for period
    const entries = await this.prisma.ledgerEntry.findMany({
      where: { organisationId, periodId },
      include: { account: true },
    });

    // Get designated tax accounts
    const taxAccounts = await this.prisma.account.findMany({
      where: { organisationId, isDesignatedTaxAccount: true },
    });

    const paygwAccount = taxAccounts.find((a) => a.code.includes('PAYGW'));
    const gstAccount = taxAccounts.find((a) => a.code.includes('GST'));
    const superAccount = taxAccounts.find((a) => a.code.includes('SUPER'));

    const recommendations: AllocationRecommendation[] = [];
    const effectiveDate = period.startDate;

    // Calculate PAYGW allocations from gross pay entries
    const grossPayEntries = entries.filter((e) => e.entryType === 'PAYROLL_GROSS');
    let expectedPaygw = 0;
    const paygwSourceIds: string[] = [];

    for (const entry of grossPayEntries) {
      try {
        const result = await this.taxService.calculate({
          taxType: 'PAYGW',
          amountCents: Math.abs(entry.amountCents),
          effectiveDate,
          options: {
            payPeriod: period.periodType === 'MONTHLY' ? 'MONTHLY' : 'WEEKLY',
            claimsTaxFreeThreshold: true,
          },
        });
        expectedPaygw += result.taxAmountCents;
        paygwSourceIds.push(entry.id);
      } catch (err) {
        console.warn(
          `[AllocationService] PAYGW calculation failed for entry ${entry.id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    // Get current PAYGW allocations
    const currentPaygwAllocated = entries
      .filter((e) => e.entryType === 'PAYGW_WITHHELD')
      .reduce((sum, e) => sum + e.amountCents, 0);

    // Only add recommendation if there are source entries
    if (paygwAccount && paygwSourceIds.length > 0) {
      recommendations.push({
        taxType: 'PAYGW',
        sourceEntryIds: paygwSourceIds,
        expectedAmountCents: expectedPaygw,
        currentAllocatedCents: currentPaygwAllocated,
        recommendedAllocationCents: Math.max(0, expectedPaygw - currentPaygwAllocated),
        targetAccountId: paygwAccount.id,
        targetAccountCode: paygwAccount.code,
      });
    }

    // Calculate GST allocations from GST_COLLECTED entries
    // GST_COLLECTED entries already represent GST amounts
    const gstCollectedEntries = entries.filter((e) => e.entryType === 'GST_COLLECTED');
    let expectedGst = 0;
    const gstSourceIds: string[] = [];

    for (const entry of gstCollectedEntries) {
      expectedGst += entry.amountCents;
      gstSourceIds.push(entry.id);
    }

    // Current GST allocated is same as collected for designated tax accounts
    const currentGstAllocated = entries
      .filter((e) => e.entryType === 'GST_COLLECTED' && e.account.isDesignatedTaxAccount)
      .reduce((sum, e) => sum + e.amountCents, 0);

    if (gstAccount && expectedGst > 0) {
      recommendations.push({
        taxType: 'GST',
        sourceEntryIds: gstSourceIds,
        expectedAmountCents: expectedGst,
        currentAllocatedCents: currentGstAllocated,
        recommendedAllocationCents: Math.max(0, expectedGst - currentGstAllocated),
        targetAccountId: gstAccount.id,
        targetAccountCode: gstAccount.code,
      });
    }

    // Calculate Super allocations from gross pay entries
    let expectedSuper = 0;
    const superSourceIds: string[] = [];

    for (const entry of grossPayEntries) {
      try {
        const result = await this.taxService.calculate({
          taxType: 'SUPER',
          amountCents: Math.abs(entry.amountCents),
          effectiveDate,
        });
        expectedSuper += result.taxAmountCents;
        superSourceIds.push(entry.id);
      } catch (err) {
        console.warn(
          `[AllocationService] Super calculation failed for entry ${entry.id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    if (superAccount && expectedSuper > 0) {
      // No existing super allocation tracking entry type in schema
      // For now, assume no current allocations
      recommendations.push({
        taxType: 'SUPER',
        sourceEntryIds: superSourceIds,
        expectedAmountCents: expectedSuper,
        currentAllocatedCents: 0,
        recommendedAllocationCents: expectedSuper,
        targetAccountId: superAccount.id,
        targetAccountCode: superAccount.code,
      });
    }

    const totalExpected = recommendations.reduce((sum, r) => sum + r.expectedAmountCents, 0);
    const totalAllocated = recommendations.reduce((sum, r) => sum + r.currentAllocatedCents, 0);

    return {
      periodId,
      calculatedAt: new Date().toISOString(),
      recommendations,
      totalExpectedCents: totalExpected,
      totalAllocatedCents: totalAllocated,
      totalGapCents: totalExpected - totalAllocated,
      pluginId: 'au-2024',
    };
  }

  /**
   * Execute allocations (create ledger entries)
   *
   * Creates ledger entries for the specified allocations.
   * Validates that period is open and target accounts are designated tax accounts.
   *
   * @param organisationId - Organisation ID
   * @param input - Allocation execution input
   * @returns Number of entries created
   */
  async executeAllocations(
    organisationId: string,
    input: ExecuteAllocationInput,
  ): Promise<{ entriesCreated: number; entryIds: string[] }> {
    const period = await this.prisma.period.findFirst({
      where: { id: input.periodId, organisationId },
    });

    if (!period) {
      throw new Error('Period not found');
    }

    if (period.status === 'LOCKED') {
      throw new Error('Cannot allocate to locked period');
    }

    let entriesCreated = 0;
    const entryIds: string[] = [];

    for (const allocation of input.allocations) {
      // Verify target account is designated tax account
      const account = await this.prisma.account.findFirst({
        where: { id: allocation.targetAccountId, organisationId },
      });

      if (!account?.isDesignatedTaxAccount) {
        throw new Error(`Account ${allocation.targetAccountId} is not a designated tax account`);
      }

      if (allocation.amountCents <= 0) {
        throw new Error('Allocation amount must be positive');
      }

      // Determine entry type based on tax type
      let entryType: 'PAYGW_WITHHELD' | 'GST_COLLECTED' | 'SUPER_CONTRIBUTED';
      switch (allocation.taxType) {
        case 'PAYGW':
          entryType = 'PAYGW_WITHHELD';
          break;
        case 'GST':
          entryType = 'GST_COLLECTED';
          break;
        case 'SUPER':
          entryType = 'SUPER_CONTRIBUTED';
          break;
        default:
          throw new Error(`Unknown tax type: ${allocation.taxType}`);
      }

      // Deterministic idempotency key — same inputs always produce the same key
      const idempotencyKey = sha256(
        `allocation_${input.periodId}_${allocation.taxType}_${allocation.targetAccountId}_${allocation.amountCents}`,
      );

      // Idempotency: skip if entry with same key already exists
      const existing = await this.prisma.ledgerEntry.findFirst({
        where: { organisationId, idempotencyKey },
      });
      if (existing) {
        entryIds.push(existing.id);
        continue;
      }

      const entry = await this.prisma.ledgerEntry.create({
        data: {
          organisationId,
          accountId: allocation.targetAccountId,
          periodId: input.periodId,
          entryType,
          amountCents: allocation.amountCents,
          description: `Tax allocation for ${allocation.taxType}`,
          idempotencyKey,
        },
      });

      // Audit the allocation
      await this.auditService.emitAuditEvent({
        organisationId,
        entityType: 'Allocation',
        entityId: entry.id,
        action: 'CREATE',
        actorUserId: input.actorUserId,
        requestId: input.requestId,
        metadata: {
          taxType: allocation.taxType,
          amountCents: allocation.amountCents,
          targetAccountId: allocation.targetAccountId,
          periodId: input.periodId,
        },
      });

      entriesCreated++;
      entryIds.push(entry.id);
    }

    return { entriesCreated, entryIds };
  }

  /**
   * Validate tax account withdrawal (enforce one-way rule)
   *
   * Designated tax accounts have special rules:
   * - Only positive amounts (deposits) are allowed normally
   * - Only BAS_PAYMENT entries can withdraw (negative amounts)
   *
   * @param organisationId - Organisation ID
   * @param accountId - Account ID
   * @param amountCents - Amount in cents (negative for withdrawal)
   * @param entryType - Entry type
   * @returns Validation result
   */
  async validateTaxAccountWithdrawal(
    organisationId: string,
    accountId: string,
    amountCents: number,
    entryType: string,
  ): Promise<WithdrawalValidationResult> {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId, organisationId },
    });

    if (!account?.isDesignatedTaxAccount) {
      // Not a tax account, allow any operation
      return { allowed: true };
    }

    // For designated tax accounts:
    // - Positive amounts (deposits) are always allowed
    // - Negative amounts (withdrawals) only allowed for BAS_PAYMENT
    if (amountCents < 0 && entryType !== 'BAS_PAYMENT') {
      return {
        allowed: false,
        reason: 'Only BAS payments can withdraw from designated tax accounts',
      };
    }

    return { allowed: true };
  }

  /**
   * Get allocation history for a period
   *
   * Returns all allocation-related audit events for a period.
   *
   * @param organisationId - Organisation ID
   * @param periodId - Period ID
   * @returns Allocation audit events
   */
  async getAllocationHistory(organisationId: string, periodId: string) {
    const auditLogs = await this.auditService.listAuditLogs(organisationId, {
      entityType: 'Allocation',
    });

    // Filter to those related to this period
    return auditLogs.filter((log) => {
      if (!log.metadata) return false;
      try {
        const metadata = JSON.parse(log.metadata);
        return metadata.periodId === periodId;
      } catch (err) {
        console.warn(
          `[AllocationService] Malformed metadata in audit log ${log.id}: ${err instanceof Error ? err.message : String(err)}`,
        );
        return false;
      }
    });
  }

  /**
   * Get tax account balance summary
   *
   * Returns current balances for all designated tax accounts.
   *
   * @param organisationId - Organisation ID
   * @returns Tax account balances
   */
  async getTaxAccountBalances(
    organisationId: string,
  ): Promise<Array<{ accountId: string; accountCode: string; balanceCents: number }>> {
    const taxAccounts = await this.prisma.account.findMany({
      where: { organisationId, isDesignatedTaxAccount: true },
    });

    const balances = [];

    for (const account of taxAccounts) {
      const entries = await this.prisma.ledgerEntry.findMany({
        where: { organisationId, accountId: account.id },
      });

      const balance = entries.reduce((sum, e) => sum + e.amountCents, 0);

      balances.push({
        accountId: account.id,
        accountCode: account.code,
        balanceCents: balance,
      });
    }

    return balances;
  }
}
