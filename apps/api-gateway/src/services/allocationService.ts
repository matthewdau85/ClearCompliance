// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
import { AllocationExecutionError } from './allocationExecutionError.js';
import { AllocationIncompleteError } from './allocationIncompleteError.js';

/**
 * Allocation recommendation for a tax type
 */
export interface AllocationRecommendation {
  /** Tax type */
  taxType: 'PAYGW' | 'GST' | 'SUPER' | 'FBT' | 'PAYGI' | 'MEDICARE' | 'FTC' | 'WET' | 'LCT';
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
  /** Run ID for idempotency key scoping (optional; defaults to minute-level timestamp) */
  runId?: string;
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
 * Find a designated tax account by trying multiple patterns with priority-based matching.
 *
 * Matching priority (highest to lowest):
 * 1. Exact code match (case-insensitive)
 * 2. Exact name match (case-insensitive)
 * 3. Code starts with pattern
 * 4. Code or name includes pattern (last resort)
 *
 * This prevents ambiguous matches — e.g., "PAYROLL" matching a "Payroll PAYGW"
 * account before the correct "Payroll Tax" account.
 */
function findTaxAccount(accounts: any[], ...patterns: string[]) {
  for (const pattern of patterns) {
    // Priority 1: exact code match
    const exactCode = accounts.find((a: any) => a.code.toUpperCase() === pattern);
    if (exactCode) return exactCode;

    // Priority 2: exact name match
    const exactName = accounts.find((a: any) => a.name.toUpperCase() === pattern);
    if (exactName) return exactName;

    // Priority 3: code starts with pattern
    const codePrefix = accounts.find((a: any) => a.code.toUpperCase().startsWith(pattern));
    if (codePrefix) return codePrefix;

    // Priority 4: code or name includes pattern (last resort)
    const includes = accounts.find(
      (a: any) => a.code.toUpperCase().includes(pattern) || a.name.toUpperCase().includes(pattern),
    );
    if (includes) return includes;
  }
  return undefined;
}

/**
 * Allocation Service
 *
 * Calculates expected tax obligations and manages allocations
 * to designated tax accounts. Enforces one-way rules.
 */
export class AllocationService {
  private taxService: TaxCalculationService;
  constructor(private prisma: PrismaClient) {
    this.taxService = new TaxCalculationService();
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

    // Allocation CREATE audit events are server-generated in the same transaction
    // as the reserve posting. Description/idempotency alone are not provenance.
    const reserveEntryTypes: Record<string, string> = {
      PAYGW_WITHHELD: 'PAYGW',
      GST_COLLECTED: 'GST',
      SUPER_CONTRIBUTED: 'SUPER',
      FBT_INSTALMENT: 'FBT',
      PAYG_INSTALMENT: 'PAYGI',
      FUEL_TAX_CREDIT: 'FTC',
      WET_PAYABLE: 'WET',
      LCT_PAYABLE: 'LCT',
    };
    const candidates = entries.filter((e) => reserveEntryTypes[e.entryType]);
    // Keep the parameter count bounded for larger synthetic/real periods.
    const audits: Array<{ entityId: string; metadata: import('@prisma/client').Prisma.JsonValue }> =
      [];
    for (let offset = 0; offset < candidates.length; offset += 1000) {
      audits.push(
        ...(await this.prisma.auditLog.findMany({
          where: {
            organisationId,
            entityType: 'Allocation',
            action: 'CREATE',
            entityId: { in: candidates.slice(offset, offset + 1000).map((e) => e.id) },
          },
          select: { entityId: true, metadata: true },
        })),
      );
    }
    const auditByEntry = new Map<string, typeof audits>();
    const reversalsByEntry = new Map<string, typeof entries>();
    for (const entry of entries) {
      if (entry.entryType !== 'REVERSAL' || !entry.reversedEntryId) continue;
      const reversals = reversalsByEntry.get(entry.reversedEntryId) ?? [];
      reversals.push(entry);
      reversalsByEntry.set(entry.reversedEntryId, reversals);
    }
    for (const audit of audits) {
      const existing = auditByEntry.get(audit.entityId) ?? [];
      existing.push(audit);
      auditByEntry.set(audit.entityId, existing);
    }
    const reserveIds = new Set<string>();
    const reversedByType = new Map<string, number>();
    for (const entry of candidates) {
      const taxType = reserveEntryTypes[entry.entryType]!;
      const records = auditByEntry.get(entry.id) ?? [];
      if (!records.length) {
        // Preserve ordinary historical source entries; don't silently classify
        // a recognizable legacy reserve posting without matching audit evidence.
        if (entry.description?.startsWith('Tax allocation for ')) {
          throw new AllocationIncompleteError(taxType, 'AMBIGUOUS_RESERVE_PROVENANCE');
        }
        continue;
      }
      const meta = records[0]?.metadata;
      if (
        records.length !== 1 ||
        !meta ||
        typeof meta !== 'object' ||
        Array.isArray(meta) ||
        meta.taxType !== taxType ||
        meta.periodId !== periodId ||
        meta.targetAccountId !== entry.accountId ||
        meta.amountCents !== entry.amountCents ||
        !entry.account.isDesignatedTaxAccount ||
        entry.amountCents <= 0
      ) {
        throw new AllocationIncompleteError(taxType, 'AMBIGUOUS_RESERVE_PROVENANCE');
      }
      reserveIds.add(entry.id);
      const reversals = reversalsByEntry.get(entry.id) ?? [];
      if (reversals.length) {
        if (
          reversals.length !== 1 ||
          reversals[0]!.accountId !== entry.accountId ||
          reversals[0]!.amountCents !== -entry.amountCents
        ) {
          throw new AllocationIncompleteError(taxType, 'AMBIGUOUS_RESERVE_PROVENANCE');
        }
        reversedByType.set(taxType, (reversedByType.get(taxType) ?? 0) + entry.amountCents);
      }
    }
    const sourceEntries = entries.filter((e) => !reserveIds.has(e.id));
    // A reserve posting is not evidence that an original obligation survives.
    // Missing source history is different from a valid net-zero GST position.
    const sourceTypes = new Set(sourceEntries.map((e) => e.entryType as string));
    for (const entry of candidates) {
      if (!reserveIds.has(entry.id)) continue;
      const taxType = reserveEntryTypes[entry.entryType]!;
      const expectedSource =
        taxType === 'PAYGW' || taxType === 'SUPER' ? 'PAYROLL_GROSS' : entry.entryType;
      if (!sourceTypes.has(expectedSource)) {
        throw new AllocationIncompleteError(taxType, 'AMBIGUOUS_RESERVE_PROVENANCE');
      }
    }

    const paygwAccount = findTaxAccount(taxAccounts, 'PAYGW', 'PAY-AS-YOU-GO');
    const gstAccount = findTaxAccount(taxAccounts, 'GST', 'GOODS AND SERVICES');
    const superAccount = findTaxAccount(taxAccounts, 'SUPER', 'SUPERANNUATION');
    const fbtAccount = findTaxAccount(taxAccounts, 'FBT', 'FRINGE BENEFIT');
    const paygiAccount = findTaxAccount(taxAccounts, 'PAYGI', 'PAYG INSTALMENT');

    const recommendations: AllocationRecommendation[] = [];
    const effectiveDate = period.startDate;

    // Calculate PAYGW allocations from gross pay entries
    const grossPayEntries = entries.filter((e) => e.entryType === 'PAYROLL_GROSS');
    let expectedPaygw = 0;
    const paygwSourceIds: string[] = [];

    // Parallel PAYGW calculation (CPU-only, no I/O dependencies between entries)
    const paygwResults = await Promise.allSettled(
      grossPayEntries.map((entry) =>
        this.taxService
          .calculate({
            taxType: 'PAYGW',
            amountCents: Math.abs(entry.amountCents),
            effectiveDate,
            options: {
              payPeriod: period.periodType === 'MONTHLY' ? 'MONTHLY' : 'FORTNIGHTLY',
              claimsTaxFreeThreshold: false,
            },
          })
          .then((result) => ({ entryId: entry.id, taxAmountCents: result.taxAmountCents })),
      ),
    );
    for (const r of paygwResults) {
      if (r.status === 'rejected') {
        throw new AllocationIncompleteError('PAYGW', 'CALCULATION_FAILED');
      }
      if (r.status === 'fulfilled') {
        expectedPaygw += r.value.taxAmountCents;
        paygwSourceIds.push(r.value.entryId);
      }
    }

    // Get current PAYGW allocations
    const currentPaygwAllocated =
      entries
        .filter((e) => e.entryType === 'PAYGW_WITHHELD' && e.account.isDesignatedTaxAccount)
        .reduce((sum, e) => sum + e.amountCents, 0) - (reversedByType.get('PAYGW') ?? 0);

    // Only add recommendation if there are source entries
    if (expectedPaygw > 0 && !paygwAccount) {
      throw new AllocationIncompleteError('PAYGW', 'MISSING_DESIGNATED_ACCOUNT');
    }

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

    // Calculate GST allocations as NET GST payable = GST collected (BAS label 1A)
    // minus GST paid / input tax credits (BAS label 1B). Buffering gross GST_COLLECTED
    // over-funds the GST set-aside; the amount actually owed to the ATO is the net.
    // (Mirrors the net figure already used in aiService: `gst - gstPaid`.)
    const gstCollectedEntries = sourceEntries.filter((e) => e.entryType === 'GST_COLLECTED');
    const gstPaidEntries = entries.filter((e) => e.entryType === 'GST_PAID');
    const gstSourceIds: string[] = [];

    let gstCollectedCents = 0;
    for (const entry of gstCollectedEntries) {
      gstCollectedCents += entry.amountCents;
      gstSourceIds.push(entry.id);
    }

    let gstPaidCents = 0;
    for (const entry of gstPaidEntries) {
      gstPaidCents += entry.amountCents;
      gstSourceIds.push(entry.id);
    }

    // A net GST refund position (1B > 1A) requires no buffer, so floor at zero.
    const expectedGst = Math.max(0, gstCollectedCents - gstPaidCents);

    // Current GST allocated is same as collected for designated tax accounts
    const currentGstAllocated =
      entries
        .filter((e) => e.entryType === 'GST_COLLECTED' && e.account.isDesignatedTaxAccount)
        .reduce((sum, e) => sum + e.amountCents, 0) - (reversedByType.get('GST') ?? 0);

    if (expectedGst > 0 && !gstAccount) {
      throw new AllocationIncompleteError('GST', 'MISSING_DESIGNATED_ACCOUNT');
    }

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

    // Parallel Super calculation (CPU-only, no I/O dependencies between entries)
    const superResults = await Promise.allSettled(
      grossPayEntries.map((entry) =>
        this.taxService
          .calculate({
            taxType: 'SUPER',
            amountCents: Math.abs(entry.amountCents),
            effectiveDate,
          })
          .then((result) => ({ entryId: entry.id, taxAmountCents: result.taxAmountCents })),
      ),
    );
    for (const r of superResults) {
      if (r.status === 'rejected') {
        throw new AllocationIncompleteError('SUPER', 'CALCULATION_FAILED');
      }
      if (r.status === 'fulfilled') {
        expectedSuper += r.value.taxAmountCents;
        superSourceIds.push(r.value.entryId);
      }
    }

    // Get current SUPER allocations (SUPER_CONTRIBUTED entries on the designated account)
    const currentSuperAllocated =
      entries
        .filter((e) => e.entryType === 'SUPER_CONTRIBUTED' && e.account.isDesignatedTaxAccount)
        .reduce((sum, e) => sum + e.amountCents, 0) - (reversedByType.get('SUPER') ?? 0);

    if (expectedSuper > 0 && !superAccount) {
      throw new AllocationIncompleteError('SUPER', 'MISSING_DESIGNATED_ACCOUNT');
    }

    if (superAccount && expectedSuper > 0) {
      recommendations.push({
        taxType: 'SUPER',
        sourceEntryIds: superSourceIds,
        expectedAmountCents: expectedSuper,
        currentAllocatedCents: currentSuperAllocated,
        recommendedAllocationCents: Math.max(0, expectedSuper - currentSuperAllocated),
        targetAccountId: superAccount.id,
        targetAccountCode: superAccount.code,
      });
    }

    // Calculate FBT — use FBT_INSTALMENT entries as source data, but compute expected from gross
    // NOTE: FBT instalments are ATO-notified amounts. For calculated FBT, use FbtCalculator on benefit entries.
    const fbtEntries = sourceEntries.filter((e) => e.entryType === 'FBT_INSTALMENT');
    const fbtSourceIds = fbtEntries.map((e) => e.id);
    // Expected FBT = sum of instalment obligations (these are ATO-notified amounts, not calculated)
    // The instalment entries represent the ATO's quarterly instalment notice amount
    const expectedFbt = fbtEntries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0);
    const currentFbtAllocated =
      entries
        .filter((e) => e.entryType === 'FBT_INSTALMENT' && e.account.isDesignatedTaxAccount)
        .reduce((sum, e) => sum + Math.abs(e.amountCents), 0) - (reversedByType.get('FBT') ?? 0);

