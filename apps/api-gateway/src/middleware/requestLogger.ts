// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Request/Response Audit Logging Middleware (H4)
 *
 * Logs every HTTP request with method, url, status, duration,
 * authenticated user/org context, and correlation ID.
 *
 * Attached as an onResponse hook so it captures the final status code.
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('http');

export interface RequestLogEntry {
  timestamp: string;
  requestId: string;
  method: string;
  url: string;
  statusCode: number;
  durationMs: number;
  organisationId?: string;
  userId?: string;
  userAgent?: string;
  ip: string;
  contentLength?: number;
}

/**
 * In-memory request log buffer.
 * Production systems should flush to a persistent store or log aggregator.
 */
const requestLog: RequestLogEntry[] = [];
const MAX_LOG_SIZE = 10000;

/** Retrieve recent request log entries (most recent first). */
export function getRequestLog(limit = 100): RequestLogEntry[] {
  return requestLog.slice(-limit).reverse();
}

/** Clear the request log (for testing). */
export function clearRequestLog(): void {
  requestLog.length = 0;
}

/**
 * onResponse hook — logs completed requests with timing data.
 *
 * Must be registered AFTER auth middleware so request.auth is populated.
 */
export async function requestLoggerMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  // Skip health checks to reduce noise
  if (request.url === '/health') return;

  const durationMs = reply.elapsedTime ?? 0;
  const auth = (request as any).auth as { organisationId?: string; userId?: string } | undefined;

  const entry: RequestLogEntry = {
    timestamp: new Date().toISOString(),
    requestId: (request as any).requestId ?? '',
    method: request.method,
    url: request.url,
    statusCode: reply.statusCode,
    durationMs: Math.round(durationMs * 100) / 100,
    organisationId: auth?.organisationId,
    userId: auth?.userId,
    userAgent: request.headers['user-agent'] as string | undefined,
    ip: request.ip,
    contentLength: reply.getHeader('content-length')
      ? Number(reply.getHeader('content-length'))
      : undefined,
  };

  // Push to ring buffer
  requestLog.push(entry);
  if (requestLog.length > MAX_LOG_SIZE) {
    requestLog.splice(0, requestLog.length - MAX_LOG_SIZE);
  }

  // Structured log output (persisted via pino)
  logger.info(entry, `${request.method} ${request.url} ${reply.statusCode} ${entry.durationMs}ms`);
}
