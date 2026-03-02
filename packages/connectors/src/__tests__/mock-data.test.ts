// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, beforeEach } from 'vitest';
import { MockDataConnector } from '../mock/mock-data.js';
import type { ConnectorConfig } from '../types.js';

describe('MockDataConnector', () => {
  let connector: MockDataConnector;

  beforeEach(async () => {
    connector = new MockDataConnector();
  });

  describe('lifecycle', () => {
    it('initializes with default settings', async () => {
      await connector.initialize({
        credentials: {},
        settings: {},
      });
      expect(connector.id).toBe('mock-data');
      expect(connector.name).toBe('Mock Data Generator');
      expect(connector.type).toBe('BANK_FEED');
    });

    it('connects successfully', async () => {
      await connector.initialize({ credentials: {}, settings: {} });
      const result = await connector.connect();
      expect(result.status).toBe('CONNECTED');
    });

    it('disconnects without error', async () => {
      await connector.initialize({ credentials: {}, settings: {} });
      await expect(connector.disconnect()).resolves.not.toThrow();
    });

    it('health check returns healthy', async () => {
      await connector.initialize({ credentials: {}, settings: {} });
      const health = await connector.healthCheck();
      expect(health.status).toBe('healthy');
    });

    it('reports correct capabilities', () => {
      const caps = connector.getCapabilities();
      expect(caps.canFetchTransactions).toBe(true);
      expect(caps.canPushEntries).toBe(false);
      expect(caps.canReceiveWebhooks).toBe(false);
    });
  });

  describe('fetchTransactions', () => {
    const fromDate = new Date('2026-01-01');
    const toDate = new Date('2026-01-31');

    beforeEach(async () => {
      await connector.initialize({ credentials: {}, settings: { seed: 12345 } });
    });

    it('returns the configured number of transactions', async () => {
      const result = await connector.fetchTransactions({ fromDate, toDate });
      expect(result.transactions).toHaveLength(15); // default
      expect(result.nextCursor).toBeNull();
      expect(result.totalCount).toBe(15);
    });

    it('respects custom transactionsPerSync setting', async () => {
      const custom = new MockDataConnector();
      await custom.initialize({
        credentials: {},
        settings: { transactionsPerSync: 5, seed: 99 },
      });
      const result = await custom.fetchTransactions({ fromDate, toDate });
      expect(result.transactions).toHaveLength(5);
    });

    it('respects limit option', async () => {
      const result = await connector.fetchTransactions({ fromDate, toDate, limit: 3 });
      expect(result.transactions).toHaveLength(3);
    });

    it('generates transactions within the date range', async () => {
      const result = await connector.fetchTransactions({ fromDate, toDate });
      for (const tx of result.transactions) {
        expect(tx.date.getTime()).toBeGreaterThanOrEqual(fromDate.getTime());
        expect(tx.date.getTime()).toBeLessThanOrEqual(toDate.getTime());
      }
    });

    it('transactions are sorted by date', async () => {
      const result = await connector.fetchTransactions({ fromDate, toDate });
      for (let i = 1; i < result.transactions.length; i++) {
        expect(result.transactions[i]!.date.getTime()).toBeGreaterThanOrEqual(
          result.transactions[i - 1]!.date.getTime(),
        );
      }
    });

    it('transactions have required fields', async () => {
      const result = await connector.fetchTransactions({ fromDate, toDate });
      for (const tx of result.transactions) {
        expect(tx.externalId).toBeTruthy();
        expect(tx.description).toBeTruthy();
        expect(tx.category).toBeTruthy();
        expect(typeof tx.amountCents).toBe('number');
        expect(tx.amountCents).not.toBe(0);
        expect(tx.externalAccountId).toBe('mock-operating-001');
        expect(tx.metadata).toHaveProperty('source', 'mock-data-connector');
      }
    });

    it('generates deterministic output with same seed', async () => {
      const c1 = new MockDataConnector();
      await c1.initialize({ credentials: {}, settings: { seed: 42 } });
      const r1 = await c1.fetchTransactions({ fromDate, toDate });

      const c2 = new MockDataConnector();
      await c2.initialize({ credentials: {}, settings: { seed: 42 } });
      const r2 = await c2.fetchTransactions({ fromDate, toDate });

      expect(r1.transactions.map((t) => t.externalId)).toEqual(
        r2.transactions.map((t) => t.externalId),
      );
      expect(r1.transactions.map((t) => t.amountCents)).toEqual(
        r2.transactions.map((t) => t.amountCents),
      );
    });

    it('generates different output with different seeds', async () => {
      const c1 = new MockDataConnector();
      await c1.initialize({ credentials: {}, settings: { seed: 1 } });
      const r1 = await c1.fetchTransactions({ fromDate, toDate });

      const c2 = new MockDataConnector();
      await c2.initialize({ credentials: {}, settings: { seed: 2 } });
      const r2 = await c2.fetchTransactions({ fromDate, toDate });

      // Amounts should differ (statistically near-certain)
      const amounts1 = r1.transactions.map((t) => t.amountCents);
      const amounts2 = r2.transactions.map((t) => t.amountCents);
      expect(amounts1).not.toEqual(amounts2);
    });

    it('generates mix of categories', async () => {
      const big = new MockDataConnector();
      await big.initialize({
        credentials: {},
        settings: { transactionsPerSync: 50, seed: 100 },
      });
      const result = await big.fetchTransactions({ fromDate, toDate });
      const categories = new Set(result.transactions.map((t) => t.category));
      // Should have at least 3 different categories in 50 transactions
      expect(categories.size).toBeGreaterThanOrEqual(3);
    });
  });

  describe('static members', () => {
    it('factory creates an instance', () => {
      const instance = MockDataConnector.factory({ credentials: {}, settings: {} });
      expect(instance).toBeInstanceOf(MockDataConnector);
    });

    it('info has correct type', () => {
      expect(MockDataConnector.info.type).toBe('MOCK_DATA');
      expect(MockDataConnector.info.category).toBe('BANK_FEED');
      expect(MockDataConnector.info.capabilities.canFetchTransactions).toBe(true);
    });
  });
});
