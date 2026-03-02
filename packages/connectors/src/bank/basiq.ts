// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Basiq Bank Feed Connector
 *
 * Integrates with Basiq API for Australian Open Banking.
 * Provides access to bank transaction data across major Australian banks.
 *
 * Basiq API Documentation: https://api.basiq.io/docs
 *
 * Authentication Flow:
 * 1. Initialize with API key
 * 2. Create/retrieve Basiq user
 * 3. Generate consent URL for bank connection
 * 4. User authorizes via bank
 * 5. Fetch transactions
 *
 * @module @clearcompliance/connectors
 */

import { OAuthConnector } from '../base.js';
import type {
  ConnectorCapabilities,
  ConnectorConfig,
  ConnectorInfo,
  ConnectionResult,
  FetchOptions,
  Transaction,
  TransactionPage,
  AccountMapping,
  HealthStatus,
  WebhookPayload,
} from '../types.js';

/**
 * Basiq API response types
 */
interface BasiqUser {
  id: string;
  email: string;
  mobile?: string;
}

interface BasiqAccount {
  id: string;
  accountNo: string;
  name: string;
  balance: number;
  availableBalance: number;
  currency: string;
  class: { type: string; product: string };
  institution: { id: string; name: string };
  status: string;
}

interface BasiqTransaction {
  id: string;
  status: string;
  description: string;
  amount: string;
  account: string;
  balance: string;
  direction: 'credit' | 'debit';
  class: string;
  institution: string;
  postDate: string;
  transactionDate: string;
  subClass?: { title: string; code: string };
}

interface BasiqTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

interface BasiqListResponse<T> {
  type: string;
  count: number;
  size: number;
  data: T[];
  links: {
    self: string;
    next?: string;
  };
}

/**
 * Basiq connector configuration
 */
export interface BasiqConfig {
  /** Basiq user ID (created after first connection) */
  userId?: string;
  /** Institution ID to connect to */
  institutionId?: string;
  /** User's email for Basiq user creation */
  userEmail?: string;
  /** User's mobile (optional) */
  userMobile?: string;
}

/**
 * Basiq Bank Feed Connector
 *
 * Connects to Australian bank accounts via Basiq's Open Banking API.
 *
 * @example
 * ```typescript
 * const connector = new BasiqConnector();
 * await connector.initialize({
 *   credentials: { apiKey: 'your-api-key' },
 *   settings: {
 *     userEmail: 'user@example.com',
 *     environment: 'sandbox'
 *   }
 * });
 *
 * const result = await connector.connect();
 * if (result.authorizationUrl) {
 *   // Redirect user to authorize bank connection
 * }
 * ```
 */
