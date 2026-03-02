// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * MYOB Accounting Connector
 *
 * Integrates with MYOB AccountRight and Essentials APIs.
 * Provides transaction sync and journal entry capabilities.
 *
 * MYOB API Documentation: https://developer.myob.com/api/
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

/**
 * MYOB API response types
 */
interface MYOBToken {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  scope: string;
  user: {
    uid: string;
    username: string;
  };
}

interface MYOBCompanyFile {
  Id: string;
  Name: string;
  LibraryPath: string;
  ProductVersion: string;
  ProductLevel: {
    Code: number;
    Name: string;
  };
  Country: string;
}

interface MYOBAccount {
  UID: string;
  Name: string;
  DisplayID: string;
  Classification: string;
  Type: string;
  Number: number;
  IsActive: boolean;
  Level: number;
  OpeningBalance: number;
  CurrentBalance: number;
}

interface MYOBBankingTransaction {
  UID: string;
  Date: string;
  DepositTo?: string;
  PayFrom?: string;
  Amount: number;
  Memo: string;
  ChequePrinted: boolean;
  PaymentMethod: string;
  Lines: Array<{
    RowID: number;
    Type: string;
    Description: string;
    Total: number;
    Account: {
      UID: string;
      Name: string;
      DisplayID: string;
    };
    TaxCode?: {
      UID: string;
      Code: string;
    };
  }>;
}

interface MYOBGeneralJournal {
  UID?: string;
  DisplayID?: string;
  DateOccurred: string;
  Memo: string;
  Lines: Array<{
    RowID?: number;
    Account: {
      UID: string;
    };
    TaxCode?: {
      UID: string;
    };
    Amount: number;
    Memo?: string;
    IsCredit: boolean;
  }>;
}

interface MYOBListResponse<T> {
  Count: number;
  Items: T[];
  NextPageLink?: string;
}

/**
 * MYOB connector configuration
 */
export interface MYOBConfig {
  /** OAuth redirect URI */
  redirectUri?: string;
  /** Company file ID (selected after OAuth) */
  companyFileId?: string;
  /** Company file credentials (username/password for file access) */
  companyFileCredentials?: {
    username: string;
    password: string;
  };
}

/**
 * MYOB Accounting Connector
 *
 * Connects to MYOB AccountRight and Essentials.
 *
 * @example
 * ```typescript
 * const connector = new MYOBConnector();
 * await connector.initialize({
 *   credentials: {
 *     clientId: 'your-client-id',
 *     clientSecret: 'your-client-secret'
 *   },
 *   settings: {
 *     redirectUri: 'https://app.example.com/myob/callback'
 *   }
 * });
 *
 * const result = await connector.connect();
 * // Redirect user to result.authorizationUrl
 * ```
 */
