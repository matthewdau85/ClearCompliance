// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Connector Framework Types
 *
 * Defines the core interfaces for external system integrations:
 * - Bank feeds (Basiq, Open Banking)
 * - Accounting software (Xero, MYOB)
 * - Payroll systems
 * - ATO portal integrations
 *
 * @module @clearcompliance/connectors
 */

/**
 * Supported connector types
 */
export type ConnectorType =
  | 'BANK_FEED'
  | 'ACCOUNTING_SOFTWARE'
  | 'PAYROLL_SYSTEM'
  | 'ATO_PORTAL'
  | 'PAYMENT_GATEWAY';

/**
 * Authentication methods supported by connectors
 */
export type AuthMethod = 'OAUTH2' | 'API_KEY' | 'MACHINE_CREDENTIAL';

/**
 * Connector status
 */
export type ConnectorStatus =
  | 'DISCONNECTED'
  | 'PENDING_AUTHORIZATION'
  | 'CONNECTED'
  | 'ERROR'
  | 'EXPIRED';

/**
 * Health check status
 */
export interface HealthStatus {
  status: 'healthy' | 'unhealthy' | 'degraded';
  lastCheck: Date;
  error?: string;
  details?: Record<string, unknown>;
}

/**
 * Encrypted credentials configuration
 */
export interface EncryptedCredentials {
  /** API key or client ID */
  apiKey?: string;
  /** Client secret for OAuth */
  clientSecret?: string;
  /** OAuth access token */
  accessToken?: string;
  /** OAuth refresh token */
  refreshToken?: string;
  /** Token expiry timestamp */
  tokenExpiresAt?: Date;
  /** Additional credential fields */
  [key: string]: unknown;
}

/**
 * Connector configuration
 */
export interface ConnectorConfig {
  /** Decrypted credentials */
  credentials: EncryptedCredentials;
  /** Connector-specific settings */
  settings: Record<string, unknown>;
  /** Webhook URL for receiving events */
  webhookUrl?: string;
  /** Environment (sandbox/production) */
  environment?: 'sandbox' | 'production';
}

/**
 * Result of a connection attempt
 */
export interface ConnectionResult {
  /** Connection status */
  status: ConnectorStatus;
  /** OAuth authorization URL if authorization required */
  authorizationUrl?: string;
  /** State parameter for OAuth callback verification */
  state?: string;
  /** PKCE code_verifier to store for token exchange */
  codeVerifier?: string;
  /** Error message if connection failed */
  error?: string;
  /** Additional connection details */
  details?: Record<string, unknown>;
}

/**
 * Options for fetching transactions
 */
export interface FetchOptions {
  /** Start date for transaction fetch */
  fromDate: Date;
  /** End date for transaction fetch */
  toDate: Date;
  /** Account IDs to fetch (connector-specific) */
  accountIds?: string[];
  /** Maximum number of transactions to fetch */
  limit?: number;
  /** Pagination cursor */
  cursor?: string;
}

/**
 * Normalized transaction from external system
 */
export interface Transaction {
  /** External system's transaction ID */
  externalId: string;
  /** Transaction date */
  date: Date;
  /** Amount in cents (positive = credit, negative = debit) */
  amountCents: number;
  /** Transaction description */
  description: string;
  /** Category (if available from external system) */
  category?: string;
  /** External account identifier */
  externalAccountId?: string;
  /** Running balance after transaction (if available) */
  balanceCents?: number;
  /** Additional metadata from external system */
  metadata: Record<string, unknown>;
}

/**
 * Paginated transaction response
 */
export interface TransactionPage {
  /** Transactions in this page */
  transactions: Transaction[];
  /** Cursor for next page, null if no more pages */
  nextCursor: string | null;
  /** Total count if available */
  totalCount?: number;
}

/**
 * Ledger entry for pushing to external system
 */
