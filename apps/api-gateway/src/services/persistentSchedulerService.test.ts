// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Persistent Scheduler Service Tests
 *
 * Verifies the durable scheduler record with mocked Prisma: definitions
 * are upserted at boot (new jobs start with nextRunAt = now + interval,
 * so a first boot never reports a false MISSED), every run is recorded
 * and advances the job, slots that passed while down are flagged MISSED
 * (never replayed), and the ops reads pass their queries through.
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, vi } from 'vitest';

import { PersistentSchedulerService } from './persistentSchedulerService.js';
import type { PrismaClient } from '@prisma/client';
import type { ScheduledTask } from './schedulerService.js';

const NOW = new Date('2026-11-29T12:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1000;

const TASKS: ScheduledTask[] = [
  { id: 'health-check', name: 'System Health Check', cronPattern: 'every5min', enabled: true, handler: async () => {} },
  { id: 'cleanup-idempotency', name: 'Cleanup Expired Idempotency Records', cronPattern: 'hourly', enabled: true, handler: async () => {} },
  { id: 'send-due-date-reminders', name: 'Due Date Reminder Notifications', cronPattern: 'daily', enabled: true, handler: async () => {} },
];

function createMockPrisma(overrides: Record<string, any> = {}) {
  const prisma: Record<string, any> = {
    scheduledJob: {
      upsert: overrides.scheduledJob?.upsert ?? vi.fn().mockResolvedValue({}),
      findUnique:
        overrides.scheduledJob?.findUnique ??
        vi.fn().mockResolvedValue({
          id: 'job_health',
          taskId: 'health-check',
          name: 'System Health Check',
          cronPattern: 'every5min',
          enabled: true,
        }),
      findMany:
        overrides.scheduledJob?.findMany ??
        vi.fn().mockResolvedValue([
          {
            id: 'job_daily',
            taskId: 'send-due-date-reminders',
            cronPattern: 'daily',
            enabled: true,
            nextRunAt: new Date(NOW.getTime() + DAY_MS),
          },
        ]),
      update: overrides.scheduledJob?.update ?? vi.fn().mockResolvedValue({}),
    },
    scheduledJobRun: {
      create: overrides.scheduledJobRun?.create ?? vi.fn().mockResolvedValue({}),
    },
  };
  return prisma as unknown as PrismaClient;
}

describe('PersistentSchedulerService.syncDefinitions', () => {
  it('upserts one job per task, with nextRunAt = now + interval for new jobs', async () => {
    const prisma = createMockPrisma();
    const service = new PersistentSchedulerService(prisma);

    await service.syncDefinitions(TASKS, NOW);

    const upsert = (prisma as any).scheduledJob.upsert;
    expect(upsert).toHaveBeenCalledTimes(3);
    expect(upsert.mock.calls[0][0].where).toEqual({ taskId: 'health-check' });
    expect(upsert.mock.calls[0][0].create.nextRunAt).toEqual(new Date(NOW.getTime() + 5 * 60 * 1000));
    expect(upsert.mock.calls[1][0].create.nextRunAt).toEqual(new Date(NOW.getTime() + 60 * 60 * 1000));
    expect(upsert.mock.calls[2][0].create.nextRunAt).toEqual(new Date(NOW.getTime() + DAY_MS));
    // The update path never touches run history
    expect(upsert.mock.calls[0][0].update).not.toHaveProperty('lastRunAt');
    expect(upsert.mock.calls[0][0].update).not.toHaveProperty('nextRunAt');
  });
});

describe('PersistentSchedulerService.recordRun', () => {
  it('records a successful run and advances the job', async () => {
    const prisma = createMockPrisma();
    const service = new PersistentSchedulerService(prisma);

    await service.recordRun(
      {
        taskId: 'health-check',
        taskName: 'System Health Check',
        startedAt: NOW,
        completedAt: new Date(NOW.getTime() + 1000),
        success: true,
      },
      NOW,
    );

    const create = (prisma as any).scheduledJobRun.create;
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        jobId: 'job_health',
        success: true,
        status: 'OK',
        error: null,
      }),
    });
    const update = (prisma as any).scheduledJob.update;
    expect(update).toHaveBeenCalledWith({
      where: { id: 'job_health' },
      data: expect.objectContaining({
        lastStatus: 'OK',
        consecutiveFailures: 0,
        nextRunAt: new Date(NOW.getTime() + 5 * 60 * 1000),
      }),
    });
  });

  it('records a failed run and increments consecutive failures', async () => {
    const prisma = createMockPrisma();
    const service = new PersistentSchedulerService(prisma);

    await service.recordRun(
      {
        taskId: 'health-check',
        taskName: 'System Health Check',
        startedAt: NOW,
        completedAt: new Date(NOW.getTime() + 1000),
        success: false,
        error: 'DB connection lost',
      },
      NOW,
    );

    expect((prisma as any).scheduledJobRun.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ success: false, status: 'FAILED', error: 'DB connection lost' }),
    });
    expect((prisma as any).scheduledJob.update).toHaveBeenCalledWith({
      where: { id: 'job_health' },
      data: expect.objectContaining({
        lastStatus: 'FAILED',
        lastError: 'DB connection lost',
        consecutiveFailures: { increment: 1 },
      }),
    });
  });

  it('is a no-op for a task with no synced definition', async () => {
    const prisma = createMockPrisma({
      scheduledJob: { findUnique: vi.fn().mockResolvedValue(null) },
    });
    const service = new PersistentSchedulerService(prisma);

    await expect(
      service.recordRun(
        { taskId: 'unknown-task', taskName: 'Unknown', startedAt: NOW, completedAt: NOW, success: true },
        NOW,
      ),
    ).resolves.toBeUndefined();
    expect((prisma as any).scheduledJobRun.create).not.toHaveBeenCalled();
  });
});

