// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Square POS Connector
 *
 * Integrates with Square POS for GST-relevant sales data.
 * Imports transactions for GST reconciliation.
 *
 * Square API: https://developer.squareup.com/docs
 *
 * Authentication: OAuth 2.0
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
} from '../types.js';

interface SquareTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: string;
  token_type: string;
}

interface SquarePayment {
  id: string;
  created_at: string;
  amount_money: { amount: number; currency: string };
  status: string;
  note?: string;
  receipt_number?: string;
}

interface SquarePaymentsResponse {
  payments?: SquarePayment[];
  cursor?: string;
}

export class SquareConnector extends OAuthConnector {
  readonly id = 'square';
  readonly name = 'Square POS';
  readonly type = 'ACCOUNTING_SOFTWARE' as const;
  readonly version = '1.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: true,
    canPushEntries: false,
    canReceiveWebhooks: true,
    canFetchAccounts: false,
    canFetchContacts: false,
    supportsRealTimeSync: false,
  };

  private clientId: string | null = null;
  private clientSecret: string | null = null;

  private readonly authUrl = 'https://connect.squareup.com/oauth2/authorize';
  private readonly tokenUrl = 'https://connect.squareup.com/oauth2/token';
  private readonly apiUrl = 'https://connect.squareup.com/v2';

  static readonly info: ConnectorInfo = {
    type: 'square',
    name: 'Square POS',
    description:
      'Import sales and payment transactions from Square POS for GST reconciliation and revenue tracking.',
    version: '1.0.0',
    category: 'ACCOUNTING_SOFTWARE',
    displayCategory: 'POS_SALES',
    authMethod: 'OAUTH2',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: false,
      canReceiveWebhooks: true,
      canFetchAccounts: false,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/square.svg',
    documentationUrl: 'https://developer.squareup.com/docs',
  };

  static factory(config: ConnectorConfig): SquareConnector {
    const connector = new SquareConnector();
    connector.initialize(config);
    return connector;
  }

  protected validateConfig(config: ConnectorConfig): void {
    if (!config.credentials?.clientId || !config.credentials?.clientSecret) {
      throw this.createError('Square requires clientId and clientSecret', 'INVALID_CONFIG');
    }
  }

  protected async onInitialize(): Promise<void> {
    this.clientId = this.config!.credentials.clientId as string;
    this.clientSecret = this.config!.credentials.clientSecret as string;
  }

  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();
    const scopes = 'PAYMENTS_READ ITEMS_READ MERCHANT_PROFILE_READ';
    const state = `sq_${Date.now()}`;
    const redirectUri = (this.config!.settings?.redirectUri as string) || '';

    const authorizationUrl =
      `${this.authUrl}?client_id=${this.clientId}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&scope=${encodeURIComponent(scopes)}` +
      `&state=${state}&session=false`;

    return { status: 'PENDING_AUTHORIZATION', authorizationUrl, state };
  }

  async handleOAuthCallback(code: string, _state: string): Promise<void> {
    this.ensureInitialized();

    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code,
        grant_type: 'authorization_code',
      }),
    });

    if (!response.ok) {
      throw this.createError('Failed to exchange authorization code', 'AUTHENTICATION_FAILED');
    }

    const tokens = (await response.json()) as SquareTokenResponse;
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.tokenExpiresAt = new Date(tokens.expires_at);
    this.isConnected = true;
  }

  async refreshTokens(): Promise<void> {
    if (!this.refreshToken) {
      throw this.createError('No refresh token available', 'TOKEN_EXPIRED');
    }

    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: this.refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    if (!response.ok) {
      throw this.createError('Failed to refresh tokens', 'AUTHENTICATION_FAILED');
    }

    const tokens = (await response.json()) as SquareTokenResponse;
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.tokenExpiresAt = new Date(tokens.expires_at);
  }

  async fetchTransactions(options?: FetchOptions): Promise<TransactionPage> {
    this.ensureConnected();
    await this.ensureValidToken();

    const params = new URLSearchParams();
    if (options?.fromDate) params.set('begin_time', options.fromDate.toISOString());
    if (options?.toDate) params.set('end_time', options.toDate.toISOString());

    const url = `${this.apiUrl}/payments?${params}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw this.createError('Failed to fetch payments from Square', 'API_ERROR');
    }

    const data = (await response.json()) as SquarePaymentsResponse;
    const payments = data.payments || [];

    const transactions: Transaction[] = payments.map((p) => ({
      id: p.id,
      externalId: p.id,
      date: new Date(p.created_at),
      description: p.note || `Sale ${p.receipt_number || p.id}`,
      amountCents: Math.abs(p.amount_money.amount),
      currency: p.amount_money.currency || 'AUD',
      type: 'credit' as const,
      reference: p.receipt_number,
      status: p.status === 'COMPLETED' ? 'cleared' : 'pending',
      sourceAccount: '',
      metadata: {},
    }));

    return { transactions, nextCursor: data.cursor || null };
  }

  async getAccounts(): Promise<AccountMapping[]> {
    return [];
  }

  override async healthCheck(): Promise<HealthStatus> {
    try {
      if (!this.isConnected || !this.accessToken) {
        return { status: 'unhealthy', lastCheck: new Date(), error: 'Not connected' };
      }
      await this.ensureValidToken();
      return { status: 'healthy', lastCheck: new Date() };
    } catch {
      return { status: 'unhealthy', lastCheck: new Date(), error: 'Health check failed' };
    }
  }
}