    if (expectedFbt > 0 && !fbtAccount) {
      throw new AllocationIncompleteError('FBT', 'MISSING_DESIGNATED_ACCOUNT');
    }

    if (fbtAccount && expectedFbt > 0) {
      recommendations.push({
        taxType: 'FBT',
        sourceEntryIds: fbtSourceIds,
        expectedAmountCents: expectedFbt,
        currentAllocatedCents: currentFbtAllocated,
        recommendedAllocationCents: Math.max(0, expectedFbt - currentFbtAllocated),
        targetAccountId: fbtAccount.id,
        targetAccountCode: fbtAccount.code,
      });
    }

    // Calculate PAYGI allocations from PAYG_INSTALMENT entries
    // NOTE: PAYG instalments are ATO-notified amounts (rate x income). For calculated T9, use instalment rate from ATO notice.
    const paygiEntries = sourceEntries.filter((e) => e.entryType === 'PAYG_INSTALMENT');
    const expectedPaygi = paygiEntries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0);
    const paygiSourceIds = paygiEntries.map((e) => e.id);
    const currentPaygiAllocated =
      entries
        .filter((e) => e.entryType === 'PAYG_INSTALMENT' && e.account.isDesignatedTaxAccount)
        .reduce((sum, e) => sum + Math.abs(e.amountCents), 0) - (reversedByType.get('PAYGI') ?? 0);

