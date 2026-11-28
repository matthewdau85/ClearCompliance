// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Scheduler interval mapping.
 *
 * Kept in its own import-free module so the persistent scheduler (and
 * tests) can compute nextRunAt with the exact numbers the in-memory
 * scheduler uses, without importing SchedulerService — which pulls in
 * the logger and the ATO monitor service.
 *
 * @module @clearcompliance/api-gateway
 */

/** Convert a simplified cron pattern to milliseconds. Unknown patterns never fire. */
export function getIntervalMs(pattern: string): number {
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
