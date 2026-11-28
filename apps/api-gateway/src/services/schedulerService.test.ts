// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

import { SchedulerService } from './schedulerService.js';

describe('SchedulerService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let scheduler: SchedulerService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    scheduler = new SchedulerService(prisma as any);
  });

  afterEach(() => {
    scheduler.stop();
  });

  describe('registerTask', () => {
    it('should register a task', () => {
      const task = {
        id: 'test-task',
        name: 'Test Task',
        cronPattern: 'hourly' as const,
        enabled: true,
        handler: vi.fn().mockResolvedValue(undefined),
      };

      scheduler.registerTask(task);

      const tasks = scheduler.listTasks();
      expect(tasks).toHaveLength(1);
      expect(tasks[0]?.id).toBe('test-task');
    });
  });

  describe('runTask', () => {
    it('should run a task and return result', async () => {
      const handler = vi.fn().mockResolvedValue(undefined);

      scheduler.registerTask({
        id: 'test-task',
        name: 'Test Task',
        cronPattern: 'hourly',
        enabled: true,
        handler,
      });

      const result = await scheduler.runTask('test-task');

      expect(result.success).toBe(true);
      expect(result.taskId).toBe('test-task');
      expect(handler).toHaveBeenCalledOnce();
    });

    it('should notify onTaskComplete with the result on success', async () => {
      const hook = vi.fn().mockResolvedValue(undefined);
      const hooked = new SchedulerService(prisma as any, { onTaskComplete: hook });
      hooked.registerTask({
        id: 'test-task',
        name: 'Test Task',
        cronPattern: 'hourly',
        enabled: true,
        handler: vi.fn().mockResolvedValue(undefined),
      });

      const result = await hooked.runTask('test-task');

      expect(result.success).toBe(true);
      expect(hook).toHaveBeenCalledOnce();
      expect(hook).toHaveBeenCalledWith(expect.objectContaining({ taskId: 'test-task', success: true }));
      hooked.stop();
    });

    it('should notify onTaskComplete with the failure on error', async () => {
      const hook = vi.fn().mockResolvedValue(undefined);
      const hooked = new SchedulerService(prisma as any, { onTaskComplete: hook });
      hooked.registerTask({
        id: 'failing-task',
        name: 'Failing Task',
        cronPattern: 'hourly',
        enabled: true,
        handler: vi.fn().mockRejectedValue(new Error('Task failed')),
      });

      const result = await hooked.runTask('failing-task');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Task failed');
      expect(hook).toHaveBeenCalledWith(expect.objectContaining({ taskId: 'failing-task', success: false, error: 'Task failed' }));
      hooked.stop();
    });

    it('a throwing onTaskComplete hook must not break the task result', async () => {
      const hook = vi.fn().mockRejectedValue(new Error('hook blew up'));
      const hooked = new SchedulerService(prisma as any, { onTaskComplete: hook });
      hooked.registerTask({
        id: 'test-task',
        name: 'Test Task',
        cronPattern: 'hourly',
        enabled: true,
        handler: vi.fn().mockResolvedValue(undefined),
      });

      const result = await hooked.runTask('test-task');

      expect(result.success).toBe(true);
      expect(hook).toHaveBeenCalledOnce();
      hooked.stop();
    });

    it('should capture errors', async () => {
      const handler = vi.fn().mockRejectedValue(new Error('Task failed'));

      scheduler.registerTask({
        id: 'failing-task',
        name: 'Failing Task',
        cronPattern: 'hourly',
        enabled: true,
        handler,
      });

      const result = await scheduler.runTask('failing-task');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Task failed');
    });

    it('should throw for unknown task', async () => {
      await expect(scheduler.runTask('unknown')).rejects.toThrow('Task not found');
    });
  });

  describe('createDefaultTasks', () => {
    it('should create default tasks', () => {
      scheduler.createDefaultTasks();

      const tasks = scheduler.listTasks();
      expect(tasks.length).toBeGreaterThan(0);

      const taskIds = tasks.map((t) => t.id);
      expect(taskIds).toContain('cleanup-idempotency');
      expect(taskIds).toContain('health-check');
    });
  });

  describe('idempotency cleanup task', () => {
    it('should delete expired idempotency records', async () => {
      prisma.idempotencyRecord.deleteMany.mockResolvedValue({ count: 5 });

      scheduler.createDefaultTasks();
      const result = await scheduler.runTask('cleanup-idempotency');

      expect(result.success).toBe(true);
      expect(prisma.idempotencyRecord.deleteMany).toHaveBeenCalledWith({
        where: {
          expiresAt: {
            lt: expect.any(Date),
          },
        },
      });
    });
  });

  describe('health check task', () => {
    it('should run health check', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);

      scheduler.createDefaultTasks();
      const result = await scheduler.runTask('health-check');

      expect(result.success).toBe(true);
      expect(prisma.$queryRaw).toHaveBeenCalled();
    });
  });
});
