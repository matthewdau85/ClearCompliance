// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Connector Registry Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ConnectorRegistry, ConnectorError } from './registry.js';
import type {
  Connector,
  ConnectorConfig,
  ConnectorCapabilities,
  ConnectorInfo,
  ConnectionResult,
  FetchOptions,
  TransactionPage,
  HealthStatus,
} from './types.js';

// Mock connector for testing
class MockConnector implements Connector {
  readonly id = 'mock';
  readonly name = 'Mock Connector';
  readonly type = 'BANK_FEED' as const;
  readonly version = '1.0.0';

  private config: ConnectorConfig | null = null;

  async initialize(config: ConnectorConfig): Promise<void> {
    this.config = config;
  }

  async connect(): Promise<ConnectionResult> {
    return { status: 'CONNECTED' };
  }

  async disconnect(): Promise<void> {}

  async healthCheck(): Promise<HealthStatus> {
    return { status: 'healthy', lastCheck: new Date() };
  }

  async fetchTransactions(options: FetchOptions): Promise<TransactionPage> {
    return { transactions: [], nextCursor: null };
  }

  getCapabilities(): ConnectorCapabilities {
    return {
      canFetchTransactions: true,
      canPushEntries: false,
      canReceiveWebhooks: false,
      canFetchAccounts: false,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    };
  }
}

const mockConnectorInfo: ConnectorInfo = {
  type: 'mock',
  name: 'Mock Connector',
  description: 'A mock connector for testing',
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

const mockFactory = (config: ConnectorConfig): Connector => new MockConnector();

describe('ConnectorRegistry', () => {
  let registry: ConnectorRegistry;

  beforeEach(() => {
    registry = new ConnectorRegistry();
  });

  describe('register', () => {
    it('should register a connector', () => {
      registry.register('mock', mockFactory, mockConnectorInfo);

      expect(registry.has('mock')).toBe(true);
    });

    it('should throw if connector already registered', () => {
      registry.register('mock', mockFactory, mockConnectorInfo);

      expect(() => {
        registry.register('mock', mockFactory, mockConnectorInfo);
      }).toThrow(ConnectorError);
    });
  });

  describe('unregister', () => {
    it('should unregister a connector', () => {
      registry.register('mock', mockFactory, mockConnectorInfo);

      const result = registry.unregister('mock');

      expect(result).toBe(true);
      expect(registry.has('mock')).toBe(false);
    });

    it('should return false if connector not found', () => {
      const result = registry.unregister('nonexistent');

      expect(result).toBe(false);
    });
  });

  describe('create', () => {
    it('should create a connector instance', () => {
      registry.register('mock', mockFactory, mockConnectorInfo);

      const connector = registry.create('mock', {
        credentials: { apiKey: 'test' },
        settings: {},
      });

      expect(connector).toBeInstanceOf(MockConnector);
      expect(connector.id).toBe('mock');
    });

    it('should throw if connector not registered', () => {
      expect(() => {
        registry.create('nonexistent', {
          credentials: {},
          settings: {},
        });
      }).toThrow(ConnectorError);
    });
  });

  describe('list', () => {
    it('should list all registered connectors', () => {
      registry.register('mock', mockFactory, mockConnectorInfo);
      registry.register('mock2', mockFactory, {
        ...mockConnectorInfo,
        type: 'mock2',
        name: 'Mock Connector 2',
      });

      const list = registry.list();

      expect(list).toHaveLength(2);
      expect(list.map((c) => c.type)).toContain('mock');
      expect(list.map((c) => c.type)).toContain('mock2');
    });

    it('should return empty array if no connectors', () => {
      const list = registry.list();

      expect(list).toHaveLength(0);
    });
  });

  describe('listByCategory', () => {
    it('should filter connectors by category', () => {
      registry.register('mock', mockFactory, mockConnectorInfo);
      registry.register('accounting', mockFactory, {
        ...mockConnectorInfo,
        type: 'accounting',
        category: 'ACCOUNTING_SOFTWARE',
      });

      const bankFeeds = registry.listByCategory('BANK_FEED');
      const accounting = registry.listByCategory('ACCOUNTING_SOFTWARE');

      expect(bankFeeds).toHaveLength(1);
      expect(bankFeeds[0].type).toBe('mock');
      expect(accounting).toHaveLength(1);
      expect(accounting[0].type).toBe('accounting');
    });
  });

  describe('getInfo', () => {
    it('should return connector info', () => {
      registry.register('mock', mockFactory, mockConnectorInfo);

      const info = registry.getInfo('mock');

      expect(info).toBeDefined();
      expect(info?.name).toBe('Mock Connector');
    });

    it('should return undefined for unknown connector', () => {
      const info = registry.getInfo('nonexistent');

      expect(info).toBeUndefined();
    });
  });

  describe('types', () => {
    it('should return all registered types', () => {
      registry.register('mock', mockFactory, mockConnectorInfo);
      registry.register('mock2', mockFactory, {
        ...mockConnectorInfo,
        type: 'mock2',
      });

      const types = registry.types();

      expect(types).toContain('mock');
      expect(types).toContain('mock2');
    });
  });

  describe('clear', () => {
    it('should remove all connectors', () => {
      registry.register('mock', mockFactory, mockConnectorInfo);
      registry.register('mock2', mockFactory, {
        ...mockConnectorInfo,
        type: 'mock2',
      });

      registry.clear();

      expect(registry.list()).toHaveLength(0);
    });
  });
});

describe('ConnectorError', () => {
  it('should include connector type in message', () => {
    const error = new ConnectorError('Test error', 'test-connector');

    expect(error.message).toContain('test-connector');
    expect(error.connectorType).toBe('test-connector');
  });

  it('should include error code', () => {
    const error = new ConnectorError('Auth failed', 'test-connector', 'AUTHENTICATION_FAILED');

    expect(error.code).toBe('AUTHENTICATION_FAILED');
  });
});
