// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { QuickBooksConnector } from './accounting/quickbooks.js';
import { ReckonConnector } from './accounting/reckon.js';
import { KeyPayConnector } from './payroll/keypay.js';
import { EmploymentHeroConnector } from './payroll/employment-hero.js';
import { ANZConnector, CBAConnector, WestpacConnector, NABConnector } from './bank/big4.js';

describe('Connector Static Info', () => {
  describe('QuickBooksConnector', () => {
    it('should have correct static info', () => {
      const info = QuickBooksConnector.info;
      expect(info.type).toBe('quickbooks');
      expect(info.name).toBe('QuickBooks Online');
      expect(info.category).toBe('ACCOUNTING_SOFTWARE');
      expect(info.authMethod).toBe('OAUTH2');
      expect(info.version).toBe('1.0.0');
      expect(info.capabilities.canFetchTransactions).toBe(true);
      expect(info.capabilities.canPushEntries).toBe(true);
      expect(info.logoUrl).toBe('/connectors/quickbooks.svg');
    });

    it('should create connector via factory', () => {
      const connector = QuickBooksConnector.factory({
        credentials: { clientId: 'qb-id', clientSecret: 'qb-secret' },
        settings: {},
      });
      expect(connector.id).toBe('quickbooks');
      expect(connector.name).toBe('QuickBooks Online');
      expect(connector.type).toBe('ACCOUNTING_SOFTWARE');
    });

    it('should reject initialization with missing credentials', async () => {
      const connector = new QuickBooksConnector();
      await expect(connector.initialize({ credentials: {}, settings: {} })).rejects.toThrow(
        'QuickBooks requires clientId and clientSecret',
      );
    });
  });

  describe('ReckonConnector', () => {
    it('should have correct static info', () => {
      const info = ReckonConnector.info;
      expect(info.type).toBe('reckon');
      expect(info.name).toBe('Reckon One');
      expect(info.category).toBe('ACCOUNTING_SOFTWARE');
      expect(info.authMethod).toBe('API_KEY');
    });

    it('should create connector via factory', () => {
      const connector = ReckonConnector.factory({
        credentials: { apiKey: 'reckon-key' },
        settings: {},
      });
      expect(connector.id).toBe('reckon');
      expect(connector.type).toBe('ACCOUNTING_SOFTWARE');
    });

    it('should reject initialization with missing API key', async () => {
      const connector = new ReckonConnector();
      await expect(connector.initialize({ credentials: {}, settings: {} })).rejects.toThrow(
        'Reckon requires an API key',
      );
    });
  });

  describe('KeyPayConnector', () => {
    it('should have correct static info', () => {
      const info = KeyPayConnector.info;
      expect(info.type).toBe('keypay');
      expect(info.name).toBe('KeyPay Payroll');
      expect(info.category).toBe('PAYROLL_SYSTEM');
      expect(info.authMethod).toBe('API_KEY');
      expect(info.capabilities.canFetchTransactions).toBe(true);
      expect(info.capabilities.canPushEntries).toBe(false);
    });

    it('should create connector via factory', () => {
      const connector = KeyPayConnector.factory({
        credentials: { apiKey: 'kp-key' },
        settings: {},
      });
      expect(connector.id).toBe('keypay');
      expect(connector.name).toBe('KeyPay Payroll');
      expect(connector.type).toBe('PAYROLL_SYSTEM');
    });

    it('should reject initialization with missing API key', async () => {
      const connector = new KeyPayConnector();
      await expect(connector.initialize({ credentials: {}, settings: {} })).rejects.toThrow(
        'KeyPay requires an API key',
      );
    });

    it('should report correct capabilities', () => {
      const connector = KeyPayConnector.factory({
        credentials: { apiKey: 'key' },
        settings: {},
      });
      const caps = connector.getCapabilities();
      expect(caps.canFetchTransactions).toBe(true);
      expect(caps.canPushEntries).toBe(false);
      expect(caps.canReceiveWebhooks).toBe(true);
    });
  });

  describe('EmploymentHeroConnector', () => {
    it('should have correct static info', () => {
      const info = EmploymentHeroConnector.info;
      expect(info.type).toBe('employment-hero');
      expect(info.name).toBe('Employment Hero');
      expect(info.category).toBe('PAYROLL_SYSTEM');
      expect(info.authMethod).toBe('OAUTH2');
    });

    it('should create connector via factory', () => {
      const connector = EmploymentHeroConnector.factory({
        credentials: { clientId: 'eh-id', clientSecret: 'eh-secret' },
        settings: {},
      });
      expect(connector.id).toBe('employment-hero');
      expect(connector.type).toBe('PAYROLL_SYSTEM');
    });

    it('should reject initialization with missing credentials', async () => {
      const connector = new EmploymentHeroConnector();
      await expect(connector.initialize({ credentials: {}, settings: {} })).rejects.toThrow(
        'Employment Hero requires clientId and clientSecret',
      );
    });
  });

  describe('Big 4 Bank Connectors', () => {
    describe('ANZConnector', () => {
      it('should have correct static info', () => {
        const info = ANZConnector.info;
        expect(info.type).toBe('bank-anz');
        expect(info.name).toBe('ANZ Bank');
        expect(info.category).toBe('BANK_FEED');
        expect(info.authMethod).toBe('API_KEY');
      });

      it('should create connector via factory', () => {
        const connector = ANZConnector.factory({
          credentials: { apiKey: 'basiq-key' },
          settings: {},
        });
        expect(connector.id).toBe('bank-anz');
        expect(connector.type).toBe('BANK_FEED');
      });

      it('should reject initialization with missing API key', async () => {
        const connector = new ANZConnector();
        await expect(connector.initialize({ credentials: {}, settings: {} })).rejects.toThrow(
          'ANZ Bank requires a Basiq API key',
        );
      });
    });

    describe('CBAConnector', () => {
      it('should have correct static info', () => {
        const info = CBAConnector.info;
        expect(info.type).toBe('bank-cba');
        expect(info.name).toBe('Commonwealth Bank');
        expect(info.category).toBe('BANK_FEED');
      });

      it('should create connector via factory', () => {
        const connector = CBAConnector.factory({
          credentials: { apiKey: 'basiq-key' },
          settings: {},
        });
        expect(connector.id).toBe('bank-cba');
      });
    });

    describe('WestpacConnector', () => {
      it('should have correct static info', () => {
        const info = WestpacConnector.info;
        expect(info.type).toBe('bank-westpac');
        expect(info.name).toBe('Westpac');
        expect(info.category).toBe('BANK_FEED');
      });

      it('should create connector via factory', () => {
        const connector = WestpacConnector.factory({
          credentials: { apiKey: 'basiq-key' },
          settings: {},
        });
        expect(connector.id).toBe('bank-westpac');
      });
    });

    describe('NABConnector', () => {
      it('should have correct static info', () => {
        const info = NABConnector.info;
        expect(info.type).toBe('bank-nab');
        expect(info.name).toBe('NAB');
        expect(info.category).toBe('BANK_FEED');
      });

      it('should create connector via factory', () => {
        const connector = NABConnector.factory({
          credentials: { apiKey: 'basiq-key' },
          settings: {},
        });
        expect(connector.id).toBe('bank-nab');
      });
    });

    it('all Big 4 connectors should have same capabilities', () => {
      const connectors = [
        ANZConnector.factory({ credentials: { apiKey: 'k' }, settings: {} }),
        CBAConnector.factory({ credentials: { apiKey: 'k' }, settings: {} }),
        WestpacConnector.factory({ credentials: { apiKey: 'k' }, settings: {} }),
        NABConnector.factory({ credentials: { apiKey: 'k' }, settings: {} }),
      ];

      for (const connector of connectors) {
        const caps = connector.getCapabilities();
        expect(caps.canFetchTransactions).toBe(true);
        expect(caps.canPushEntries).toBe(false);
        expect(caps.canReceiveWebhooks).toBe(false);
        expect(caps.canFetchAccounts).toBe(true);
        expect(caps.canFetchContacts).toBe(false);
        expect(caps.supportsRealTimeSync).toBe(false);
      }
    });
  });
});
