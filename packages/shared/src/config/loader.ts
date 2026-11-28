// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { ZodError } from 'zod';
import { AppConfigSchema, type AppConfig, ENV_MAPPINGS } from './schema.js';

/**
 * Configuration Loader
 *
 * Reads environment variables and validates them against the schema.
 * Fails fast with detailed error messages on invalid configuration.
 *
 * NOTE — same filename, different module: this file loads env config
 * (`loadConfig`). It is not the same as `packages/plugins/src/loader.ts`,
 * which is the tax-plugin registry (`PluginLoader`). Do not merge them.
 */

export interface ConfigValidationError {
  field: string;
  envVar: string;
  message: string;
  received?: unknown;
}

export class ConfigurationError extends Error {
  constructor(
    message: string,
    public readonly errors: ConfigValidationError[],
  ) {
    super(message);
    this.name = 'ConfigurationError';
  }

  /**
   * Format errors for console output
   */
  formatErrors(): string {
    const lines = ['Configuration validation failed:', ''];
    for (const err of this.errors) {
      lines.push(`  ${err.envVar} (${err.field}):`);
      lines.push(`    ${err.message}`);
      if (err.received !== undefined) {
        lines.push(`    Received: ${JSON.stringify(err.received)}`);
      }
      lines.push('');
    }
    return lines.join('\n');
  }
}

/**
 * Load configuration from environment variables
 *
 * @param env - Environment variables object (defaults to process.env)
 * @returns Validated configuration object
 * @throws ConfigurationError if validation fails
 */
export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  // Build raw config object from environment
  const rawConfig = {
    nodeEnv: env.NODE_ENV,
    server: {
      host: env.HOST,
      port: env.PORT,
      logLevel: env.LOG_LEVEL,
    },
    database: {
      url: env.DATABASE_URL,
    },
    security: {
      connectorSecretKey: env.CONNECTOR_SECRET_KEY,
      evidenceSigningKey: env.EVIDENCE_SIGNING_KEY,
      jwtSecret: env.JWT_SECRET,
      jwtSecretPrevious: env.JWT_SECRET_PREVIOUS,
      mfaEncryptionKey: env.MFA_ENCRYPTION_KEY,
      jwtExpiresIn: env.JWT_EXPIRES_IN,
      jwtRefreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
    },
    cors: {
      origin: env.CORS_ORIGIN,
    },
    features: {
      demoMode: env.DEMO_MODE,
      simulationMode: env.SIMULATION_MODE,
      aiEnabled: env.AI_ENABLED,
    },
    observability: {
      logFormat: env.LOG_FORMAT,
      sentryDsn: env.SENTRY_DSN,
    },
  };

  // Validate with Zod
  const result = AppConfigSchema.safeParse(rawConfig);

  if (!result.success) {
    const errors = formatZodErrors(result.error);
    throw new ConfigurationError(`Invalid configuration: ${errors.length} error(s)`, errors);
  }

  return result.data;
}

/**
 * Convert Zod errors to ConfigValidationError format
 */
function formatZodErrors(zodError: ZodError): ConfigValidationError[] {
  return zodError.issues.map((err: any) => {
    const field = err.path.join('.');
    const envVar = getEnvVarForField(field);

    return {
      field,
      envVar,
      message: err.message,
      received: 'received' in err ? err.received : undefined,
    };
  });
}

/**
 * Get environment variable name for a config field path
 */
function getEnvVarForField(field: string): string {
  const mapping = ENV_MAPPINGS as Record<string, string>;
  return mapping[field] ?? field.toUpperCase().replace(/\./g, '_');
}

/**
 * Validate configuration and exit process on failure
 *
 * Use this at application startup for fail-fast behavior.
 *
 * @param env - Environment variables object
 * @returns Validated configuration
 */
export function loadConfigOrExit(env: Record<string, string | undefined> = process.env): AppConfig {
  try {
    return loadConfig(env);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      console.error('\n' + '='.repeat(60));
      console.error('CONFIGURATION ERROR');
      console.error('='.repeat(60));
      console.error(error.formatErrors());
      console.error('='.repeat(60));
      console.error('Server startup aborted due to configuration errors.');
      console.error('='.repeat(60) + '\n');
      process.exit(1);
    }
    throw error;
  }
}

/**
 * Check if a specific feature requires configuration
 *
 * Use this to validate feature-specific config at the point of use.
 */
export function requireConfig<T>(value: T | undefined, featureName: string, envVar: string): T {
  if (value === undefined) {
    throw new Error(
      `${featureName} requires ${envVar} to be set. ` +
        `Please configure this environment variable.`,
    );
  }
  return value;
}
