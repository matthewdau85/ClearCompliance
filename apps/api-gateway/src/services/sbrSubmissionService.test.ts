// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SbrSubmissionService } from './sbrSubmissionService.js';

const mockPrisma = {
  basReturn: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  sbrSubmission: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
  },
  organisation: {
    findUnique: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
    findFirst: vi.fn().mockResolvedValue(null),
  },
  $executeRaw: vi.fn().mockResolvedValue(0),
} as any;
mockPrisma.$transaction = vi.fn().mockImplementation(async (cb: any) => cb(mockPrisma));

describe('SbrSubmissionService', () => {
  let service: SbrSubmissionService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new SbrSubmissionService(mockPrisma);
  });

  describe('buildBasPayload', () => {
    it('should build SBR BAS payload from BasReturn record', async () => {
      mockPrisma.basReturn.findFirst.mockResolvedValue({
        id: 'bas-1',
        g1TotalSalesCents: 100000,
        g2ExportSalesCents: 5000,
        g3OtherGstFreeSalesCents: 3000,
        g10CapitalPurchasesCents: 20000,
        g11NonCapitalPurchasesCents: 15000,
        label1aGstOnSalesCents: 10000,
        label1bGstOnPurchasesCents: 3500,
        w1GrossWagesCents: 250000,
        w2WithheldCents: 75000,
        w3OtherWithheldCents: 0,
        w4TotalPaygwCents: 75000,
        w5PrepaidCents: 0,
        totalPayableCents: 81500,
        period: {
          startDate: new Date('2025-10-01'),
          endDate: new Date('2025-12-31'),
          type: 'QUARTERLY',
        },
        organisation: {
          dspSoftwareId: 'DSP-12345',
          abn: '12 345 678 901',
        },
      });

      const payload = await service.buildBasPayload('org-1', 'bas-1');

      expect(payload.messageType).toBe('BAS_LODGMENT');
      expect(payload.header.dspSoftwareId).toBe('DSP-12345');
      expect(payload.header.abn).toBe('12 345 678 901');
      expect(payload.gst.g1TotalSalesCents).toBe(100000);
      expect(payload.paygw.w2AmountWithheldCents).toBe(75000);
      expect(payload.calculated.label9TotalPayableCents).toBe(81500);
    });

    it('should throw when BAS return not found', async () => {
      mockPrisma.basReturn.findFirst.mockResolvedValue(null);

      await expect(service.buildBasPayload('org-1', 'bas-999')).rejects.toThrow(
        'BAS return not found',
      );
    });
  });

  describe('buildStpPayload', () => {
    it('should build STP FINALISATION payload', () => {
      const payload = service.buildStpPayload('DSP-12345', '12345678901', {
        eventType: 'STP_FINALISATION',
        payPeriodStart: '2025-07-01',
        payPeriodEnd: '2026-06-30',
        paymentDate: '2026-07-14',
        employees: [
          {
            tfn: '123456789',
            firstName: 'Jane',
            surname: 'Smith',
            grossCents: 8000000,
            paygwWithheldCents: 2400000,
            superCents: 880000,
            ytdGrossCents: 8000000,
            ytdPaygwCents: 2400000,
            ytdSuperCents: 880000,
            isFinalised: true,
          },
        ],
      });

      expect(payload.messageType).toBe('STP_FINALISATION');
      expect(payload.header.dspSoftwareId).toBe('DSP-12345');
      expect(payload.employees).toHaveLength(1);
      expect(payload.employees[0].isFinalised).toBe(true);
    });
  });

  describe('queueSubmission', () => {
    it('should create a queued submission with idempotency key', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue(null);
      mockPrisma.sbrSubmission.create.mockResolvedValue({
        id: 'sbr-1',
        status: 'QUEUED',
        type: 'BAS_LODGMENT',
        idempotencyKey: 'test-key',
      });
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.queueSubmission({
        organisationId: 'org-1',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas-1',
        sourceEntityType: 'BasReturn',
        payload: { messageType: 'BAS_LODGMENT' } as any,
        actorUserId: 'user-1',
      });

      expect(result.status).toBe('QUEUED');
      expect(mockPrisma.sbrSubmission.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organisationId: 'org-1',
          type: 'BAS_LODGMENT',
          status: 'QUEUED',
        }),
      });
    });

    it('should return existing submission for duplicate idempotency key', async () => {
      const existing = { id: 'sbr-existing', status: 'ACCEPTED' };
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue(existing);

      const result = await service.queueSubmission({
        organisationId: 'org-1',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas-1',
        sourceEntityType: 'BasReturn',
        payload: { messageType: 'BAS_LODGMENT' } as any,
        actorUserId: 'user-1',
      });

      expect(result.id).toBe('sbr-existing');
      expect(mockPrisma.sbrSubmission.create).not.toHaveBeenCalled();
    });
  });

  describe('processSubmission', () => {
    it('should process a queued submission to ACCEPTED', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-1',
        status: 'QUEUED',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas-1',
        organisationId: 'org-1',
        payload: { messageType: 'BAS_LODGMENT' },
        retryCount: 0,
      });
      mockPrisma.sbrSubmission.update.mockResolvedValue({});
      mockPrisma.basReturn.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.processSubmission('sbr-1', 'user-1');

      expect(result.status).toBe('ACCEPTED');
      expect(result.receiptId).toBeDefined();
    });

    it('should reject processing for non-QUEUED submissions', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-1',
        status: 'ACCEPTED',
      });

      await expect(service.processSubmission('sbr-1', 'user-1')).rejects.toThrow(
        'Cannot process submission in status: ACCEPTED',
      );
    });

    it('should throw when submission not found', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue(null);

      await expect(service.processSubmission('sbr-999', 'user-1')).rejects.toThrow(
        'Submission not found',
      );
    });
  });

  describe('listSubmissions', () => {
    it('should list submissions for an organisation', async () => {
      mockPrisma.sbrSubmission.findMany.mockResolvedValue([
        { id: 'sbr-1', status: 'QUEUED' },
        { id: 'sbr-2', status: 'ACCEPTED' },
      ]);

      const results = await service.listSubmissions('org-1');
      expect(results).toHaveLength(2);
    });

    it('should filter by status', async () => {
      mockPrisma.sbrSubmission.findMany.mockResolvedValue([{ id: 'sbr-1', status: 'QUEUED' }]);

      await service.listSubmissions('org-1', { status: 'QUEUED' });

      expect(mockPrisma.sbrSubmission.findMany).toHaveBeenCalledWith({
        where: { organisationId: 'org-1', status: 'QUEUED' },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('dead-letter queue', () => {
    it('should get dead-lettered submissions', async () => {
      mockPrisma.sbrSubmission.findMany.mockResolvedValue([
        { id: 'sbr-dl-1', status: 'DEAD_LETTER' },
      ]);

      const results = await service.getDeadLetterQueue('org-1');
      expect(results).toHaveLength(1);
    });

    it('should requeue a dead-lettered submission', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-dl-1',
        status: 'DEAD_LETTER',
        organisationId: 'org-1',
      });
      mockPrisma.sbrSubmission.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.requeueDeadLetter('sbr-dl-1', 'user-1');
      expect(result.status).toBe('QUEUED');
      expect(mockPrisma.sbrSubmission.update).toHaveBeenCalledWith({
        where: { id: 'sbr-dl-1' },
        data: expect.objectContaining({
          status: 'QUEUED',
          retryCount: 0,
        }),
      });
    });

    it('should reject requeue for non-dead-lettered submission', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-1',
        status: 'QUEUED',
      });

      await expect(service.requeueDeadLetter('sbr-1', 'user-1')).rejects.toThrow(
        'Only dead-lettered submissions can be requeued',
      );
    });
  });

  describe('processRetryQueue', () => {
    it('should process retryable submissions', async () => {
      mockPrisma.sbrSubmission.findMany.mockResolvedValue([
        {
          id: 'sbr-retry-1',
          status: 'QUEUED',
          type: 'BAS_LODGMENT',
          sourceEntityId: 'bas-1',
          organisationId: 'org-1',
          payload: { messageType: 'BAS_LODGMENT' },
          retryCount: 1,
          nextRetryAt: new Date(Date.now() - 60000),
        },
      ]);
      // For processSubmission call
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-retry-1',
        status: 'QUEUED',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas-1',
        organisationId: 'org-1',
        payload: { messageType: 'BAS_LODGMENT' },
        retryCount: 1,
      });
      mockPrisma.sbrSubmission.update.mockResolvedValue({});
      mockPrisma.basReturn.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      const results = await service.processRetryQueue('user-1');
      expect(results).toHaveLength(1);
    });
  });

  describe('processDelayedCatchUp', () => {
    it('should catch up delayed submissions', async () => {
      mockPrisma.sbrSubmission.findMany.mockResolvedValue([
        {
          id: 'sbr-delayed-1',
          status: 'SUBMITTED',
          isDelayed: true,
          atoReceiptId: 'SBR-RCV-test',
          organisationId: 'org-1',
        },
      ]);
      mockPrisma.sbrSubmission.update.mockResolvedValue({});

      const results = await service.processDelayedCatchUp('user-1');
      expect(results).toHaveLength(1);
      expect(results[0].status).toBe('ACCEPTED');
    });
  });
});
