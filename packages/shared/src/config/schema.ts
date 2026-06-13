// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
const booleanFromString = z.union([z.boolean(), z.string()]).transform((val) => {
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
  poolSize: z.coerce.number().int().min(1).max(100).default(10),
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
  /**
   * JWT secret key for signing access tokens.
   * Must be at least 32 characters. Generate with: openssl rand -base64 48
   * If not set, only header-based (demo) auth is available.
   */
  jwtSecret: z.string().min(32).optional(),
  /**
   * Previous JWT secret for rotation. During rotation, tokens signed with
   * the previous secret are still accepted for verification (read), but
   * all new tokens are signed with jwtSecret (write). Remove after one
   * access token TTL (default 15m) to complete rotation.
   */
  jwtSecretPrevious: z.string().min(32).optional(),
  /**
   * 32-byte hex key for AES-256-GCM encryption of TOTP secrets.
   * Generate with: openssl rand -hex 32
   */
  mfaEncryptionKey: z
    .string()
    .regex(/^[0-9a-f]{64}$/i, 'Must be 64-character hex string (32 bytes)')
    .optional(),
  /**
   * Xero OAuth app client ID for SSO ("Sign In with Xero").
   * Obtain from the Xero Developer Portal after registering your app.
   */
  xeroClientId: z.string().optional(),
  /**
   * Xero OAuth app client secret for SSO.
   */
  xeroClientSecret: z.string().optional(),
  /**
   * Xero webhook signing key for verifying webhook signatures.
   * Obtain from the Xero Developer Portal webhook subscription settings.
   */
  xeroWebhookKey: z.string().optional(),
  /**
   * Access token expiry (e.g. '15m', '1h'). Default: 15 minutes.
   */
  jwtExpiresIn: z.string().default('15m'),
  /**
   * Refresh token expiry (e.g. '7d', '30d'). Default: 7 days.
   */
  jwtRefreshExpiresIn: z.string().default('7d'),
});

export type SecurityConfig = z.infer<typeof SecurityConfigSchema>;

/**
 * CORS configuration
 */
export const CorsConfigSchema = z.object({
  /**
   * Allowed origins: 'true' (all), 'false' (same-origin), or comma-separated URLs
   */
  origin: z.string().default('false'),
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
  /**
   * SIMULATION_MODE — the server-enforced legal fence for the trial.
   *
   * When ON (the default), the service layer hard-blocks every real-world,
   * irreversible action that would otherwise require a licence the product
   * does not yet hold:
   *   - real outbound payments (OutboundPaymentService)
   *   - PayTo mandate/payment initiation (PayToService)
   *   - money-moving sweeps / allocation transfers (AutoSweep/Allocation)
   *   - live ATO / SBR lodgment to production (SbrSubmissionService)
   *
   * Buffer math, periods, evidence packs and audit still run normally — only
   * the outward, money-moving / live-lodgment steps are simulated and logged.
   *
   * This MUST stay ON for the entire trial. It only comes off once the
   * parallel regulatory track (AFSL/payments partner, AUSTRAC, ATO DSP
   * production onboarding, TPB) has cleared. Defaults to true so that a
   * missing/blank env var fails CLOSED (safe), never open.
   */
  simulationMode: booleanFromString.default(true),
  /**
   * AI_ENABLED — master switch for the AI assistant surface.
   *
   * Defaults to OFF for the trial. When off, AI chat routes are disabled at
   * the server (not just hidden in the UI), keeping the product clear of the
   * TPB tax-agent-service perimeter. Only enable once the not-advice boundary
   * and data-handling disclosures have been cleared.
   */
  aiEnabled: booleanFromString.default(false),
});

export type FeatureFlags = z.infer<typeof FeatureFlagsSchema>;

/**
 * Observability configuration (logging format, error tracking)
 */
export const ObservabilityConfigSchema = z.object({
  logFormat: z.enum(['json', 'pretty']).default('json'),
  sentryDsn: z.string().url().optional(),
});

export type ObservabilityConfig = z.infer<typeof ObservabilityConfigSchema>;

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
  observability: ObservabilityConfigSchema,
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
  'database.poolSize': 'DATABASE_POOL_SIZE',
  'security.connectorSecretKey': 'CONNECTOR_SECRET_KEY',
  'security.evidenceSigningKey': 'EVIDENCE_SIGNING_KEY',
  'security.jwtSecret': 'JWT_SECRET',
  'security.jwtSecretPrevious': 'JWT_SECRET_PREVIOUS',
  'security.mfaEncryptionKey': 'MFA_ENCRYPTION_KEY',
  'security.xeroClientId': 'XERO_CLIENT_ID',
  'security.xeroClientSecret': 'XERO_CLIENT_SECRET',
  'security.xeroWebhookKey': 'XERO_WEBHOOK_KEY',
  'security.jwtExpiresIn': 'JWT_EXPIRES_IN',
  'security.jwtRefreshExpiresIn': 'JWT_REFRESH_EXPIRES_IN',
  'cors.origin': 'CORS_ORIGIN',
  'features.demoMode': 'DEMO_MODE',
  'features.simulationMode': 'SIMULATION_MODE',
  'features.aiEnabled': 'AI_ENABLED',
  'observability.logFormat': 'LOG_FORMAT',
  'observability.sentryDsn': 'SENTRY_DSN',
} as const;
