// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Lightspeed POS Connector
 *
 * Integrates with Lightspeed Retail/Restaurant POS.
 * Imports sales data for GST reconciliation.
 *
 * Lightspeed API: https://developers.lightspeedhq.com/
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

interface LSTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

interface LSSale {
  saleID: string;
  completed: string;
  total: string;
  taxTotal: string;
  referenceNumber?: string;
}

interface LSSalesResponse {
  Sale?: LSSale[];
}

export class LightspeedConnector extends OAuthConnector {
  readonly id = 'lightspeed';
  readonly name = 'Lightspeed POS';
  readonly type = 'ACCOUNTING_SOFTWARE' as const;
  readonly version = '1.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: true,
    canPushEntries: false,
    canReceiveWebhooks: false,
    canFetchAccounts: false,
    canFetchContacts: false,
    supportsRealTimeSync: false,
  };

  private clientId: string | null = null;
  private clientSecret: string | null = null;
  private accountId: string | null = null;

  private readonly authUrl = 'https://cloud.lightspeedapp.com/oauth/authorize.php';
  private readonly tokenUrl = 'https://cloud.lightspeedapp.com/oauth/access_token.php';
  private readonly apiUrl = 'https://api.lightspeedapp.com/API/V3/Account';

  static readonly info: ConnectorInfo = {
    type: 'lightspeed',
    name: 'Lightspeed POS',
    description:
      'Import retail sales data from Lightspeed POS for GST reconciliation, revenue categorisation, and compliance reporting.',
    version: '1.0.0',
    category: 'ACCOUNTING_SOFTWARE',
    displayCategory: 'POS_SALES',
    authMethod: 'OAUTH2',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: false,
      canReceiveWebhooks: false,
      canFetchAccounts: false,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/lightspeed.svg',
    documentationUrl: 'https://developers.lightspeedhq.com/',
  };

  static factory(config: ConnectorConfig): LightspeedConnector {
    const connector = new LightspeedConnector();
    connector.initialize(config);
    return connector;
  }

  protected validateConfig(config: ConnectorConfig): void {
    if (!config.credentials?.clientId || !config.credentials?.clientSecret) {
      throw this.createError('Lightspeed requires clientId and clientSecret', 'INVALID_CONFIG');
    }
  }

  protected async onInitialize(): Promise<void> {
    this.clientId = this.config!.credentials.clientId as string;
    this.clientSecret = this.config!.credentials.clientSecret as string;
    this.accountId = (this.config!.credentials.accountId as string) || null;
  }

  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();
    const scopes = 'employee:sales';
    const state = `ls_${Date.now()}`;
    const redirectUri = (this.config!.settings?.redirectUri as string) || '';

    const authorizationUrl =
      `${this.authUrl}?response_type=code&client_id=${this.clientId}` +
      `&scope=${encodeURIComponent(scopes)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&state=${state}`;

    return { status: 'PENDING_AUTHORIZATION', authorizationUrl, state };
  }

  async handleOAuthCallback(code: string, _state: string): Promise<void> {
    this.ensureInitialized();

    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId!,
        client_secret: this.clientSecret!,
        code,
        grant_type: 'authorization_code',
      }),
    });

    if (!response.ok) {
      throw this.createError('Failed to exchange authorization code', 'AUTHENTICATION_FAILED');
    }

    const tokens = (await response.json()) as LSTokenResponse;
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.tokenExpiresAt = new Date(Date.now() + tokens.expires_in * 1000);
    this.isConnected = true;
  }

  async refreshTokens(): Promise<void> {
    if (!this.refreshToken) {
      throw this.createError('No refresh token available', 'TOKEN_EXPIRED');
    }

    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId!,
        client_secret: this.clientSecret!,
        refresh_token: this.refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    if (!response.ok) {
      throw this.createError('Failed to refresh tokens', 'AUTHENTICATION_FAILED');
    }

    const tokens = (await response.json()) as LSTokenResponse;
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.tokenExpiresAt = new Date(Date.now() + tokens.expires_in * 1000);
  }

  async fetchTransactions(options?: FetchOptions): Promise<TransactionPage> {
    this.ensureConnected();
    await this.ensureValidToken();

    let url = `${this.apiUrl}/${this.accountId}/Sale.json?completed=true`;
    if (options?.fromDate) {
      url += `&timeStamp=%3E%3D,${options.fromDate.toISOString()}`;
    }

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw this.createError('Failed to fetch sales from Lightspeed', 'API_ERROR');
    }

    const data = (await response.json()) as LSSalesResponse;
    const sales = data.Sale || [];

    const transactions: Transaction[] = sales.map((s) => ({
      id: s.saleID,
      externalId: s.saleID,
      date: new Date(s.completed),
      description: `Sale #${s.referenceNumber || s.saleID}`,
      amountCents: Math.round(parseFloat(s.total) * 100),
      currency: 'AUD',
      type: 'credit' as const,
      reference: s.referenceNumber,
      status: 'cleared',
      sourceAccount: '',
      metadata: { taxTotal: s.taxTotal },
    }));

    return { transactions, nextCursor: null };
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
