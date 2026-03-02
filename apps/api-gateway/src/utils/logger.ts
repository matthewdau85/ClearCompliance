// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Shared Logger Utility
 *
 * Provides pino-based structured logging for services that lack
 * direct access to the Fastify logger instance (e.g. SchedulerService,
 * CacheService). Uses the same pino dependency that Fastify bundles.
 */

import pino from 'pino';

const level = process.env.LOG_LEVEL || 'info';
const format = process.env.LOG_FORMAT || 'json';

/**
 * Create a named child logger for a service.
 *
 * @param name - Service name (e.g. 'scheduler', 'cache')
 * @returns A pino logger instance
 */
export function createLogger(name: string): pino.Logger {
  if (format === 'pretty') {
    return pino({
      name,
      level,
      transport: { target: 'pino-pretty', options: { colorize: true } },
    });
  }
  return pino({ name, level });
}
