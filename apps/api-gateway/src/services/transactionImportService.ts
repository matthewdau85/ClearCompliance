// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Transaction Import Service
 *
 * Handles importing transactions from external connectors into ledger entries:
 * - Deduplication via idempotency keys
 * - Account mapping from external to internal accounts
 * - Period detection based on transaction date
 * - Error handling and metrics
 */

import type { PrismaClient, LedgerEntryType } from '@prisma/client';
import type { Transaction, SyncResult } from '@clearcompliance/connectors';
import { AllocationService } from './allocationService.js';
import { AuditLogService } from './auditLogService.js';

/**
 * Input for importing transactions from a sync operation
 */
export interface ImportTransactionsInput {
  integrationId: string;
  transactions: Transaction[];
}

/**
 * Result of processing a single transaction
 */
interface TransactionProcessResult {
  status: 'imported' | 'skipped' | 'failed';
  externalId: string;
  ledgerEntryId?: string;
  periodId?: string;
  reason?: string;
}

/**
 * Detail of a single tax type sweep allocation
 */
export interface ImportSweepDetail {
  taxType: string;
  amountCents: number;
  accountCode: string;
}

/**
 * Result of the post-import tax sweep
 */
export interface ImportSweepResult {
  allocationsCreated: number;
  totalSweptCents: number;
  sweepDetails: ImportSweepDetail[];
}

/**
 * Extended import result that includes optional sweep data
 */
export interface ImportResult extends SyncResult {
  sweepResult?: ImportSweepResult;
}

/**
 * Determines the ledger entry type based on transaction characteristics.
 *
 * Uses both `category` and `description` fields for more accurate matching,
 * with guards against false positives (e.g. "tax refund" != PAYGW_WITHHELD).
 */
function determineEntryType(transaction: Transaction): LedgerEntryType {
  const category = transaction.category?.toLowerCase() ?? '';
  const desc = transaction.description?.toLowerCase() ?? '';
  const combined = `${category} ${desc}`;

  // Payroll — salary, wages, payroll runs
  if (category.includes('payroll') || category.includes('salary') || category.includes('wages')) {
    return 'PAYROLL_GROSS';
  }

  // GST — explicit GST transactions
  if (category.includes('gst')) {
    return transaction.amountCents > 0 ? 'GST_COLLECTED' : 'GST_PAID';
  }

  // Super guarantee contributions — require explicit super context
  if (
    (category.includes('super') || category.includes('superannuation')) &&
    !combined.includes('supermarket') &&
    !combined.includes('superstore')
  ) {
    return 'SUPER_CONTRIBUTED';
  }

  // PAYGW — tax withholding (not "tax refund", "tax return", "credit")
  if (
    (category.includes('tax') || category.includes('withhold') || category.includes('paygw')) &&
    !combined.includes('refund') &&
    !combined.includes('return') &&
    !combined.includes('credit') &&
    !combined.includes('uber') &&
    !combined.includes('taxi')
  ) {
    return 'PAYGW_WITHHELD';
  }

  // ATO payments — could be BAS payment, instalment, etc.
  if (
    combined.includes('ato') &&
    (combined.includes('payment') || combined.includes('instalment'))
  ) {
    return 'PAYG_INSTALMENT';
  }

  // FBT
  if (combined.includes('fringe benefit') || combined.includes('fbt')) {
    return 'FBT_INSTALMENT';
  }

  // Fuel tax credits
  if (combined.includes('fuel tax') || combined.includes('ftc')) {
    return 'FUEL_TAX_CREDIT';
  }

  // Funding/grants
  if (category.includes('grant') || category.includes('funding')) {
    return 'FUNDING_ALLOCATED';
  }

  // Explicit adjustments — only if category explicitly indicates an adjustment
  if (category.includes('adjustment') || category.includes('correction')) {
    return 'ADJUSTMENT';
  }

  // Unclassified — transactions that don't match any known category.
  // These appear in a separate review queue, not mixed with manual adjustments.
  return 'UNCLASSIFIED' as LedgerEntryType;
}

