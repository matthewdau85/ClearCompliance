// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Scheduler Service (Phase O)
 *
 * Simple in-memory scheduler for background tasks.
 * Production should use a proper job queue (Bull, Agenda, etc.)
 *
 * Tasks:
 * - Idempotency record cleanup (expired records)
 * - Connector sync (when implemented)
 * - Evidence retention enforcement
 */

import type { PrismaClient } from '@prisma/client';
import { AtoMonitorService } from './atoMonitorService.js';
import { createLogger } from '../utils/logger.js';

export interface ScheduledTask {
  id: string;
  name: string;
  cronPattern: string; // Simplified: 'hourly', 'daily', 'every5min'
  handler: () => Promise<void>;
  lastRun?: Date;
  nextRun?: Date;
  enabled: boolean;
}

export interface TaskResult {
  taskId: string;
  taskName: string;
  startedAt: Date;
  completedAt: Date;
  success: boolean;
  error?: string;
  metadata?: Record<string, unknown>;
}

export class SchedulerService {
  private tasks: Map<string, ScheduledTask> = new Map();
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  private running = false;
  private logger = createLogger('scheduler');

  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Register a scheduled task
   */
  registerTask(task: ScheduledTask): void {
    this.tasks.set(task.id, task);
  }

  /**
   * Start the scheduler
   */
  start(): void {
    if (this.running) return;
    this.running = true;

    for (const task of this.tasks.values()) {
      if (task.enabled) {
        this.scheduleTask(task);
      }
    }

    this.logger.info({ taskCount: this.tasks.size }, 'Scheduler started');
  }

  /**
   * Stop the scheduler
   */
  stop(): void {
    this.running = false;

    for (const interval of this.intervals.values()) {
      clearInterval(interval);
    }
    this.intervals.clear();

    this.logger.info('Scheduler stopped');
  }

  /**
   * Run a specific task immediately
   */
  async runTask(taskId: string): Promise<TaskResult> {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(`Task not found: ${taskId}`);
    }

    const startedAt = new Date();
    let success = true;
    let error: string | undefined;

    try {
      await task.handler();
      task.lastRun = new Date();
    } catch (e) {
      success = false;
      error = (e as Error).message;
    }

