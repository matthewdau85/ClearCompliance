/**
 * Configuration Module
 *
 * Provides validated configuration with fail-fast semantics.
 *
 * Usage:
 *   import { loadConfigOrExit } from '@clearcompliance/shared';
 *   const config = loadConfigOrExit();
 */

export {
  // Schema types
  AppConfigSchema,
  ServerConfigSchema,
  DatabaseConfigSchema,
  SecurityConfigSchema,
  CorsConfigSchema,
  FeatureFlagsSchema,
  LogLevel,
  NodeEnv,
  ENV_MAPPINGS,
  // Type exports
  type AppConfig,
  type ServerConfig,
  type DatabaseConfig,
  type SecurityConfig,
  type CorsConfig,
  type FeatureFlags,
} from './schema.js';

export {
  // Loader functions
  loadConfig,
  loadConfigOrExit,
  requireConfig,
  // Error types
  ConfigurationError,
  type ConfigValidationError,
} from './loader.js';
