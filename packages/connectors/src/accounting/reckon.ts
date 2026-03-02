// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Reckon One Connector
 *
 * Integrates with Reckon One cloud accounting software.
 * Popular Australian alternative to Xero and MYOB.
 *
 * Reckon API: https://developer.reckon.com/
 *
 * Authentication: API Key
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
  Transaction,
  TransactionPage,
  AccountMapping,
  LedgerEntryPush,
  PushResult,
  HealthStatus,
} from '../types.js';

interface ReckonBook {
  id: string;
  name: string;
}

interface ReckonListResponse<T> {
  list: T[];
}

interface ReckonTransaction {
  id: string;
  transactionDate: string;
  description: string;
  totalAmount: number;
}

interface ReckonAccount {
  id: string;
  name: string;
  number?: string;
}

export class ReckonConnector extends BaseConnector {
  readonly id = 'reckon';
  readonly name = 'Reckon One';
  readonly type = 'ACCOUNTING_SOFTWARE' as const;
  readonly version = '1.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: true,
    canPushEntries: true,
    canReceiveWebhooks: false,
    canFetchAccounts: true,
    canFetchContacts: false,
    supportsRealTimeSync: false,
  };

  private apiKey: string | null = null;
  private bookId: string | null = null;
  private readonly apiUrl = 'https://api.reckonapp.io';

  static readonly info: ConnectorInfo = {
    type: 'reckon',
    name: 'Reckon One',
    description:
      'Import transactions and payroll data from Reckon One cloud accounting, popular with Australian small businesses and bookkeepers.',
    version: '1.0.0',
    category: 'ACCOUNTING_SOFTWARE',
    authMethod: 'API_KEY',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: true,
      canReceiveWebhooks: false,
      canFetchAccounts: true,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/reckon.svg',
    documentationUrl: 'https://developer.reckon.com/',
  };

  static factory(config: ConnectorConfig): ReckonConnector {
    const connector = new ReckonConnector();
    connector.initialize(config);
    return connector;
  }

  protected validateConfig(config: ConnectorConfig): void {
    if (!config.credentials?.apiKey) {
      throw this.createError('Reckon requires an API key', 'INVALID_CONFIG');
    }
  }

  protected async onInitialize(): Promise<void> {
    this.apiKey = this.config!.credentials.apiKey as string;
    this.bookId = (this.config!.credentials.bookId as string) || null;
  }

  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();

    try {
      const response = await fetch(`${this.apiUrl}/books`, {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw this.createError('Invalid API key', 'AUTHENTICATION_FAILED');
      }

      const data = (await response.json()) as ReckonListResponse<ReckonBook>;
      if (data.list?.length > 0 && !this.bookId) {
        this.bookId = data.list[0]!.id;
      }

      this.isConnected = true;
      return { status: 'CONNECTED' };
    } catch (err) {
      if (err instanceof Error && err.message.includes('Invalid API key')) {
        throw err;
      }
      throw this.createError('Failed to connect to Reckon', 'CONNECTION_FAILED');
    }
  }

  async fetchTransactions(options?: FetchOptions): Promise<TransactionPage> {
    this.ensureConnected();

    const params = new URLSearchParams();
    if (options?.fromDate) params.set('modifiedFrom', options.fromDate.toISOString());
    if (options?.toDate) params.set('modifiedTo', options.toDate.toISOString());

    const url = `${this.apiUrl}/${this.bookId}/transactions?${params}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw this.createError('Failed to fetch transactions from Reckon', 'API_ERROR');
    }

    const data = (await response.json()) as ReckonListResponse<ReckonTransaction>;
    const items = data.list || [];

    const transactions: Transaction[] = items.map((t) => ({
      id: t.id,
      externalId: t.id,
      date: new Date(t.transactionDate),
      description: t.description || `Transaction ${t.id}`,
      amountCents: Math.round(Math.abs(t.totalAmount) * 100),
      currency: 'AUD',
      type: (t.totalAmount >= 0 ? 'credit' : 'debit') as 'credit' | 'debit',
      status: 'cleared',
      sourceAccount: '',
      metadata: {},
    }));

    return { transactions, nextCursor: null };
  }

  override async pushEntry(entry: LedgerEntryPush): Promise<PushResult> {
    this.ensureConnected();

    const journal = {
      transactionDate: entry.date.toISOString().split('T')[0],
      description: entry.description,
      lines: [
        {
          accountId: entry.accountCode,
          amount: entry.amountCents / 100,
          description: entry.description,
        },
      ],
    };

    const url = `${this.apiUrl}/${this.bookId}/journalentries`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(journal),
    });

    if (!response.ok) {
      return { success: false, error: 'Failed to create journal entry in Reckon' };
    }

    const result = (await response.json()) as { id: string };
    return { success: true, externalId: result.id };
  }

  async getAccounts(): Promise<AccountMapping[]> {
    this.ensureConnected();

    const url = `${this.apiUrl}/${this.bookId}/accounts`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) return [];

    const data = (await response.json()) as ReckonListResponse<ReckonAccount>;
    const accounts = data.list || [];

    return accounts.map((a) => ({
      internalAccountId: '',
      externalAccountId: a.id,
      externalAccountName: `${a.number || a.id} - ${a.name}`,
      isActive: true,
    }));
  }

  override async healthCheck(): Promise<HealthStatus> {
    try {
      if (!this.isConnected || !this.apiKey) {
        return { status: 'unhealthy', lastCheck: new Date(), error: 'Not connected' };
      }

      const response = await fetch(`${this.apiUrl}/books`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
      });

      if (response.ok) {
        return { status: 'healthy', lastCheck: new Date() };
      }
      return { status: 'degraded', lastCheck: new Date(), error: 'API responding but with issues' };
    } catch {
      return { status: 'unhealthy', lastCheck: new Date(), error: 'Health check failed' };
    }
  }
}
