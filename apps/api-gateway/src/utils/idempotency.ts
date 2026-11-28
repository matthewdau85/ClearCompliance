// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Idempotency Utilities (Phase C)
 *
 * Request fingerprinting and response redaction for duplicate detection.
 *
 * NOTE — same filename, different layer: these are the pure helpers used
 * by `idempotencyService` (`computeRequestFingerprint`, `redactResponse`).
 * Header enforcement on mutating requests is the Fastify middleware in
 * `../middleware/idempotency.ts` (wired as a preHandler hook in
 * `server.ts`). The two files are complementary, not duplicates — do not
 * merge them.
 */

import { sha256, canonicalJson } from '@clearcompliance/shared';

export interface RequestFingerprint {
  fingerprint: string; // SHA-256 hex string
  endpoint: string; // e.g., "POST /ledger/entries"
}

/**
 * Compute deterministic request fingerprint.
 *
 * Algorithm:
 * 1. Canonicalize body via canonicalJson() (sorted keys)
 * 2. Hash: SHA-256(organisationId|method|path|canonicalBody)
 *
 * Example:
 * - organisationId: "org-123"
 * - method: "POST"
 * - path: "/ledger/entries"
 * - body: {"accountId":"acc-1","amountCents":100}
 * - fingerprint: sha256("org-123|POST|/ledger/entries|{...}")
 *
 * @param organisationId - Organization ID
 * @param method - HTTP method (e.g., "POST")
 * @param path - Request path (e.g., "/ledger/entries")
 * @param body - Request body
 * @returns Fingerprint object with hash and endpoint
 */
export function computeRequestFingerprint(
  organisationId: string,
  method: string,
  path: string,
  body: unknown,
): RequestFingerprint {
  const endpoint = `${method} ${path}`;
  const canonicalBody = canonicalJson(body);

  // Combine with delimiter to prevent collision
  const components = `${organisationId}|${method}|${path}|${canonicalBody}`;
  const fingerprint = sha256(components);

  return { fingerprint, endpoint };
}

/**
 * Redact sensitive fields from response before caching.
 *
 * Redacted fields:
 * - entry.metadata (may contain PII)
 *
 * Philosophy: Cache enough to return meaningful response,
 * but remove sensitive data.
 *
 * @param responseBody - Response body to redact
 * @returns Redacted response body
 */
export function redactResponse(responseBody: unknown): unknown {
  if (typeof responseBody !== 'object' || responseBody === null) {
    return responseBody;
  }

  const redacted = { ...responseBody } as Record<string, unknown>;

  // Redact entry.metadata
  if ('entry' in redacted && typeof redacted.entry === 'object' && redacted.entry !== null) {
    const entry = { ...(redacted.entry as Record<string, unknown>) };
    if ('metadata' in entry) {
      entry.metadata = '[REDACTED]';
    }
    redacted.entry = entry;
  }

  return redacted;
}