    if (expectedPaygi > 0 && !paygiAccount) {
      throw new AllocationIncompleteError('PAYGI', 'MISSING_DESIGNATED_ACCOUNT');
    }

    if (paygiAccount && expectedPaygi > 0) {
      recommendations.push({
        taxType: 'PAYGI',
        sourceEntryIds: paygiSourceIds,
        expectedAmountCents: expectedPaygi,
        currentAllocatedCents: currentPaygiAllocated,
        recommendedAllocationCents: Math.max(0, expectedPaygi - currentPaygiAllocated),
        targetAccountId: paygiAccount.id,
        targetAccountCode: paygiAccount.code,
      });
    }

    // Note: Medicare Levy is embedded in PAYGW NAT 1004 coefficients;
    // no separate allocation needed (it's withheld as part of PAYGW).

    // Calculate FTC allocations from FUEL_TAX_CREDIT entries
    const ftcEntries = sourceEntries.filter((e) => e.entryType === 'FUEL_TAX_CREDIT');
    const ftcAllocated =
      entries
        .filter((e) => e.entryType === 'FUEL_TAX_CREDIT' && e.account.isDesignatedTaxAccount)
        .reduce((sum, e) => sum + e.amountCents, 0) - (reversedByType.get('FTC') ?? 0);
    const ftcExpected = ftcEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const ftcAccount = findTaxAccount(taxAccounts, 'FTC', 'FUEL TAX');
    if (ftcExpected > 0 && !ftcAccount) {
      throw new AllocationIncompleteError('FTC', 'MISSING_DESIGNATED_ACCOUNT');
    }

