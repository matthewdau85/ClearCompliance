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
import { LOG_REDACT_PATHS, LOG_REDACT_CENSOR } from './logRedaction.js';

const level = process.env.LOG_LEVEL || 'info';
const format = process.env.LOG_FORMAT || 'json';

// Privacy/PII protection (audit fix H1): redact sensitive fields from all
// service-level log records, matching the Fastify root logger's policy.
const redact = { paths: LOG_REDACT_PATHS, censor: LOG_REDACT_CENSOR };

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
      redact,
      transport: { target: 'pino-pretty', options: { colorize: true } },
    });
  }
  return pino({ name, level, redact });
}
