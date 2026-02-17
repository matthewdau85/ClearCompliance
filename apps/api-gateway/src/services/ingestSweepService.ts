/**
 * Automated Ingest & Sweep Service
 *
 * Orchestrates the full cycle of:
 * 1. Syncing transactions from all connected integrations
 * 2. Calculating tax obligations for the current open period
 * 3. Allocating obligations to designated trust accounts
 *
 * Runs on a configurable schedule (WEEKLY / FORTNIGHTLY / MONTHLY)
 * and can be triggered manually via API.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { AllocationService } from './allocationService.js';
import { AuditLogService } from './auditLogService.js';
import { ConnectorIntegrationService } from './connectorIntegrationService.js';
import { ConnectorCredentialService } from './connectorCredentialService.js';
import { TransactionImportService } from './transactionImportService.js';
import { runWithTenantContext } from '../middleware/tenantIsolation.js';
import { connectorRegistry } from '@clearcompliance/connectors';
import { createLogger } from '../utils/logger.js';

export interface IngestSweepResult {
  logId: string;
  organisationId: string;
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  integrationsSynced: number;
  transactionsFetched: number;
  transactionsImported: number;
  allocationsCreated: number;
  totalSweptCents: number;
  sweepDetails: Array<{
    taxType: string;
    amountCents: number;
    accountCode: string;
  }>;
  errors: string[];
  durationMs: number;
}

/** Frequency intervals in milliseconds */
const FREQUENCY_MS: Record<string, number> = {
  WEEKLY: 7 * 24 * 60 * 60 * 1000,
  FORTNIGHTLY: 14 * 24 * 60 * 60 * 1000,
  MONTHLY: 30 * 24 * 60 * 60 * 1000,
};

export class IngestSweepService {
  private logger = createLogger('ingest-sweep');

  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Check if an organisation is due for ingestion based on its frequency.
   */
  isDue(lastIngestAt: Date | null, frequency: string): boolean {
    if (!lastIngestAt) return true;
    const elapsed = Date.now() - lastIngestAt.getTime();
    const interval = FREQUENCY_MS[frequency] ?? FREQUENCY_MS['MONTHLY'] ?? 30 * 86400000;
    return elapsed >= interval;
  }