describe('PersistentSchedulerService.reconcileOnStart', () => {
  it('flags an overdue enabled job MISSED and advances its next run', async () => {
    const prisma = createMockPrisma({
      scheduledJob: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'job_daily',
            taskId: 'send-due-date-reminders',
            cronPattern: 'daily',
            enabled: true,
            // Slot passed 2 hours ago while the process was down
            nextRunAt: new Date(NOW.getTime() - 2 * 60 * 60 * 1000),
          },
        ]),
        update: vi.fn().mockResolvedValue({}),
      },
    });
    const service = new PersistentSchedulerService(prisma);

    const result = await service.reconcileOnStart(NOW);

    expect(result).toEqual({ checked: 1, missed: 1 });
    const create = (prisma as any).scheduledJobRun.create;
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        jobId: 'job_daily',
        success: false,
        status: 'MISSED',
      }),
    });
    expect(create.mock.calls[0][0].data.error).toContain('No automatic replay');
    expect((prisma as any).scheduledJob.update).toHaveBeenCalledWith({
      where: { id: 'job_daily' },
      data: expect.objectContaining({
        lastStatus: 'MISSED',
        nextRunAt: new Date(NOW.getTime() + DAY_MS),
      }),
    });
  });

  it('leaves future jobs alone and never sees disabled jobs (DB where clause)', async () => {
    // The service relies on the Prisma where clause { enabled: true } to
    // exclude disabled jobs; simulate it in the mock so the test proves
    // the query, not just the loop.
    const table = [
      { id: 'job_future', taskId: 'a', cronPattern: 'daily', enabled: true, nextRunAt: new Date(NOW.getTime() + DAY_MS) },
      { id: 'job_overdue', taskId: 'b', cronPattern: 'daily', enabled: true, nextRunAt: new Date(NOW.getTime() - DAY_MS) },
      { id: 'job_disabled', taskId: 'c', cronPattern: 'daily', enabled: false, nextRunAt: new Date(NOW.getTime() - DAY_MS) },
    ];
    const prisma = createMockPrisma({
      scheduledJob: {
        findMany: vi.fn().mockImplementation(async (args: any) => {
          expect(args.where).toEqual({ enabled: true });
          return table.filter((j) => j.enabled === args.where.enabled);
        }),
        update: vi.fn().mockResolvedValue({}),
      },
    });
    const service = new PersistentSchedulerService(prisma);

    const result = await service.reconcileOnStart(NOW);

    // Only the 2 enabled jobs are checked; only the overdue one is missed.
    // The disabled overdue job is never seen — a disabled task missing its
    // slot is expected, not a miss.
    expect(result).toEqual({ checked: 2, missed: 1 });
    expect((prisma as any).scheduledJobRun.create).toHaveBeenCalledTimes(1);
    expect((prisma as any).scheduledJobRun.create.mock.calls[0][0].data.jobId).toBe('job_overdue');
  });

  it('reports zero missed on a clean first boot (all next runs in future)', async () => {
    const prisma = createMockPrisma();
    const service = new PersistentSchedulerService(prisma);

    const result = await service.reconcileOnStart(NOW);

    expect(result).toEqual({ checked: 1, missed: 0 });
    expect((prisma as any).scheduledJobRun.create).not.toHaveBeenCalled();
  });
});

describe('PersistentSchedulerService reads', () => {
  it('getJobStatus lists jobs with their latest run', async () => {
    const prisma = createMockPrisma();
    const service = new PersistentSchedulerService(prisma);

    await service.getJobStatus();

    expect((prisma as any).scheduledJob.findMany).toHaveBeenCalledWith({
      orderBy: { taskId: 'asc' },
      include: { runs: { orderBy: { startedAt: 'desc' }, take: 1 } },
    });
  });

  it('listOverdueJobs queries enabled jobs past their next run', async () => {
    const prisma = createMockPrisma();
    const service = new PersistentSchedulerService(prisma);

    await service.listOverdueJobs(NOW);

    expect((prisma as any).scheduledJob.findMany).toHaveBeenCalledWith({
      where: { enabled: true, nextRunAt: { lt: NOW } },
      orderBy: { nextRunAt: 'asc' },
    });
  });
});
