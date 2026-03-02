// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Employment Hero Connector
 *
 * Integrates with Employment Hero HR & Payroll platform.
 * Provides payroll data for PAYGW and super reconciliation.
 *
 * Employment Hero API: https://developer.employmenthero.com/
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

interface EHTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

interface EHPayRun {
  id: number;
  pay_period_ending: string;
  total_gross_earnings: number;
  status: string;
}

interface EHListResponse {
  data: EHPayRun[];
}

export class EmploymentHeroConnector extends OAuthConnector {
  readonly id = 'employment-hero';
  readonly name = 'Employment Hero';
  readonly type = 'PAYROLL_SYSTEM' as const;
  readonly version = '1.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: true,
    canPushEntries: false,
    canReceiveWebhooks: true,
    canFetchAccounts: false,
    canFetchContacts: true,
    supportsRealTimeSync: false,
  };

  private clientId: string | null = null;
  private clientSecret: string | null = null;
  private organisationId: string | null = null;

  private readonly authUrl = 'https://oauth.employmenthero.com/oauth2/authorize';
  private readonly tokenUrl = 'https://oauth.employmenthero.com/oauth2/token';
  private readonly apiUrl = 'https://api.employmenthero.com/api/v1';

  static readonly info: ConnectorInfo = {
    type: 'employment-hero',
    name: 'Employment Hero',
    description:
      'Import payroll and HR data from Employment Hero for PAYGW, super guarantee, and leave liability compliance tracking.',
    version: '1.0.0',
    category: 'PAYROLL_SYSTEM',
    authMethod: 'OAUTH2',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: false,
      canReceiveWebhooks: true,
      canFetchAccounts: false,
      canFetchContacts: true,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/employment-hero.svg',
    documentationUrl: 'https://developer.employmenthero.com/',
  };

  static factory(config: ConnectorConfig): EmploymentHeroConnector {
    const connector = new EmploymentHeroConnector();
    connector.initialize(config);
    return connector;
  }

  protected validateConfig(config: ConnectorConfig): void {
    if (!config.credentials?.clientId || !config.credentials?.clientSecret) {
      throw this.createError(
        'Employment Hero requires clientId and clientSecret',
        'INVALID_CONFIG',
      );
    }
  }

  protected async onInitialize(): Promise<void> {
    this.clientId = this.config!.credentials.clientId as string;
    this.clientSecret = this.config!.credentials.clientSecret as string;
    this.organisationId = (this.config!.credentials.organisationId as string) || null;
  }

  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();
    const scopes = 'read:payroll read:employees';
    const state = `eh_${Date.now()}`;
    const redirectUri = (this.config!.settings?.redirectUri as string) || '';

    const authorizationUrl =
      `${this.authUrl}?client_id=${this.clientId}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=code&scope=${encodeURIComponent(scopes)}` +
      `&state=${state}`;

    return {
      status: 'PENDING_AUTHORIZATION',
      authorizationUrl,
      state,
    };
  }

  async handleOAuthCallback(code: string, _state: string): Promise<void> {
    this.ensureInitialized();
    const redirectUri = (this.config!.settings?.redirectUri as string) || '';

    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        client_id: this.clientId!,
        client_secret: this.clientSecret!,
      }),
    });

    if (!response.ok) {
      throw this.createError('Failed to exchange authorization code', 'AUTHENTICATION_FAILED');
    }

    const tokens = (await response.json()) as EHTokenResponse;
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
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: this.refreshToken,
        client_id: this.clientId!,
        client_secret: this.clientSecret!,
      }),
    });

    if (!response.ok) {
      throw this.createError('Failed to refresh tokens', 'AUTHENTICATION_FAILED');
    }

    const tokens = (await response.json()) as EHTokenResponse;
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.tokenExpiresAt = new Date(Date.now() + tokens.expires_in * 1000);
  }

  async fetchTransactions(options?: FetchOptions): Promise<TransactionPage> {
    this.ensureConnected();
    await this.ensureValidToken();

    const params = new URLSearchParams();
    if (options?.fromDate) params.set('from_date', options.fromDate.toISOString().split('T')[0]!);
    if (options?.toDate) params.set('to_date', options.toDate.toISOString().split('T')[0]!);

    const url = `${this.apiUrl}/organisations/${this.organisationId}/pay_runs?${params}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw this.createError('Failed to fetch pay runs from Employment Hero', 'API_ERROR');
    }

    const data = (await response.json()) as EHListResponse;
    const payRuns = data.data || [];

    const transactions: Transaction[] = payRuns.map((pr) => ({
      id: String(pr.id),
      externalId: String(pr.id),
      date: new Date(pr.pay_period_ending),
      description: `Pay Run - ${pr.pay_period_ending}`,
      amountCents: Math.round((pr.total_gross_earnings || 0) * 100),
      currency: 'AUD',
      type: 'debit' as const,
      reference: `PR-${pr.id}`,
      status: pr.status === 'finalised' ? 'cleared' : 'pending',
      sourceAccount: '',
      metadata: {},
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