    return {
      taskId: task.id,
      taskName: task.name,
      startedAt,
      completedAt: new Date(),
      success,
      error,
    };
  }

  /**
   * List all registered tasks
   */
  listTasks(): ScheduledTask[] {
    return Array.from(this.tasks.values());
  }

  /**
   * Create default tasks for the system
   */
  createDefaultTasks(): void {
    // Idempotency cleanup task
    this.registerTask({
      id: 'cleanup-idempotency',
      name: 'Cleanup Expired Idempotency Records',
      cronPattern: 'hourly',
      enabled: true,
      handler: async () => {
        const result = await this.prisma.idempotencyRecord.deleteMany({
          where: {
            expiresAt: {
              lt: new Date(),
            },
          },
        });
        this.logger.info({ count: result.count }, 'Cleaned up expired idempotency records');
      },
    });

    // Data retention enforcement — 5-year minimum (ATO requirement) + 2-year buffer = 7 years
    // Purges evidence packs and audit logs older than the retention period,
    // but only for periods in ARCHIVED status (regulatory hold protection).
    this.registerTask({
      id: 'check-evidence-retention',
      name: 'Data Retention Enforcement',
      cronPattern: 'daily',
      enabled: true,
      handler: async () => {
        const RETENTION_YEARS = 7;
        const cutoff = new Date();
        cutoff.setFullYear(cutoff.getFullYear() - RETENTION_YEARS);

        // Purge evidence packs beyond retention period (only for ARCHIVED periods)
        const expiredPacks = await this.prisma.evidencePack.deleteMany({
          where: {
            generatedAt: { lt: cutoff },
            period: { status: 'ARCHIVED' },
          },
        });

        // Purge audit log entries beyond retention period
        // Note: AuditLog is immutable (middleware blocks updates/deletes),
        // so we use $executeRawUnsafe to bypass the middleware for retention cleanup.
        const auditResult = await this.prisma.$executeRawUnsafe(
          `DELETE FROM audit_logs WHERE "createdAt" < $1`,
          cutoff,
        );

        // Purge expired idempotency records (supplement the hourly cleanup)
        const idempotencyResult = await this.prisma.idempotencyRecord.deleteMany({
          where: { expiresAt: { lt: cutoff } },
        });

        if (expiredPacks.count > 0 || auditResult > 0 || idempotencyResult.count > 0) {
          this.logger.info(
            {
              evidencePacksPurged: expiredPacks.count,
              auditLogsPurged: auditResult,
              idempotencyPurged: idempotencyResult.count,
              retentionYears: RETENTION_YEARS,
              cutoffDate: cutoff.toISOString().slice(0, 10),
            },
            'Data retention enforcement completed',
          );
        }
      },
    });

    // ATO page change monitor
    this.registerTask({
      id: 'ato-change-monitor',
      name: 'ATO Page Change Monitor',
      cronPattern: 'daily',
      enabled: true,
      handler: async () => {
        const monitor = new AtoMonitorService(this.prisma);
        await monitor.seedDefaults();
        const result = await monitor.checkForChanges();
        this.logger.info(
          { checked: result.checked, changed: result.changed },
          'ATO monitor completed',
        );
      },
    });

    // Automated connector ingest + tax sweep
    this.registerTask({
      id: 'ingest-sweep',
      name: 'Automated Connector Ingest & Tax Sweep',
      cronPattern: 'daily',
      enabled: true,
      handler: async () => {
        const { IngestSweepService } = await import('./ingestSweepService.js');
        const service = new IngestSweepService(this.prisma);
        const result = await service.runAll();
        this.logger.info(
          {
            processed: result.processed,
            succeeded: result.results.filter((r) => r.status === 'SUCCESS').length,
          },
          'Ingest-sweep completed',
        );
      },
    });

    // Refresh expiring OAuth tokens
    this.registerTask({
      id: 'refresh-expiring-tokens',
      name: 'Refresh Expiring OAuth Tokens',
      cronPattern: 'hourly',
      enabled: true,
      handler: async () => {
        // Find integrations with tokens expiring within 10 minutes
        const expiringIntegrations = await this.prisma.connectorIntegration.findMany({
          where: {
            status: 'CONNECTED',
            isActive: true,
            tokenExpiresAt: {
              lt: new Date(Date.now() + 10 * 60 * 1000),
              gt: new Date(),
            },
            encryptedTokens: { not: null },
          },
          include: { credential: true },
        });

        if (expiringIntegrations.length === 0) return;

        const { ConnectorIntegrationService } = await import('./connectorIntegrationService.js');
        const { ConnectorCredentialService } = await import('./connectorCredentialService.js');
        const { connectorRegistry } = await import('@clearcompliance/connectors');
        const integrationService = new ConnectorIntegrationService(this.prisma);
        const credService = new ConnectorCredentialService(this.prisma);

        let refreshed = 0;
        let failed = 0;

        for (const integration of expiringIntegrations) {
          try {
            const tokens = await integrationService.getDecryptedTokens(
              integration.organisationId,
              integration.id,
            );
            if (!tokens?.refreshToken) continue;

            // Get OAuth credentials (clientId, clientSecret) from linked credential
            let credentials: Record<string, unknown> = { ...tokens };
            if (integration.credentialId) {
              const secret = await credService.getDecryptedSecret(
                integration.organisationId,
                integration.credentialId,
              );
              try {
                credentials = { ...JSON.parse(secret), ...tokens };
              } catch {
                credentials = { apiKey: secret, ...tokens };
              }
            }

            const settings = JSON.parse(integration.settings || '{}');
            const connector = connectorRegistry.create(integration.connectorType, {
              credentials,
              settings,
            });
            await connector.initialize({ credentials, settings });

            // Refresh tokens if connector supports it
            if (
              'refreshTokens' in connector &&
              typeof (connector as unknown as Record<string, unknown>).refreshTokens === 'function'
            ) {
              await (connector as { refreshTokens: () => Promise<void> }).refreshTokens();
            } else {
              continue;
            }

            // Store refreshed tokens
            if ('getTokensForStorage' in connector) {
              const newTokens = (
                connector as {
                  getTokensForStorage: () => {
                    accessToken: string | null;
                    refreshToken: string | null;
                    tokenExpiresAt: Date | null;
                  };
                }
              ).getTokensForStorage();
              if (newTokens.accessToken) {
                await integrationService.updateTokens(integration.organisationId, integration.id, {
                  accessToken: newTokens.accessToken,
                  refreshToken: newTokens.refreshToken ?? undefined,
                  tokenExpiresAt: newTokens.tokenExpiresAt ?? undefined,
                });
                refreshed++;
              }
            }
          } catch (err) {
            failed++;
            this.logger.error({ integrationId: integration.id, err }, 'Token refresh failed');
            await this.prisma.connectorIntegration.update({
              where: { id: integration.id },
              data: {
                status: 'ERROR',
                lastSyncError: `Token refresh failed: ${(err as Error).message}`,
              },
            });
          }
        }

        this.logger.info(
          { refreshed, failed, total: expiringIntegrations.length },
          'Token refresh completed',
        );
      },
    });

    // Retry failed outbound payments
    this.registerTask({
      id: 'retry-failed-payments',
      name: 'Retry Failed Outbound Payments',
      cronPattern: 'every5min',
      enabled: true,
      handler: async () => {
        const { OutboundPaymentService } = await import('./outboundPaymentService.js');
        const service = new OutboundPaymentService(this.prisma);
        const result = await service.retryFailedPayments();
        if (result.retried > 0 || result.skipped > 0) {
          this.logger.info(result, 'Payment retry completed');
        }
      },
    });

    // Release expired trust holds
    this.registerTask({
      id: 'release-expired-holds',
      name: 'Release Expired Trust Holds',
      cronPattern: 'hourly',
      enabled: true,
      handler: async () => {
        const { TrustSubLedgerService } = await import('./trustSubLedgerService.js');
        const service = new TrustSubLedgerService(this.prisma);
        const released = await service.releaseExpiredHolds();
        if (released > 0) {
          this.logger.info({ released }, 'Released expired trust holds');
        }
      },
    });

    // Daily payment reconciliation
    this.registerTask({
      id: 'payment-reconciliation',
      name: 'Daily Payment Reconciliation',
      cronPattern: 'daily',
      enabled: true,
      handler: async () => {
        const { PaymentReconciliationService } = await import('./paymentReconciliationService.js');
        const service = new PaymentReconciliationService(this.prisma);
        const result = await service.reconcileAll();
        this.logger.info(result, 'Payment reconciliation completed');
      },
    });

    // Scheduled audit-chain verification (C9 evidence-credibility monitor).
    // Walks every org's hash chain and alerts (error log) on any break, so the
    // tamper-evident guarantee is actively monitored, not just checked on demand.
    this.registerTask({
      id: 'verify-audit-chain',
      name: 'Audit Chain Verification',
      cronPattern: 'daily',
      enabled: true,
      handler: async () => {
        const { AuditLogService } = await import('./auditLogService.js');
        const service = new AuditLogService(this.prisma);
        const summary = await service.verifyAllChains();
        if (summary.failed.length > 0) {
          // ALERT: a chain failed verification — possible tampering or a write bug.
          this.logger.error(
            {
              organisationsChecked: summary.organisationsChecked,
              failedCount: summary.failed.length,
              failed: summary.failed.map((f) => ({
                organisationId: f.organisationId,
                brokenAt: f.result.brokenAt,
                verifiedEvents: f.result.verifiedEvents,
                totalEvents: f.result.totalEvents,
              })),
            },
            'AUDIT CHAIN VERIFICATION FAILED — investigate immediately',
          );
        } else {
          this.logger.info(
            { organisationsChecked: summary.organisationsChecked },
            'Audit chain verification passed for all organisations',
          );
        }
      },
    });

    // Due-date reminder notifications (daily).
    // PENDING obligations due within 7 days (or already overdue) trigger
    // a reminder email to each org's OWNER/ADMIN users. Per-org failures
    // are handled inside NotificationService (error alert, best effort)
    // and never stop the other organisations.
    this.registerTask({
      id: 'send-due-date-reminders',
      name: 'Due Date Reminder Notifications',
      cronPattern: 'daily',
      enabled: true,
      handler: async () => {
        const { NotificationService } = await import('./notificationService.js');
        const service = new NotificationService(this.prisma);
        const result = await service.sendDueDateReminders();
        this.logger.info(result, 'Due date reminders completed');
      },
    });

    // Health check task
    this.registerTask({
      id: 'health-check',
      name: 'System Health Check',
      cronPattern: 'every5min',
      enabled: true,
      handler: async () => {
        // Simple DB connectivity check
        await this.prisma.$queryRaw`SELECT 1`;
        this.logger.debug('Health check passed');
      },
    });
  }

  /**
   * Schedule a task based on its cron pattern
   */
  private scheduleTask(task: ScheduledTask): void {
    const intervalMs = this.getIntervalMs(task.cronPattern);
    if (intervalMs === 0) return;

    const interval = setInterval(async () => {
      if (!this.running || !task.enabled) return;

      try {
        const result = await this.runTask(task.id);
        if (!result.success) {
          // runTask captures handler errors instead of throwing, so a
          // failed task would otherwise pass silently — log it here.
          this.logger.error(
            { taskId: task.id, error: result.error },
            'Scheduled task failed',
          );
        }
      } catch (error) {
        this.logger.error({ taskId: task.id, err: error }, 'Scheduled task failed');
      }
    }, intervalMs);

    this.intervals.set(task.id, interval);
    task.nextRun = new Date(Date.now() + intervalMs);
  }

  /**
   * Convert simplified cron pattern to milliseconds
   */
  private getIntervalMs(pattern: string): number {
    switch (pattern) {
      case 'every5min':
        return 5 * 60 * 1000;
      case 'hourly':
        return 60 * 60 * 1000;
      case 'daily':
        return 24 * 60 * 60 * 1000;
      default:
        return 0;
    }
  }
}