export interface LedgerEntryPush {
  /** Internal ledger entry ID */
  id: string;
  /** Account code in external system */
  accountCode: string;
  /** Entry date */
  date: Date;
  /** Amount in cents */
  amountCents: number;
  /** Entry description */
  description: string;
  /** Reference/narration */
  reference?: string;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Result of pushing entry to external system
 */
export interface PushResult {
  /** Whether the push was successful */
  success: boolean;
  /** External system's ID for the created entry */
  externalId?: string;
  /** Error message if push failed */
  error?: string;
  /** Warning messages */
  warnings?: string[];
}

/**
 * Webhook payload received from external system
 */
export interface WebhookPayload {
  /** Event type */
  eventType: string;
  /** Timestamp of the event */
  timestamp: Date;
  /** Event payload */
  data: unknown;
  /** Signature for verification */
  signature?: string;
  /** Raw request body for signature verification */
  rawBody?: string;
}

/**
 * Account mapping between internal and external systems
 */
export interface AccountMapping {
  /** Internal account ID */
  internalAccountId: string;
  /** External system account ID/code */
  externalAccountId: string;
  /** External system account name */
  externalAccountName?: string;
  /** Whether this mapping is active */
  isActive: boolean;
}

/**
 * Sync operation result
 */
export interface SyncResult {
  /** Number of transactions fetched */
  fetchedCount: number;
  /** Number of new transactions imported */
  importedCount: number;
  /** Number of duplicate transactions skipped */
  skippedCount: number;
  /** Number of failed transactions */
  failedCount: number;
  /** Error messages for failed transactions */
  errors: string[];
  /** Timestamp of sync completion */
  syncedAt: Date;
  /** Sync duration in milliseconds */
  durationMs: number;
}

/**
 * Connector capability flags
 */
export interface ConnectorCapabilities {
  /** Can fetch transactions */
  canFetchTransactions: boolean;
  /** Can push journal entries */
  canPushEntries: boolean;
  /** Can receive webhooks */
  canReceiveWebhooks: boolean;
  /** Can fetch account list */
  canFetchAccounts: boolean;
  /** Can fetch contacts/payees */
  canFetchContacts: boolean;
  /** Supports real-time sync */
  supportsRealTimeSync: boolean;
}

/**
 * Connector metadata for registry
 */
export interface ConnectorInfo {
  /** Connector type identifier */
  type: string;
  /** Human-readable name */
  name: string;
  /** Description */
  description: string;
  /** Version */
  version: string;
  /** Connector type category */
  category: ConnectorType;
  /** Authentication method */
  authMethod: AuthMethod;
  /** Supported capabilities */
  capabilities: ConnectorCapabilities;
  /** Display category override (e.g. 'POS_SALES' for Square/Lightspeed) */
  displayCategory?: string;
  /** Logo URL */
  logoUrl?: string;
  /** Documentation URL */
  documentationUrl?: string;
}

/**
 * Core connector interface
 *
 * All connector implementations must implement this interface.
 */
export interface Connector {
  /** Unique connector identifier */
  readonly id: string;
  /** Human-readable connector name */
  readonly name: string;
  /** Connector type category */
  readonly type: ConnectorType;
  /** Connector version */
  readonly version: string;

  // Lifecycle methods

  /**
   * Initialize the connector with configuration
   * @param config Connector configuration with credentials
   */
  initialize(config: ConnectorConfig): Promise<void>;

  /**
   * Establish connection to external system
   * May return authorization URL for OAuth flows
   */
  connect(): Promise<ConnectionResult>;

  /**
   * Disconnect from external system
   */
  disconnect(): Promise<void>;

  /**
   * Check connector health
   */
  healthCheck(): Promise<HealthStatus>;

  // Data operations

  /**
   * Fetch transactions from external system
   * @param options Fetch options including date range
   */
  fetchTransactions(options: FetchOptions): Promise<TransactionPage>;

  /**
   * Push entry to external system (optional)
   * @param entry Entry to push
   */
  pushEntry?(entry: LedgerEntryPush): Promise<PushResult>;

  /**
   * Handle incoming webhook (optional)
   * @param payload Webhook payload
   */
  handleWebhook?(payload: WebhookPayload): Promise<void>;

  /**
   * Get connector capabilities
   */
  getCapabilities(): ConnectorCapabilities;

  /**
   * Get available accounts from external system (optional)
   */
  getAccounts?(): Promise<AccountMapping[]>;

  // OAuth methods (for OAuth connectors)

  /**
   * Handle OAuth callback (optional)
   * @param code Authorization code
   * @param state State parameter for verification
   */
  handleOAuthCallback?(code: string, state: string, codeVerifier?: string): Promise<void>;

  /**
   * Refresh OAuth tokens (optional)
   */
  refreshTokens?(): Promise<void>;
}

/**
 * Factory function for creating connector instances
 */
export type ConnectorFactory = (config: ConnectorConfig) => Connector;

/**
 * Factory metadata for registry
 */
export interface ConnectorFactoryInfo {
  /** Factory function */
  factory: ConnectorFactory;
  /** Connector info */
  info: ConnectorInfo;
}
