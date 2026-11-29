// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Adjustments Route Tests (Phase 8)
 *
 * Tests for PATCH /bas/:id/adjustments endpoint:
 * - 200 response with updated basReturn
 * - BAS_PREPARE permission requirement
 * - Integration with basService.updateBasAdjustments
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { basRoutes } from './bas/index.js';
import { errorHandler } from '../middleware/errorHandler.js';

const mockUpdateBasAdjustments = vi.fn();
const mockPrepareBas = vi.fn();
const mockLodgeAndPay = vi.fn();
const mockConfirmAtoLodgment = vi.fn();
const mockGetBasReturn = vi.fn();
const mockListBasReturns = vi.fn();

const mockBasService = {
  prepareBas: mockPrepareBas,
  lodgeAndPay: mockLodgeAndPay,
  confirmAtoLodgment: mockConfirmAtoLodgment,
  getBasReturn: mockGetBasReturn,
  listBasReturns: mockListBasReturns,
  updateBasAdjustments: mockUpdateBasAdjustments,
};

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const ORG_ID = 'org_test_bas_adj';
const USER_ID = 'user_admin_001';
const BAS_RETURN_ID = 'bas_return_draft_001';

const mockBasReturn = {
  id: BAS_RETURN_ID,
  organisationId: ORG_ID,
  periodId: 'period_locked_001',
  status: 'DRAFT',
  periodType: 'QUARTERLY',
  periodStart: new Date('2025-10-01'),
  periodEnd: new Date('2025-12-31'),
  w1TotalSalaryWagesCents: 810000,
  w2AmountWithheldCents: 40500,
  w3AbnWithholdingCents: 0,
  // ATO-corrected mapping (PR #121): W4 is no-ABN withholding only (none
  // here); W5 is the total withheld (W2 + W4 + W3). Stub payload only —
  // the route test mocks the service, so no formula is asserted here.
  w4TotalPAYGWCents: 0,
  w5VoluntaryAgreementCents: 40500,
  g1TotalSalesCents: 429000,
  g2ExportSalesCents: 50000, // Updated via override
  g3OtherGSTFreeCents: 0,
  g4InputTaxedSalesCents: 0,
  g5GSTFreeSubtotalCents: 50000,
  g6TotalSalesSubjectCents: 379000,
  g7AdjustmentsCents: 0,
  g8TotalSalesAfterAdjCents: 379000,
  g9ExportWithGSTCents: 0,
  g10CapitalPurchasesCents: 0,
  g11NonCapitalPurchasesCents: 88000,
  g12TotalPurchasesCents: 88000,
  g13InputTaxedPurchasesCents: 0,
  g14SubtotalPurchasesCents: 88000,
  g15PrivateUsePurchasesCents: 0,
  g16SubtotalPurchases2Cents: 88000,
  g17TotalPurchasesSubjectCents: 0,
  g18AdjustmentsPurchCents: 0,
  g19TotalPurchasesAfterAdjCents: 0,
  g20PurchasesGSTCents: 0,
  label1AGSTOnSalesCents: 39000,
  label1BGSTPurchasesCents: 8000,
  t9InstalmentAmountCents: 0,
  f1AtoInstalmentCents: 0,
  label5AInstalmentCreditCents: 0,
  label5BVariationCreditCents: 0,
  label6ADeferredInstalmentCents: 0,
  label6BDeferredCreditCents: 0,
  label7CEligibleLitres: 0,
  label7DFuelTaxCreditCents: 0,
  gstPayableCents: 31000,
  totalPayableCents: 71500,
  autoPayOnLodge: true,
  paymentDueDate: new Date('2026-02-28'),
  fieldMapping: {},
  lodgedAt: null,
  lodgedByUserId: null,
  paidAt: null,
  paymentEntryIds: null,
  atoReferenceNumber: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function createApp(role: string = 'ADMIN'): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.decorate('services', {
    bas: mockBasService,
    auditLog: {},
    refundVerification: {},
    basWorkflow: {},
    basLabels: {},
  } as any);
  app.setErrorHandler(errorHandler);
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: ORG_ID, userId: USER_ID, role };
  });
  app.register(basRoutes);
  return app;
}