    if (ftcExpected > 0 && ftcAccount) {
      recommendations.push({
        taxType: 'FTC',
        sourceEntryIds: ftcEntries.map((e) => e.id),
        expectedAmountCents: ftcExpected,
        currentAllocatedCents: ftcAllocated,
        recommendedAllocationCents: Math.max(0, ftcExpected - ftcAllocated),
        targetAccountId: ftcAccount.id,
        targetAccountCode: ftcAccount.code,
      });
    }

    // Calculate WET allocations from WET_PAYABLE entries
    const wetEntries = sourceEntries.filter((e) => e.entryType === 'WET_PAYABLE');
    const wetAllocated =
      entries
        .filter((e) => e.entryType === 'WET_PAYABLE' && e.account.isDesignatedTaxAccount)
        .reduce((sum, e) => sum + e.amountCents, 0) - (reversedByType.get('WET') ?? 0);
    const wetExpected = wetEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const wetAccount = findTaxAccount(taxAccounts, 'WET', 'WINE');
    if (wetExpected > 0 && !wetAccount) {
      throw new AllocationIncompleteError('WET', 'MISSING_DESIGNATED_ACCOUNT');
    }

    if (wetExpected > 0 && wetAccount) {
      recommendations.push({
        taxType: 'WET',
        sourceEntryIds: wetEntries.map((e) => e.id),
        expectedAmountCents: wetExpected,
        currentAllocatedCents: wetAllocated,
        recommendedAllocationCents: Math.max(0, wetExpected - wetAllocated),
        targetAccountId: wetAccount.id,
        targetAccountCode: wetAccount.code,
      });
    }

