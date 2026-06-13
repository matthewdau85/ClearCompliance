// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
  ObservabilityConfigSchema,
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
  type ObservabilityConfig,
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

export {
  // Simulation-mode fence (legal-fence enforcement)
  isSimulationMode,
  isAiEnabled,
  simulatedResult,
  type SimulatedActionType,
  type SimulatedActionResult,
} from './simulationMode.js';
