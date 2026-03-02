// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Mock Data Connector
 *
 * Generates realistic Australian business transactions for testing
 * the ingest-sweep pipeline without real external integrations.
 *
 * Register as connector type 'MOCK_DATA' and create an integration
 * with status CONNECTED to use with ingest-sweep.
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
  Transaction,
  TransactionPage,
} from '../types.js';

/** Transaction templates for realistic Australian business data */
const PAYROLL_TEMPLATES = [
  { desc: 'Salary - {name}', category: 'payroll', minCents: -650000, maxCents: -350000 },
  { desc: 'Wages - {name}', category: 'wages', minCents: -280000, maxCents: -150000 },
  { desc: 'Superannuation - {name}', category: 'super', minCents: -60000, maxCents: -30000 },
];

const TAX_TEMPLATES = [
  { desc: 'PAYGW Withholding - {name}', category: 'tax', minCents: -180000, maxCents: -50000 },
  { desc: 'GST Collected - Invoice #{num}', category: 'gst', minCents: 10000, maxCents: 150000 },
  { desc: 'GST Paid - {vendor}', category: 'gst', minCents: -80000, maxCents: -5000 },
];

const REVENUE_TEMPLATES = [
  { desc: 'Payment from {client}', category: 'revenue', minCents: 50000, maxCents: 500000 },
  { desc: 'Invoice #{num} - {client}', category: 'revenue', minCents: 100000, maxCents: 1200000 },
  { desc: 'Retainer - {client}', category: 'revenue', minCents: 200000, maxCents: 800000 },
];

const EXPENSE_TEMPLATES = [
  { desc: 'Office Supplies - {vendor}', category: 'expenses', minCents: -5000, maxCents: -500 },
  { desc: 'Software License - {vendor}', category: 'expenses', minCents: -30000, maxCents: -5000 },
  { desc: 'Utilities - {vendor}', category: 'expenses', minCents: -50000, maxCents: -10000 },
  { desc: 'Insurance Premium', category: 'expenses', minCents: -200000, maxCents: -80000 },
  {
    desc: 'Professional Services - {vendor}',
    category: 'expenses',
    minCents: -100000,
    maxCents: -20000,
  },
];

const EMPLOYEE_NAMES = [
  'J. Smith',
  'S. Nguyen',
  'M. Patel',
  'A. Williams',
  'K. Jones',
  'R. Brown',
  'T. Chen',
  'L. Garcia',
  'D. Taylor',
  'P. Anderson',
];

const CLIENT_NAMES = [
  'Acme Pty Ltd',
  'Southern Cross Holdings',
  'Pacific Digital',
  'Harbour Consulting',
  'Blue Mountain Services',
  'Coral Bay Trading',
];

const VENDOR_NAMES = [
  'Officeworks',
  'Atlassian',
  'AWS',
  'Telstra',
  'Xero',
  'MYOB',
  'Bunnings',
  'EnergyAustralia',
];

/**
 * Seeded random number generator for deterministic output
 */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) & 0xffffffff;
    return (state >>> 0) / 0xffffffff;
  };
}

/**
 * Mock Data Connector
 *
 * Generates a configurable number of realistic transactions
 * across payroll, tax, revenue, and expense categories.
 */
export class MockDataConnector extends BaseConnector {
  readonly id = 'mock-data';
  readonly name = 'Mock Data Generator';
  readonly type = 'BANK_FEED' as const;
  readonly version = '1.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: true,
    canPushEntries: false,
    canReceiveWebhooks: false,
    canFetchAccounts: false,
    canFetchContacts: false,
    supportsRealTimeSync: false,
  };

  private transactionsPerSync: number = 15;
  private seed: number = 42;

  protected async onInitialize(): Promise<void> {
    const settings = this.config?.settings ?? {};
    this.transactionsPerSync = (settings.transactionsPerSync as number) || 15;
    this.seed = (settings.seed as number) || Date.now();
  }

  async connect(): Promise<ConnectionResult> {
    return { status: 'CONNECTED' };
  }

  async disconnect(): Promise<void> {
    // No-op
  }

  async healthCheck(): Promise<HealthStatus> {
    return { status: 'healthy', lastCheck: new Date() };
  }

  async fetchTransactions(options: FetchOptions): Promise<TransactionPage> {
    const fromDate = options.fromDate;
    const toDate = options.toDate;
    const count = Math.min(this.transactionsPerSync, options.limit ?? 100);

    // Use date range as part of seed so each sync gets different but reproducible data
    const rangeSeed = this.seed + fromDate.getTime();
    const rand = seededRandom(rangeSeed);

    const allTemplates = [
      ...PAYROLL_TEMPLATES,
      ...PAYROLL_TEMPLATES, // Weight payroll higher
      ...TAX_TEMPLATES,
      ...REVENUE_TEMPLATES,
      ...REVENUE_TEMPLATES, // Weight revenue higher
      ...EXPENSE_TEMPLATES,
    ];

    const transactions: Transaction[] = [];
    const dateRange = toDate.getTime() - fromDate.getTime();

    for (let i = 0; i < count; i++) {
      const template = allTemplates[Math.floor(rand() * allTemplates.length)]!;
      const amountCents = Math.round(
        template.minCents + rand() * (template.maxCents - template.minCents),
      );

      // Spread transactions across the date range
      const txDate = new Date(fromDate.getTime() + rand() * dateRange);

      const description = template.desc
        .replace('{name}', EMPLOYEE_NAMES[Math.floor(rand() * EMPLOYEE_NAMES.length)]!)
        .replace('{client}', CLIENT_NAMES[Math.floor(rand() * CLIENT_NAMES.length)]!)
        .replace('{vendor}', VENDOR_NAMES[Math.floor(rand() * VENDOR_NAMES.length)]!)
        .replace('{num}', String(1000 + Math.floor(rand() * 9000)));

      transactions.push({
        externalId: `mock-${rangeSeed}-${i}`,
        date: txDate,
        amountCents,
        description,
        category: template.category,
        externalAccountId: 'mock-operating-001',
        metadata: { source: 'mock-data-connector', template: template.category },
      });
    }

    // Sort by date
    transactions.sort((a, b) => a.date.getTime() - b.date.getTime());

    return { transactions, nextCursor: null, totalCount: transactions.length };
  }

  getCapabilities(): ConnectorCapabilities {
    return this.capabilities;
  }

  static factory(config: ConnectorConfig): MockDataConnector {
    const connector = new MockDataConnector();
    return connector;
  }

  static info: ConnectorInfo = {
    type: 'MOCK_DATA',
    name: 'Mock Data Generator',
    description:
      'Generates realistic Australian business transactions for testing the ingest-sweep pipeline',
    version: '1.0.0',
    category: 'BANK_FEED',
    authMethod: 'API_KEY',
    capabilities: {
      canFetchTransactions: true,
      canPushEntries: false,
      canReceiveWebhooks: false,
      canFetchAccounts: false,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
  };
}
