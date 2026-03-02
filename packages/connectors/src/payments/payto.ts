// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PayTo Payment Gateway Connector
 *
 * Mock implementation of the Australian NPP PayTo mandate payment system.
 * In production, this would integrate with a payment aggregator
 * (Zepto, Monoova, or Assembly Payments).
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
  HealthStatus,
  TransactionPage,
} from '../types.js';

/**
 * PayTo mandate creation result
 */
export interface PayToMandateResult {
  mandateId: string;
  status: 'PENDING' | 'ACTIVE';
  authorizationUrl?: string;
}

/**
 * PayTo payment submission result
 */
export interface PayToPaymentResult {
  paymentRef: string;
  status: 'SUBMITTED' | 'SETTLED' | 'FAILED';
  settledAt?: Date;
  failedReason?: string;
}

/**
 * Mock PayTo Connector
 *
 * Simulates PayTo mandate creation and payment submission.
 * All operations succeed immediately in mock mode.
 */
export class PayToConnector extends BaseConnector {
  readonly id = 'payto';
  readonly name = 'PayTo (NPP Payments)';
  readonly type = 'PAYMENT_GATEWAY' as const;
  readonly version = '1.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: false,
    canPushEntries: false,
    canReceiveWebhooks: true,
    canFetchAccounts: false,
    canFetchContacts: false,
    supportsRealTimeSync: false,
  };

  private provider: string = 'MOCK';

  protected async onInitialize(): Promise<void> {
    this.provider = (this.config?.settings?.provider as string) || 'MOCK';
  }

  async connect(): Promise<ConnectionResult> {
    return { status: 'CONNECTED' };
  }

  async disconnect(): Promise<void> {
    // No-op for mock
  }

  async healthCheck(): Promise<HealthStatus> {
    return { status: 'healthy', lastCheck: new Date() };
  }

  async fetchTransactions(_options: FetchOptions): Promise<TransactionPage> {
    return { transactions: [], nextCursor: null };
  }

  getCapabilities(): ConnectorCapabilities {
    return this.capabilities;
  }

  /**
   * Create a PayTo mandate (variable-amount agreement)
   */
  async createMandate(
    debtorBSB: string,
    debtorAccountNumber: string,
    maxAmountCents: number,
  ): Promise<PayToMandateResult> {
    // Mock: generate a mandate ID and return as ACTIVE immediately
    const mandateId = `PAYTO-${this.provider}-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    return {
      mandateId,
      status: 'ACTIVE',
    };
  }

  /**
   * Submit a payment against an active mandate
   */
  async submitPayment(mandateId: string, amountCents: number): Promise<PayToPaymentResult> {
    // Mock: generate a payment ref and settle immediately
    const paymentRef = `PAY-${mandateId.substring(0, 12)}-${Date.now()}`;
    return {
      paymentRef,
      status: 'SETTLED',
      settledAt: new Date(),
    };
  }

  /**
   * Revoke a mandate
   */
  async revokeMandate(_mandateId: string): Promise<void> {
    // Mock: no-op
  }

  /**
   * Factory method for registry
   */
  static factory(config: ConnectorConfig): PayToConnector {
    const connector = new PayToConnector();
    // Initialize will be called separately
    return connector;
  }

  /**
   * Connector info for registry
   */
  static info: ConnectorInfo = {
    type: 'PAYTO',
    name: 'PayTo (NPP Payments)',
    description:
      'Australian NPP PayTo mandate-based payments for automatic BAS remittance via trust accounts. Supports Monoova and Zepto aggregators.',
    version: '1.0.0',
    category: 'PAYMENT_GATEWAY',
    authMethod: 'API_KEY',
    capabilities: {
      canFetchTransactions: false,
      canPushEntries: false,
      canReceiveWebhooks: true,
      canFetchAccounts: false,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/payto.svg',
  };
}
