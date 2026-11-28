// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Client Approval Tests
 *
 * Verifies the approval gate before lodgement:
 *   DRAFT -> PENDING_APPROVAL -> APPROVED -> LODGED
 *   PENDING_APPROVAL -> DRAFT (rejected, with a reason)
 *
 * The lodgement guard is proved with a status-aware updateMany mock that
 * models the row's real status — so a regression to the old DRAFT lodge
 * guard fails here, not just in review.
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

import { BasService } from './basService.js';
import type { PrismaClient } from '@prisma/client';

const ORG_ID = 'org_approval_test';
const BAS_ID = 'bas_return_approval';
const PREPARER_ID = 'user_preparer_001';
const APPROVER_ID = 'user_approver_001';

function createMockPrisma(overrides: Record<string, any> = {}) {
  const prisma: Record<string, any> = {
    basReturn: {
      updateMany: overrides.basReturn?.updateMany ?? vi.fn().mockResolvedValue({ count: 1 }),
      findFirst: overrides.basReturn?.findFirst ?? vi.fn().mockResolvedValue(null),
      update: overrides.basReturn?.update ?? vi.fn(),
    },
    basApproval: {
      create:
        overrides.basApproval?.create ??
        vi.fn().mockImplementation((args) => ({
          id: 'approval_001',
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      update:
        overrides.basApproval?.update ??
        vi.fn().mockImplementation((args) => ({
          id: args.where.id,
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      findFirst: overrides.basApproval?.findFirst ?? vi.fn().mockResolvedValue(null),
      findMany: overrides.basApproval?.findMany ?? vi.fn().mockResolvedValue([]),
    },
    auditLog: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: 'audit_001' }),
    },
    $executeRaw: vi.fn().mockResolvedValue(0),
  };
  prisma.$transaction = vi
    .fn()
    .mockImplementation(async (fn: (tx: PrismaClient) => Promise<unknown>) =>
      fn(prisma as unknown as PrismaClient),
    );
  return prisma as unknown as PrismaClient;
}

/**
 * updateMany mock that enforces the status guard like Postgres would:
 * succeeds only when the where-clause asks for the expected status.
 */
function statusAwareUpdateMany(rowStatus: string, count = 1) {
  return vi.fn().mockImplementation((args) => {
    if (args.where?.status === rowStatus) return Promise.resolve({ count });
    return Promise.resolve({ count: 0 });
  });
}

const pendingApprovalRow = {
  id: 'approval_001',
  organisationId: ORG_ID,
  basReturnId: BAS_ID,
  status: 'PENDING',
  requestedByUserId: PREPARER_ID,
  requestedAt: new Date(),
  decidedByUserId: null,
  decidedAt: null,
  note: null,
  reason: null,
  selfApproved: false,
};

describe('BAS client approval', () => {
  describe('requestApproval', () => {
    it('submits a DRAFT BAS for approval and records the request', async () => {
      const updateManyMock = statusAwareUpdateMany('DRAFT');
      const createMock = vi.fn().mockImplementation((args) => ({
        id: 'approval_001',
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      const prisma = createMockPrisma({
        basReturn: { updateMany: updateManyMock },
        basApproval: { create: createMock },
      });
      const service = new BasService(prisma);

      const approval = await service.requestApproval(ORG_ID, BAS_ID, PREPARER_ID);

      expect(updateManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'DRAFT' }),
          data: expect.objectContaining({ status: 'PENDING_APPROVAL' }),
        }),
      );
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'PENDING',
            requestedByUserId: PREPARER_ID,
            basReturnId: BAS_ID,
          }),
        }),
      );
      expect(approval.status).toBe('PENDING');
    });

    it('rejects submission when the BAS is not DRAFT', async () => {
      const prisma = createMockPrisma({
        basReturn: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          findFirst: vi.fn().mockResolvedValue({ status: 'LODGED' }),
        },
      });
      const service = new BasService(prisma);

      await expect(service.requestApproval(ORG_ID, BAS_ID, PREPARER_ID)).rejects.toThrow(
        'Only DRAFT BAS returns can be submitted for approval (currently LODGED)',
      );
    });

    it('throws when the BAS return does not exist', async () => {
      const prisma = createMockPrisma({
        basReturn: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          findFirst: vi.fn().mockResolvedValue(null),
        },
      });
      const service = new BasService(prisma);

      await expect(service.requestApproval(ORG_ID, BAS_ID, PREPARER_ID)).rejects.toThrow(
        'BAS return not found',
      );
    });
  });

  describe('approveBas', () => {
    it('approves a pending BAS with a different approver', async () => {
      const updateManyMock = statusAwareUpdateMany('PENDING_APPROVAL');
      const updateMock = vi.fn().mockImplementation((args) => ({
        id: args.where.id,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      const prisma = createMockPrisma({
        basReturn: {
          updateMany: updateManyMock,
          findFirst: vi.fn().mockResolvedValue({ status: 'PENDING_APPROVAL' }),
        },
        basApproval: { findFirst: vi.fn().mockResolvedValue(pendingApprovalRow), update: updateMock },
      });
      const service = new BasService(prisma);

      const approval = await service.approveBas(ORG_ID, BAS_ID, APPROVER_ID);

      expect(updateManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'PENDING_APPROVAL' }),
          data: expect.objectContaining({ status: 'APPROVED' }),
        }),
      );
      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'APPROVED',
            decidedByUserId: APPROVER_ID,
            selfApproved: false,
          }),
        }),
      );
      expect(approval.status).toBe('APPROVED');
    });

    it('blocks self-approval unless explicitly acknowledged', async () => {
      const prisma = createMockPrisma({
        basReturn: { findFirst: vi.fn().mockResolvedValue({ status: 'PENDING_APPROVAL' }) },
        basApproval: { findFirst: vi.fn().mockResolvedValue(pendingApprovalRow) },
      });
      const service = new BasService(prisma);

      await expect(service.approveBas(ORG_ID, BAS_ID, PREPARER_ID)).rejects.toThrow(
        'Approver must differ from the user who requested approval',
      );
    });

    it('allows self-approval with acknowledgement and flags it', async () => {
      const updateMock = vi.fn().mockImplementation((args) => ({
        id: args.where.id,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      const prisma = createMockPrisma({
        basReturn: {
          updateMany: statusAwareUpdateMany('PENDING_APPROVAL'),
          findFirst: vi.fn().mockResolvedValue({ status: 'PENDING_APPROVAL' }),
        },
        basApproval: { findFirst: vi.fn().mockResolvedValue(pendingApprovalRow), update: updateMock },
      });
      const service = new BasService(prisma);

      const approval = await service.approveBas(ORG_ID, BAS_ID, PREPARER_ID, {
        acknowledgeSelfApproval: true,
      });

      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ selfApproved: true }),
        }),
      );
      expect(approval.selfApproved).toBe(true);
    });

    it('rejects approval when the BAS is not pending approval', async () => {
      const prisma = createMockPrisma({
        basReturn: { findFirst: vi.fn().mockResolvedValue({ status: 'DRAFT' }) },
      });
      const service = new BasService(prisma);

      await expect(service.approveBas(ORG_ID, BAS_ID, APPROVER_ID)).rejects.toThrow(
        'Only BAS returns pending approval can be approved (currently DRAFT)',
      );
    });

    it('rejects approval when no pending request exists', async () => {
      const prisma = createMockPrisma({
        basReturn: { findFirst: vi.fn().mockResolvedValue({ status: 'PENDING_APPROVAL' }) },
        basApproval: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      await expect(service.approveBas(ORG_ID, BAS_ID, APPROVER_ID)).rejects.toThrow(
        'No pending approval request for this BAS return',
      );
    });
  });

  describe('rejectApproval', () => {
    it('sends a pending BAS back to DRAFT with the reason recorded', async () => {
      const updateManyMock = statusAwareUpdateMany('PENDING_APPROVAL');
      const updateMock = vi.fn().mockImplementation((args) => ({
        id: args.where.id,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      const prisma = createMockPrisma({
        basReturn: {
          updateMany: updateManyMock,
          findFirst: vi.fn().mockResolvedValue({ status: 'PENDING_APPROVAL' }),
        },
        basApproval: { findFirst: vi.fn().mockResolvedValue(pendingApprovalRow), update: updateMock },
      });
      const service = new BasService(prisma);

      const approval = await service.rejectApproval(ORG_ID, BAS_ID, APPROVER_ID, 'W2 does not match payroll');

      expect(updateManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'PENDING_APPROVAL' }),
          data: expect.objectContaining({ status: 'DRAFT' }),
        }),
      );
      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'REJECTED',
            reason: 'W2 does not match payroll',
            decidedByUserId: APPROVER_ID,
          }),
        }),
      );
      expect(approval.status).toBe('REJECTED');
    });

    it('requires a rejection reason', async () => {
      const prisma = createMockPrisma();
      const service = new BasService(prisma);

      await expect(service.rejectApproval(ORG_ID, BAS_ID, APPROVER_ID, '   ')).rejects.toThrow(
        'A rejection reason is required',
      );
    });

    it('rejects rejection when the BAS is not pending approval', async () => {
      const prisma = createMockPrisma({
        basReturn: { findFirst: vi.fn().mockResolvedValue({ status: 'APPROVED' }) },
      });
      const service = new BasService(prisma);

      await expect(
        service.rejectApproval(ORG_ID, BAS_ID, APPROVER_ID, 'too late'),
      ).rejects.toThrow('Only BAS returns pending approval can be rejected (currently APPROVED)');
    });
  });

  describe('lodgeAndPay approval gate', () => {
    it('blocks lodgement of a DRAFT BAS with an approval-first error', async () => {
      const prisma = createMockPrisma({
        basReturn: {
          updateMany: statusAwareUpdateMany('DRAFT'),
          findFirst: vi.fn().mockResolvedValue({ status: 'DRAFT' }),
        },
      });
      const service = new BasService(prisma);

      await expect(service.lodgeAndPay(ORG_ID, BAS_ID, APPROVER_ID)).rejects.toThrow(
        'must be approved by the client before lodgement',
      );
    });

    it('blocks lodgement while approval is still pending', async () => {
      const prisma = createMockPrisma({
        basReturn: {
          updateMany: statusAwareUpdateMany('PENDING_APPROVAL'),
          findFirst: vi.fn().mockResolvedValue({ status: 'PENDING_APPROVAL' }),
        },
      });
      const service = new BasService(prisma);

      await expect(service.lodgeAndPay(ORG_ID, BAS_ID, APPROVER_ID)).rejects.toThrow(
        'awaiting client approval',
      );
    });

    it('allows lodgement once APPROVED (status-aware guard)', async () => {
      const updateManyMock = statusAwareUpdateMany('APPROVED');
      const prisma = createMockPrisma({
        basReturn: {
          updateMany: updateManyMock,
          findFirst: vi.fn().mockResolvedValue({
            id: BAS_ID,
            organisationId: ORG_ID,
            periodId: 'period_001',
            status: 'APPROVED',
            w2AmountWithheldCents: 0,
            w4TotalPAYGWCents: 0,
            gstPayableCents: 0,
            t9InstalmentAmountCents: 0,
            f1AtoInstalmentCents: 0,
            label7DFuelTaxCreditCents: 0,
            totalPayableCents: 0,
            autoPayOnLodge: false,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
        },
      });
      const service = new BasService(prisma);

      const result = await service.lodgeAndPay(ORG_ID, BAS_ID, APPROVER_ID);

      expect(updateManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'APPROVED' }),
          data: expect.objectContaining({ status: 'LODGED' }),
        }),
      );
      expect(result.status).toBe('APPROVED');
    });
  });

  describe('getBasApprovals', () => {
    it('returns the approval history newest first', async () => {
      const rows = [pendingApprovalRow];
      const findManyMock = vi.fn().mockResolvedValue(rows);
      const prisma = createMockPrisma({
        basApproval: { findMany: findManyMock },
      });
      const service = new BasService(prisma);

      const result = await service.getBasApprovals(ORG_ID, BAS_ID);

      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ basReturnId: BAS_ID }),
          orderBy: { requestedAt: 'desc' },
        }),
      );
      expect(result).toBe(rows);
    });
  });
});
