// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Base Connector Class
 *
 * Provides common functionality for all connector implementations.
 * Extend this class to create specific connectors.
 *
 * @module @clearcompliance/connectors
 */

import type {
  Connector,
  ConnectorCapabilities,
  ConnectorConfig,
  ConnectorType,
  ConnectionResult,
  FetchOptions,
  HealthStatus,
  LedgerEntryPush,
  PushResult,
  TransactionPage,
  WebhookPayload,
  AccountMapping,
} from './types.js';
import { ConnectorError, type ConnectorErrorCode } from './registry.js';

/**
 * Abstract base class for connectors
 *
 * Provides:
 * - Configuration management
 * - Error handling utilities
 * - Default implementations for optional methods
 * - Logging hooks
 *
 * @example
 * ```typescript
 * class MyConnector extends BaseConnector {
 *   readonly id = 'my-connector';
 *   readonly name = 'My Connector';
 *   readonly type = 'BANK_FEED' as const;
 *   readonly version = '1.0.0';
 *
 *   protected capabilities = {
 *     canFetchTransactions: true,
 *     canPushEntries: false,
 *     // ...
 *   };
 *
 *   async connect(): Promise<ConnectionResult> {
 *     // Implementation
 *   }
 *
 *   async fetchTransactions(options: FetchOptions): Promise<TransactionPage> {
 *     // Implementation
 *   }
 * }
 * ```
 */
export abstract class BaseConnector implements Connector {
  abstract readonly id: string;
  abstract readonly name: string;
  abstract readonly type: ConnectorType;
  abstract readonly version: string;

  protected config: ConnectorConfig | null = null;
  protected isInitialized = false;
  protected isConnected = false;

  /**
   * Connector capabilities - override in subclasses
   */
  protected abstract capabilities: ConnectorCapabilities;

  /**
   * Initialize connector with configuration
   */
  async initialize(config: ConnectorConfig): Promise<void> {
    this.validateConfig(config);
    this.config = config;
    this.isInitialized = true;
    await this.onInitialize();
  }

  /**
   * Hook called after initialization - override for custom init logic
   */
  protected async onInitialize(): Promise<void> {
    // Override in subclasses if needed
  }

  /**
   * Validate configuration - override to add custom validation
   */
  protected validateConfig(config: ConnectorConfig): void {
    if (!config.credentials) {
      throw this.createError('Missing credentials', 'INVALID_CONFIG');
    }
  }

  /**
   * Ensure connector is initialized before operations
   */
  protected ensureInitialized(): void {
    if (!this.isInitialized || !this.config) {
      throw this.createError(
        'Connector not initialized. Call initialize() first.',
        'INITIALIZATION_FAILED',
      );
    }
  }

  /**
   * Ensure connector is connected before data operations
   */
  protected ensureConnected(): void {
    this.ensureInitialized();
    if (!this.isConnected) {
      throw this.createError('Connector not connected. Call connect() first.', 'CONNECTION_FAILED');
    }
  }

  /**
   * Connect to external system - must be implemented by subclasses
   */
  abstract connect(): Promise<ConnectionResult>;

  /**
   * Disconnect from external system
   */
  async disconnect(): Promise<void> {
    this.isConnected = false;
    await this.onDisconnect();
  }

  /**
   * Hook called on disconnect - override for cleanup
   */
  protected async onDisconnect(): Promise<void> {
    // Override in subclasses if needed
  }

