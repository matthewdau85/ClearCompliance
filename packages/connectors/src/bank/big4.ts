// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Big 4 Australian Bank Connectors
 *
 * Provides bank feed access to ANZ, CBA, Westpac, and NAB
 * via the Basiq Open Banking aggregation platform.
 *
 * Each connector extends a common base that pre-configures
 * for the specific institution.
 *
 * Authentication: API Key (Basiq platform key)
 *
 * @module @clearcompliance/connectors
 */

import { BaseConnector } from '../base.js';
import type {
  ConnectorCapabilities,
  ConnectorConfig,
  ConnectorInfo,
  ConnectionResult,
  FetchOptions,
  TransactionPage,
  Transaction,
  AccountMapping,
  HealthStatus,
} from '../types.js';

interface BasiqTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

interface BasiqUser {
  id: string;
}

interface BasiqListResponse<T> {
  data: T[];
  links?: {
    next?: string;
  };
}

interface BasiqTransaction {
  id: string;
  postDate: string;
  description: string;
  amount: string;
  account: string;
  direction: 'credit' | 'debit';
}

interface BasiqAccount {
  id: string;
  name: string;
  accountNo: string;
}

/**
 * Base class for Big 4 bank connectors via Basiq.
 */
abstract class BasiqBankConnector extends BaseConnector {
  readonly type = 'BANK_FEED' as const;
  readonly version = '1.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: true,
    canPushEntries: false,
    canReceiveWebhooks: false,
    canFetchAccounts: true,
    canFetchContacts: false,
    supportsRealTimeSync: false,
  };

  protected abstract readonly institutionId: string;
  private apiKey: string | null = null;
  private basiqUserId: string | null = null;
  private basiqAccessToken: string | null = null;
  private readonly baseUrl = 'https://au-api.basiq.io';

  protected validateConfig(config: ConnectorConfig): void {
    if (!config.credentials?.apiKey) {
      throw this.createError(`${this.name} requires a Basiq API key`, 'INVALID_CONFIG');
    }
  }

  protected async onInitialize(): Promise<void> {
    this.apiKey = this.config!.credentials.apiKey as string;
    this.basiqUserId = (this.config!.credentials.basiqUserId as string) || null;
  }

  private async getAccessToken(): Promise<string> {
    const response = await fetch(`${this.baseUrl}/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${this.apiKey}`,
        'basiq-version': '3.0',
      },
      body: 'scope=SERVER_ACCESS',
    });

    if (!response.ok) {
      throw this.createError('Failed to authenticate with Basiq', 'AUTHENTICATION_FAILED');
    }

    const data = (await response.json()) as BasiqTokenResponse;
    this.basiqAccessToken = data.access_token;
    return data.access_token;
  }

  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();

    try {
      await this.getAccessToken();

      if (!this.basiqUserId) {
        const response = await fetch(`${this.baseUrl}/users`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.basiqAccessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email: `user@${this.id}.local` }),
        });

        if (response.ok) {
          const user = (await response.json()) as BasiqUser;
          this.basiqUserId = user.id;
        }
      }

      this.isConnected = true;
      return { status: 'CONNECTED' };
    } catch (err) {
      if (err instanceof Error && err.message.includes('authenticate')) {
        throw err;
      }
      throw this.createError(`Failed to connect to ${this.name}`, 'CONNECTION_FAILED');
    }
  }

  async fetchTransactions(options?: FetchOptions): Promise<TransactionPage> {
    this.ensureConnected();
    if (!this.basiqAccessToken) await this.getAccessToken();

    const params = new URLSearchParams();
    params.set('filter', `institution.eq('${this.institutionId}')`);
    if (options?.fromDate) {
      params.set(
        'filter',
        `institution.eq('${this.institutionId}'),transaction.postDate.gteq('${options.fromDate.toISOString().split('T')[0]}')`,
      );
    }

    const url = `${this.baseUrl}/users/${this.basiqUserId}/transactions?${params}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.basiqAccessToken}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw this.createError(`Failed to fetch transactions from ${this.name}`, 'API_ERROR');
    }

    const data = (await response.json()) as BasiqListResponse<BasiqTransaction>;
    const items = data.data || [];

    const transactions: Transaction[] = items.map((t) => ({
      id: t.id,
      externalId: t.id,
      date: new Date(t.postDate),
      description: t.description || '',
      amountCents: Math.round(Math.abs(parseFloat(t.amount)) * 100),
      currency: 'AUD',
      type: t.direction,
      status: 'cleared',
      sourceAccount: t.account || '',
      metadata: {},
    }));

    return {
      transactions,
      nextCursor: data.links?.next || null,
    };
  }

  async getAccounts(): Promise<AccountMapping[]> {
    this.ensureConnected();
    if (!this.basiqAccessToken) await this.getAccessToken();

    const url = `${this.baseUrl}/users/${this.basiqUserId}/accounts?filter=institution.eq('${this.institutionId}')`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.basiqAccessToken}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) return [];

    const data = (await response.json()) as BasiqListResponse<BasiqAccount>;
    const accounts = data.data || [];

    return accounts.map((a) => ({
      internalAccountId: '',
      externalAccountId: a.id,
      externalAccountName: `${a.accountNo || a.id} - ${a.name}`,
      isActive: true,
    }));
  }

  override async healthCheck(): Promise<HealthStatus> {
    try {
      if (!this.isConnected) {
        return { status: 'unhealthy', lastCheck: new Date(), error: 'Not connected' };
      }
      await this.getAccessToken();
      return { status: 'healthy', lastCheck: new Date() };
    } catch {
      return { status: 'unhealthy', lastCheck: new Date(), error: 'Health check failed' };
    }
  }
}

// ============================================================================
// ANZ
// ============================================================================

export class ANZConnector extends BasiqBankConnector {
  readonly id = 'bank-anz';
  readonly name = 'ANZ Bank';
  protected readonly institutionId = 'AU00000';

  static readonly info: ConnectorInfo = {
    type: 'bank-anz',
    name: 'ANZ Bank',
    description:
      'Secure bank feed from ANZ business accounts via Basiq Open Banking. Automatic daily import of cleared transactions with BSB-based account matching.',
    version: '1.0.0',
    category: 'BANK_FEED',
    authMethod: 'API_KEY',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: false,
      canReceiveWebhooks: false,
      canFetchAccounts: true,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/anz.svg',
    documentationUrl: 'https://api.basiq.io/docs',
  };

  static factory(config: ConnectorConfig): ANZConnector {
    const connector = new ANZConnector();
    connector.initialize(config);
    return connector;
  }
}

// ============================================================================
// Commonwealth Bank
// ============================================================================

export class CBAConnector extends BasiqBankConnector {
  readonly id = 'bank-cba';
  readonly name = 'Commonwealth Bank';
  protected readonly institutionId = 'AU00001';

  static readonly info: ConnectorInfo = {
    type: 'bank-cba',
    name: 'Commonwealth Bank',
    description:
      'Secure bank feed from Commonwealth Bank business accounts via Basiq Open Banking. Supports BSB-based matching and payment reconciliation.',
    version: '1.0.0',
    category: 'BANK_FEED',
    authMethod: 'API_KEY',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: false,
      canReceiveWebhooks: false,
      canFetchAccounts: true,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/cba.svg',
    documentationUrl: 'https://api.basiq.io/docs',
  };

  static factory(config: ConnectorConfig): CBAConnector {
    const connector = new CBAConnector();
    connector.initialize(config);
    return connector;
  }
}

// ============================================================================
// Westpac
// ============================================================================

export class WestpacConnector extends BasiqBankConnector {
  readonly id = 'bank-westpac';
  readonly name = 'Westpac';
  protected readonly institutionId = 'AU00002';

  static readonly info: ConnectorInfo = {
    type: 'bank-westpac',
    name: 'Westpac',
    description:
      'Secure bank feed from Westpac business and corporate accounts via Basiq Open Banking. Multi-account import with payment reference matching.',
    version: '1.0.0',
    category: 'BANK_FEED',
    authMethod: 'API_KEY',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: false,
      canReceiveWebhooks: false,
      canFetchAccounts: true,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/westpac.svg',
    documentationUrl: 'https://api.basiq.io/docs',
  };

  static factory(config: ConnectorConfig): WestpacConnector {
    const connector = new WestpacConnector();
    connector.initialize(config);
    return connector;
  }
}

// ============================================================================
// NAB
// ============================================================================

export class NABConnector extends BasiqBankConnector {
  readonly id = 'bank-nab';
  readonly name = 'NAB';
  protected readonly institutionId = 'AU00003';

  static readonly info: ConnectorInfo = {
    type: 'bank-nab',
    name: 'NAB',
    description:
      'Secure bank feed from NAB business accounts via Basiq Open Banking. Daily transaction import with automatic categorisation support.',
    version: '1.0.0',
    category: 'BANK_FEED',
    authMethod: 'API_KEY',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: false,
      canReceiveWebhooks: false,
      canFetchAccounts: true,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/nab.svg',
    documentationUrl: 'https://api.basiq.io/docs',
  };

  static factory(config: ConnectorConfig): NABConnector {
    const connector = new NABConnector();
    connector.initialize(config);
    return connector;
  }
}
