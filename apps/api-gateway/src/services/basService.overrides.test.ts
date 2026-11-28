// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Service Override Tests (Phase 8)
 *
 * Tests for the updateBasAdjustments method:
 * - Validation (not found, status checks)
 * - Override field updates
 * - Derived field recalculation (G5, G6, G8, G12-G20)
 * - Label 9 recalculation with credits
 * - Audit log creation
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

import { BasService, type BasOverrides } from './basService.js';
import type { PrismaClient } from '@prisma/client';

const mockOrganisationId = 'org_test_overrides';
const mockUserId = 'user_owner_001';
const mockBasReturnId = 'bas_return_draft_001';

const mockDraftBasReturn = {
  id: mockBasReturnId,
  organisationId: mockOrganisationId,
  periodId: 'period_locked_001',
  status: 'DRAFT',
  periodType: 'QUARTERLY',
  periodStart: new Date('2025-10-01'),
  periodEnd: new Date('2025-12-31'),

  // PAYGW fields (fixed, not affected by overrides)
  w1TotalSalaryWagesCents: 810000,
  w2AmountWithheldCents: 40500,
  w3AbnWithholdingCents: 0,
  w4TotalPAYGWCents: 40500,
  w5VoluntaryAgreementCents: 0,

  // GST base fields (auto-calculated from ledger)
  g1TotalSalesCents: 429000, // 1A × 11 = 39000 × 11
  label1AGSTOnSalesCents: 39000,
  g11NonCapitalPurchasesCents: 88000, // 1B × 11 = 8000 × 11
  label1BGSTPurchasesCents: 8000,

  // GST override fields (initially zero)
  g2ExportSalesCents: 0,
  g3OtherGSTFreeCents: 0,
  g4InputTaxedSalesCents: 0,
  g7AdjustmentsCents: 0,
  g9ExportWithGSTCents: 0,
  g10CapitalPurchasesCents: 0,
  g13InputTaxedPurchasesCents: 0,
  g15PrivateUsePurchasesCents: 0,
  g18AdjustmentsPurchCents: 0,

  // Derived fields (will be recalculated)
  // Consistent with prepareBas: g14=0 (no override), g16=0, g17=g12=88000,
  // g19=88000, g20=round(88000/11)=8000 — matches label1B.
  g5GSTFreeSubtotalCents: 0,
  g6TotalSalesSubjectCents: 429000,
  g8TotalSalesAfterAdjCents: 429000,
  g12TotalPurchasesCents: 88000,
  g14SubtotalPurchasesCents: 0,
  g16SubtotalPurchases2Cents: 0,
  g17TotalPurchasesSubjectCents: 88000,
  g19TotalPurchasesAfterAdjCents: 88000,
  g20PurchasesGSTCents: 8000,

  // PAYG/FBT fields
  t1InstalmentIncomeCents: 0,
  t2InstalmentRateBasisPts: 0,
  t3VariedRateBasisPts: 0,
  t4ReasonCode: '',
  t7AtoAmountCents: 0,
  t8EstimatedTaxCents: 0,
  t9VariedAmountCents: 0,
  t11CalculatedCents: 0,
  label5APayableCents: 0,
  f1AtoInstalmentCents: 0,
  f2EstimatedTotalFBTCents: 0,
  f3VariedAmountCents: 0,
  f4ReasonCode: '',

  // Credit fields (initially zero)
  label5AInstalmentCreditCents: 0,
  label5BVariationCreditCents: 0,
  label6ADeferredInstalmentCents: 0,
  label6BDeferredCreditCents: 0,
  label7CEligibleLitres: 0,
  label7DFuelTaxCreditCents: 0,

  // WET / LCT fields (initially zero)
  label1CNetWETPayableCents: 0,
  label7ALCTPayableCents: 0,
  label7BLCTRefundableCents: 0,

  // Calculated totals
  gstPayableCents: 31000, // 1A - 1B = 39000 - 8000
  totalPayableCents: 71500, // gstPayable + W4 = 31000 + 40500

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

const mockLodgedBasReturn = {
  ...mockDraftBasReturn,
  id: 'bas_return_lodged_001',
  status: 'LODGED',
  lodgedAt: new Date(),
  lodgedByUserId: mockUserId,
};

function createMockPrisma(overrides?: {
  basReturn?: {
    findFirst?: ReturnType<typeof vi.fn>;
    update?: ReturnType<typeof vi.fn>;
  };
  auditLog?: {
    create?: ReturnType<typeof vi.fn>;
  };
}): PrismaClient {
  const basReturnUpdateMock =
    overrides?.basReturn?.update ??
    vi.fn().mockImplementation((args) => ({
      ...mockDraftBasReturn,
      ...args.data,
      updatedAt: new Date(),
    }));

  const prisma: Record<string, any> = {
    basReturn: {
      findFirst: overrides?.basReturn?.findFirst ?? vi.fn().mockResolvedValue(mockDraftBasReturn),
      update: basReturnUpdateMock,
    },
    auditLog: {
      create: overrides?.auditLog?.create ?? vi.fn().mockResolvedValue({ id: 'audit_001' }),
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
    },
    $executeRaw: vi.fn().mockResolvedValue(0),
  };

  return prisma as unknown as PrismaClient;
}

describe('BasService - updateBasAdjustments', () => {
  describe('Validation', () => {
    it('should throw if BAS return not found', async () => {
      const prisma = createMockPrisma({
        basReturn: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      await expect(
        service.updateBasAdjustments(mockOrganisationId, 'nonexistent', {}, mockUserId),
      ).rejects.toThrow('BAS return not found');
    });

    it('should throw if BAS is not DRAFT status', async () => {
      const prisma = createMockPrisma({
        basReturn: { findFirst: vi.fn().mockResolvedValue(mockLodgedBasReturn) },
      });
      const service = new BasService(prisma);

      await expect(
        service.updateBasAdjustments(
          mockOrganisationId,
          'bas_return_lodged_001',
          { g2ExportSalesCents: 10000 },
          mockUserId,
        ),
      ).rejects.toThrow('Only DRAFT BAS returns can be adjusted');
    });
  });

  describe('Override Field Updates', () => {
    it('should update g2ExportSalesCents and recalculate G5, G6', async () => {
      const updateMock = vi.fn().mockImplementation((args) => ({
        ...mockDraftBasReturn,
        ...args.data,
      }));

      const prisma = createMockPrisma({
        basReturn: { update: updateMock },
      });
      const service = new BasService(prisma);

      const overrides: BasOverrides = {
        g2ExportSalesCents: 50000, // $500 export sales
      };

      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        overrides,
        mockUserId,
      );

      expect(updateMock).toHaveBeenCalledTimes(1);
      const updateData = updateMock.mock.calls[0][0].data;

      // Check override field
      expect(updateData.g2ExportSalesCents).toBe(50000);

      // Check derived fields
      // G5 = G2 + G3 + G4 = 50000 + 0 + 0 = 50000
      expect(updateData.g5GSTFreeSubtotalCents).toBe(50000);
      // G6 = G1 - G5 = 429000 - 50000 = 379000
      expect(updateData.g6TotalSalesSubjectCents).toBe(379000);
      // G8 = G6 + G7 = 379000 + 0 = 379000
      expect(updateData.g8TotalSalesAfterAdjCents).toBe(379000);
    });

    it('should update multiple override fields and recalculate correctly', async () => {
      const updateMock = vi.fn().mockImplementation((args) => ({
        ...mockDraftBasReturn,
        ...args.data,
      }));

      const prisma = createMockPrisma({
        basReturn: { update: updateMock },
      });
      const service = new BasService(prisma);

      const overrides: BasOverrides = {
        g2ExportSalesCents: 30000, // $300
        g3OtherGSTFreeCents: 20000, // $200
        g4InputTaxedSalesCents: 10000, // $100
        g7AdjustmentsCents: 5000, // $50
      };

      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        overrides,
        mockUserId,
      );

      const updateData = updateMock.mock.calls[0][0].data;

      // G5 = G2 + G3 + G4 = 30000 + 20000 + 10000 = 60000
      expect(updateData.g5GSTFreeSubtotalCents).toBe(60000);
      // G6 = G1 - G5 = 429000 - 60000 = 369000
      expect(updateData.g6TotalSalesSubjectCents).toBe(369000);
      // G8 = G6 + G7 = 369000 + 5000 = 374000
      expect(updateData.g8TotalSalesAfterAdjCents).toBe(374000);
    });

    it('should update purchase-side overrides and recalculate G12-G20', async () => {
      const updateMock = vi.fn().mockImplementation((args) => ({
        ...mockDraftBasReturn,
        ...args.data,
      }));

      const prisma = createMockPrisma({
        basReturn: { update: updateMock },
      });
      const service = new BasService(prisma);

      const overrides: BasOverrides = {
        g10CapitalPurchasesCents: 100000, // $1,000
        g13InputTaxedPurchasesCents: 20000, // $200
        g15PrivateUsePurchasesCents: 10000, // $100
        g18AdjustmentsPurchCents: 5000, // $50
      };

      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        overrides,
        mockUserId,
      );

      const updateData = updateMock.mock.calls[0][0].data;

      // G12 = G10 + G11 = 100000 + 88000 = 188000
      expect(updateData.g12TotalPurchasesCents).toBe(188000);
      // G14 = overrides.g14PurchasesNoGSTCents ?? basReturn.g14SubtotalPurchasesCents = 0
      expect(updateData.g14SubtotalPurchasesCents).toBe(0);
      // G16 = G13 + G14 + G15 = 20000 + 0 + 10000 = 30000
      expect(updateData.g16SubtotalPurchases2Cents).toBe(30000);
      // G17 = G12 - G16 = 188000 - 30000 = 158000
      expect(updateData.g17TotalPurchasesSubjectCents).toBe(158000);
      // G19 = G17 + G18 = 158000 + 5000 = 163000
      expect(updateData.g19TotalPurchasesAfterAdjCents).toBe(163000);
      // G20 = Math.round(G19 / 11) = Math.round(163000 / 11) = 14818
      expect(updateData.g20PurchasesGSTCents).toBe(14818);
    });
  });

  describe('Label 9 Recalculation', () => {
    it('should recalculate Label 9 with credit fields (5A, 5B)', async () => {
      const updateMock = vi.fn().mockImplementation((args) => ({
        ...mockDraftBasReturn,
        ...args.data,
      }));

      const prisma = createMockPrisma({
        basReturn: { update: updateMock },
      });
      const service = new BasService(prisma);

      const overrides: BasOverrides = {
        label5AInstalmentCreditCents: 10000, // $100 credit
        label5BVariationCreditCents: 5000, // $50 credit
      };

      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        overrides,
        mockUserId,
      );

      const updateData = updateMock.mock.calls[0][0].data;

      // Label 9 = gstPayable + W4 + T9 + F1 - 5A - 5B - 6A - 6B - 7D
      // = 31000 + 40500 + 0 + 0 - 10000 - 5000 - 0 - 0 - 0 = 56500
      expect(updateData.totalPayableCents).toBe(56500);
    });

    it('should recalculate Label 9 with all credit types', async () => {
      const updateMock = vi.fn().mockImplementation((args) => ({
        ...mockDraftBasReturn,
        ...args.data,
      }));

      const prisma = createMockPrisma({
        basReturn: { update: updateMock },
      });
      const service = new BasService(prisma);

      const overrides: BasOverrides = {
        label5AInstalmentCreditCents: 10000,
        label5BVariationCreditCents: 5000,
        label6ADeferredInstalmentCents: 3000,
        label6BDeferredCreditCents: 2000,
      };

      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        overrides,
        mockUserId,
      );

      const updateData = updateMock.mock.calls[0][0].data;

      // Label 9 = 31000 + 40500 - 10000 - 5000 - 3000 - 2000 - 0 = 51500
      expect(updateData.totalPayableCents).toBe(51500);
    });

    it('should update fuel tax eligible litres field', async () => {
      const updateMock = vi.fn().mockImplementation((args) => ({
        ...mockDraftBasReturn,
        ...args.data,
      }));

      const prisma = createMockPrisma({
        basReturn: { update: updateMock },
      });
      const service = new BasService(prisma);

      const overrides: BasOverrides = {
        label7CEligibleLitres: 1500, // 1500 litres
      };

      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        overrides,
        mockUserId,
      );

      const updateData = updateMock.mock.calls[0][0].data;

      expect(updateData.label7CEligibleLitres).toBe(1500);
    });
  });

  describe('T/F Field Overrides', () => {
    it('should recalculate T4/T9 and update Label 9 when T1/T2 provided', async () => {
      const updateMock = vi.fn().mockImplementation((args) => ({
        ...mockDraftBasReturn,
        ...args.data,
      }));

      const prisma = createMockPrisma({
        basReturn: { update: updateMock },
      });
      const service = new BasService(prisma);

      const overrides: BasOverrides = {
        t1InstalmentIncomeCents: 5000000, // $50,000
        t2InstalmentRateBasisPts: 800, // 8.00%
      };

      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        overrides,
        mockUserId,
      );

      const updateData = updateMock.mock.calls[0][0].data;

      // T11 = T1 × T2 / 10000 = 5000000 × 800 / 10000 = 400000
      expect(updateData.t11CalculatedCents).toBe(400000);
      // 5A = T11 (no variation)
      expect(updateData.label5APayableCents).toBe(400000);
      // Label 9 should include 5A
      // = gstPayable(31000) + W4(40500) + W5(0) + 5A(400000) + effectiveFBT(0) + ... = 471500
      expect(updateData.totalPayableCents).toBe(471500);
    });

    it('should use F3 variation in Label 9 when provided', async () => {
      const basReturnWithFbt = {
        ...mockDraftBasReturn,
        f1AtoInstalmentCents: 80000, // $800 from ATO
      };

      const updateMock = vi.fn().mockImplementation((args) => ({
        ...basReturnWithFbt,
        ...args.data,
      }));

      const prisma = createMockPrisma({
        basReturn: {
          findFirst: vi.fn().mockResolvedValue(basReturnWithFbt),
          update: updateMock,
        },
      });
      const service = new BasService(prisma);

      const overrides: BasOverrides = {
        f3VariedAmountCents: 50000, // $500 varied, overrides F1 $800
      };

      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        overrides,
        mockUserId,
      );

      const updateData = updateMock.mock.calls[0][0].data;

      // effective FBT = F3 (50000) instead of F1 (80000)
      // Label 9 = gstPayable(31000) + W4(40500) + effectiveFBT(50000) = 121500
      expect(updateData.totalPayableCents).toBe(121500);
    });

    it('should store T4/F4 reason codes', async () => {
      const updateMock = vi.fn().mockImplementation((args) => ({
        ...mockDraftBasReturn,
        ...args.data,
      }));

      const prisma = createMockPrisma({
        basReturn: { update: updateMock },
      });
      const service = new BasService(prisma);

      const overrides: BasOverrides = {
        t9VariedAmountCents: 100000,
        t8EstimatedTaxCents: 400000,
        t4ReasonCode: '1',
        f3VariedAmountCents: 50000,
        f4ReasonCode: 'FBT reduced',
      };

      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        overrides,
        mockUserId,
      );

      const updateData = updateMock.mock.calls[0][0].data;
      expect(updateData.t4ReasonCode).toBe('1');
      expect(updateData.f4ReasonCode).toBe('FBT reduced');
      expect(updateData.t9VariedAmountCents).toBe(100000);
      expect(updateData.t8EstimatedTaxCents).toBe(400000);
      expect(updateData.f3VariedAmountCents).toBe(50000);
    });
  });

  describe('Partial Overrides', () => {
    it('should preserve existing values for fields not in overrides', async () => {
      const existingBasReturn = {
        ...mockDraftBasReturn,
        g2ExportSalesCents: 25000,
        g3OtherGSTFreeCents: 15000,
        g10CapitalPurchasesCents: 50000,
      };

      const updateMock = vi.fn().mockImplementation((args) => ({
        ...existingBasReturn,
        ...args.data,
      }));

      const prisma = createMockPrisma({
        basReturn: {
          findFirst: vi.fn().mockResolvedValue(existingBasReturn),
          update: updateMock,
        },
      });
      const service = new BasService(prisma);

      // Only update G4, preserve G2 and G3
      const overrides: BasOverrides = {
        g4InputTaxedSalesCents: 30000,
      };

      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        overrides,
        mockUserId,
      );

      const updateData = updateMock.mock.calls[0][0].data;

      // G2 and G3 should be preserved from existing record
      expect(updateData.g2ExportSalesCents).toBe(25000);
      expect(updateData.g3OtherGSTFreeCents).toBe(15000);
      // G4 should be updated
      expect(updateData.g4InputTaxedSalesCents).toBe(30000);
      // G5 should be recalculated with all three
      expect(updateData.g5GSTFreeSubtotalCents).toBe(70000); // 25000 + 15000 + 30000
    });
  });

  describe('Audit Logging', () => {
    it('should create audit log entry', async () => {
      const auditCreateMock = vi.fn().mockResolvedValue({ id: 'audit_bas_override_001' });

      const prisma = createMockPrisma({
        auditLog: { create: auditCreateMock },
      });
      const service = new BasService(prisma);

      const overrides: BasOverrides = {
        g2ExportSalesCents: 50000,
      };

      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        overrides,
        mockUserId,
      );

      expect(auditCreateMock).toHaveBeenCalledTimes(1);
      const auditCall = auditCreateMock.mock.calls[0][0].data;

      expect(auditCall.entityType).toBe('BasReturn');
      expect(auditCall.entityId).toBe(mockBasReturnId);
      expect(auditCall.action).toBe('UPDATE');
      expect(auditCall.actorUserId).toBe(mockUserId);

      const metadata = auditCall.metadata;
      expect(metadata.action).toBe('MANUAL_ADJUSTMENT');
      expect(metadata.overrides).toEqual(overrides);
      expect(metadata.newTotalPayableCents).toBeDefined();
    });

    it('should include request ID in audit log when provided', async () => {
      const auditCreateMock = vi.fn().mockResolvedValue({ id: 'audit_bas_override_002' });

      const prisma = createMockPrisma({
        auditLog: { create: auditCreateMock },
      });
      const service = new BasService(prisma);

      const requestId = 'req-12345';
      await service.updateBasAdjustments(
        mockOrganisationId,
        mockBasReturnId,
        { g2ExportSalesCents: 10000 },
        mockUserId,
        requestId,
      );

      const auditCall = auditCreateMock.mock.calls[0][0].data;
      expect(auditCall.requestId).toBe(requestId);
    });
  });
});
