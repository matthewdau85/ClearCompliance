// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';

declare module 'fastify' {
  interface FastifyRequest {
    requestId: string;
  }
}

/**
 * Middleware to add correlation/request ID to each request.
 *
 * - Uses X-Request-ID header if provided by client
 * - Otherwise generates a new UUID
 * - Adds to response headers for tracing
 */
export async function requestIdMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  // Use client-provided ID or generate new one
  const requestId = (request.headers['x-request-id'] as string) || randomUUID();

  // Attach to request object for use in handlers
  request.requestId = requestId;

  // Echo back in response headers for correlation
  reply.header('X-Request-ID', requestId);
}
