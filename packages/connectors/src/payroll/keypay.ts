// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * KeyPay Payroll Connector
 *
 * Integrates with KeyPay (now Employment Hero Payroll) API.
 * Provides payroll data for PAYGW reconciliation.
 *
 * KeyPay API: https://api.keypay.com.au/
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
  HealthStatus,
  WebhookPayload,
} from '../types.js';

interface KeyPayBusiness {
  id: string;
  name: string;
}

interface KeyPayPayRun {
  id: number;
  payPeriodEnding: string;
  totalGrossPay: number;
  isFinalised: boolean;
  totalNetPay?: number;
  totalTax?: number;
  totalSuperannuation?: number;
  totalDeductions?: number;
  employeeCount?: number;
}

interface KeyPayPayRunDetail {
  employeeId: number;
  employeeName: string;
  grossEarnings: number;
  taxWithheld: number;
  superContribution: number;
  netPay: number;
  deductions: number;
  allowances: number;
  claimsTaxFreeThreshold: boolean;
  employmentBasis: string;
}

export class KeyPayConnector extends BaseConnector {
  readonly id = 'keypay';
  readonly name = 'KeyPay Payroll';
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

  private apiKey: string | null = null;
  private businessId: string | null = null;
  private readonly apiUrl = 'https://api.yourpayroll.com.au/api/v2';

  static readonly info: ConnectorInfo = {
    type: 'keypay',
    name: 'KeyPay Payroll',
    description:
      'Import pay run data from KeyPay for PAYGW withholding reconciliation and superannuation tracking. Supports multi-business payroll.',
    version: '1.0.0',
    category: 'PAYROLL_SYSTEM',
    authMethod: 'API_KEY',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: false,
      canReceiveWebhooks: true,
      canFetchAccounts: false,
      canFetchContacts: true,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/keypay.svg',
    documentationUrl: 'https://api.keypay.com.au/',
  };

  static factory(config: ConnectorConfig): KeyPayConnector {
    const connector = new KeyPayConnector();
    connector.initialize(config);
    return connector;
  }

  protected validateConfig(config: ConnectorConfig): void {
    if (!config.credentials?.apiKey) {
      throw this.createError('KeyPay requires an API key', 'INVALID_CONFIG');
    }
  }

  protected async onInitialize(): Promise<void> {
    this.apiKey = this.config!.credentials.apiKey as string;
    this.businessId = (this.config!.credentials.businessId as string) || null;
  }

  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();

    try {
      const response = await fetch(`${this.apiUrl}/business`, {
        headers: {
          Authorization: `Basic ${Buffer.from(this.apiKey + ':').toString('base64')}`,
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw this.createError('Invalid API key', 'AUTHENTICATION_FAILED');
      }

      const businesses = (await response.json()) as KeyPayBusiness[];
      if (Array.isArray(businesses) && businesses.length > 0 && !this.businessId) {
        this.businessId = businesses[0]!.id;
      }

      this.isConnected = true;
      return { status: 'CONNECTED' };
    } catch (err) {
      if (err instanceof Error && err.message.includes('Invalid API key')) {
        throw err;
      }
      throw this.createError('Failed to connect to KeyPay', 'CONNECTION_FAILED');
    }
  }

  async fetchTransactions(options?: FetchOptions): Promise<TransactionPage> {
    this.ensureConnected();

    const params = new URLSearchParams();
    if (options?.fromDate) params.set('fromDate', options.fromDate.toISOString().split('T')[0]!);
    if (options?.toDate) params.set('toDate', options.toDate.toISOString().split('T')[0]!);

    const url = `${this.apiUrl}/business/${this.businessId}/payrun?${params}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Basic ${Buffer.from(this.apiKey + ':').toString('base64')}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw this.createError('Failed to fetch pay runs from KeyPay', 'API_ERROR');
    }

    const payRuns = (await response.json()) as KeyPayPayRun[];

    const transactions: Transaction[] = (Array.isArray(payRuns) ? payRuns : []).map((pr) => ({
      id: String(pr.id),
      externalId: String(pr.id),
      date: new Date(pr.payPeriodEnding),
      description: `Pay Run - ${pr.payPeriodEnding}`,
      amountCents: Math.round((pr.totalGrossPay || 0) * 100),
      currency: 'AUD',
      type: 'debit' as const,
      reference: `PR-${pr.id}`,
      status: pr.isFinalised ? 'cleared' : 'pending',
      sourceAccount: '',
      metadata: {
        totalNetPay: pr.totalNetPay,
        totalTax: pr.totalTax,
        totalSuperannuation: pr.totalSuperannuation,
        totalDeductions: pr.totalDeductions,
        employeeCount: pr.employeeCount,
        isFinalised: pr.isFinalised,
      },
    }));

    return { transactions, nextCursor: null };
  }

  /**
   * Fetch detailed pay run data including employee-level breakdown.
   * Required for PAYGW reconciliation (employee gross, tax, super).
   */
  async fetchPayRunDetail(payRunId: string): Promise<KeyPayPayRunDetail[]> {
    this.ensureConnected();

    const url = `${this.apiUrl}/business/${this.businessId}/payrun/${payRunId}/details`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Basic ${Buffer.from(this.apiKey + ':').toString('base64')}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw this.createError('Failed to fetch pay run detail from KeyPay', 'API_ERROR');
    }

    return (await response.json()) as KeyPayPayRunDetail[];
  }

  /**
   * Handle webhook events from KeyPay.
   * KeyPay supports: PayRunCompleted, PayRunModified, EmployeeUpdated
   */
  async handleWebhook(payload: WebhookPayload): Promise<void> {
    const data = payload.data as { Event?: string; PayRunId?: number; BusinessId?: string };
    const eventType = data?.Event ?? payload.eventType;

    this.log('info', 'KeyPay webhook received', { eventType, businessId: data?.BusinessId });

    // Validate the webhook is for our registered business
    if (data?.BusinessId && data.BusinessId !== this.businessId) {
      this.log('warn', 'Webhook for different business', {
        expected: this.businessId,
        received: data.BusinessId,
      });
      return;
    }

    // Events are processed by the ingest pipeline; webhook just triggers re-sync
  }

  async getAccounts(): Promise<AccountMapping[]> {
    return [];
  }

  override async healthCheck(): Promise<HealthStatus> {
    try {
      if (!this.isConnected || !this.apiKey) {
        return { status: 'unhealthy', lastCheck: new Date(), error: 'Not connected' };
      }

      const response = await fetch(`${this.apiUrl}/business`, {
        headers: {
          Authorization: `Basic ${Buffer.from(this.apiKey + ':').toString('base64')}`,
        },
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
