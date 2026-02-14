/**
 * Xero Accounting Connector
 *
 * Integrates with Xero's accounting API.
 * Provides bidirectional sync of transactions and journal entries.
 *
 * Xero API Documentation: https://developer.xero.com/documentation/
 *
 * Authentication: OAuth 2.0 with PKCE
 * Scopes: accounting.transactions.read, accounting.transactions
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
 * Xero API response types
 */
interface XeroToken {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  scope: string;
}

interface XeroTenant {
  id: string;
  tenantId: string;
  tenantType: string;
  tenantName: string;
  createdDateUtc: string;
  updatedDateUtc: string;
}

interface XeroBankTransaction {
  BankTransactionID: string;
  Type: string;
  Reference?: string;
  IsReconciled: boolean;
  Date: string;
  Status: string;
  LineAmountTypes: string;
  SubTotal: number;
  TotalTax: number;
  Total: number;
  Contact?: {
    ContactID: string;
    Name: string;
  };
  LineItems: Array<{
    Description: string;
    UnitAmount: number;
    TaxAmount: number;
    LineAmount: number;
    AccountCode: string;
  }>;
  BankAccount: {
    AccountID: string;
    Code: string;
    Name: string;
  };
}

interface XeroAccount {
  AccountID: string;
  Code: string;
  Name: string;
  Type: string;
  Status: string;
  Class: string;
  EnablePaymentsToAccount?: boolean;
  ShowInExpenseClaims?: boolean;
}

interface XeroManualJournal {
  ManualJournalID?: string;
  Narration: string;
  Date: string;
  Status: string;
  JournalLines: Array<{
    LineAmount: number;
    AccountCode: string;
    Description?: string;
    TaxType?: string;
  }>;
}

interface XeroResponse<T> {
  Id: string;
  Status: string;
  ProviderName: string;
  DateTimeUTC: string;
  [key: string]: T[] | string | undefined;
}

/**
 * Xero connector configuration
 */
export interface XeroConfig {
  /** OAuth redirect URI */
  redirectUri?: string;
  /** Xero tenant ID (selected after OAuth) */
  tenantId?: string;
}

/**
 * Xero Accounting Connector
 *
 * Full integration with Xero accounting software.
 *
 * @example
 * ```typescript
 * const connector = new XeroConnector();
 * await connector.initialize({
 *   credentials: {
 *     clientId: 'your-client-id',
 *     clientSecret: 'your-client-secret'
 *   },
 *   settings: {
 *     redirectUri: 'https://app.example.com/xero/callback'
 *   }
 * });
 *
 * const result = await connector.connect();
 * // Redirect user to result.authorizationUrl
 * ```
 */
export class XeroConnector extends OAuthConnector {
  readonly id = 'xero';
  readonly name = 'Xero Accounting';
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
  private tenantId: string | null = null;
  private tenants: XeroTenant[] = [];

  private readonly authUrl = 'https://login.xero.com/identity/connect/authorize';
  private readonly tokenUrl = 'https://identity.xero.com/connect/token';
  private readonly apiUrl = 'https://api.xero.com/api.xro/2.0';
  private readonly connectionsUrl = 'https://api.xero.com/connections';

  /**
   * Connector info for registry
   */
  static readonly info: ConnectorInfo = {
    type: 'xero',
    name: 'Xero Accounting',
    description: 'Connect to Xero for transaction sync and journal entries',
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
    logoUrl: '/images/connectors/xero.svg',
    documentationUrl: 'https://developer.xero.com/documentation/',
  };

  /**
   * Factory function for registry
   */
  static factory(_config: ConnectorConfig): XeroConnector {
    const connector = new XeroConnector();
    return connector;
  }

  protected override async onInitialize(): Promise<void> {
    await super.onInitialize();

    if (!this.config?.credentials.clientId || !this.config?.credentials.clientSecret) {
      throw this.createError('Client ID and Client Secret are required', 'INVALID_CONFIG');
    }

    this.clientId = this.config.credentials.clientId as string;
    this.clientSecret = this.config.credentials.clientSecret as string;

    // Restore tenant ID if available
    const settings = this.config.settings as XeroConfig;
    if (settings?.tenantId) {
      this.tenantId = settings.tenantId;
    }
  }

  /**
   * Connect to Xero via OAuth 2.0
   */
  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();

    const settings = this.config!.settings as XeroConfig;
    if (!settings?.redirectUri) {
      throw this.createError('redirectUri is required', 'INVALID_CONFIG');
    }

    // Generate state for CSRF protection
    const state = this.generateState();