  /**
   * Run the full ingest-sweep cycle for a single organisation.
   */
  async runForOrg(
    organisationId: string,
    triggeredBy: 'SCHEDULED' | 'MANUAL',
  ): Promise<IngestSweepResult> {
    const startTime = Date.now();
    const errors: string[] = [];

    // Create log entry
    const log = await this.prisma.ingestSweepLog.create({
      data: {
        organisationId,
        triggeredBy,
        status: 'STARTED',
      },
    });

    let integrationsSynced = 0;
    let totalFetched = 0;
    let totalImported = 0;
    let allocationsCreated = 0;
    let totalSweptCents = 0;
    const sweepDetails: IngestSweepResult['sweepDetails'] = [];

    try {
      // Run inside an isolated tenant context using AsyncLocalStorage.run().
      // This guarantees that concurrent runForOrg calls (via runAll batches)
      // cannot leak tenant context to each other — unlike enterWith() which
      // replaces the store for the entire async chain.
      return await runWithTenantContext(organisationId, async () => {
        // Get org config
        const org = await this.prisma.organisation.findUnique({
          where: { id: organisationId },
          select: {
            autoIngestEnabled: true,
            enabledTaxTypes: true,
            autoSweepEnabled: true,
          },
        });

        if (!org?.autoIngestEnabled) {
          return this.finishLog(log.id, organisationId, 'FAILED', startTime, {
            errors: ['Auto-ingest is disabled'],
          });
        }

        // ── Step 1: Sync all connected integrations ──
        const integrationService = new ConnectorIntegrationService(this.prisma);
        const credentialService = new ConnectorCredentialService(this.prisma);
        const importService = new TransactionImportService(this.prisma);

        const integrations = await this.prisma.connectorIntegration.findMany({
          where: {
            organisationId,
            status: 'CONNECTED',
            isActive: true,
          },
        });

        for (const integration of integrations) {
          try {
            // Get tokens
            const tokens = await integrationService.getDecryptedTokens(
              organisationId,
              integration.id,
            );
            if (!tokens) {
              errors.push(`${integration.connectorType}: no tokens`);
              continue;
            }

            // Get credentials
            let credentials: Record<string, unknown> = { ...tokens };
            if (integration.credentialId) {
              const secret = await credentialService.getDecryptedSecret(
                organisationId,
                integration.credentialId,
              );
              try {
                const parsed = JSON.parse(secret);
                credentials = { ...parsed, ...tokens };
              } catch {
                credentials = { apiKey: secret, ...tokens };
              }
            }

            // Create and initialize connector
            const connector = connectorRegistry.create(integration.connectorType, {
              credentials,
              settings: JSON.parse(integration.settings || '{}'),
            });
            await connector.initialize({
              credentials,
              settings: JSON.parse(integration.settings || '{}'),
            });

            // Use last sync time with 3-day overlap buffer, or 90 days for first sync
            const lastSync = integration.lastSyncAt ? new Date(integration.lastSyncAt) : null;
            const bufferMs = 3 * 24 * 60 * 60 * 1000; // 3-day overlap for safety
            const maxLookbackMs = 90 * 24 * 60 * 60 * 1000; // 90 days max on first sync
            const fromDate = lastSync
              ? new Date(lastSync.getTime() - bufferMs)
              : new Date(Date.now() - maxLookbackMs);
            const toDate = new Date();
            const syncStart = Date.now();
            const result = await connector.fetchTransactions({ fromDate, toDate });

            // Import into ledger
            const importResult = await importService.importTransactions(organisationId, 'SYSTEM', {
              integrationId: integration.id,
              transactions: result.transactions,
            });

            // Record sync log
            const syncStatus =
              importResult.failedCount > 0
                ? importResult.importedCount > 0
                  ? 'PARTIAL'
                  : 'FAILED'
                : 'SUCCESS';

            await integrationService.recordSyncResult(organisationId, integration.id, {
              status: syncStatus,
              syncType: 'SCHEDULED',
              fetchedCount: importResult.fetchedCount,
              importedCount: importResult.importedCount,
              skippedCount: importResult.skippedCount,
              failedCount: importResult.failedCount,
              errors: importResult.errors.length > 0 ? importResult.errors : undefined,
              startedAt: new Date(syncStart),
              durationMs: Date.now() - syncStart,
            });

            integrationsSynced++;
            totalFetched += importResult.fetchedCount;
            totalImported += importResult.importedCount;

            if (importResult.errors.length > 0) {
              errors.push(
                ...importResult.errors
                  .slice(0, 3)
                  .map((e: string) => `${integration.connectorType}: ${e}`),
              );
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Unknown error';
            errors.push(`${integration.connectorType}: ${msg}`);

            // Mark integration as errored if token expired
            if (msg.includes('expired') || msg.includes('unauthorized')) {
              await this.prisma.connectorIntegration.update({
                where: { id: integration.id },
                data: { status: 'EXPIRED' },
              });
            }
          }
        }

        // ── Step 2: Allocate tax obligations to trust accounts ──
        const period = await this.prisma.period.findFirst({
          where: { organisationId, status: 'OPEN' },
          orderBy: { startDate: 'desc' },
          select: { id: true },
        });

        if (period && org.autoSweepEnabled) {
          try {
            const allocationService = new AllocationService(this.prisma);
            const calcResult = await allocationService.calculateAllocations(
              organisationId,
              period.id,
            );

            // Filter by enabled tax types (empty = all)
            const enabledTypes =
              org.enabledTaxTypes.length > 0
                ? org.enabledTaxTypes
                : [
                    'PAYGW',
                    'GST',
                    'SUPER',
                    'FBT',
                    'PAYGI',
                    'MEDICARE',
                    'FTC',
                    'WET',
                    'LCT',
                    'PAYROLL_TAX',
                  ];

            const toAllocate = calcResult.recommendations
              .filter((r) => enabledTypes.includes(r.taxType))
              .filter((r) => r.recommendedAllocationCents > 0);

            if (toAllocate.length > 0) {
              const execResult = await allocationService.executeAllocations(organisationId, {
                periodId: period.id,
                allocations: toAllocate.map((r) => ({
                  taxType: r.taxType,
                  amountCents: r.recommendedAllocationCents,
                  targetAccountId: r.targetAccountId,
                })),
                actorUserId: 'SYSTEM',
              });

              allocationsCreated = execResult.entriesCreated;

              for (const rec of toAllocate) {
                totalSweptCents += rec.recommendedAllocationCents;
                sweepDetails.push({
                  taxType: rec.taxType,
                  amountCents: rec.recommendedAllocationCents,
                  accountCode: rec.targetAccountCode,
                });
              }
            }

            // Audit the ingest-sweep
            const auditService = new AuditLogService(this.prisma);
            await auditService.emitAuditEvent({
              organisationId,
              entityType: 'IngestSweep',
              entityId: log.id,
              action: 'CREATE',
              actorUserId: 'SYSTEM',
              metadata: {
                triggeredBy,
                integrationsSynced,
                totalFetched,
                totalImported,
                allocationsCreated,
                totalSweptCents,
              },
            });
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Allocation failed';
            errors.push(`Allocation: ${msg}`);
          }
        } else if (!period) {
          errors.push('No open period found — skipped allocation');
        }

        // Update org.lastIngestAt
        await this.prisma.organisation.update({
          where: { id: organisationId },
          data: { lastIngestAt: new Date() },
        });

        const status =
          errors.length > 0 ? (integrationsSynced > 0 ? 'PARTIAL' : 'FAILED') : 'SUCCESS';

        return this.finishLog(log.id, organisationId, status, startTime, {
          integrationsSynced,
          transactionsFetched: totalFetched,
          transactionsImported: totalImported,
          allocationsCreated,
          totalSweptCents,
          sweepDetails,
          errors,
        });
      }); // end runWithTenantContext
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected error';
      errors.push(msg);
      return this.finishLog(log.id, organisationId, 'FAILED', startTime, { errors });
    }
  }

  /**
   * Run ingest-sweep for all eligible organisations.
   */
  async runAll(): Promise<{ processed: number; results: IngestSweepResult[] }> {
    const orgs = await this.prisma.organisation.findMany({
      where: { autoIngestEnabled: true },
      select: { id: true, sweepFrequency: true, lastIngestAt: true },
    });

    const eligible = orgs.filter((org) => this.isDue(org.lastIngestAt, org.sweepFrequency));

    // Process in parallel with concurrency limit
    const CONCURRENCY = 5;
    const results: IngestSweepResult[] = [];

    for (let i = 0; i < eligible.length; i += CONCURRENCY) {
      const batch = eligible.slice(i, i + CONCURRENCY);
      const batchResults = await Promise.allSettled(
        batch.map((org) => this.runForOrg(org.id, 'SCHEDULED')),
      );

      for (const result of batchResults) {
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          this.logger.error({ reason: result.reason }, 'Ingest-sweep failed');
        }
      }
    }

    return { processed: results.length, results };
  }

