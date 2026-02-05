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

// ATO connectors
export { STPConnector, BASConnector } from './ato/index.js';

// Utilities
export { normalizeTransaction, mapToLedgerEntry } from './utils/normalize.js';