export class TransactionImportService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Import transactions from a connector sync into ledger entries
   */
  async importTransactions(
    organisationId: string,
    actorUserId: string,
    input: ImportTransactionsInput,
  ): Promise<ImportResult> {
    const startTime = Date.now();
    const results: TransactionProcessResult[] = [];
    const errors: string[] = [];

    // Get integration to verify it exists
    const integration = await this.prisma.connectorIntegration.findFirst({
      where: { id: input.integrationId, organisationId },
    });

    if (!integration) {
      throw new Error('Integration not found');
    }

    // Load account mappings for this integration
    const accountMappings = await this.prisma.connectorAccountMapping.findMany({
      where: {
        integrationId: input.integrationId,
        organisationId,
        isActive: true,
      },
    });

    // Build mapping lookup: externalAccountId -> internalAccountId
    const mappingLookup = new Map<string, string>();
    for (const mapping of accountMappings) {
      mappingLookup.set(mapping.externalAccountId, mapping.internalAccountId);
    }

    // Get the default operating account if no mapping exists
    const defaultAccount = await this.prisma.account.findFirst({
      where: {
        organisationId,
        accountType: 'OPERATING',
      },
      orderBy: { createdAt: 'asc' },
    });

    // Process transactions in batches for efficiency
    const BATCH_SIZE = 50;
    const batches = [];
    for (let i = 0; i < input.transactions.length; i += BATCH_SIZE) {
      batches.push(input.transactions.slice(i, i + BATCH_SIZE));
    }

    for (const batch of batches) {
      // Process batch in a transaction
      const batchResults = await this.prisma.$transaction(async (tx) => {
        const batchProcessResults: TransactionProcessResult[] = [];

        for (const transaction of batch) {
          try {
            const result = await this.processTransaction(
              tx as unknown as PrismaClient,
              organisationId,
              actorUserId,
              input.integrationId,
              transaction,
              mappingLookup,
              defaultAccount?.id,
            );
            batchProcessResults.push(result);
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown error';
            batchProcessResults.push({
              status: 'failed',
              externalId: transaction.externalId,
              reason: message,
            });
            errors.push(`Transaction ${transaction.externalId}: ${message}`);
          }
        }

        return batchProcessResults;
      });

      results.push(...batchResults);
    }

    const importedCount = results.filter((r) => r.status === 'imported').length;

    // Emit audit event for the import
    const auditService = new AuditLogService(this.prisma);
    await auditService.emitAuditEvent({
      organisationId,
      entityType: 'ConnectorIntegration',
      entityId: input.integrationId,
      action: 'UPDATE',
      actorUserId,
      metadata: {
        operation: 'transaction_import',
        fetchedCount: input.transactions.length,
        importedCount,
        skippedCount: results.filter((r) => r.status === 'skipped').length,
        failedCount: results.filter((r) => r.status === 'failed').length,
      },
    });

    // Real-time tax set-aside: sweep after import if entries were created
    let sweepResult: ImportSweepResult | undefined;
    if (importedCount > 0) {
      const affectedPeriodIds = [
        ...new Set(
          results.filter((r) => r.status === 'imported' && r.periodId).map((r) => r.periodId!),
        ),
      ];
      if (affectedPeriodIds.length > 0) {
        try {
          sweepResult = await this.sweepAfterImport(organisationId, actorUserId, affectedPeriodIds);
        } catch {
          // Sweep failure should not break the import — log via audit
          errors.push('Post-import sweep failed');
        }
      }
    }

    return {
      fetchedCount: input.transactions.length,
      importedCount,
      skippedCount: results.filter((r) => r.status === 'skipped').length,
      failedCount: results.filter((r) => r.status === 'failed').length,
      errors,
      syncedAt: new Date(),
      durationMs: Date.now() - startTime,
      sweepResult,
    };
  }

  /**
   * Process a single transaction
   */
  private async processTransaction(
    tx: PrismaClient,
    organisationId: string,
    _actorUserId: string,
    integrationId: string,
    transaction: Transaction,
    mappingLookup: Map<string, string>,
    defaultAccountId?: string,
  ): Promise<TransactionProcessResult> {
    // Build idempotency key
    const idempotencyKey = `connector:${integrationId}:${transaction.externalId}`;

    // Check if already imported
    const existing = await tx.ledgerEntry.findFirst({
      where: { idempotencyKey, organisationId },
    });

    if (existing) {
      return {
        status: 'skipped',
        externalId: transaction.externalId,
        ledgerEntryId: existing.id,
        reason: 'Already imported',
      };
    }

    // Find internal account
    let internalAccountId: string | undefined;
    if (transaction.externalAccountId) {
      internalAccountId = mappingLookup.get(transaction.externalAccountId);
    }

    // Fall back to default account
    if (!internalAccountId) {
      internalAccountId = defaultAccountId;
    }

    if (!internalAccountId) {
      return {
        status: 'failed',
        externalId: transaction.externalId,
        reason: 'No account mapping and no default account',
      };
    }

    // Find appropriate period based on transaction date
    const period = await tx.period.findFirst({
      where: {
        organisationId,
        status: 'OPEN',
        startDate: { lte: transaction.date },
        endDate: { gte: transaction.date },
      },
    });

    if (!period) {
      // Check if there's a LOCKED period that covers this date (backdated transaction)
      const lockedPeriod = await tx.period.findFirst({
        where: {
          organisationId,
          status: 'LOCKED',
          startDate: { lte: transaction.date },
          endDate: { gte: transaction.date },
        },
      });

      if (lockedPeriod) {
        return {
          status: 'failed',
          externalId: transaction.externalId,
          reason: `Transaction date ${transaction.date.toISOString().split('T')[0]} falls in locked period ${lockedPeriod.id}. Reopen the period or adjust manually.`,
        };
      }

      return {
        status: 'failed',
        externalId: transaction.externalId,
        reason: `No open period for date ${transaction.date.toISOString().split('T')[0]}`,
      };
    }

    // Skip zero-amount transactions
    if (transaction.amountCents === 0) {
      return {
        status: 'skipped',
        externalId: transaction.externalId,
        reason: 'Zero amount transaction',
      };
    }

    // Determine entry type
    const entryType = determineEntryType(transaction);

    // Create ledger entry
    const entry = await tx.ledgerEntry.create({
      data: {
        organisationId,
        accountId: internalAccountId,
        periodId: period.id,
        entryType,
        amountCents: transaction.amountCents,
        description: transaction.description,
        idempotencyKey,
        postedAt: transaction.date,
        metadata: JSON.stringify({
          source: 'connector',
          integrationId,
          externalId: transaction.externalId,
          externalAccountId: transaction.externalAccountId,
          category: transaction.category,
          originalMetadata: transaction.metadata,
        }),
      },
    });

    // GST line-item decomposition: extract GST amounts from Xero line items
    if (
      entryType !== 'GST_COLLECTED' &&
      entryType !== 'GST_PAID' &&
      transaction.metadata?.lineItems &&
      Array.isArray(transaction.metadata.lineItems)
    ) {
      const lineItems = transaction.metadata.lineItems as Array<{
        TaxAmount?: number;
        taxAmount?: number;
      }>;
      const totalTaxCents = Math.round(
        lineItems.reduce((sum, item) => sum + (item.TaxAmount ?? item.taxAmount ?? 0), 0) * 100,
      );

      if (totalTaxCents !== 0) {
        const gstKey = `${idempotencyKey}:gst`;
        const existingGst = await tx.ledgerEntry.findFirst({
          where: { idempotencyKey: gstKey, organisationId },
        });

        if (!existingGst) {
          await tx.ledgerEntry.create({
            data: {
              organisationId,
              accountId: internalAccountId,
              periodId: period.id,
              entryType: totalTaxCents > 0 ? 'GST_COLLECTED' : 'GST_PAID',
              amountCents: totalTaxCents,
              description: `GST component: ${transaction.description}`,
              idempotencyKey: gstKey,
              postedAt: transaction.date,
              metadata: JSON.stringify({
                source: 'connector_gst_decomposition',
                integrationId,
                parentExternalId: transaction.externalId,
                lineItemCount: lineItems.length,
              }),
            },
          });
        }
      }
    }

    return {
      status: 'imported',
      externalId: transaction.externalId,
      ledgerEntryId: entry.id,
      periodId: period.id,
    };
  }

  /**
   * Sweep tax obligations to designated trust accounts after an import.
   *
   * Checks org.autoSweepEnabled, calculates allocation gaps for each
   * affected period, and executes allocations. Returns undefined if
   * sweep is disabled or nothing needed allocation.
   */
  private async sweepAfterImport(
    organisationId: string,
    actorUserId: string,
    affectedPeriodIds: string[],
  ): Promise<ImportSweepResult | undefined> {
    const org = await this.prisma.organisation.findUnique({
      where: { id: organisationId },
      select: { autoSweepEnabled: true, enabledTaxTypes: true },
    });

    if (!org?.autoSweepEnabled) return undefined;

    const allocationService = new AllocationService(this.prisma);
    let totalAllocationsCreated = 0;
    let totalSweptCents = 0;
    const sweepDetails: ImportSweepDetail[] = [];

    const enabledTypes =
      org.enabledTaxTypes.length > 0
        ? org.enabledTaxTypes
        : ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE', 'FTC', 'WET', 'LCT'];

    for (const periodId of affectedPeriodIds) {
      const calcResult = await allocationService.calculateAllocations(organisationId, periodId);

      const toAllocate = calcResult.recommendations
        .filter((r) => enabledTypes.includes(r.taxType))
        .filter((r) => r.recommendedAllocationCents > 0);

      if (toAllocate.length > 0) {
        const runId = `import_${new Date().toISOString()}_${periodId}`;
        const execResult = await allocationService.executeAllocations(organisationId, {
          periodId,
          allocations: toAllocate.map((r) => ({
            taxType: r.taxType,
            amountCents: r.recommendedAllocationCents,
            targetAccountId: r.targetAccountId,
          })),
          actorUserId,
          runId,
        });

        totalAllocationsCreated += execResult.entriesCreated;
        for (const rec of toAllocate) {
          totalSweptCents += rec.recommendedAllocationCents;
          sweepDetails.push({
            taxType: rec.taxType,
            amountCents: rec.recommendedAllocationCents,
            accountCode: rec.targetAccountCode,
          });
        }
      }
    }

    if (totalAllocationsCreated === 0) return undefined;

    return { allocationsCreated: totalAllocationsCreated, totalSweptCents, sweepDetails };
  }

  /**
   * Get import statistics for an integration
   */
  async getImportStats(organisationId: string, integrationId: string) {
    const imported = await this.prisma.ledgerEntry.count({
      where: {
        organisationId,
        idempotencyKey: { startsWith: `connector:${integrationId}:` },
      },
    });

    const lastImported = await this.prisma.ledgerEntry.findFirst({
      where: {
        organisationId,
        idempotencyKey: { startsWith: `connector:${integrationId}:` },
      },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, postedAt: true },
    });

    return {
      totalImported: imported,
      lastImportedAt: lastImported?.createdAt ?? null,
      lastTransactionDate: lastImported?.postedAt ?? null,
    };
  }
}
