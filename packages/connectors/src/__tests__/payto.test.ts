// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PayToConnector Unit Tests
 */

import { describe, it, expect } from 'vitest';
import { PayToConnector } from '../payments/payto.js';
import type { ConnectorConfig } from '../types.js';

const validConfig: ConnectorConfig = {
  credentials: { apiKey: 'test-payto-key' },
  settings: {},
};

describe('PayToConnector', () => {
  describe('static info', () => {
    it('should return correct metadata', () => {
      const info = PayToConnector.info;
      expect(info.type).toBe('PAYTO');
      expect(info.name).toBe('PayTo (NPP Payments)');
      expect(info.description).toBe(
        'Australian NPP PayTo mandate-based payments for automatic BAS remittance via trust accounts. Supports Monoova and Zepto aggregators.',
      );
      expect(info.version).toBe('1.0.0');
      expect(info.category).toBe('PAYMENT_GATEWAY');
      expect(info.authMethod).toBe('API_KEY');
    });

    it('should have correct static capabilities', () => {
      const caps = PayToConnector.info.capabilities;
      expect(caps.canFetchTransactions).toBe(false);
      expect(caps.canPushEntries).toBe(false);
      expect(caps.canReceiveWebhooks).toBe(true);
      expect(caps.canFetchAccounts).toBe(false);
      expect(caps.canFetchContacts).toBe(false);
      expect(caps.supportsRealTimeSync).toBe(false);
    });
  });

  describe('factory', () => {
    it('should create a PayToConnector instance', () => {
      const connector = PayToConnector.factory(validConfig);
      expect(connector).toBeInstanceOf(PayToConnector);
      expect(connector.id).toBe('payto');
      expect(connector.name).toBe('PayTo (NPP Payments)');
      expect(connector.type).toBe('PAYMENT_GATEWAY');
      expect(connector.version).toBe('1.0.0');
    });
  });

  describe('initialize', () => {
    it('should initialize with valid config', async () => {
      const connector = new PayToConnector();
      await expect(connector.initialize(validConfig)).resolves.toBeUndefined();
    });

    it('should initialize with custom provider setting', async () => {
      const connector = new PayToConnector();
      await connector.initialize({
        credentials: { apiKey: 'key' },
        settings: { provider: 'ZEPTO' },
      });
      // No error means success; provider is stored internally
    });

    it('should reject initialization with missing credentials', async () => {
      const connector = new PayToConnector();
      await expect(
        connector.initialize({ credentials: undefined as any, settings: {} }),
      ).rejects.toThrow('Missing credentials');
    });
  });

  describe('connect', () => {
    it('should return CONNECTED status', async () => {
      const connector = new PayToConnector();
      const result = await connector.connect();
      expect(result).toEqual({ status: 'CONNECTED' });
    });
  });

  describe('disconnect', () => {
    it('should disconnect without error', async () => {
      const connector = new PayToConnector();
      await connector.initialize(validConfig);
      await connector.connect();
      await expect(connector.disconnect()).resolves.toBeUndefined();
    });
  });

  describe('createMandate', () => {
    it('should return a mandate with ACTIVE status', async () => {
      const connector = new PayToConnector();
      await connector.initialize(validConfig);

      const result = await connector.createMandate('063-000', '12345678', 500_00);

      expect(result.mandateId).toBeDefined();
      expect(result.mandateId).toMatch(/^PAYTO-/);
      expect(result.status).toBe('ACTIVE');
    });

    it('should include provider in mandateId', async () => {
      const connector = new PayToConnector();
      await connector.initialize({
        credentials: { apiKey: 'key' },
        settings: { provider: 'ZEPTO' },
      });

      const result = await connector.createMandate('063-000', '12345678', 100_00);

      expect(result.mandateId).toContain('PAYTO-ZEPTO-');
    });

    it('should default to MOCK provider in mandateId', async () => {
      const connector = new PayToConnector();
      await connector.initialize(validConfig);

      const result = await connector.createMandate('063-000', '12345678', 100_00);

      expect(result.mandateId).toContain('PAYTO-MOCK-');
    });
  });

  describe('submitPayment', () => {
    it('should return a settled payment result', async () => {
      const connector = new PayToConnector();
      await connector.initialize(validConfig);

      const mandate = await connector.createMandate('063-000', '12345678', 500_00);
      const result = await connector.submitPayment(mandate.mandateId, 250_00);

      expect(result.paymentRef).toBeDefined();
      expect(result.paymentRef).toMatch(/^PAY-/);
      expect(result.status).toBe('SETTLED');
      expect(result.settledAt).toBeInstanceOf(Date);
    });

    it('should include mandateId prefix in paymentRef', async () => {
      const connector = new PayToConnector();
      await connector.initialize(validConfig);

      const result = await connector.submitPayment('PAYTO-MOCK-12345', 100_00);

      expect(result.paymentRef).toContain('PAY-PAYTO-MOCK-1');
    });
  });

  describe('revokeMandate', () => {
    it('should revoke without error', async () => {
      const connector = new PayToConnector();
      await connector.initialize(validConfig);

      await expect(connector.revokeMandate('PAYTO-MOCK-12345')).resolves.toBeUndefined();
    });
  });

  describe('getCapabilities', () => {
    it('should return expected capabilities', () => {
      const connector = new PayToConnector();
      const caps = connector.getCapabilities();

      expect(caps).toEqual({
        canFetchTransactions: false,
        canPushEntries: false,
        canReceiveWebhooks: true,
        canFetchAccounts: false,
        canFetchContacts: false,
        supportsRealTimeSync: false,
      });
    });

    it('should return the same reference on repeated calls', () => {
      const connector = new PayToConnector();
      const caps1 = connector.getCapabilities();
      const caps2 = connector.getCapabilities();

      expect(caps1).toEqual(caps2);
      expect(caps1).toBe(caps2);
    });
  });

  describe('healthCheck', () => {
    it('should return healthy status', async () => {
      const connector = new PayToConnector();
      const health = await connector.healthCheck();

      expect(health.status).toBe('healthy');
      expect(health.lastCheck).toBeInstanceOf(Date);
    });
  });

  describe('fetchTransactions', () => {
    it('should return empty transactions', async () => {
      const connector = new PayToConnector();
      const result = await connector.fetchTransactions({
        fromDate: new Date('2026-01-01'),
        toDate: new Date('2026-01-31'),
      });

      expect(result.transactions).toEqual([]);
      expect(result.nextCursor).toBeNull();
    });
  });
});
