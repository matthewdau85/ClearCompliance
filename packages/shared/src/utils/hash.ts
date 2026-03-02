// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Hashing Utilities (SHA-256)
 *
 * Used for:
 * - Period snapshot rootHash
 * - Audit log event hash chain
 * - Evidence pack verification
 *
 * Authoritative spec: docs/CRYPTO_CANONICALIZATION.md
 */

import { createHash } from 'node:crypto';
import { canonicalJson } from './canonicalJson.js';

/**
 * Computes SHA-256 hash of a string.
 * Returns lowercase hex string.
 */
export function sha256(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

/**
 * Computes SHA-256 hash of canonical JSON representation of a value.
 * Returns lowercase hex string.
 */
export function sha256CanonicalJson(value: unknown): string {
  const canonical = canonicalJson(value);
  return sha256(canonical);
}

/**
 * Computes hash chain value for audit logs.
 * eventHash = sha256(canonicalJson(eventFields + prevHash))
 */
export function computeEventHash(
  eventFields: Record<string, unknown>,
  prevHash: string | null,
): string {
  const combined = {
    ...eventFields,
    prevHash,
  };
  return sha256CanonicalJson(combined);
}