export class BasiqConnector extends OAuthConnector {
  readonly id = 'basiq';
  readonly name = 'Basiq Bank Feed';
  readonly type = 'BANK_FEED' as const;
  readonly version = '1.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: true,
    canPushEntries: false,
    canReceiveWebhooks: true,
    canFetchAccounts: true,
    canFetchContacts: false,
    supportsRealTimeSync: false,
  };

  private apiKey: string | null = null;
  private basiqUserId: string | null = null;
  private baseUrl = 'https://au-api.basiq.io';

  /**
   * Connector info for registry
   */
  static readonly info: ConnectorInfo = {
    type: 'basiq',
    name: 'Basiq Bank Feed',
    description:
      'Connect to any Australian bank account via Basiq Open Banking aggregation. Supports 170+ institutions with CDR-compliant consent flow.',
    version: '1.0.0',
    category: 'BANK_FEED',
    authMethod: 'API_KEY',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: false,
      canReceiveWebhooks: true,
      canFetchAccounts: true,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/basiq.svg',
    documentationUrl: 'https://api.basiq.io/docs',
  };

  /**
   * Factory function for registry
   */
  static factory(_config: ConnectorConfig): BasiqConnector {
    const connector = new BasiqConnector();
    return connector;
  }

  protected override async onInitialize(): Promise<void> {
    await super.onInitialize();

    if (!this.config?.credentials.apiKey) {
      throw this.createError('API key is required', 'INVALID_CONFIG');
    }

    this.apiKey = this.config.credentials.apiKey as string;

    // Restore user ID if available
    const settings = this.config.settings as BasiqConfig;
    if (settings?.userId) {
      this.basiqUserId = settings.userId;
    }

    // Set base URL based on environment
    if (this.isSandbox()) {
      this.baseUrl = 'https://au-api.basiq.io'; // Same URL, sandbox mode via API key
    }
  }

  /**
   * Connect to Basiq
   *
   * Creates a Basiq user if needed and returns consent URL
   * for user to authorize bank connection.
   */
  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();

    try {
      // Get server access token
      await this.getServerToken();

      // Create or get Basiq user
      if (!this.basiqUserId) {
        const settings = this.config!.settings as BasiqConfig;
        if (!settings?.userEmail) {
          throw this.createError('userEmail is required to create Basiq user', 'INVALID_CONFIG');
        }

        const user = await this.createUser(settings.userEmail, settings.userMobile);
        this.basiqUserId = user.id;
      }

      // Generate consent URL
      const settings = this.config!.settings as BasiqConfig;
      const consentUrl = await this.generateConsentUrl(settings?.institutionId);

      this.isConnected = true;

      return {
        status: 'PENDING_AUTHORIZATION',
        authorizationUrl: consentUrl,
        details: {
          basiqUserId: this.basiqUserId,
        },
      };
    } catch (error) {
      this.log('error', 'Connection failed', { error });
      return {
        status: 'ERROR',
        error: error instanceof Error ? error.message : 'Connection failed',
      };
    }
  }

  /**
   * Fetch transactions from connected accounts
   */
  async fetchTransactions(options: FetchOptions): Promise<TransactionPage> {
    this.ensureConnected();
    await this.ensureValidToken();

    const transactions: Transaction[] = [];
    let nextCursor: string | null = null;

    try {
      // Format dates for Basiq API
      const fromDate = options.fromDate.toISOString().split('T')[0];
      const toDate = options.toDate.toISOString().split('T')[0];

      // Build query params
      const params = new URLSearchParams({
        'filter[transaction.postDate]': `bt:${fromDate},${toDate}`,
      });

      if (options.limit) {
        params.set('limit', options.limit.toString());
      }

      if (options.cursor) {
        params.set('next', options.cursor);
      }

      const url = `${this.baseUrl}/users/${this.basiqUserId}/transactions?${params}`;
      const response = await this.apiRequest<BasiqListResponse<BasiqTransaction>>(url);

      for (const txn of response.data) {
        transactions.push(this.mapTransaction(txn));
      }

      // Extract next cursor from links
      if (response.links.next) {
        const nextUrl = new URL(response.links.next);
        nextCursor = nextUrl.searchParams.get('next');
      }

      return {
        transactions,
        nextCursor,
        totalCount: response.count,
      };
    } catch (error) {
      this.log('error', 'Failed to fetch transactions', { error });
      throw this.createError(
        `Failed to fetch transactions: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'API_ERROR',
      );
    }
  }

  /**
   * Get accounts from Basiq
   */
  override async getAccounts(): Promise<AccountMapping[]> {
    this.ensureConnected();
    await this.ensureValidToken();

    try {
      const url = `${this.baseUrl}/users/${this.basiqUserId}/accounts`;
      const response = await this.apiRequest<BasiqListResponse<BasiqAccount>>(url);

      return response.data.map((account) => ({
        internalAccountId: '', // To be mapped by user
        externalAccountId: account.id,
        externalAccountName: `${account.name} (${account.accountNo})`,
        isActive: account.status === 'available',
      }));
    } catch (error) {
      this.log('error', 'Failed to fetch accounts', { error });
      return [];
    }
  }

  /**
   * Health check
   */
  override async healthCheck(): Promise<HealthStatus> {
    try {
      // Try to get a fresh token to verify API connectivity
      await this.getServerToken();

      return {
        status: 'healthy',
        lastCheck: new Date(),
        details: {
          basiqUserId: this.basiqUserId,
          hasAccounts: !!this.basiqUserId,
        },
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        lastCheck: new Date(),
        error: error instanceof Error ? error.message : 'Health check failed',
      };
    }
  }

  /**
   * Handle OAuth callback (not used for Basiq - uses consent UI)
   */
  async handleOAuthCallback(_code: string, _state: string): Promise<void> {
    // Basiq uses a hosted consent UI, not traditional OAuth callback
    // The connection is established when user completes consent flow
    this.isConnected = true;
  }

  /**
   * Refresh tokens
   */
  async refreshTokens(): Promise<void> {
    await this.getServerToken();
  }

  // Private methods

  /**
   * Get server-to-server access token
   */
  private async getServerToken(): Promise<void> {
    const response = await fetch(`${this.baseUrl}/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${this.apiKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'basiq-version': '3.0',
      },
      body: 'scope=SERVER_ACCESS',
    });

    if (!response.ok) {
      throw this.createError(
        `Failed to get access token: ${response.status}`,
        'AUTHENTICATION_FAILED',
      );
    }

    const data = (await response.json()) as BasiqTokenResponse;
    this.accessToken = data.access_token;
    this.tokenExpiresAt = new Date(Date.now() + data.expires_in * 1000);
  }

  /**
   * Create Basiq user
   */
  private async createUser(email: string, mobile?: string): Promise<BasiqUser> {
    const body: Record<string, string> = { email };
    if (mobile) {
      body.mobile = mobile;
    }

    const response = await fetch(`${this.baseUrl}/users`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
        'basiq-version': '3.0',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      throw this.createError(`Failed to create user: ${error}`, 'API_ERROR');
    }

    return response.json() as Promise<BasiqUser>;
  }

  /**
   * Generate consent URL for user authorization
   */
  private async generateConsentUrl(institutionId?: string): Promise<string> {
    const params = new URLSearchParams({
      userId: this.basiqUserId!,
    });

    if (institutionId) {
      params.set('institutionId', institutionId);
    }

    // Basiq consent UI URL
    return `https://consent.basiq.io/home?${params}`;
  }

  /**
   * Make authenticated API request
   */
  private async apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
        'basiq-version': '3.0',
        ...options?.headers,
      },
    });

    if (!response.ok) {
      if (response.status === 401) {
        throw this.createError('Authentication failed', 'AUTHENTICATION_FAILED');
      }
      if (response.status === 429) {
        throw this.createError('Rate limited', 'RATE_LIMITED');
      }
      throw this.createError(`API request failed: ${response.status}`, 'API_ERROR');
    }

    return response.json() as Promise<T>;
  }

  /**
   * Map Basiq transaction to normalized Transaction
   */
  /**
   * Handle webhook events from Basiq.
   *
   * Basiq webhooks notify of:
   * - transaction.created — new transactions available
   * - transaction.updated — transaction status changed
   * - connection.updated — bank connection status changed
   * - consent.expired — user consent has expired
   */
  async handleWebhook(payload: WebhookPayload): Promise<void> {
    const data = payload.data as {
      type?: string;
      connectionId?: string;
      userId?: string;
      transactionIds?: string[];
    };

    const eventType = data?.type ?? payload.eventType;

    this.log('info', 'Basiq webhook received', {
      eventType,
      userId: data?.userId,
      connectionId: data?.connectionId,
      transactionCount: data?.transactionIds?.length,
    });

    // Validate webhook signature if configured
    if (this.config?.settings?.webhookSecret && payload.signature) {
      const { createHmac } = await import('node:crypto');
      const expected = createHmac('sha256', this.config.settings.webhookSecret as string)
        .update(payload.rawBody ?? '')
        .digest('hex');

      if (payload.signature !== expected) {
        throw this.createError('Invalid webhook signature', 'AUTHENTICATION_FAILED');
      }
    }

    // Events trigger re-sync via the ingest pipeline
    // consent.expired needs special handling — flag integration as needing re-auth
    if (eventType === 'consent.expired') {
      this.log('warn', 'Basiq consent expired — re-authorization required', {
        userId: data?.userId,
      });
    }
  }

  /**
   * Map Basiq transaction to normalized Transaction
   */
  private mapTransaction(basiqTxn: BasiqTransaction): Transaction {
    // Parse amount (Basiq returns as string)
    const amountFloat = parseFloat(basiqTxn.amount);
    const amountCents = Math.round(amountFloat * 100);

    // Determine sign based on direction
    const signedAmount = basiqTxn.direction === 'credit' ? amountCents : -amountCents;

    return {
      externalId: basiqTxn.id,
      date: new Date(basiqTxn.postDate || basiqTxn.transactionDate),
      amountCents: signedAmount,
      description: basiqTxn.description,
      category: basiqTxn.subClass?.title || basiqTxn.class,
      externalAccountId: basiqTxn.account,
      balanceCents: basiqTxn.balance ? Math.round(parseFloat(basiqTxn.balance) * 100) : undefined,
      metadata: {
        status: basiqTxn.status,
        direction: basiqTxn.direction,
        class: basiqTxn.class,
        subClass: basiqTxn.subClass,
        institution: basiqTxn.institution,
        transactionDate: basiqTxn.transactionDate,
        postDate: basiqTxn.postDate,
      },
    };
  }
}
