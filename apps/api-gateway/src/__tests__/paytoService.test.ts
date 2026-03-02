// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PayTo Service Tests
 *
 * Tests for PayTo agreement management and payment submission.
 * Covers the full agreement lifecycle: create -> activate -> submit payment -> settle.
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, vi } from 'vitest';
import { PayToService } from '../services/paytoService.js';
import type { PrismaClient } from '@prisma/client';

// Mock data
const mockOrganisationId = 'org_test_payto';
const mockUserId = 'user_owner_payto';
const mockAgreementId = 'agreement_001';
const mockBasReturnId = 'bas_return_001';
const mockRequestId = 'req_001';

const mockActiveAgreement = {
  id: mockAgreementId,
  organisationId: mockOrganisationId,
  provider: 'MOCK',
  mandateId: 'PAYTO-MOCK-1700000000000-abc123',
  debtorName: 'Test Company Pty Ltd',
  debtorBSB: '062000',
  debtorAccountNumber: '****1234',
  status: 'ACTIVE',
  maxAmountCents: 100000,
  frequency: 'QUARTERLY',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockSuspendedAgreement = {
  ...mockActiveAgreement,
  id: 'agreement_suspended',
  status: 'SUSPENDED',
};

const mockRevokedAgreement = {
  ...mockActiveAgreement,
  id: 'agreement_revoked',
  status: 'REVOKED',
};

const mockPayment = {
  id: 'payment_001',
  organisationId: mockOrganisationId,
  agreementId: mockAgreementId,
  basReturnId: mockBasReturnId,
  amountCents: 50000,
  status: 'SETTLED',
  paymentRef: 'PAY-ABCDEF123456',
  submittedAt: new Date(),
  settledAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Create mock Prisma client
function createMockPrisma(overrides?: {
  payToAgreement?: {
    create?: ReturnType<typeof vi.fn>;
    findMany?: ReturnType<typeof vi.fn>;
    findFirst?: ReturnType<typeof vi.fn>;
    update?: ReturnType<typeof vi.fn>;
    updateMany?: ReturnType<typeof vi.fn>;
  };
  payToPayment?: {
    create?: ReturnType<typeof vi.fn>;
    findFirst?: ReturnType<typeof vi.fn>;
    findMany?: ReturnType<typeof vi.fn>;
  };
  basReturn?: {
    update?: ReturnType<typeof vi.fn>;
  };
  auditLog?: {
    findFirst?: ReturnType<typeof vi.fn>;
    findMany?: ReturnType<typeof vi.fn>;
    create?: ReturnType<typeof vi.fn>;
  };
}): PrismaClient {
  const prisma: Record<string, any> = {
    payToAgreement: {
      create:
        overrides?.payToAgreement?.create ??
        vi.fn().mockImplementation((args) => ({
          id: mockAgreementId,
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      findMany:
        overrides?.payToAgreement?.findMany ?? vi.fn().mockResolvedValue([mockActiveAgreement]),
      findFirst:
        overrides?.payToAgreement?.findFirst ?? vi.fn().mockResolvedValue(mockActiveAgreement),
      update:
        overrides?.payToAgreement?.update ??
        vi.fn().mockImplementation((args) => ({
          id: args.where.id,
          ...mockActiveAgreement,
          ...args.data,
          updatedAt: new Date(),
        })),
      updateMany: overrides?.payToAgreement?.updateMany ?? vi.fn().mockResolvedValue({ count: 1 }),
    },
    payToPayment: {
      create:
        overrides?.payToPayment?.create ??
        vi.fn().mockImplementation((args) => ({
          id: 'payment_001',
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      findFirst: overrides?.payToPayment?.findFirst ?? vi.fn().mockResolvedValue(null),
      findMany: overrides?.payToPayment?.findMany ?? vi.fn().mockResolvedValue([mockPayment]),
    },
    basReturn: {
      update:
        overrides?.basReturn?.update ??
        vi.fn().mockImplementation((args) => ({
          id: args.where.id,
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
    },
    auditLog: {
      findFirst: overrides?.auditLog?.findFirst ?? vi.fn().mockResolvedValue(null),
      findMany: overrides?.auditLog?.findMany ?? vi.fn().mockResolvedValue([]),
      create: overrides?.auditLog?.create ?? vi.fn().mockResolvedValue({ id: 'audit_001' }),
    },
    $executeRaw: vi.fn().mockResolvedValue(0),
  };
  prisma.$transaction = vi.fn().mockImplementation(async (cb: any) => cb(prisma));

  return prisma as unknown as PrismaClient;
}

describe('PayToService', () => {
  describe('createAgreement', () => {
    it('should create an agreement with ACTIVE status (MOCK mode)', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: mockAgreementId,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        payToAgreement: { create: createMock },
      });
      const service = new PayToService(prisma);

      const result = await service.createAgreement(
        mockOrganisationId,
        {
          provider: 'MOCK',
          debtorName: 'Test Company Pty Ltd',
          debtorBSB: '062000',
          debtorAccountNumber: '12345678',
          maxAmountCents: 100000,
        },
        mockUserId,
        mockRequestId,
      );

      expect(result.status).toBe('ACTIVE');
      expect(createMock).toHaveBeenCalledTimes(1);
    });

    it('should mask account number to show only last 4 digits', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: mockAgreementId,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        payToAgreement: { create: createMock },
      });
      const service = new PayToService(prisma);

      await service.createAgreement(
        mockOrganisationId,
        {
          provider: 'MOCK',
          debtorName: 'Test Company Pty Ltd',
          debtorBSB: '062000',
          debtorAccountNumber: '12345678',
          maxAmountCents: 100000,
        },
        mockUserId,
      );

      const createCallData = createMock.mock.calls[0][0].data;
      expect(createCallData.debtorAccountNumber).toBe('****5678');
    });

    it('should not mask short account numbers (4 digits or fewer)', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: mockAgreementId,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        payToAgreement: { create: createMock },
      });
      const service = new PayToService(prisma);

      await service.createAgreement(
        mockOrganisationId,
        {
          provider: 'MOCK',
          debtorName: 'Test Company Pty Ltd',
          debtorBSB: '062000',
          debtorAccountNumber: '1234',
          maxAmountCents: 100000,
        },
        mockUserId,
      );

      const createCallData = createMock.mock.calls[0][0].data;
      expect(createCallData.debtorAccountNumber).toBe('1234');
    });

    it('should generate PAYTO-MOCK- prefixed mandateId', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: mockAgreementId,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        payToAgreement: { create: createMock },
      });
      const service = new PayToService(prisma);

      await service.createAgreement(
        mockOrganisationId,
        {
          provider: 'MOCK',
          debtorName: 'Test Company Pty Ltd',
          debtorBSB: '062000',
          debtorAccountNumber: '12345678',
          maxAmountCents: 100000,
        },
        mockUserId,
      );

      const createCallData = createMock.mock.calls[0][0].data;
      expect(createCallData.mandateId).toMatch(/^PAYTO-MOCK-\d+-[a-z0-9]+$/);
    });

    it('should default frequency to QUARTERLY when not provided', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: mockAgreementId,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        payToAgreement: { create: createMock },
      });
      const service = new PayToService(prisma);

      await service.createAgreement(
        mockOrganisationId,
        {
          provider: 'MOCK',
          debtorName: 'Test Company Pty Ltd',
          debtorBSB: '062000',
          debtorAccountNumber: '12345678',
          maxAmountCents: 100000,
          // frequency not provided
        },
        mockUserId,
      );

      const createCallData = createMock.mock.calls[0][0].data;
      expect(createCallData.frequency).toBe('QUARTERLY');
    });

    it('should use provided frequency when given', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: mockAgreementId,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        payToAgreement: { create: createMock },
      });
      const service = new PayToService(prisma);

      await service.createAgreement(
        mockOrganisationId,
        {
          provider: 'MOCK',
          debtorName: 'Test Company Pty Ltd',
          debtorBSB: '062000',
          debtorAccountNumber: '12345678',
          maxAmountCents: 100000,
          frequency: 'MONTHLY',
        },
        mockUserId,
      );

      const createCallData = createMock.mock.calls[0][0].data;
      expect(createCallData.frequency).toBe('MONTHLY');
    });

    it('should emit audit event on creation', async () => {
      const auditCreateMock = vi.fn().mockResolvedValue({ id: 'audit_payto_001' });
      const prisma = createMockPrisma({
        auditLog: {
          findFirst: vi.fn().mockResolvedValue(null),
          findMany: vi.fn().mockResolvedValue([]),
          create: auditCreateMock,
        },
      });
      const service = new PayToService(prisma);

      await service.createAgreement(
        mockOrganisationId,
        {
          provider: 'MOCK',
          debtorName: 'Test Company Pty Ltd',
          debtorBSB: '062000',
          debtorAccountNumber: '12345678',
          maxAmountCents: 100000,
        },
        mockUserId,
        mockRequestId,
      );

      expect(auditCreateMock).toHaveBeenCalledTimes(1);
      const auditCall = auditCreateMock.mock.calls[0][0].data;
      expect(auditCall.entityType).toBe('PayToAgreement');
      expect(auditCall.action).toBe('CREATE');
    });
  });

  describe('listAgreements', () => {
    it('should return all agreements for the organisation', async () => {
      const agreements = [
        mockActiveAgreement,
        { ...mockActiveAgreement, id: 'agreement_002', status: 'SUSPENDED' },
      ];
      const findManyMock = vi.fn().mockResolvedValue(agreements);

      const prisma = createMockPrisma({
        payToAgreement: { findMany: findManyMock },
      });
      const service = new PayToService(prisma);

      const result = await service.listAgreements(mockOrganisationId);

      expect(result).toHaveLength(2);
      expect(findManyMock).toHaveBeenCalledWith({
        where: { organisationId: mockOrganisationId },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return empty list when no agreements exist', async () => {
      const prisma = createMockPrisma({
        payToAgreement: { findMany: vi.fn().mockResolvedValue([]) },
      });
      const service = new PayToService(prisma);

      const result = await service.listAgreements(mockOrganisationId);

      expect(result).toEqual([]);
    });
  });

  describe('getAgreement', () => {
    it('should return agreement by ID', async () => {
      const prisma = createMockPrisma();
      const service = new PayToService(prisma);

      const result = await service.getAgreement(mockOrganisationId, mockAgreementId);

      expect(result).toBeDefined();
      expect(result.id).toBe(mockAgreementId);
    });

    it('should throw error when agreement not found', async () => {
      const prisma = createMockPrisma({
        payToAgreement: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new PayToService(prisma);

      await expect(service.getAgreement(mockOrganisationId, 'nonexistent')).rejects.toThrow(
        'PayTo agreement not found',
      );
    });

    it('should scope query by organisationId', async () => {
      const findFirstMock = vi.fn().mockResolvedValue(mockActiveAgreement);
      const prisma = createMockPrisma({
        payToAgreement: { findFirst: findFirstMock },
      });
      const service = new PayToService(prisma);

      await service.getAgreement(mockOrganisationId, mockAgreementId);

      expect(findFirstMock).toHaveBeenCalledWith({
        where: { id: mockAgreementId, organisationId: mockOrganisationId },
      });
    });
  });

  describe('updateAgreementStatus', () => {
    it('should suspend an ACTIVE agreement', async () => {
      const suspendedAgreement = { ...mockActiveAgreement, status: 'SUSPENDED' };
      const prisma = createMockPrisma({
        payToAgreement: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findFirst: vi.fn().mockResolvedValue(suspendedAgreement),
        },
      });
      const service = new PayToService(prisma);

      const result = await service.updateAgreementStatus(
        mockOrganisationId,
        mockAgreementId,
        'SUSPENDED',
        mockUserId,
        mockRequestId,
      );

      expect(result.status).toBe('SUSPENDED');
    });

    it('should revoke an ACTIVE agreement', async () => {
      const revokedAgreement = { ...mockActiveAgreement, status: 'REVOKED' };
      const prisma = createMockPrisma({
        payToAgreement: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findFirst: vi.fn().mockResolvedValue(revokedAgreement),
        },
      });
      const service = new PayToService(prisma);

      const result = await service.updateAgreementStatus(
        mockOrganisationId,
        mockAgreementId,
        'REVOKED',
        mockUserId,
      );

      expect(result.status).toBe('REVOKED');
    });

    it('should revoke a SUSPENDED agreement', async () => {
      const revokedAgreement = { ...mockSuspendedAgreement, status: 'REVOKED' };
      const prisma = createMockPrisma({
        payToAgreement: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findFirst: vi.fn().mockResolvedValue(revokedAgreement),
        },
      });
      const service = new PayToService(prisma);

      const result = await service.updateAgreementStatus(
        mockOrganisationId,
        'agreement_suspended',
        'REVOKED',
        mockUserId,
      );

      expect(result.status).toBe('REVOKED');
    });

    it('should reject suspending a non-ACTIVE agreement', async () => {
      const prisma = createMockPrisma({
        payToAgreement: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          findFirst: vi.fn().mockResolvedValue({ status: 'SUSPENDED' }),
        },
      });
      const service = new PayToService(prisma);

      await expect(
        service.updateAgreementStatus(
          mockOrganisationId,
          'agreement_suspended',
          'SUSPENDED',
          mockUserId,
        ),
      ).rejects.toThrow('Only ACTIVE agreements can be suspended');
    });

    it('should reject suspending a REVOKED agreement', async () => {
      const prisma = createMockPrisma({
        payToAgreement: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          findFirst: vi.fn().mockResolvedValue({ status: 'REVOKED' }),
        },
      });
      const service = new PayToService(prisma);

      await expect(
        service.updateAgreementStatus(
          mockOrganisationId,
          'agreement_revoked',
          'SUSPENDED',
          mockUserId,
        ),
      ).rejects.toThrow('Only ACTIVE agreements can be suspended');
    });

    it('should reject revoking a REVOKED agreement', async () => {
      const prisma = createMockPrisma({
        payToAgreement: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          findFirst: vi.fn().mockResolvedValue({ status: 'REVOKED' }),
        },
      });
      const service = new PayToService(prisma);

      await expect(
        service.updateAgreementStatus(
          mockOrganisationId,
          'agreement_revoked',
          'REVOKED',
          mockUserId,
        ),
      ).rejects.toThrow('Only ACTIVE or SUSPENDED agreements can be revoked');
    });

    it('should throw error when agreement not found', async () => {
      const prisma = createMockPrisma({
        payToAgreement: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          findFirst: vi.fn().mockResolvedValue(null),
        },
      });
      const service = new PayToService(prisma);

      await expect(
        service.updateAgreementStatus(mockOrganisationId, 'nonexistent', 'SUSPENDED', mockUserId),
      ).rejects.toThrow('PayTo agreement not found');
    });

    it('should emit audit event with old and new status', async () => {
      const auditCreateMock = vi.fn().mockResolvedValue({ id: 'audit_002' });
      const suspendedAgreement = { ...mockActiveAgreement, status: 'SUSPENDED' };
      const prisma = createMockPrisma({
        payToAgreement: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findFirst: vi.fn().mockResolvedValue(suspendedAgreement),
        },
        auditLog: {
          findFirst: vi.fn().mockResolvedValue(null),
          findMany: vi.fn().mockResolvedValue([]),
          create: auditCreateMock,
        },
      });
      const service = new PayToService(prisma);

      await service.updateAgreementStatus(
        mockOrganisationId,
        mockAgreementId,
        'SUSPENDED',
        mockUserId,
        mockRequestId,
      );

      expect(auditCreateMock).toHaveBeenCalledTimes(1);
      const auditCall = auditCreateMock.mock.calls[0][0].data;
      expect(auditCall.entityType).toBe('PayToAgreement');
      expect(auditCall.action).toBe('UPDATE');
      // Changes should contain the status transition
      const changes = JSON.parse(auditCall.changes);
      expect(changes.status.old).toBe('ACTIVE');
      expect(changes.status.new).toBe('SUSPENDED');
    });
  });

  describe('submitPayment', () => {
    it('should create a SETTLED payment for an ACTIVE agreement', async () => {
      const paymentCreateMock = vi.fn().mockImplementation((args) => ({
        id: 'payment_001',
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        payToPayment: { create: paymentCreateMock },
      });
      const service = new PayToService(prisma);

      const result = await service.submitPayment(
        mockOrganisationId,
        mockAgreementId,
        mockBasReturnId,
        50000,
        mockUserId,
        mockRequestId,
      );

      expect(result.status).toBe('SETTLED');
      expect(result.amountCents).toBe(50000);
      expect(paymentCreateMock).toHaveBeenCalledTimes(1);
    });

    it('should generate PAY- prefixed payment reference', async () => {
      const paymentCreateMock = vi.fn().mockImplementation((args) => ({
        id: 'payment_001',
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        payToPayment: { create: paymentCreateMock },
      });
      const service = new PayToService(prisma);

      await service.submitPayment(
        mockOrganisationId,
        mockAgreementId,
        mockBasReturnId,
        50000,
        mockUserId,
      );

      const createCallData = paymentCreateMock.mock.calls[0][0].data;
      expect(createCallData.paymentRef).toMatch(/^PAY-[A-Z0-9]+$/);
    });

    it('should set both submittedAt and settledAt (MOCK mode auto-settle)', async () => {
      const paymentCreateMock = vi.fn().mockImplementation((args) => ({
        id: 'payment_001',
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        payToPayment: { create: paymentCreateMock },
      });
      const service = new PayToService(prisma);

      await service.submitPayment(
        mockOrganisationId,
        mockAgreementId,
        mockBasReturnId,
        50000,
        mockUserId,
      );

      const createCallData = paymentCreateMock.mock.calls[0][0].data;
      expect(createCallData.submittedAt).toBeInstanceOf(Date);
      expect(createCallData.settledAt).toBeInstanceOf(Date);
    });

    it('should link payment to BAS return', async () => {
      const basUpdateMock = vi.fn().mockResolvedValue({ id: mockBasReturnId });

      const prisma = createMockPrisma({
        basReturn: { update: basUpdateMock },
      });
      const service = new PayToService(prisma);

      await service.submitPayment(
        mockOrganisationId,
        mockAgreementId,
        mockBasReturnId,
        50000,
        mockUserId,
      );

      expect(basUpdateMock).toHaveBeenCalledWith({
        where: { id: mockBasReturnId },
        data: { payToPaymentId: 'payment_001' },
      });
    });

    it('should throw error when agreement not found', async () => {
      const prisma = createMockPrisma({
        payToAgreement: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new PayToService(prisma);

      await expect(
        service.submitPayment(
          mockOrganisationId,
          'nonexistent',
          mockBasReturnId,
          50000,
          mockUserId,
        ),
      ).rejects.toThrow('PayTo agreement not found');
    });

    it('should throw error when agreement is not ACTIVE', async () => {
      const prisma = createMockPrisma({
        payToAgreement: {
          findFirst: vi.fn().mockResolvedValue(mockSuspendedAgreement),
        },
      });
      const service = new PayToService(prisma);

      await expect(
        service.submitPayment(
          mockOrganisationId,
          'agreement_suspended',
          mockBasReturnId,
          50000,
          mockUserId,
        ),
      ).rejects.toThrow('PayTo agreement is not active');
    });

    it('should throw error when amount exceeds agreement maximum', async () => {
      const prisma = createMockPrisma({
        payToAgreement: {
          findFirst: vi.fn().mockResolvedValue({
            ...mockActiveAgreement,
            maxAmountCents: 50000,
          }),
        },
      });
      const service = new PayToService(prisma);

      await expect(
        service.submitPayment(
          mockOrganisationId,
          mockAgreementId,
          mockBasReturnId,
          75000, // exceeds 50000 max
          mockUserId,
        ),
      ).rejects.toThrow('Amount 75000 exceeds agreement maximum of 50000 cents');
    });

    it('should allow payment at exactly the maximum amount', async () => {
      const prisma = createMockPrisma({
        payToAgreement: {
          findFirst: vi.fn().mockResolvedValue({
            ...mockActiveAgreement,
            maxAmountCents: 50000,
          }),
        },
      });
      const service = new PayToService(prisma);

      // Should not throw — amount equals maxAmountCents
      const result = await service.submitPayment(
        mockOrganisationId,
        mockAgreementId,
        mockBasReturnId,
        50000,
        mockUserId,
      );

      expect(result).toBeDefined();
      expect(result.amountCents).toBe(50000);
    });

    it('should emit audit event for payment creation', async () => {
      const auditCreateMock = vi.fn().mockResolvedValue({ id: 'audit_pay_001' });
      const prisma = createMockPrisma({
        auditLog: {
          findFirst: vi.fn().mockResolvedValue(null),
          findMany: vi.fn().mockResolvedValue([]),
          create: auditCreateMock,
        },
      });
      const service = new PayToService(prisma);

      await service.submitPayment(
        mockOrganisationId,
        mockAgreementId,
        mockBasReturnId,
        50000,
        mockUserId,
        mockRequestId,
      );

      expect(auditCreateMock).toHaveBeenCalledTimes(1);
      const auditCall = auditCreateMock.mock.calls[0][0].data;
      expect(auditCall.entityType).toBe('PayToPayment');
      expect(auditCall.action).toBe('CREATE');
    });
  });

  describe('listPayments', () => {
    it('should return all payments for the organisation with agreement details', async () => {
      const payments = [
        { ...mockPayment, agreement: mockActiveAgreement },
        { ...mockPayment, id: 'payment_002', agreement: mockActiveAgreement },
      ];
      const findManyMock = vi.fn().mockResolvedValue(payments);

      const prisma = createMockPrisma({
        payToPayment: { findMany: findManyMock },
      });
      const service = new PayToService(prisma);

      const result = await service.listPayments(mockOrganisationId);

      expect(result).toHaveLength(2);
      expect(findManyMock).toHaveBeenCalledWith({
        where: { organisationId: mockOrganisationId },
        include: { agreement: true },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return empty list when no payments exist', async () => {
      const prisma = createMockPrisma({
        payToPayment: { findMany: vi.fn().mockResolvedValue([]) },
      });
      const service = new PayToService(prisma);

      const result = await service.listPayments(mockOrganisationId);

      expect(result).toEqual([]);
    });
  });

  describe('agreement lifecycle', () => {
    it('should support full lifecycle: create -> activate -> pay -> settle', async () => {
      const createdAgreement = {
        id: 'lifecycle_agreement',
        organisationId: mockOrganisationId,
        provider: 'MOCK',
        mandateId: 'PAYTO-MOCK-1700000000000-xyz789',
        debtorName: 'Lifecycle Test Pty Ltd',
        debtorBSB: '062000',
        debtorAccountNumber: '****9876',
        status: 'ACTIVE',
        maxAmountCents: 200000,
        frequency: 'QUARTERLY',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const prisma = createMockPrisma({
        payToAgreement: {
          create: vi.fn().mockResolvedValue(createdAgreement),
          findFirst: vi.fn().mockResolvedValue(createdAgreement),
        },
        payToPayment: {
          create: vi.fn().mockImplementation((args) => ({
            id: 'lifecycle_payment',
            ...args.data,
            createdAt: new Date(),
            updatedAt: new Date(),
          })),
        },
      });
      const service = new PayToService(prisma);

      // Step 1: Create agreement (auto-activated in MOCK mode)
      const agreement = await service.createAgreement(
        mockOrganisationId,
        {
          provider: 'MOCK',
          debtorName: 'Lifecycle Test Pty Ltd',
          debtorBSB: '062000',
          debtorAccountNumber: '123456789876',
          maxAmountCents: 200000,
        },
        mockUserId,
      );
      expect(agreement.status).toBe('ACTIVE');

      // Step 2: Submit payment (auto-settled in MOCK mode)
      const payment = await service.submitPayment(
        mockOrganisationId,
        agreement.id,
        mockBasReturnId,
        150000,
        mockUserId,
      );
      expect(payment.status).toBe('SETTLED');
      expect(payment.amountCents).toBe(150000);
    });

    it('should support suspend then revoke flow', async () => {
      let currentStatus = 'ACTIVE';

      const updateManyMock = vi.fn().mockImplementation((args) => {
        // Simulate atomic status check
        const newStatus = args.data.status;
        currentStatus = newStatus;
        return { count: 1 };
      });

      const findFirstMock = vi.fn().mockImplementation(function () {
        return {
          ...mockActiveAgreement,
          status: currentStatus,
        };
      });

      const prisma = createMockPrisma({
        payToAgreement: {
          findFirst: findFirstMock,
          updateMany: updateManyMock,
        },
      });
      const service = new PayToService(prisma);

      // Step 1: Suspend the ACTIVE agreement
      const suspended = await service.updateAgreementStatus(
        mockOrganisationId,
        mockAgreementId,
        'SUSPENDED',
        mockUserId,
      );
      expect(suspended.status).toBe('SUSPENDED');

      // Step 2: Revoke the SUSPENDED agreement
      const revoked = await service.updateAgreementStatus(
        mockOrganisationId,
        mockAgreementId,
        'REVOKED',
        mockUserId,
      );
      expect(revoked.status).toBe('REVOKED');
    });
  });
});