  /**
   * Health check - default implementation
   */
  async healthCheck(): Promise<HealthStatus> {
    try {
      // Subclasses should override with actual health check
      return {
        status: this.isConnected ? 'healthy' : 'unhealthy',
        lastCheck: new Date(),
        details: {
          initialized: this.isInitialized,
          connected: this.isConnected,
        },
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        lastCheck: new Date(),
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Fetch transactions - must be implemented by subclasses
   */
  abstract fetchTransactions(options: FetchOptions): Promise<TransactionPage>;

  /**
   * Push entry - default throws not supported
   */
  async pushEntry(_entry: LedgerEntryPush): Promise<PushResult> {
    if (!this.capabilities.canPushEntries) {
      return {
        success: false,
        error: `${this.name} does not support pushing entries`,
      };
    }
    // Subclasses should override
    throw this.createError('pushEntry not implemented', 'UNKNOWN');
  }

  /**
   * Handle webhook - default throws not supported
   */
  async handleWebhook(_payload: WebhookPayload): Promise<void> {
    if (!this.capabilities.canReceiveWebhooks) {
      throw this.createError(`${this.name} does not support webhooks`, 'UNKNOWN');
    }
    // Subclasses should override
  }

  /**
   * Get capabilities
   */
  getCapabilities(): ConnectorCapabilities {
    return { ...this.capabilities };
  }

  /**
   * Get accounts - default returns empty array
   */
  async getAccounts(): Promise<AccountMapping[]> {
    if (!this.capabilities.canFetchAccounts) {
      return [];
    }
    // Subclasses should override
    return [];
  }

  /**
   * Create a connector error
   */
  protected createError(message: string, code: ConnectorErrorCode = 'UNKNOWN'): ConnectorError {
    return new ConnectorError(message, this.id, code);
  }

  /**
   * Log debug message - can be overridden for custom logging
   */
  protected log(
    level: 'debug' | 'info' | 'warn' | 'error',
    message: string,
    data?: Record<string, unknown>,
  ): void {
    const logMessage = `[${this.id}] ${message}`;
    switch (level) {
      case 'debug':
        console.debug(logMessage, data);
        break;
      case 'info':
        console.info(logMessage, data);
        break;
      case 'warn':
        console.warn(logMessage, data);
        break;
      case 'error':
        console.error(logMessage, data);
        break;
    }
  }

  /**
   * Get environment (sandbox/production)
   */
  protected getEnvironment(): 'sandbox' | 'production' {
    return this.config?.environment ?? 'production';
  }

  /**
   * Check if running in sandbox mode
   */
  protected isSandbox(): boolean {
    return this.getEnvironment() === 'sandbox';
  }
}

/**
 * Base class for OAuth-based connectors
 *
 * Adds OAuth-specific functionality:
 * - Token management
 * - Token refresh
 * - OAuth callback handling
 */
export abstract class OAuthConnector extends BaseConnector {
  protected accessToken: string | null = null;
  protected refreshToken: string | null = null;
  protected tokenExpiresAt: Date | null = null;

  /**
   * Initialize with token restoration from credentials
   */
  protected override async onInitialize(): Promise<void> {
    await super.onInitialize();

    // Restore tokens from credentials if available
    if (this.config?.credentials.accessToken) {
      this.accessToken = this.config.credentials.accessToken as string;
    }
    if (this.config?.credentials.refreshToken) {
      this.refreshToken = this.config.credentials.refreshToken as string;
    }
    if (this.config?.credentials.tokenExpiresAt) {
      const expiresAt = this.config.credentials.tokenExpiresAt;
      this.tokenExpiresAt = expiresAt instanceof Date ? expiresAt : new Date(expiresAt as string);
    }
    // If an access token was restored from stored credentials, this connector is
    // already authorised. Mark it connected so re-hydrated instances (e.g. the
    // sync path, which rebuilds the connector from stored tokens) pass
    // ensureConnected() without re-running the interactive OAuth flow.
    if (this.accessToken) {
      this.isConnected = true;
    }
  }

  /**
   * Check if tokens are available
   */
  protected hasTokens(): boolean {
    return !!this.accessToken;
  }

  /**
   * Check if access token is expired or about to expire
   * @param bufferMinutes Minutes before expiry to consider expired (default: 5)
   */
  protected isTokenExpired(bufferMinutes = 5): boolean {
    if (!this.tokenExpiresAt) {
      return true;
    }
    const bufferMs = bufferMinutes * 60 * 1000;
    return new Date().getTime() > this.tokenExpiresAt.getTime() - bufferMs;
  }

  /**
   * Ensure valid access token, refreshing if needed
   */
  protected async ensureValidToken(): Promise<void> {
    if (!this.hasTokens()) {
      throw this.createError(
        'No access token available. Complete OAuth flow first.',
        'AUTHORIZATION_REQUIRED',
      );
    }

    if (this.isTokenExpired()) {
      if (!this.refreshToken) {
        throw this.createError(
          'Access token expired and no refresh token available',
          'TOKEN_EXPIRED',
        );
      }
      await this.refreshTokens();
    }
  }

  /**
   * Handle OAuth callback - must be implemented by OAuth connectors
   * @param code Authorization code from OAuth callback
   * @param state State parameter for verification
   */
  abstract handleOAuthCallback(code: string, state: string): Promise<void>;

  /**
   * Refresh access token - must be implemented by OAuth connectors
   */
  abstract refreshTokens(): Promise<void>;

  /**
   * Get current tokens for storage
   * Returns tokens that should be encrypted and stored
   */
  getTokensForStorage(): {
    accessToken: string | null;
    refreshToken: string | null;
    tokenExpiresAt: Date | null;
  } {
    return {
      accessToken: this.accessToken,
      refreshToken: this.refreshToken,
      tokenExpiresAt: this.tokenExpiresAt,
    };
  }
}