    // Calculate LCT allocations from LCT_PAYABLE entries
    const lctEntries = sourceEntries.filter((e) => e.entryType === 'LCT_PAYABLE');
    const lctAllocated =
      entries
        .filter((e) => e.entryType === 'LCT_PAYABLE' && e.account.isDesignatedTaxAccount)
        .reduce((sum, e) => sum + e.amountCents, 0) - (reversedByType.get('LCT') ?? 0);
    const lctExpected = lctEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const lctAccount = findTaxAccount(taxAccounts, 'LCT', 'LUXURY CAR');
    if (lctExpected > 0 && !lctAccount) {
      throw new AllocationIncompleteError('LCT', 'MISSING_DESIGNATED_ACCOUNT');
    }

    if (lctExpected > 0 && lctAccount) {
      recommendations.push({
        taxType: 'LCT',
        sourceEntryIds: lctEntries.map((e) => e.id),
        expectedAmountCents: lctExpected,
        currentAllocatedCents: lctAllocated,
        recommendedAllocationCents: Math.max(0, lctExpected - lctAllocated),
        targetAccountId: lctAccount.id,
        targetAccountCode: lctAccount.code,
      });
    }

    const totalExpected = recommendations.reduce((sum, r) => sum + r.expectedAmountCents, 0);
    const totalAllocated = recommendations.reduce((sum, r) => sum + r.currentAllocatedCents, 0);

    // Resolve effective plugin based on period start date instead of hardcoding
    const effectivePlugin = this.taxService.getEffectivePlugin('AU', effectiveDate);
    const pluginId = effectivePlugin?.manifest?.id ?? 'au-2024';

