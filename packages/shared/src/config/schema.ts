import { z } from 'zod';

/**
 * Configuration Schema for ClearCompliance API Gateway
 *
 * Uses Zod for validation with fail-fast semantics.
 * All config is validated at startup before the server starts.
 */

/**
 * Boolean from string transformer
 * Handles: 'true', '1', 'yes' -> true
 *          'false', '0', 'no', '' -> false
 */
const booleanFromString = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    const lower = val.toLowerCase().trim();
    if (['true', '1', 'yes'].includes(lower)) return true;
    if (['false', '0', 'no', ''].includes(lower)) return false;
    return val === 'true'; // fallback
  });

/**
 * Log level options (matches Fastify/Pino log levels)
 */
export const LogLevel = z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']);
export type LogLevel = z.infer<typeof LogLevel>;

/**
 * Node environment options
 */
export const NodeEnv = z.enum(['development', 'test', 'production']);
export type NodeEnv = z.infer<typeof NodeEnv>;

/**
 * Server configuration schema
 */
export const ServerConfigSchema = z.object({
  host: z.string().default('0.0.0.0'),
  port: z.coerce.number().int().min(1).max(65535).default(3000),
  logLevel: LogLevel.default('info'),
});

export type ServerConfig = z.infer<typeof ServerConfigSchema>;

/**
 * Database configuration schema
 */
export const DatabaseConfigSchema = z.object({
  url: z.string().url().optional(),
});

export type DatabaseConfig = z.infer<typeof DatabaseConfigSchema>;

/**
 * Security configuration schema
 */
export const SecurityConfigSchema = z.object({
  /**
   * 32-byte hex key for AES-256-GCM encryption of connector credentials.
   * Generate with: openssl rand -hex 32
   */
  connectorSecretKey: z
    .string()
    .regex(/^[0-9a-f]{64}$/i, 'Must be 64-character hex string (32 bytes)')
    .optional(),
  /**
   * Base64-encoded Ed25519 private key for signing evidence packs.
   * Generate with: generateSigningKeyPair() from @clearcompliance/shared
   * If not set, evidence packs are unsigned (algorithm: NONE).
   */
  evidenceSigningKey: z.string().optional(),
});

export type SecurityConfig = z.infer<typeof SecurityConfigSchema>;

/**
 * CORS configuration
 */
export const CorsConfigSchema = z.object({
  /**
   * Allowed origins: 'true' (all), 'false' (same-origin), or comma-separated URLs
   */
  origin: z.string().default('true'),
});

export type CorsConfig = z.infer<typeof CorsConfigSchema>;

/**
 * Feature flags configuration
 */
export const FeatureFlagsSchema = z.object({
  /**
   * Enable demo mode features (demo seed, demo banner)
   */
  demoMode: booleanFromString.default(false),
});

export type FeatureFlags = z.infer<typeof FeatureFlagsSchema>;

/**
 * Complete application configuration schema
 */
export const AppConfigSchema = z.object({
  nodeEnv: NodeEnv.default('development'),
  server: ServerConfigSchema,
  database: DatabaseConfigSchema,
  security: SecurityConfigSchema,
  cors: CorsConfigSchema,
  features: FeatureFlagsSchema,
});

export type AppConfig = z.infer<typeof AppConfigSchema>;

/**
 * Environment variable mappings
 */
export const ENV_MAPPINGS = {
  nodeEnv: 'NODE_ENV',
  'server.host': 'HOST',
  'server.port': 'PORT',
  'server.logLevel': 'LOG_LEVEL',
  'database.url': 'DATABASE_URL',
  'security.connectorSecretKey': 'CONNECTOR_SECRET_KEY',
  'security.evidenceSigningKey': 'EVIDENCE_SIGNING_KEY',
  'cors.origin': 'CORS_ORIGIN',
  'features.demoMode': 'DEMO_MODE',
} as const;
