// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Connector Registry
 *
 * Manages registration and instantiation of connectors.
 * Follows the plugin pattern from @clearcompliance/plugins.
 *
 * @module @clearcompliance/connectors
 */

import type {
  Connector,
  ConnectorConfig,
  ConnectorFactory,
  ConnectorFactoryInfo,
  ConnectorInfo,
  ConnectorType,
} from './types.js';

/**
 * Error thrown when connector operations fail
 */
export class ConnectorError extends Error {
  constructor(
    message: string,
    public readonly connectorType: string,
    public readonly code: ConnectorErrorCode = 'UNKNOWN',
  ) {
    super(`Connector "${connectorType}": ${message}`);
    this.name = 'ConnectorError';
  }
}

/**
 * Connector error codes
 */
export type ConnectorErrorCode =
  | 'NOT_REGISTERED'
  | 'ALREADY_REGISTERED'
  | 'INITIALIZATION_FAILED'
  | 'CONNECTION_FAILED'
  | 'AUTHENTICATION_FAILED'
  | 'AUTHORIZATION_REQUIRED'
  | 'TOKEN_EXPIRED'
  | 'RATE_LIMITED'
  | 'INVALID_CONFIG'
  | 'NETWORK_ERROR'
  | 'API_ERROR'
  | 'UNKNOWN';

/**
 * Connector Registry
 *
 * Central registry for all connector types. Register connectors at startup,
 * then create instances as needed for each organization's integrations.
 *
 * @example
 * ```typescript
 * // Register at startup
 * registry.register('BASIQ', basiqFactory, basiqInfo);
 * registry.register('XERO', xeroFactory, xeroInfo);
 *
 * // Create instance for an organization
 * const connector = registry.create('BASIQ', {
 *   credentials: decryptedCredentials,
 *   settings: { environment: 'production' }
 * });
 *
 * await connector.initialize(config);
 * const result = await connector.connect();
 * ```
 */
export class ConnectorRegistry {
  private connectors: Map<string, ConnectorFactoryInfo> = new Map();

  /**
   * Register a connector factory
   *
   * @param type Unique connector type identifier (e.g., 'BASIQ', 'XERO')
   * @param factory Factory function to create connector instances
   * @param info Connector metadata
   * @throws ConnectorError if type is already registered
   */
  register(type: string, factory: ConnectorFactory, info: ConnectorInfo): void {
    if (this.connectors.has(type)) {
      throw new ConnectorError('Connector type already registered', type, 'ALREADY_REGISTERED');
    }

    this.connectors.set(type, { factory, info });
  }

  /**
   * Unregister a connector type
   *
   * @param type Connector type to unregister
   * @returns true if connector was unregistered, false if not found
   */
  unregister(type: string): boolean {
    return this.connectors.delete(type);
  }

  /**
   * Create a new connector instance
   *
   * @param type Connector type identifier
   * @param config Connector configuration
   * @returns New connector instance
   * @throws ConnectorError if type is not registered
   */
  create(type: string, config: ConnectorConfig): Connector {
    const entry = this.connectors.get(type);
    if (!entry) {
      throw new ConnectorError(`Unknown connector type: ${type}`, type, 'NOT_REGISTERED');
    }

    return entry.factory(config);
  }

  /**
   * Get connector info by type
   *
   * @param type Connector type identifier
   * @returns Connector info or undefined if not found
   */
  getInfo(type: string): ConnectorInfo | undefined {
    return this.connectors.get(type)?.info;
  }

  /**
   * List all registered connector infos
   *
   * @returns Array of connector info objects
   */
  list(): ConnectorInfo[] {
    return Array.from(this.connectors.values()).map((entry) => entry.info);
  }

  /**
   * List connectors by category
   *
   * @param category Connector type category
   * @returns Array of connector infos in the category
   */
  listByCategory(category: ConnectorType): ConnectorInfo[] {
    return this.list().filter((info) => info.category === category);
  }

  /**
   * Check if a connector type is registered
   *
   * @param type Connector type identifier
   * @returns true if registered
   */
  has(type: string): boolean {
    return this.connectors.has(type);
  }

  /**
   * Get all registered connector types
   *
   * @returns Array of connector type identifiers
   */
  types(): string[] {
    return Array.from(this.connectors.keys());
  }

  /**
   * Clear all registered connectors
   * Primarily useful for testing
   */
  clear(): void {
    this.connectors.clear();
  }
}

/**
 * Global connector registry instance
 *
 * Use this singleton for most applications. For testing or isolated
 * environments, create new ConnectorRegistry instances.
 */
export const connectorRegistry = new ConnectorRegistry();
