// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Canonical JSON Serialization
 *
 * MVP rules (LOCKED):
 * - UTF-8 encoding
 * - Object keys sorted lexicographically
 * - No insignificant whitespace
 * - No NaN/Infinity (throws error)
 * - Dates normalized to ISO-8601 UTC with Z suffix
 * - Arrays preserve order
 *
 * Authoritative spec: docs/CRYPTO_CANONICALIZATION.md
 */

export class CanonicalJsonError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CanonicalJsonError';
  }
}

/**
 * Converts a value to canonical JSON string.
 * Throws CanonicalJsonError if value contains NaN or Infinity.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

/**
 * Recursively canonicalizes a value for deterministic serialization.
 */
function canonicalize(value: unknown): unknown {
  // Null
  if (value === null) {
    return null;
  }

  // Undefined -> null (JSON.stringify behavior)
  if (value === undefined) {
    return null;
  }

  // Number
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new CanonicalJsonError(`Cannot canonicalize non-finite number: ${value}`);
    }
    return value;
  }

  // String
  if (typeof value === 'string') {
    return value;
  }

  // Boolean
  if (typeof value === 'boolean') {
    return value;
  }

  // Date -> ISO-8601 UTC string
  if (value instanceof Date) {
    if (isNaN(value.getTime())) {
      throw new CanonicalJsonError('Cannot canonicalize invalid Date');
    }
    return value.toISOString();
  }

  // Array
  if (Array.isArray(value)) {
    return value.map((item) => canonicalize(item));
  }

  // Object (plain object or class instance)
  if (typeof value === 'object') {
    const obj: Record<string, unknown> = {};
    // DETERMINISM: Lexicographic key sort ensures identical output regardless
    // of insertion order. This is critical for hash reproducibility.
    const keys = Object.keys(value as Record<string, unknown>).sort();

    for (const key of keys) {
      const val = (value as Record<string, unknown>)[key];
      // Skip undefined values (JSON.stringify behavior)
      if (val !== undefined) {
        obj[key] = canonicalize(val);
      }
    }

    return obj;
  }

  // Functions, symbols, etc. -> null
  return null;
}

/**
 * Parses canonical JSON string back to value.
 * This is just a wrapper around JSON.parse for API consistency.
 */
export function parseCanonicalJson<T = unknown>(jsonString: string): T {
  return JSON.parse(jsonString) as T;
}
