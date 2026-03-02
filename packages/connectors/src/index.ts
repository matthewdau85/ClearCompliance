// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearCompliance Connector Framework
 *
 * Provides the infrastructure for integrating with external systems:
 * - Bank feeds (Basiq, Open Banking)
 * - Accounting software (Xero, MYOB)
 * - Payroll systems
 * - ATO portal
 *
 * ## Quick Start
 *
 * ```typescript
 * import {
 *   connectorRegistry,
 *   BasiqConnector,
 *   XeroConnector,
 * } from '@clearcompliance/connectors';
 *
 * // Register connectors at startup
 * connectorRegistry.register('BASIQ', BasiqConnector.factory, BasiqConnector.info);
 * connectorRegistry.register('XERO', XeroConnector.factory, XeroConnector.info);
 *
 * // List available connectors
 * const available = connectorRegistry.list();
 *
 * // Create and use a connector
 * const connector = connectorRegistry.create('BASIQ', {
 *   credentials: { apiKey: 'xxx' },
 *   settings: { environment: 'production' }
 * });
 *
 * await connector.initialize(config);
 * const result = await connector.connect();
 *
 * if (result.status === 'CONNECTED') {
 *   const transactions = await connector.fetchTransactions({
 *     fromDate: new Date('2024-01-01'),
 *     toDate: new Date('2024-12-31')
 *   });
 * }
 * ```
 *
 * @module @clearcompliance/connectors
 */

// Types
export type {
  ConnectorType,
  AuthMethod,
  ConnectorStatus,
  HealthStatus,
  EncryptedCredentials,
  ConnectorConfig,
  ConnectionResult,
  FetchOptions,
  Transaction,
  TransactionPage,
  LedgerEntryPush,
  PushResult,
  WebhookPayload,
  AccountMapping,
  SyncResult,
  ConnectorCapabilities,
  ConnectorInfo,
  Connector,
  ConnectorFactory,
  ConnectorFactoryInfo,
} from './types.js';

// Registry
export {
  ConnectorRegistry,
  ConnectorError,
  connectorRegistry,
  type ConnectorErrorCode,
} from './registry.js';

// Base classes
export { BaseConnector, OAuthConnector } from './base.js';

// Bank feed connectors
export { BasiqConnector } from './bank/basiq.js';

// Accounting connectors
export { XeroConnector } from './accounting/xero.js';
export { MYOBConnector } from './accounting/myob.js';
export { QuickBooksConnector } from './accounting/quickbooks.js';
export { ReckonConnector } from './accounting/reckon.js';

// Payroll connectors
export { KeyPayConnector } from './payroll/keypay.js';
export { EmploymentHeroConnector } from './payroll/employment-hero.js';

// ATO connectors
export { STPConnector, BASConnector } from './ato/index.js';

// Big 4 bank connectors
export { ANZConnector, CBAConnector, WestpacConnector, NABConnector } from './bank/big4.js';

// POS connectors
export { SquareConnector } from './pos/square.js';
export { LightspeedConnector } from './pos/lightspeed.js';

// Payment connectors
export { PayToConnector } from './payments/payto.js';
export type { PayToMandateResult, PayToPaymentResult } from './payments/payto.js';

// Payment gateway abstraction
export { MockPaymentGateway } from './payments/mockGateway.js';
export type {
  PaymentGateway,
  PaymentMethod,
  PaymentRailStatus,
  InitiatePaymentRequest,
  InitiatePaymentResponse,
  QueryPaymentRequest,
  QueryPaymentResponse,
  VelocityCheckRequest,
  VelocityCheckResult,
} from './payments/gateway.js';

// Mock connectors
export { MockDataConnector } from './mock/mock-data.js';

// Utilities
export { normalizeTransaction, mapToLedgerEntry } from './utils/normalize.js';
