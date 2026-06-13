// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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

import { createHmac, createHash, randomBytes } from 'node:crypto';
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
  WebhookPayload,
} from '../types.js';

/**
 * Xero API response types
 */
interface XeroToken {
  access_token: string;
  refresh_token: string;
  id_token?: string;
  expires_in: number;
  token_type: string;
  scope: string;
}

interface JwksKey {
  kty: string;
  kid: string;
  use: string;
  n: string;
  e: string;
  alg?: string;
}

interface JwksResponse {
  keys: JwksKey[];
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
  // OAuth state → timestamp map for CSRF validation (TTL: 10 minutes)
  private pendingOAuthStates = new Map<string, number>();

  private readonly authUrl = 'https://login.xero.com/identity/connect/authorize';
  private readonly tokenUrl = 'https://identity.xero.com/connect/token';
  private readonly jwksUrl = 'https://identity.xero.com/.well-known/openid-configuration/jwks';
  private readonly issuer = 'https://identity.xero.com';
  private readonly apiUrl = 'https://api.xero.com/api.xro/2.0';
  private readonly connectionsUrl = 'https://api.xero.com/connections';

  /**
   * Connector info for registry
   */
  static readonly info: ConnectorInfo = {
    type: 'xero',
    name: 'Xero Accounting',
    description:
      'Connect to Xero cloud accounting for automatic transaction import, chart of accounts sync, balanced journal push-back, and webhook-driven updates.',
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
    logoUrl: '/connectors/xero.svg',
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

    // Generate state for CSRF protection and store for verification
    const state = this.generateState();
    this.pendingOAuthStates.set(state, Date.now());
    // Prune expired states (>10 minutes old)
    const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
    for (const [s, ts] of this.pendingOAuthStates) {
      if (ts < tenMinutesAgo) this.pendingOAuthStates.delete(s);
    }

    // Generate PKCE code verifier and challenge (RFC 7636)
    const codeVerifier = this.generateCodeVerifier();
    const codeChallenge = this.generateCodeChallenge(codeVerifier);

    // Build authorization URL — request ONLY the granular scopes the Xero app is
    // actually enabled for. Apps created after 2 Mar 2026 use the new granular
    // model, and requesting ANY scope outside the app's enabled set is rejected
    // by Xero with access_denied "Requested wrong apps scopes" — so we must NOT
    // include openid/profile/email/offline_access here (they aren't in the
    // granular app's scope set). These three cover reading bank transactions +
    // chart of accounts and enumerating connected orgs (/connections).
    // Note: without offline_access no refresh token is issued; the trial syncs
    // immediately while the access token is valid, which is sufficient. If you
    // later need long-lived/refresh or user identity, enable those scopes on the
    // Xero app first, then add them back here.
    const scopes = [
      'accounting.banktransactions.read',
      'accounting.settings.read',
      'app.connections',
    ];

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId!,
      redirect_uri: settings.redirectUri,
      scope: scopes.join(' '),
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });

    const authorizationUrl = `${this.authUrl}?${params}`;

    return {
      status: 'PENDING_AUTHORIZATION',
      authorizationUrl,
      state,
      codeVerifier,
    };
  }

  /**
   * Handle OAuth callback with state verification
   */
  async handleOAuthCallback(code: string, state: string, codeVerifier?: string): Promise<void> {
    this.ensureInitialized();

    // Verify OAuth state to prevent CSRF attacks. The pending-state map is
    // per-instance and in-memory. On the callback this is a FRESH connector
    // instance (a different request than the one that ran connect()), so the
    // state is legitimately absent here — only enforce the local timing check
    // when this instance actually holds the state. The durable CSRF check is
    // done at the API layer, which looks up the integration by `state`
    // (externalTenantId) before invoking this callback.
    if (state && this.pendingOAuthStates.has(state)) {
      const stateTimestamp = this.pendingOAuthStates.get(state)!;
      const tenMinutesMs = 10 * 60 * 1000;
      if (Date.now() - stateTimestamp > tenMinutesMs) {
        this.pendingOAuthStates.delete(state);
        throw this.createError('OAuth state parameter expired', 'AUTHENTICATION_FAILED');
      }
      this.pendingOAuthStates.delete(state);
    }

    const settings = this.config!.settings as XeroConfig;
    if (!settings?.redirectUri) {
      throw this.createError('redirectUri is required', 'INVALID_CONFIG');
    }

    // Exchange code for tokens (with PKCE code_verifier if available)
    const bodyParams: Record<string, string> = {
      grant_type: 'authorization_code',
      code,
      redirect_uri: settings.redirectUri,
    };
    if (codeVerifier) {
      bodyParams.code_verifier = codeVerifier;
    }

    const tokenResponse = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')}`,
      },
      body: new URLSearchParams(bodyParams),
    });

    if (!tokenResponse.ok) {
      const error = await tokenResponse.text();
      throw this.createError(`Token exchange failed: ${error}`, 'AUTHENTICATION_FAILED');
    }

    const tokens = (await tokenResponse.json()) as XeroToken;

    // Verify ID token signature if present (OpenID Connect security)
    if (tokens.id_token) {
      await this.verifyIdToken(tokens.id_token);
    }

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
   * Verify Xero ID token signature using JWKS.
   * Validates: signature (RS256), issuer, audience (client_id), expiry.
   */
  private async verifyIdToken(idToken: string): Promise<void> {
    try {
      const [headerB64, payloadB64] = idToken.split('.');
      if (!headerB64 || !payloadB64) {
        throw new Error('Malformed ID token');
      }

      const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString());
      const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString());

      // Validate claims
      if (payload.iss !== this.issuer) {
        throw new Error(`Invalid issuer: expected ${this.issuer}, got ${payload.iss}`);
      }
      if (payload.aud !== this.clientId) {
        throw new Error(`Invalid audience: expected ${this.clientId}, got ${payload.aud}`);
      }
      if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
        throw new Error('ID token has expired');
      }

      // Fetch JWKS and verify signature
      const jwksResponse = await fetch(this.jwksUrl);
      if (!jwksResponse.ok) {
        throw new Error(`Failed to fetch JWKS: ${jwksResponse.status}`);
      }
      const jwks = (await jwksResponse.json()) as JwksResponse;
      const key = jwks.keys.find((k) => k.kid === header.kid && k.use === 'sig');
      if (!key) {
        throw new Error(`No matching JWK found for kid: ${header.kid}`);
      }

      // Build RSA public key from JWK components (n, e)
      const { createPublicKey, createVerify } = await import('node:crypto');
      const publicKey = createPublicKey({
        key: {
          kty: key.kty,
          n: key.n,
          e: key.e,
        },
        format: 'jwk',
      });

      // Verify RS256 signature
      const signatureInput = `${headerB64}.${payloadB64}`;
      const signature = idToken.split('.')[2]!;
      const verifier = createVerify('RSA-SHA256');
      verifier.update(signatureInput);
      const isValid = verifier.verify(publicKey, signature, 'base64url');

      if (!isValid) {
        throw new Error('ID token signature verification failed');
      }
    } catch (err) {
      throw this.createError(
        `ID token verification failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
        'AUTHENTICATION_FAILED',
      );
    }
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

        const response = await this.apiRequestWithRetry<XeroResponse<XeroBankTransaction>>(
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
      // Contra account: per-entry metadata overrides integration settings, default '999'
      const settingsContra = (this.config?.settings as Record<string, unknown> | undefined)
        ?.contraAccountCode as string | undefined;
      const contraAccountCode =
        (entry.metadata?.contraAccountCode as string) || settingsContra || '999';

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

      const journalResponse = await this.apiRequestWithRetry<XeroResponse<XeroManualJournal>>(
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
      const response = await this.apiRequestWithRetry<XeroResponse<XeroAccount>>(
        `${this.apiUrl}/Accounts`,
      );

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
      await this.apiRequestWithRetry<XeroResponse<unknown>>(`${this.apiUrl}/Organisation`);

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
    return randomBytes(32).toString('hex');
  }

  private generateCodeVerifier(): string {
    return randomBytes(64).toString('hex').substring(0, 128);
  }

  private generateCodeChallenge(verifier: string): string {
    return createHash('sha256').update(verifier).digest('base64url');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * API request with exponential backoff retry on 429 rate limits.
   * Max 3 retries. Respects Retry-After header (capped at 60 seconds).
   */
  private async apiRequestWithRetry<T>(
    url: string,
    options?: RequestInit,
    attempt = 0,
  ): Promise<T> {
    const MAX_RETRIES = 3;
    try {
      return await this.apiRequest<T>(url, options);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes('Rate limited') &&
        attempt < MAX_RETRIES
      ) {
        // Parse Retry-After from error message if available
        const retryMatch = error.message.match(/retry after (\d+)s/);
        const retrySeconds = retryMatch ? parseInt(retryMatch[1]!, 10) : undefined;
        const waitMs = Math.min(
          retrySeconds ? retrySeconds * 1000 : Math.pow(2, attempt + 1) * 1000,
          60000,
        );

        this.log(
          'warn',
          `Rate limited, retrying in ${waitMs}ms (attempt ${attempt + 1}/${MAX_RETRIES})`,
        );
        await this.sleep(waitMs);
        return this.apiRequestWithRetry<T>(url, options, attempt + 1);
      }
      throw error;
    }
  }

  /**
   * Handle Xero webhook event with HMAC-SHA256 signature verification.
   */
  override async handleWebhook(payload: WebhookPayload): Promise<void> {
    const webhookKey = (this.config?.settings as Record<string, unknown> | undefined)
      ?.webhookKey as string | undefined;

    if (!webhookKey) {
      throw this.createError('Webhook key not configured', 'INVALID_CONFIG');
    }

    // Verify HMAC-SHA256 signature
    if (payload.signature && payload.rawBody) {
      const expectedSignature = createHmac('sha256', webhookKey)
        .update(payload.rawBody)
        .digest('base64');

      if (payload.signature !== expectedSignature) {
        throw this.createError('Invalid webhook signature', 'AUTHENTICATION_FAILED');
      }
    }

    // Parse Xero webhook events
    const eventData = payload.data as {
      events?: Array<{
        resourceUrl: string;
        resourceId: string;
        eventType: string;
        eventDateUtc: string;
        tenantId: string;
      }>;
    };

    if (!eventData.events || eventData.events.length === 0) {
      // Intent-to-receive validation — return successfully with no processing
      this.log('info', 'Webhook: intent-to-receive validation (no events)');
      return;
    }

    for (const event of eventData.events) {
      this.log('info', `Webhook event: ${event.eventType} for resource ${event.resourceId}`, {
        tenantId: event.tenantId,
      });
    }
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
        const retryAfter = response.headers.get('Retry-After');
        const retrySeconds = retryAfter ? parseInt(retryAfter, 10) : undefined;
        throw this.createError(
          `Rate limited${retrySeconds ? ` (retry after ${retrySeconds}s)` : ''}`,
          'RATE_LIMITED',
        );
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