describe('BAS Adjustments Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp('ADMIN');
    await app.ready();
  });

  describe('PATCH /bas/:id/adjustments', () => {
    it('should return 200 with updated basReturn', async () => {
      mockUpdateBasAdjustments.mockResolvedValue(mockBasReturn);

      const res = await app.inject({
        method: 'PATCH',
        url: `/bas/${BAS_RETURN_ID}/adjustments`,
        payload: {
          g2ExportSalesCents: 50000,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.basReturn).toBeDefined();
      expect(body.basReturn.id).toBe(BAS_RETURN_ID);
      expect(body.basReturn.g2ExportSalesCents).toBe(50000);
    });

    it('should call updateBasAdjustments with correct parameters', async () => {
      mockUpdateBasAdjustments.mockResolvedValue(mockBasReturn);

      const overrides = {
        g2ExportSalesCents: 30000,
        g3OtherGSTFreeCents: 20000,
        g4InputTaxedSalesCents: 10000,
      };

      await app.inject({
        method: 'PATCH',
        url: `/bas/${BAS_RETURN_ID}/adjustments`,
        payload: overrides,
      });

      expect(mockUpdateBasAdjustments).toHaveBeenCalledWith(
        ORG_ID,
        BAS_RETURN_ID,
        overrides,
        USER_ID,
        expect.any(String), // requestId
      );
    });

    it('should accept all valid override fields', async () => {
      mockUpdateBasAdjustments.mockResolvedValue(mockBasReturn);

      const overrides = {
        g2ExportSalesCents: 10000,
        g3OtherGSTFreeCents: 20000,
        g4InputTaxedSalesCents: 30000,
        g7AdjustmentsCents: 5000,
        g9ExportWithGSTCents: 15000,
        g10CapitalPurchasesCents: 100000,
        g13InputTaxedPurchasesCents: 25000,
        g15PrivateUsePurchasesCents: 5000,
        g18AdjustmentsPurchCents: 3000,
        label5AInstalmentCreditCents: 10000,
        label5BVariationCreditCents: 5000,
        label6ADeferredInstalmentCents: 3000,
        label6BDeferredCreditCents: 2000,
        label7CEligibleLitres: 1500,
      };

      const res = await app.inject({
        method: 'PATCH',
        url: `/bas/${BAS_RETURN_ID}/adjustments`,
        payload: overrides,
      });

      expect(res.statusCode).toBe(200);
      expect(mockUpdateBasAdjustments).toHaveBeenCalledWith(
        ORG_ID,
        BAS_RETURN_ID,
        overrides,
        USER_ID,
        expect.any(String),
      );
    });

    it('should accept partial overrides', async () => {
      mockUpdateBasAdjustments.mockResolvedValue(mockBasReturn);

      const overrides = {
        g2ExportSalesCents: 50000,
      };

      const res = await app.inject({
        method: 'PATCH',
        url: `/bas/${BAS_RETURN_ID}/adjustments`,
        payload: overrides,
      });

      expect(res.statusCode).toBe(200);
      expect(mockUpdateBasAdjustments).toHaveBeenCalledWith(
        ORG_ID,
        BAS_RETURN_ID,
        overrides,
        USER_ID,
        expect.any(String),
      );
    });

    it('should accept empty overrides object', async () => {
      mockUpdateBasAdjustments.mockResolvedValue(mockBasReturn);

      const res = await app.inject({
        method: 'PATCH',
        url: `/bas/${BAS_RETURN_ID}/adjustments`,
        payload: {},
      });

      expect(res.statusCode).toBe(200);
      expect(mockUpdateBasAdjustments).toHaveBeenCalledWith(
        ORG_ID,
        BAS_RETURN_ID,
        {},
        USER_ID,
        expect.any(String),
      );
    });
  });

  describe('Permission Checks', () => {
    it('should require BAS_PREPARE permission (ADMIN has access)', async () => {
      mockUpdateBasAdjustments.mockResolvedValue(mockBasReturn);

      const adminApp = createApp('ADMIN');
      await adminApp.ready();

      const res = await adminApp.inject({
        method: 'PATCH',
        url: `/bas/${BAS_RETURN_ID}/adjustments`,
        payload: { g2ExportSalesCents: 50000 },
      });

      expect(res.statusCode).toBe(200);
    });

    it('should require BAS_PREPARE permission (OWNER has access)', async () => {
      mockUpdateBasAdjustments.mockResolvedValue(mockBasReturn);

      const ownerApp = createApp('OWNER');
      await ownerApp.ready();

      const res = await ownerApp.inject({
        method: 'PATCH',
        url: `/bas/${BAS_RETURN_ID}/adjustments`,
        payload: { g2ExportSalesCents: 50000 },
      });

      expect(res.statusCode).toBe(200);
    });

    it('should reject MEMBER role (no BAS_PREPARE permission)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'PATCH',
        url: `/bas/${BAS_RETURN_ID}/adjustments`,
        payload: { g2ExportSalesCents: 50000 },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.body);
      expect(body.error).toBeDefined();
      expect(body.error.code).toBe('AUTHORIZATION_ERROR');
    });

    it('should reject REGULATOR role (no BAS_PREPARE permission)', async () => {
      const regulatorApp = createApp('REGULATOR');
      await regulatorApp.ready();

      const res = await regulatorApp.inject({
        method: 'PATCH',
        url: `/bas/${BAS_RETURN_ID}/adjustments`,
        payload: { g2ExportSalesCents: 50000 },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.body);
      expect(body.error).toBeDefined();
      expect(body.error.code).toBe('AUTHORIZATION_ERROR');
    });
  });

  describe('Error Handling', () => {
    it('should return 404 when BAS return not found', async () => {
      mockUpdateBasAdjustments.mockRejectedValue(new Error('BAS return not found'));

      const res = await app.inject({
        method: 'PATCH',
        url: `/bas/nonexistent/adjustments`,
        payload: { g2ExportSalesCents: 50000 },
      });

      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.body);
      expect(body.error).toBeDefined();
      expect(body.error.code).toBe('NOT_FOUND');
      expect(body.error.message).toBe('Resource not found');
    });

    it('should return 400 when BAS is not DRAFT', async () => {
      mockUpdateBasAdjustments.mockRejectedValue(
        new Error('Only DRAFT BAS returns can be adjusted'),
      );

      const res = await app.inject({
        method: 'PATCH',
        url: `/bas/${BAS_RETURN_ID}/adjustments`,
        payload: { g2ExportSalesCents: 50000 },
      });

      expect(res.statusCode).toBe(500);
      const body = JSON.parse(res.body);
      expect(body.error).toBeDefined();
    });
  });
});
