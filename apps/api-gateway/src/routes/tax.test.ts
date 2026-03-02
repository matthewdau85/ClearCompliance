// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { taxRoutes } from './tax.js';

const mockCalculate = vi.fn();
const mockListPlugins = vi.fn();
const mockGetEffectivePlugin = vi.fn();

vi.mock('../services/taxCalculationService.js', () => ({
  TaxCalculationService: vi.fn().mockImplementation(function () {
    return {
      calculate: mockCalculate,
      listPlugins: mockListPlugins,
      getEffectivePlugin: mockGetEffectivePlugin,
    };
  }),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

function createApp(): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: 'org-1', userId: 'user-1', role: 'ADMIN' };
  });
  app.register(taxRoutes);
  return app;
}

const mockCalculation = {
  taxType: 'PAYGW',
  inputAmountCents: 500000,
  taxAmountCents: 150000,
  resultAmountCents: 350000,
  effectiveRate: 0.3,
  pluginId: 'au-fy2025',
  calculatedAt: new Date().toISOString(),
  details: { bracket: '32.5%', marginalRate: 0.325 },
};

describe('Tax Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  describe('POST /tax/calculate', () => {
    it('calculates PAYGW tax', async () => {
      mockCalculate.mockResolvedValue(mockCalculation);

      const res = await app.inject({
        method: 'POST',
        url: '/tax/calculate',
        payload: {
          taxType: 'PAYGW',
          amountCents: 500000,
          effectiveDate: '2026-01-15T00:00:00.000Z',
          options: { payPeriod: 'MONTHLY', claimsTaxFreeThreshold: true },
        },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.calculation.taxType).toBe('PAYGW');
      expect(body.calculation.taxAmountCents).toBe(150000);
    });

    it('calculates FBT', async () => {
      const fbtResult = {
        ...mockCalculation,
        taxType: 'FBT',
        inputAmountCents: 1000000,
        taxAmountCents: 977694,
        resultAmountCents: 2080200,
        effectiveRate: 0.977694,
      };
      mockCalculate.mockResolvedValue(fbtResult);

      const res = await app.inject({
        method: 'POST',
        url: '/tax/calculate',
        payload: {
          taxType: 'FBT',
          amountCents: 1000000,
          effectiveDate: '2026-01-15T00:00:00.000Z',
          options: { grossUpType: 1 },
        },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.calculation.taxType).toBe('FBT');
      expect(body.calculation.taxAmountCents).toBe(977694);
    });

    it('calculates GST', async () => {
      const gstResult = {
        ...mockCalculation,
        taxType: 'GST',
        inputAmountCents: 110000,
        taxAmountCents: 10000,
        resultAmountCents: 100000,
        effectiveRate: 0.1,
      };
      mockCalculate.mockResolvedValue(gstResult);

      const res = await app.inject({
        method: 'POST',
        url: '/tax/calculate',
        payload: {
          taxType: 'GST',
          amountCents: 110000,
          effectiveDate: '2026-01-15T00:00:00.000Z',
          options: { isGstInclusive: true },
        },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).calculation.taxType).toBe('GST');
    });
  });

  describe('GET /tax/plugins', () => {
    it('returns list of available plugins', async () => {
      mockListPlugins.mockReturnValue([
        {
          id: 'au-fy2025',
          name: 'AU FY2025',
          version: '1.0.0',
          jurisdiction: 'AU',
          effectiveFrom: '2024-07-01',
          effectiveTo: '2025-06-30',
          taxTypes: ['PAYGW', 'GST', 'SUPER'],
        },
      ]);

      const res = await app.inject({ method: 'GET', url: '/tax/plugins' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.plugins).toHaveLength(1);
      expect(body.plugins[0].jurisdiction).toBe('AU');
    });
  });

  describe('GET /tax/plugins/effective', () => {
    it('returns effective plugin for date', async () => {
      mockGetEffectivePlugin.mockReturnValue({
        manifest: {
          id: 'au-fy2025',
          name: 'AU FY2025',
          version: '1.0.0',
          jurisdiction: 'AU',
          effectiveFrom: '2024-07-01',
          effectiveTo: '2025-06-30',
          taxTypes: ['PAYGW', 'GST', 'SUPER'],
        },
        gstConfig: { standardRate: 0.1 },
        superConfig: { guaranteeRate: 0.115 },
      });

      const res = await app.inject({
        method: 'GET',
        url: '/tax/plugins/effective?jurisdiction=AU&date=2025-01-01',
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.plugin.id).toBe('au-fy2025');
      expect(body.plugin.gstRate).toBe(0.1);
    });

    it('returns 404 when no plugin found', async () => {
      mockGetEffectivePlugin.mockReturnValue(null);

      const res = await app.inject({
        method: 'GET',
        url: '/tax/plugins/effective?jurisdiction=NZ&date=2025-01-01',
      });
      expect(res.statusCode).toBe(404);
    });
  });

  describe('POST /tax/calculate/batch', () => {
    it('calculates multiple taxes in batch', async () => {
      mockCalculate
        .mockResolvedValueOnce({ ...mockCalculation, taxType: 'PAYGW' })
        .mockResolvedValueOnce({ ...mockCalculation, taxType: 'GST', taxAmountCents: 10000 });

      const res = await app.inject({
        method: 'POST',
        url: '/tax/calculate/batch',
        payload: {
          calculations: [
            { taxType: 'PAYGW', amountCents: 500000, effectiveDate: '2026-01-15T00:00:00.000Z' },
            { taxType: 'GST', amountCents: 110000, effectiveDate: '2026-01-15T00:00:00.000Z' },
          ],
        },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.calculations).toHaveLength(2);
    });
  });
});
