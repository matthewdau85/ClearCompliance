// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Persistent Scheduler Service
 *
 * The durable record behind the in-memory SchedulerService: job
 * definitions, every run, and missed slots. See
 * docs/engineering/PERSISTENT_SCHEDULER_DESIGN.md for the full design.
 *
 * What this does:
 * - `syncDefinitions(tasks)` — upserts one ScheduledJob per code-defined
 *   task at boot. New jobs start with nextRunAt = now + interval, so a
 *   first boot never reports a false MISSED.
 * - `recordRun(result)` — called after every runTask() via the
 *   SchedulerService onTaskComplete hook: appends a run row and updates
 *   the job (last run, status, consecutive failures, next run).
 * - `reconcileOnStart()` — flags slots that passed while the process was
 *   down as MISSED. It never replays work: a missed payment retry must
 *   not blindly re-run. The miss is visible; an operator decides.
 * - `getJobStatus()` / `listOverdueJobs()` — ops reads (a future admin
 *   endpoint can build on these).
 *
 * What this is NOT: a queue. There is no locking and no leader election;
 * it assumes a single API instance. If a second instance is ever
 * deployed, the firing mechanism needs a real queue (BullMQ) — these
 * tables stay useful as the run record either way.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { getIntervalMs } from './schedulerIntervals.js';
import type { ScheduledTask, TaskResult } from './schedulerService.js';

export interface ReconcileResult {
  checked: number;
  missed: number;
}

export class PersistentSchedulerService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Upsert job definitions for the code-defined tasks.
   *
   * Name, pattern and enabled flag follow the code on every boot; run
   * history (lastRunAt, lastStatus, nextRunAt) is never overwritten by
   * the sync — only a brand-new job gets its initial nextRunAt.
   */
  async syncDefinitions(tasks: ScheduledTask[], now: Date = new Date()): Promise<void> {
    for (const task of tasks) {
      await this.prisma.scheduledJob.upsert({
        where: { taskId: task.id },
        update: {
          name: task.name,
          cronPattern: task.cronPattern,
          enabled: task.enabled,
        },
        create: {
          taskId: task.id,
          name: task.name,
          cronPattern: task.cronPattern,
          enabled: task.enabled,
          lastStatus: 'NEVER_RUN',
          nextRunAt: new Date(now.getTime() + getIntervalMs(task.cronPattern)),
        },
      });
    }
  }

  /**
   * Record a completed run and advance the job.
   *
   * No-op (not an error) when no definition exists for the task — e.g.
   * a task registered after boot before the next sync. The next
   * syncDefinitions creates the definition and later runs record normally.
   */
  async recordRun(result: TaskResult, now: Date = new Date()): Promise<void> {
    const job = await this.prisma.scheduledJob.findUnique({
      where: { taskId: result.taskId },
    });
    if (!job) return;

    const status = result.success ? 'OK' : 'FAILED';
    await this.prisma.scheduledJobRun.create({
      data: {
        jobId: job.id,
        startedAt: result.startedAt,
        completedAt: result.completedAt,
        success: result.success,
        status,
        error: result.error ?? null,
      },
    });

    await this.prisma.scheduledJob.update({
      where: { id: job.id },
      data: {
        lastRunAt: result.completedAt,
        lastStatus: status,
        lastError: result.error ?? null,
        consecutiveFailures: result.success ? 0 : { increment: 1 },
        nextRunAt: new Date(now.getTime() + getIntervalMs(job.cronPattern as string)),
      },
    });
  }

  /**
   * Flag scheduled slots that passed while the process was down.
   *
   * For each ENABLED job whose nextRunAt is in the past: insert a MISSED
   * run row (startedAt = the missed slot) and advance nextRunAt by one
   * interval, so a second restart does not flag the same slot twice.
   * Disabled jobs are skipped — a disabled task missing its slot is
   * expected, not a miss.
   *
   * Deliberately no replay: see the design doc. The missed run is
   * visible via getJobStatus()/listOverdueJobs() for an operator to act on.
   */
  async reconcileOnStart(now: Date = new Date()): Promise<ReconcileResult> {
    const jobs = await this.prisma.scheduledJob.findMany({
      where: { enabled: true },
    });

    let missed = 0;
    for (const job of jobs as Array<{
      id: string;
      taskId: string;
      cronPattern: string;
      nextRunAt: Date;
    }>) {
      if (job.nextRunAt >= now) continue;

      const slot = job.nextRunAt;
      await this.prisma.scheduledJobRun.create({
        data: {
          jobId: job.id,
          startedAt: slot,
          completedAt: now,
          success: false,
          status: 'MISSED',
          error:
            `MISSED: scheduled run at ${slot.toISOString()} did not occur — ` +
            'process was down or the scheduler did not fire. No automatic ' +
            'replay: see docs/engineering/PERSISTENT_SCHEDULER_DESIGN.md.',
        },
      });
      await this.prisma.scheduledJob.update({
        where: { id: job.id },
        data: {
          lastStatus: 'MISSED',
          lastError: `Missed scheduled run at ${slot.toISOString()}`,
          nextRunAt: new Date(now.getTime() + getIntervalMs(job.cronPattern)),
        },
      });
      missed += 1;
    }

    return { checked: jobs.length, missed };
  }

  /** All jobs with their most recent run, for ops / a future admin endpoint. */
  async getJobStatus() {
    return this.prisma.scheduledJob.findMany({
      orderBy: { taskId: 'asc' },
      include: {
        runs: { orderBy: { startedAt: 'desc' }, take: 1 },
      },
    });
  }

  /** Enabled jobs whose next run is overdue — the ones needing attention. */
  async listOverdueJobs(now: Date = new Date()) {
    return this.prisma.scheduledJob.findMany({
      where: { enabled: true, nextRunAt: { lt: now } },
      orderBy: { nextRunAt: 'asc' },
    });
  }
}
