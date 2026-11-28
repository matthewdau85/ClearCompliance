// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Idempotency Middleware (Phase C)
 *
 * Enforces Idempotency-Key header on mutating requests.
 * Does NOT perform dedup here - that's done in service layer within transaction.
 *
 * NOTE — same filename, different layer: this file only enforces the
 * header at the Fastify boundary. The fingerprinting (`computeRequestFingerprint`)
 * and response redaction (`redactResponse`) used by `idempotencyService`
 * live in `../utils/idempotency.ts`. The two files are complementary, not
 * duplicates — do not merge them.
 *
 * This middleware only:
 * 1. Checks Idempotency-Key header exists for POST/PUT/PATCH/DELETE
 * 2. Returns 400 if missing
 * 3. Attaches key to request context for downstream use
 */

import type { FastifyRequest, FastifyReply } from 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    idempotencyKey?: string;
  }
}

const MUTATING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

/**
 * Enforce Idempotency-Key header on mutating requests.
 *
 * Returns 400 if header missing on POST/PUT/PATCH/DELETE.
 * Attaches key to request.idempotencyKey for downstream use.
 *
 * @param request - Fastify request object
 * @param reply - Fastify reply object
 */
export async function idempotencyMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  // Skip non-mutating requests (GET, HEAD, OPTIONS)
  if (!MUTATING_METHODS.includes(request.method)) {
    return;
  }

  const idempotencyKey = request.headers['idempotency-key'] as string | undefined;

  if (!idempotencyKey) {
    return reply.status(400).send({
      error: 'Bad Request',
      message: 'Idempotency-Key header required for mutating requests',
    });
  }

  // Validate format (8-128 characters)
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    return reply.status(400).send({
      error: 'Bad Request',
      message: 'Idempotency-Key must be 8-128 characters',
    });
  }

  // Attach to request for downstream use
  request.idempotencyKey = idempotencyKey;
}