    return {
      periodId,
      calculatedAt: new Date().toISOString(),
      recommendations,
      totalExpectedCents: totalExpected,
      totalAllocatedCents: totalAllocated,
      totalGapCents: recommendations.reduce((sum, r) => sum + r.recommendedAllocationCents, 0),
      pluginId,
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
    // Serialize eligibility reads and writes with ledger and audit writers.
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${organisationId}))`;
      const period = await tx.period.findFirst({ where: { id: input.periodId, organisationId } });
      if (!period) throw new AllocationExecutionError('PERIOD_NOT_FOUND', 'Period not found');
      if (period.status !== 'OPEN') {
        throw new AllocationExecutionError(
          'PERIOD_NOT_OPEN',
          period.status === 'LOCKED'
            ? 'Cannot allocate to locked period'
            : 'Cannot allocate to non-open period',
        );
      }
      if (input.allocations.length < 1 || input.allocations.length > 10) {
        throw new AllocationExecutionError('INVALID_REQUEST', 'Invalid allocation batch size');
      }

      const runKey = input.runId ?? new Date().toISOString().substring(0, 16);
      const seen = new Set<string>();
      const prepared: Array<{
        allocation: ExecuteAllocationInput['allocations'][number];
        idempotencyKey: string;
        existingId?: string;
      }> = [];
      for (const allocation of input.allocations) {
        if (
          !Number.isSafeInteger(allocation.amountCents) ||
          allocation.amountCents <= 0 ||
          allocation.amountCents > 2147483647
        ) {
          throw new AllocationExecutionError(
            'INVALID_REQUEST',
            'Allocation amount must be positive integer cents within ledger range',
          );
        }
        if (seen.has(allocation.taxType)) {
          throw new AllocationExecutionError('INVALID_REQUEST', 'Duplicate allocation tax type');
        }
        seen.add(allocation.taxType);
        const account = await tx.account.findFirst({
          where: { id: allocation.targetAccountId, organisationId },
        });
        if (!account?.isDesignatedTaxAccount || account.id !== allocation.targetAccountId) {
          throw new AllocationExecutionError(
            'INVALID_REQUEST',
            'Account is not a designated tax account',
          );
        }
        const idempotencyKey = sha256(
          `allocation_${input.periodId}_${allocation.taxType}_${allocation.targetAccountId}_${allocation.amountCents}_${runKey}`,
        );
        const existing = await tx.ledgerEntry.findFirst({
          where: { organisationId, idempotencyKey },
        });
        prepared.push({ allocation, idempotencyKey, existingId: existing?.id });
      }

      // An exact replay creates nothing. Validate every new allocation against
      // one fresh tenant-scoped calculation before making any write.
      if (prepared.some((item) => !item.existingId)) {
        const calculated = await new AllocationService(
          tx as unknown as PrismaClient,
        ).calculateAllocations(organisationId, input.periodId);
        for (const { allocation, existingId } of prepared) {
          if (existingId) continue;
          const matches = calculated.recommendations.filter(
            (r) =>
              r.taxType === allocation.taxType && r.targetAccountId === allocation.targetAccountId,
          );
          const gap = matches[0]?.recommendedAllocationCents;
          if (
            matches.length !== 1 ||
            gap === undefined ||
            !Number.isSafeInteger(gap) ||
            gap < allocation.amountCents
          ) {
            throw new AllocationExecutionError(
              'STALE_RECOMMENDATION',
              'Allocation no longer matches the current recommendation',
            );
          }
        }
      }

      let entriesCreated = 0;
      const entryIds: string[] = [];
      for (const { allocation, idempotencyKey, existingId } of prepared) {
        if (existingId) {
          entryIds.push(existingId);
          continue;
        }
        // Determine entry type based on tax type
        let entryType: any;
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
          case 'FBT':
            entryType = 'FBT_INSTALMENT';
            break;
          case 'PAYGI':
            entryType = 'PAYG_INSTALMENT';
            break;
          case 'MEDICARE':
            entryType = 'FUNDING_ALLOCATED';
            break;
          case 'FTC':
            entryType = 'FUEL_TAX_CREDIT';
            break;
          case 'WET':
            entryType = 'WET_PAYABLE';
            break;
          case 'LCT':
            entryType = 'LCT_PAYABLE';
            break;
          default:
            throw new Error(`Unknown tax type: ${allocation.taxType}`);
        }

        const entry = await tx.ledgerEntry.create({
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
        const auditService = new AuditLogService(tx as unknown as PrismaClient);
        await auditService.emitAuditEvent({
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
    });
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

    if (!account) return { allowed: false, reason: 'Account not found' };
    if (!account.isDesignatedTaxAccount) {
      // Not a tax account, allow any operation
      return { allowed: true };
    }

    // For designated tax accounts:
    // - Positive amounts (deposits) are always allowed
    // - Negative amounts (withdrawals) only allowed for:
    //     BAS_PAYMENT — paying the ATO
    //     REVERSAL    — system unwinding of a prior auto-sweep when a locked
    //                   period is reopened (offsets a specific prior entry)
    // All other negative entries on a tax account are refused (one-way rule).
    const ALLOWED_WITHDRAWAL_TYPES = ['BAS_PAYMENT', 'REVERSAL'];
    if (amountCents < 0 && !ALLOWED_WITHDRAWAL_TYPES.includes(entryType)) {
      return {
        allowed: false,
        reason: 'Only BAS payments or system reversals can withdraw from designated tax accounts',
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
    // Query with JSONB path filter to find audit logs referencing this periodId.
    const auditLogs = await this.prisma.auditLog.findMany({
      where: {
        organisationId,
        entityType: 'Allocation',
        metadata: { path: ['periodId'], equals: periodId },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    return auditLogs;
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

    if (taxAccounts.length === 0) return [];

    // Single aggregation query instead of N+1 per-account findMany.
    // Previously this fired one unbounded findMany per tax account,
    // loading ALL ledger entries into memory — causing heap exhaustion at scale.
    const accountIds = taxAccounts.map((a) => a.id);
    const aggregations = await this.prisma.ledgerEntry.groupBy({
      by: ['accountId'],
      where: { organisationId, accountId: { in: accountIds } },
      _sum: { amountCents: true },
    });

    const balanceMap = new Map(aggregations.map((a) => [a.accountId, a._sum.amountCents || 0]));

    return taxAccounts.map((account) => ({
      accountId: account.id,
      accountCode: account.code,
      balanceCents: balanceMap.get(account.id) || 0,
    }));
  }
}
