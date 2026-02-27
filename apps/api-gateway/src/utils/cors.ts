/**
 * Parse CORS_ORIGIN config value into Fastify CORS origin option.
 * - 'true'  → allow all origins (BLOCKED in production)
 * - 'false' → same-origin only
 * - Otherwise → comma-separated list of allowed origins
 */
export function parseCorsOrigin(value: string, nodeEnv?: string): boolean | string[] {
  if (value === 'true') {
    if (nodeEnv === 'production') {
      console.error(
        'SECURITY: CORS_ORIGIN=true is not allowed in production. ' +
          'Falling back to same-origin. Set CORS_ORIGIN to specific allowed origins.',
      );
      return false;
    }
    return true;
  }
  if (value === 'false') return false;
  return value.split(',').map((s) => s.trim());
}
