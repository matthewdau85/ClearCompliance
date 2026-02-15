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

    console.log(`Scheduler started with ${this.tasks.size} tasks`);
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

    console.log('Scheduler stopped');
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
        console.log(`Cleaned up ${result.count} expired idempotency records`);
      },
    });

    // Evidence retention check (placeholder)
    this.registerTask({
      id: 'check-evidence-retention',
      name: 'Check Evidence Pack Retention',
      cronPattern: 'daily',
      enabled: false, // Disabled until retention policy is defined
      handler: async () => {
        // TODO: Implement evidence retention check
        console.log('Evidence retention check - not implemented');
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
        const result = await monitor.checkForChanges();
        console.log(
          `ATO monitor: checked ${result.checked} pages, ${result.changed} changes detected`,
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
        console.log(
          `Ingest-sweep: ${result.processed} orgs processed, ` +
            `${result.results.filter((r) => r.status === 'SUCCESS').length} succeeded`,
        );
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
        console.log('Health check passed');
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
        await this.runTask(task.id);
      } catch (error) {
        console.error(`Task ${task.id} failed:`, error);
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