export class MYOBConnector extends OAuthConnector {
  readonly id = 'myob';
  readonly name = 'MYOB AccountRight';
  readonly type = 'ACCOUNTING_SOFTWARE' as const;
  readonly version = '1.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: true,
    canPushEntries: true,
    canReceiveWebhooks: false,
    canFetchAccounts: true,
    canFetchContacts: true,
    supportsRealTimeSync: false,
  };

  private clientId: string | null = null;
  private clientSecret: string | null = null;
  private companyFileId: string | null = null;
  private companyFileUri: string | null = null;
  private companyFiles: MYOBCompanyFile[] = [];
  private cfCredentials: { username: string; password: string } | null = null;

  private readonly authUrl = 'https://secure.myob.com/oauth2/account/authorize';
  private readonly tokenUrl = 'https://secure.myob.com/oauth2/v1/authorize';
  private readonly apiUrl = 'https://api.myob.com/accountright';

  /**
   * Connector info for registry
   */
  static readonly info: ConnectorInfo = {
    type: 'myob',
    name: 'MYOB AccountRight',
    description:
      'Integrate with MYOB AccountRight and Essentials for payroll data, BAS figures, and general ledger synchronisation.',
    version: '1.0.0',
    category: 'ACCOUNTING_SOFTWARE',
    authMethod: 'OAUTH2',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: true,
      canReceiveWebhooks: false,
      canFetchAccounts: true,
      canFetchContacts: true,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/myob.svg',
    documentationUrl: 'https://developer.myob.com/api/',
  };

  /**
   * Factory function for registry
   */
  static factory(_config: ConnectorConfig): MYOBConnector {
    const connector = new MYOBConnector();
    return connector;
  }

  protected override async onInitialize(): Promise<void> {
    await super.onInitialize();

    if (!this.config?.credentials.clientId || !this.config?.credentials.clientSecret) {
      throw this.createError('Client ID and Client Secret are required', 'INVALID_CONFIG');
    }

    this.clientId = this.config.credentials.clientId as string;
    this.clientSecret = this.config.credentials.clientSecret as string;

    // Restore settings
    const settings = this.config.settings as MYOBConfig;
    if (settings?.companyFileId) {
      this.companyFileId = settings.companyFileId;
    }
    if (settings?.companyFileCredentials) {
      this.cfCredentials = settings.companyFileCredentials;
    }
  }

  /**
   * Connect to MYOB via OAuth 2.0
   */
  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();

    const settings = this.config!.settings as MYOBConfig;
    if (!settings?.redirectUri) {
      throw this.createError('redirectUri is required', 'INVALID_CONFIG');
    }

    // Generate state for CSRF protection
    const state = this.generateState();

    // Build authorization URL
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId!,
      redirect_uri: settings.redirectUri,
      scope: 'CompanyFile',
      state,
    });

    const authorizationUrl = `${this.authUrl}?${params}`;

    return {
      status: 'PENDING_AUTHORIZATION',
      authorizationUrl,
      state,
    };
  }

  /**
   * Handle OAuth callback
   */
  async handleOAuthCallback(code: string, _state: string): Promise<void> {
    this.ensureInitialized();

    const settings = this.config!.settings as MYOBConfig;
    if (!settings?.redirectUri) {
      throw this.createError('redirectUri is required', 'INVALID_CONFIG');
    }

    // Exchange code for tokens
    const tokenResponse = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: this.clientId!,
        client_secret: this.clientSecret!,
        grant_type: 'authorization_code',
        code,
        redirect_uri: settings.redirectUri,
        scope: 'CompanyFile',
      }),
    });

    if (!tokenResponse.ok) {
      const error = await tokenResponse.text();
      throw this.createError(`Token exchange failed: ${error}`, 'AUTHENTICATION_FAILED');
    }

    const tokens = (await tokenResponse.json()) as MYOBToken;
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.tokenExpiresAt = new Date(Date.now() + tokens.expires_in * 1000);

    // Fetch company files
    await this.fetchCompanyFiles();

    // Auto-select first company file if only one
    if (this.companyFiles.length === 1 && this.companyFiles[0]) {
      this.companyFileId = this.companyFiles[0].Id;
      this.companyFileUri = `${this.apiUrl}/${this.companyFileId}`;
    }

    this.isConnected = true;
  }

  /**
   * Refresh access token
   */
  async refreshTokens(): Promise<void> {
    if (!this.refreshToken) {
      throw this.createError('No refresh token available', 'TOKEN_EXPIRED');
    }

    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: this.clientId!,
        client_secret: this.clientSecret!,
        grant_type: 'refresh_token',
        refresh_token: this.refreshToken,
      }),
    });

    if (!response.ok) {
      throw this.createError('Token refresh failed', 'TOKEN_EXPIRED');
    }

    const tokens = (await response.json()) as MYOBToken;
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.tokenExpiresAt = new Date(Date.now() + tokens.expires_in * 1000);
  }

  /**
   * Fetch banking transactions
   */
  async fetchTransactions(options: FetchOptions): Promise<TransactionPage> {
    this.ensureConnected();
    await this.ensureValidToken();
    this.ensureCompanyFile();

    const transactions: Transaction[] = [];

    try {
      // Build filter
      const fromDate = options.fromDate.toISOString().split('T')[0];
      const toDate = options.toDate.toISOString().split('T')[0];

      const filter = `Date ge datetime'${fromDate}' and Date le datetime'${toDate}'`;

      const params = new URLSearchParams({
        $filter: filter,
        $top: (options.limit || 100).toString(),
      });

      // Fetch receive money transactions
      const receiveResponse = await this.apiRequest<MYOBListResponse<MYOBBankingTransaction>>(
        `${this.companyFileUri}/Banking/ReceiveMoneyTxn?${params}`,
      );

      for (const txn of receiveResponse.Items) {
        transactions.push(this.mapTransaction(txn, 'RECEIVE'));
      }

      // Fetch spend money transactions
      const spendResponse = await this.apiRequest<MYOBListResponse<MYOBBankingTransaction>>(
        `${this.companyFileUri}/Banking/SpendMoneyTxn?${params}`,
      );

      for (const txn of spendResponse.Items) {
        transactions.push(this.mapTransaction(txn, 'SPEND'));
      }

      return {
        transactions,
        nextCursor: null, // TODO: Implement pagination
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
   * Push journal entry to MYOB
   */
  override async pushEntry(entry: LedgerEntryPush): Promise<PushResult> {
    this.ensureConnected();
    await this.ensureValidToken();
    this.ensureCompanyFile();

    try {
      // Find account by code
      const accounts = await this.getAccountsInternal();
      const account = accounts.find((a) => a.DisplayID === entry.accountCode);

      if (!account) {
        return {
          success: false,
          error: `Account ${entry.accountCode} not found`,
        };
      }

      // Create general journal
      const dateStr = entry.date.toISOString().split('T')[0];
      const journal: MYOBGeneralJournal = {
        DateOccurred: dateStr ?? '',
        Memo: entry.description,
        Lines: [
          {
            Account: { UID: account.UID },
            Amount: Math.abs(entry.amountCents) / 100,
            IsCredit: entry.amountCents > 0,
            Memo: entry.reference || entry.description,
          },
          // Note: In real implementation, would need balancing entry
        ],
      };

      const response = await this.apiRequest<MYOBGeneralJournal>(
        `${this.companyFileUri}/GeneralLedger/GeneralJournal`,
        {
          method: 'POST',
          body: JSON.stringify(journal),
        },
      );

      return {
        success: true,
        externalId: response.UID,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to push entry',
      };
    }
  }

  /**
   * Get chart of accounts from MYOB
   */
  override async getAccounts(): Promise<AccountMapping[]> {
    this.ensureConnected();
    await this.ensureValidToken();
    this.ensureCompanyFile();

    try {
      const accounts = await this.getAccountsInternal();

      return accounts
        .filter((a) => a.IsActive)
        .map((account) => ({
          internalAccountId: '',
          externalAccountId: account.UID,
          externalAccountName: `${account.DisplayID} - ${account.Name}`,
          isActive: account.IsActive,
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
      if (!this.hasTokens()) {
        return {
          status: 'unhealthy',
          lastCheck: new Date(),
          error: 'Not authenticated',
        };
      }

      await this.ensureValidToken();

      // Try to fetch company files
      await this.fetchCompanyFiles();

      return {
        status: 'healthy',
        lastCheck: new Date(),
        details: {
          companyFileId: this.companyFileId,
          companyFilesCount: this.companyFiles.length,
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
   * Get available company files
   */
  getCompanyFiles(): MYOBCompanyFile[] {
    return [...this.companyFiles];
  }

  /**
   * Set active company file
   */
  setCompanyFile(
    companyFileId: string,
    credentials?: { username: string; password: string },
  ): void {
    const file = this.companyFiles.find((f) => f.Id === companyFileId);
    if (!file) {
      throw this.createError(`Company file ${companyFileId} not found`, 'INVALID_CONFIG');
    }
    this.companyFileId = companyFileId;
    this.companyFileUri = `${this.apiUrl}/${companyFileId}`;

    if (credentials) {
      this.cfCredentials = credentials;
    }
  }

  // Private methods

  private generateState(): string {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  private async fetchCompanyFiles(): Promise<void> {
    const response = await fetch(this.apiUrl, {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'x-myobapi-key': this.clientId!,
        'x-myobapi-version': 'v2',
        'Accept-Encoding': 'gzip,deflate',
      },
    });

    if (!response.ok) {
      throw this.createError('Failed to fetch company files', 'API_ERROR');
    }

    this.companyFiles = (await response.json()) as MYOBCompanyFile[];
  }

  private ensureCompanyFile(): void {
    if (!this.companyFileId || !this.companyFileUri) {
      throw this.createError(
        'No company file selected. Call setCompanyFile() with a valid company file ID.',
        'INVALID_CONFIG',
      );
    }
  }

  private getCompanyFileAuth(): string {
    if (!this.cfCredentials) {
      // Default empty credentials for online company files
      return Buffer.from(':').toString('base64');
    }
    return Buffer.from(`${this.cfCredentials.username}:${this.cfCredentials.password}`).toString(
      'base64',
    );
  }

  private async apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'x-myobapi-key': this.clientId!,
        'x-myobapi-version': 'v2',
        'x-myobapi-cftoken': this.getCompanyFileAuth(),
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Accept-Encoding': 'gzip,deflate',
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
      const error = await response.text();
      throw this.createError(`API request failed: ${error}`, 'API_ERROR');
    }

    return response.json() as Promise<T>;
  }

  private async getAccountsInternal(): Promise<MYOBAccount[]> {
    const response = await this.apiRequest<MYOBListResponse<MYOBAccount>>(
      `${this.companyFileUri}/GeneralLedger/Account`,
    );
    return response.Items;
  }

  private mapTransaction(myobTxn: MYOBBankingTransaction, type: 'RECEIVE' | 'SPEND'): Transaction {
    const amountCents = Math.round(myobTxn.Amount * 100);
    const signedAmount = type === 'RECEIVE' ? amountCents : -amountCents;

    return {
      externalId: myobTxn.UID,
      date: new Date(myobTxn.Date),
      amountCents: signedAmount,
      description: myobTxn.Memo || myobTxn.Lines[0]?.Description || 'Transaction',
      category: type,
      externalAccountId: myobTxn.DepositTo || myobTxn.PayFrom,
      metadata: {
        type,
        paymentMethod: myobTxn.PaymentMethod,
        chequePrinted: myobTxn.ChequePrinted,
        lines: myobTxn.Lines.map((line) => ({
          description: line.Description,
          amount: line.Total,
          accountId: line.Account.UID,
          accountName: line.Account.Name,
        })),
      },
    };
  }
}