  /**
   * Finalize the IngestSweepLog record.
   */
  private async finishLog(
    logId: string,
    organisationId: string,
    status: 'SUCCESS' | 'PARTIAL' | 'FAILED',
    startTime: number,
    data: {
      integrationsSynced?: number;
      transactionsFetched?: number;
      transactionsImported?: number;
      allocationsCreated?: number;
      totalSweptCents?: number;
      sweepDetails?: IngestSweepResult['sweepDetails'];
      errors?: string[];
    },
  ): Promise<IngestSweepResult> {
    const durationMs = Date.now() - startTime;

    await this.prisma.ingestSweepLog.update({
      where: { id: logId },
      data: {
        status,
        integrationsSynced: data.integrationsSynced ?? 0,
        transactionsFetched: data.transactionsFetched ?? 0,
        transactionsImported: data.transactionsImported ?? 0,
        allocationsCreated: data.allocationsCreated ?? 0,
        totalSweptCents: data.totalSweptCents ?? 0,
        sweepDetails: data.sweepDetails ?? [],
        errors: data.errors && data.errors.length > 0 ? JSON.stringify(data.errors) : null,
        completedAt: new Date(),
        durationMs,
      },
    });

    return {
      logId,
      organisationId,
      status,
      integrationsSynced: data.integrationsSynced ?? 0,
      transactionsFetched: data.transactionsFetched ?? 0,
      transactionsImported: data.transactionsImported ?? 0,
      allocationsCreated: data.allocationsCreated ?? 0,
      totalSweptCents: data.totalSweptCents ?? 0,
      sweepDetails: data.sweepDetails ?? [],
      errors: data.errors ?? [],
      durationMs,
    };
  }
}