    // Build authorization URL
    const scopes = [
      'openid',
      'profile',
      'email',
      'accounting.transactions.read',
      'accounting.transactions',
      'accounting.settings.read',
      'accounting.contacts.read',
      'offline_access',
    ];

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId!,
      redirect_uri: settings.redirectUri,
      scope: scopes.join(' '),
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

    const settings = this.config!.settings as XeroConfig;
    if (!settings?.redirectUri) {
      throw this.createError('redirectUri is required', 'INVALID_CONFIG');
    }

    // Exchange code for tokens
    const tokenResponse = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: settings.redirectUri,
      }),
    });

    if (!tokenResponse.ok) {
      const error = await tokenResponse.text();
      throw this.createError(`Token exchange failed: ${error}`, 'AUTHENTICATION_FAILED');
    }

    const tokens = (await tokenResponse.json()) as XeroToken;
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.tokenExpiresAt = new Date(Date.now() + tokens.expires_in * 1000);

    // Get tenants (organizations)
    await this.fetchTenants();

    // Auto-select first tenant if only one
    if (this.tenants.length === 1 && this.tenants[0]) {
      this.tenantId = this.tenants[0].tenantId;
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
        Authorization: `Basic ${Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: this.refreshToken,
      }),
    });

    if (!response.ok) {
      throw this.createError('Token refresh failed', 'TOKEN_EXPIRED');
    }

    const tokens = (await response.json()) as XeroToken;
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.tokenExpiresAt = new Date(Date.now() + tokens.expires_in * 1000);
  }

  /**
   * Fetch bank transactions
   *
   * Xero returns max 100 BankTransactions per page. This method paginates
   * through all available pages, appending results until fewer than 100
   * results are returned (indicating the last page). A safety cap of 50
   * pages (5,000 transactions) prevents infinite loops.
   */
  async fetchTransactions(options: FetchOptions): Promise<TransactionPage> {
    this.ensureConnected();
    await this.ensureValidToken();
    this.ensureTenant();

    const transactions: Transaction[] = [];
    const XERO_PAGE_SIZE = 100;
    const MAX_PAGES = 50;

    try {
      // Build date filter query
      const fromDate = options.fromDate.toISOString().split('T')[0];
      const toDate = options.toDate.toISOString().split('T')[0];
      const whereClause = `Date >= DateTime(${fromDate}) && Date <= DateTime(${toDate})`;

      let page = 1;
      let hasMore = true;

      while (hasMore && page <= MAX_PAGES) {
        const params = new URLSearchParams({
          where: whereClause,
          page: String(page),
        });

        const response = await this.apiRequest<XeroResponse<XeroBankTransaction>>(
          `${this.apiUrl}/BankTransactions?${params}`,
        );

        const bankTransactions = response.BankTransactions as XeroBankTransaction[] | undefined;

        if (bankTransactions && bankTransactions.length > 0) {
          for (const txn of bankTransactions) {
            transactions.push(this.mapTransaction(txn));
          }

          // If fewer than XERO_PAGE_SIZE results, this is the last page
          if (bankTransactions.length < XERO_PAGE_SIZE) {
            hasMore = false;
          } else {
            page++;
          }
        } else {
          // No results on this page — done
          hasMore = false;
        }

        // Respect caller's limit if provided
        if (options.limit && transactions.length >= options.limit) {
          return {
            transactions: transactions.slice(0, options.limit),
            nextCursor: page <= MAX_PAGES ? String(page) : null,
          };
        }
      }

      if (page > MAX_PAGES) {
        this.log(
          'warn',
          `Pagination safety cap reached (${MAX_PAGES} pages, ${transactions.length} transactions)`,
        );
      }

      return {
        transactions,
        nextCursor: null,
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
   * Push journal entry to Xero
   *
   * Xero ManualJournals require that JournalLines have equal debits and
   * credits (i.e. total positive LineAmounts must equal total negative
   * LineAmounts). This method creates a balanced journal with:
   *
   *   1. A primary line on the specified accountCode
   *   2. A balancing contra line on the contra account
   *
   * The contra account code can be provided in entry.metadata.contraAccountCode.
   * If not provided, it defaults to '999' (a common Xero suspense / clearing
   * account code). Callers should set metadata.contraAccountCode to the
   * appropriate account for their chart of accounts.
   */
  override async pushEntry(entry: LedgerEntryPush): Promise<PushResult> {
    this.ensureConnected();
    await this.ensureValidToken();
    this.ensureTenant();

    try {
      const dateStr = entry.date.toISOString().split('T')[0];
      const amount = entry.amountCents / 100;
      const contraAccountCode = (entry.metadata?.contraAccountCode as string) || '999';

      // Build balanced journal lines:
      //   - Primary line: positive amount = debit, negative = credit
      //   - Contra line:  opposite sign to balance the journal
      const journal: XeroManualJournal = {
        Narration: entry.description,
        Date: dateStr ?? '',
        Status: 'POSTED',
        JournalLines: [
          {
            LineAmount: amount,
            AccountCode: entry.accountCode,
            Description: entry.reference || entry.description,
          },
          {
            LineAmount: -amount,
            AccountCode: contraAccountCode,
            Description: `Contra: ${entry.reference || entry.description}`,
          },
        ],
      };

      const journalResponse = await this.apiRequest<XeroResponse<XeroManualJournal>>(
        `${this.apiUrl}/ManualJournals`,
        {
          method: 'POST',
          body: JSON.stringify({ ManualJournals: [journal] }),
        },
      );

      const journals = journalResponse.ManualJournals as XeroManualJournal[] | undefined;

      if (journals && journals.length > 0 && journals[0]) {
        return {
          success: true,
          externalId: journals[0].ManualJournalID,
        };
      }

      return {
        success: false,
        error: 'No journal created',
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to push entry',
      };
    }
  }

  /**
   * Get chart of accounts from Xero
   */
  override async getAccounts(): Promise<AccountMapping[]> {
    this.ensureConnected();
    await this.ensureValidToken();
    this.ensureTenant();

    try {
      const response = await this.apiRequest<XeroResponse<XeroAccount>>(`${this.apiUrl}/Accounts`);

      const accounts = response.Accounts as XeroAccount[] | undefined;

      if (!accounts) {
        return [];
      }

      return accounts
        .filter((a) => a.Status === 'ACTIVE')
        .map((account) => ({
          internalAccountId: '',
          externalAccountId: account.AccountID,
          externalAccountName: `${account.Code} - ${account.Name}`,
          isActive: account.Status === 'ACTIVE',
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

      // Try to fetch organization info (validates connection)
      await this.apiRequest<XeroResponse<unknown>>(`${this.apiUrl}/Organisation`);

      return {
        status: 'healthy',
        lastCheck: new Date(),
        details: {
          tenantId: this.tenantId,
          tenantsCount: this.tenants.length,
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
   * Get available Xero tenants (organizations)
   */
  getTenants(): XeroTenant[] {
    return [...this.tenants];
  }

  /**
   * Set active tenant
   */
  setTenant(tenantId: string): void {
    const tenant = this.tenants.find((t) => t.tenantId === tenantId);
    if (!tenant) {
      throw this.createError(`Tenant ${tenantId} not found`, 'INVALID_CONFIG');
    }
    this.tenantId = tenantId;
  }

  // Private methods

  private generateState(): string {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  private async fetchTenants(): Promise<void> {
    const response = await fetch(this.connectionsUrl, {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw this.createError('Failed to fetch tenants', 'API_ERROR');
    }

    this.tenants = (await response.json()) as XeroTenant[];
  }

  private ensureTenant(): void {
    if (!this.tenantId) {
      throw this.createError(
        'No tenant selected. Call setTenant() with a valid tenant ID.',
        'INVALID_CONFIG',
      );
    }
  }

  private async apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Xero-Tenant-Id': this.tenantId!,
        'Content-Type': 'application/json',
        Accept: 'application/json',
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

  private mapTransaction(xeroTxn: XeroBankTransaction): Transaction {
    const amountCents = Math.round(xeroTxn.Total * 100);

    // Determine sign based on transaction type
    const isIncome = xeroTxn.Type === 'RECEIVE' || xeroTxn.Type === 'RECEIVE-OVERPAYMENT';
    const signedAmount = isIncome ? amountCents : -amountCents;

    return {
      externalId: xeroTxn.BankTransactionID,
      date: new Date(xeroTxn.Date),
      amountCents: signedAmount,
      description: xeroTxn.Reference || xeroTxn.LineItems[0]?.Description || 'Bank Transaction',
      category: xeroTxn.Type,
      externalAccountId: xeroTxn.BankAccount.AccountID,
      metadata: {
        type: xeroTxn.Type,
        status: xeroTxn.Status,
        isReconciled: xeroTxn.IsReconciled,
        contact: xeroTxn.Contact?.Name,
        bankAccount: {
          code: xeroTxn.BankAccount.Code,
          name: xeroTxn.BankAccount.Name,
        },
        lineItems: xeroTxn.LineItems,
        tax: xeroTxn.TotalTax,
      },
    };
  }
}
