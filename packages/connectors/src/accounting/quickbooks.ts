// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * QuickBooks Online Connector
 *
 * Integrates with Intuit QuickBooks Online API for Australian businesses.
 * Provides transaction sync and journal entry capabilities.
 *
 * QuickBooks API: https://developer.intuit.com/app/developer/qbo/docs/get-started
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
  LedgerEntryPush,
  PushResult,
  HealthStatus,
} from '../types.js';

interface QBOTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
}

interface QBOPurchase {
  Id: string;
  TxnDate: string;
  TotalAmt: number;
  DocNumber?: string;
  PrivateNote?: string;
  PaymentType?: string;
  Line?: Array<{
    Amount: number;
    AccountBasedExpenseLineDetail?: {
      AccountRef: { value: string; name?: string };
    };
  }>;
}

interface QBOQueryResponse {
  QueryResponse?: {
    Purchase?: QBOPurchase[];
    Account?: Array<{
      Id: string;
      Name: string;
      AcctNum?: string;
    }>;
    JournalEntry?: { Id: string };
    maxResults?: number;
    startPosition?: number;
    totalCount?: number;
  };
  JournalEntry?: { Id: string };
}

export class QuickBooksConnector extends OAuthConnector {
  readonly id = 'quickbooks';
  readonly name = 'QuickBooks Online';
  readonly type = 'ACCOUNTING_SOFTWARE' as const;
  readonly version = '1.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: true,
    canPushEntries: true,
    canReceiveWebhooks: true,
    canFetchAccounts: true,
    canFetchContacts: true,
    supportsRealTimeSync: false,
  };

  private clientId: string | null = null;
  private clientSecret: string | null = null;
  private realmId: string | null = null;

  private readonly authUrl = 'https://appcenter.intuit.com/connect/oauth2';
  private readonly tokenUrl = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';
  private readonly apiUrl = 'https://quickbooks.api.intuit.com/v3';

  static readonly info: ConnectorInfo = {
    type: 'quickbooks',
    name: 'QuickBooks Online',
    description:
      'Connect to Intuit QuickBooks Online for transaction feeds, GST tracking, journal entries, and payroll data import for Australian entities.',
    version: '1.0.0',
    category: 'ACCOUNTING_SOFTWARE',
    authMethod: 'OAUTH2',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: true,
      canReceiveWebhooks: true,
      canFetchAccounts: true,
      canFetchContacts: true,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/quickbooks.svg',
    documentationUrl: 'https://developer.intuit.com/app/developer/qbo/docs/get-started',
  };

  static factory(config: ConnectorConfig): QuickBooksConnector {
    const connector = new QuickBooksConnector();
    connector.initialize(config);
    return connector;
  }

  protected validateConfig(config: ConnectorConfig): void {
    if (!config.credentials?.clientId || !config.credentials?.clientSecret) {
      throw this.createError('QuickBooks requires clientId and clientSecret', 'INVALID_CONFIG');
    }
  }

  protected async onInitialize(): Promise<void> {
    this.clientId = this.config!.credentials.clientId as string;
    this.clientSecret = this.config!.credentials.clientSecret as string;
    this.realmId = (this.config!.credentials.realmId as string) || null;
  }

  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();
    const scopes = 'com.intuit.quickbooks.accounting openid profile email';
    const state = `qbo_${Date.now()}`;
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
        Authorization: `Basic ${Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')}`,
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!response.ok) {
      throw this.createError('Failed to exchange authorization code', 'AUTHENTICATION_FAILED');
    }

    const tokens = (await response.json()) as QBOTokenResponse;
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
        Authorization: `Basic ${Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')}`,
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: this.refreshToken,
      }),
    });

    if (!response.ok) {
      throw this.createError('Failed to refresh tokens', 'AUTHENTICATION_FAILED');
    }

    const tokens = (await response.json()) as QBOTokenResponse;
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.tokenExpiresAt = new Date(Date.now() + tokens.expires_in * 1000);
  }

  async fetchTransactions(options?: FetchOptions): Promise<TransactionPage> {
    this.ensureConnected();
    await this.ensureValidToken();

    const fromDate = options?.fromDate?.toISOString().split('T')[0] || '';
    const toDate = options?.toDate?.toISOString().split('T')[0] || '';
    const limit = options?.limit ?? 100;
    const startPosition = options?.cursor ? parseInt(options.cursor, 10) : 1;

    const query =
      `SELECT * FROM Purchase WHERE TxnDate >= '${fromDate}' AND TxnDate <= '${toDate}'` +
      ` STARTPOSITION ${startPosition} MAXRESULTS ${limit}`;

    const url = `${this.apiUrl}/company/${this.realmId}/query?query=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw this.createError('Failed to fetch transactions from QuickBooks', 'API_ERROR');
    }

    const data = (await response.json()) as QBOQueryResponse;
    const purchases = data.QueryResponse?.Purchase || [];

    const transactions: Transaction[] = purchases.map((p) => {
      // Preserve sign — purchases are debits (negative), refunds may be positive
      const amountCents = -Math.round(p.TotalAmt * 100);

      // Extract account from first line item (if available)
      const firstLine = p.Line?.[0];
      const accountRef = firstLine?.AccountBasedExpenseLineDetail?.AccountRef;

      return {
        externalId: p.Id,
        date: new Date(p.TxnDate),
        description: p.PrivateNote || `Purchase ${p.Id}`,
        amountCents,
        category: accountRef?.name,
        externalAccountId: accountRef?.value,
        metadata: {
          docNumber: p.DocNumber,
          paymentType: p.PaymentType,
          lineCount: p.Line?.length ?? 0,
        },
      };
    });

    // Pagination: if we got a full page, there may be more
    const nextCursor = purchases.length >= limit ? String(startPosition + purchases.length) : null;

    return {
      transactions,
      nextCursor,
    };
  }

  override async pushEntry(entry: LedgerEntryPush): Promise<PushResult> {
    this.ensureConnected();
    await this.ensureValidToken();

    const isDebit = entry.amountCents >= 0;
    const amount = Math.abs(entry.amountCents) / 100;

    // Contra account: use configured contra or default clearing account
    const contraAccountCode =
      (this.config?.settings?.contraAccountCode as string) || entry.accountCode;

    // Build balanced journal entry (debit + credit must match)
    const journalEntry = {
      Line: [
        {
          JournalEntryLineDetail: {
            PostingType: isDebit ? 'Debit' : 'Credit',
            AccountRef: { value: entry.accountCode },
          },
          Amount: amount,
          Description: entry.description,
          DetailType: 'JournalEntryLineDetail',
        },
        {
          JournalEntryLineDetail: {
            PostingType: isDebit ? 'Credit' : 'Debit',
            AccountRef: { value: contraAccountCode },
          },
          Amount: amount,
          Description: `Contra: ${entry.description}`,
          DetailType: 'JournalEntryLineDetail',
        },
      ],
      TxnDate: entry.date.toISOString().split('T')[0],
    };

    const url = `${this.apiUrl}/company/${this.realmId}/journalentry`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(journalEntry),
    });

    if (!response.ok) {
      return { success: false, error: 'Failed to create journal entry in QuickBooks' };
    }

    const result = (await response.json()) as QBOQueryResponse;
    return {
      success: true,
      externalId: result.JournalEntry?.Id,
    };
  }

  async getAccounts(): Promise<AccountMapping[]> {
    this.ensureConnected();
    await this.ensureValidToken();

    const query = 'SELECT * FROM Account WHERE Active = true';
    const url = `${this.apiUrl}/company/${this.realmId}/query?query=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) return [];

    const data = (await response.json()) as QBOQueryResponse;
    const accounts = data.QueryResponse?.Account || [];

    return accounts.map((a) => ({
      internalAccountId: '',
      externalAccountId: a.Id,
      externalAccountName: `${a.AcctNum || a.Id} - ${a.Name}`,
      isActive: true,
    }));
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
