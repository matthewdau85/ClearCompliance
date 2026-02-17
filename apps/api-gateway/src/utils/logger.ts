/**
 * Shared Logger Utility
 *
 * Provides pino-based structured logging for services that lack
 * direct access to the Fastify logger instance (e.g. SchedulerService,
 * CacheService). Uses the same pino dependency that Fastify bundles.
 */

import pino from 'pino';

const level = process.env.LOG_LEVEL || 'info';

/**
 * Create a named child logger for a service.
 *
 * @param name - Service name (e.g. 'scheduler', 'cache')
 * @returns A pino logger instance
 */
export function createLogger(name: string): pino.Logger {
  return pino({ name, level });
}
