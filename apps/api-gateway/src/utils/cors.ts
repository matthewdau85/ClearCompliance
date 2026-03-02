// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Parse CORS_ORIGIN config value into Fastify CORS origin option.
 * - 'true'  → allow all origins
 * - 'false' → same-origin only
 * - Otherwise → comma-separated list of allowed origins
 */
export function parseCorsOrigin(value: string): boolean | string[] {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value.split(',').map((s) => s.trim());
}
