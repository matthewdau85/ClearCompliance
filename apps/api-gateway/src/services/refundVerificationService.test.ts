// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  RefundVerificationService,
  REFUND_MESSAGING_TEMPLATES,
} from './refundVerificationService.js';

// Mock prisma — must include $executeRaw/$transaction for AuditLogService
const mockPrisma = {
  refundVerification: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
    findFirst: vi.fn().mockResolvedValue(null),
  },
  $executeRaw: vi.fn().mockResolvedValue(0),
} as any;
mockPrisma.$transaction = vi.fn().mockImplementation(async (cb: any) => cb(mockPrisma));

describe('RefundVerificationService', () => {
  let service: RefundVerificationService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new RefundVerificationService(mockPrisma);
  });

  describe('create', () => {
    it('should create a refund verification with REFUND_EXPECTED status', async () => {
      const created = {
        id: 'rv-1',
        organisationId: 'org-1',
        basReturnId: 'bas-1',
        status: 'REFUND_EXPECTED',
        expectedAmountCents: 50000,
        evidenceChecklist: expect.any(Array),
        createdAt: new Date(),
      };
      mockPrisma.refundVerification.create.mockResolvedValue(created);
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.create('org-1', 'bas-1', -50000, 'user-1');

      expect(mockPrisma.refundVerification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organisationId: 'org-1',
          basReturnId: 'bas-1',
          expectedAmountCents: 50000,
          status: 'REFUND_EXPECTED',
        }),
      });
      expect(result.status).toBe('REFUND_EXPECTED');
      expect(result.expectedAmountCents).toBe(50000);
    });

    it('should store absolute value of expectedAmountCents', async () => {
      mockPrisma.refundVerification.create.mockResolvedValue({ id: 'rv-2' });
      mockPrisma.auditLog.create.mockResolvedValue({});

      await service.create('org-1', 'bas-1', -123456, 'user-1');

      expect(mockPrisma.refundVerification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ expectedAmountCents: 123456 }),
      });
    });
  });

  describe('transition', () => {
    const baseVerification = {
      id: 'rv-1',
      organisationId: 'org-1',
      basReturnId: 'bas-1',
      status: 'REFUND_EXPECTED',
      createdAt: new Date(),
    };

    it('should allow REFUND_EXPECTED → REFUND_NOTIFIED', async () => {
      mockPrisma.refundVerification.findFirst.mockResolvedValue(baseVerification);
      mockPrisma.refundVerification.update.mockResolvedValue({
        ...baseVerification,
        status: 'REFUND_NOTIFIED',
      });
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.transition(
        'org-1',
        'bas-1',
        {
          newStatus: 'REFUND_NOTIFIED',
          atoNoticeDate: new Date(),
        },
        'user-1',
      );

      expect(result.status).toBe('REFUND_NOTIFIED');
    });

    it('should allow REFUND_EXPECTED → RELEASED (fast-track)', async () => {
      mockPrisma.refundVerification.findFirst.mockResolvedValue(baseVerification);
      mockPrisma.refundVerification.update.mockResolvedValue({
        ...baseVerification,
        status: 'RELEASED',
      });
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.transition(
        'org-1',
        'bas-1',
        {
          newStatus: 'RELEASED',
          releaseDate: new Date(),
        },
        'user-1',
      );

      expect(result.status).toBe('RELEASED');
    });

    it('should allow REFUND_NOTIFIED → UNDER_REVIEW', async () => {
      mockPrisma.refundVerification.findFirst.mockResolvedValue({
        ...baseVerification,
        status: 'REFUND_NOTIFIED',
      });
      mockPrisma.refundVerification.update.mockResolvedValue({
        ...baseVerification,
        status: 'UNDER_REVIEW',
      });
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.transition(
        'org-1',
        'bas-1',
        {
          newStatus: 'UNDER_REVIEW',
        },
        'user-1',
      );

      expect(result.status).toBe('UNDER_REVIEW');
    });

    it('should allow UNDER_REVIEW → OFFSET with offset amount', async () => {
      mockPrisma.refundVerification.findFirst.mockResolvedValue({
        ...baseVerification,
        status: 'UNDER_REVIEW',
      });
      mockPrisma.refundVerification.update.mockResolvedValue({
        ...baseVerification,
        status: 'OFFSET',
        offsetAmountCents: 30000,
      });
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.transition(
        'org-1',
        'bas-1',
        {
          newStatus: 'OFFSET',
          offsetAmountCents: 30000,
        },
        'user-1',
      );

      expect(result.status).toBe('OFFSET');
    });

    it('should reject invalid transition RELEASED → REFUND_EXPECTED', async () => {
      mockPrisma.refundVerification.findFirst.mockResolvedValue({
        ...baseVerification,
        status: 'RELEASED',
      });

      await expect(
        service.transition('org-1', 'bas-1', { newStatus: 'REFUND_EXPECTED' }, 'user-1'),
      ).rejects.toThrow('Invalid transition');
    });

    it('should reject transition from OFFSET (terminal state)', async () => {
      mockPrisma.refundVerification.findFirst.mockResolvedValue({
        ...baseVerification,
        status: 'OFFSET',
      });

      await expect(
        service.transition('org-1', 'bas-1', { newStatus: 'RELEASED' }, 'user-1'),
      ).rejects.toThrow('none (terminal state)');
    });

    it('should throw when verification not found', async () => {
      mockPrisma.refundVerification.findFirst.mockResolvedValue(null);

      await expect(
        service.transition('org-1', 'bas-1', { newStatus: 'REFUND_NOTIFIED' }, 'user-1'),
      ).rejects.toThrow('Refund verification not found');
    });

    it('should allow UNDER_REVIEW → INFO_REQUESTED (request more info)', async () => {
      mockPrisma.refundVerification.findFirst.mockResolvedValue({
        ...baseVerification,
        status: 'UNDER_REVIEW',
      });
      mockPrisma.refundVerification.update.mockResolvedValue({
        ...baseVerification,
        status: 'INFO_REQUESTED',
      });
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.transition(
        'org-1',
        'bas-1',
        {
          newStatus: 'INFO_REQUESTED',
          infoRequestDate: new Date(),
        },
        'user-1',
      );

      expect(result.status).toBe('INFO_REQUESTED');
    });

    it('should emit audit event on transition', async () => {
      mockPrisma.refundVerification.findFirst.mockResolvedValue(baseVerification);
      mockPrisma.refundVerification.update.mockResolvedValue({
        ...baseVerification,
        status: 'REFUND_NOTIFIED',
      });
      mockPrisma.auditLog.create.mockResolvedValue({});

      await service.transition(
        'org-1',
        'bas-1',
        {
          newStatus: 'REFUND_NOTIFIED',
        },
        'user-1',
        'req-1',
      );

      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          entityType: 'RefundVerification',
          action: 'UPDATE',
          metadata: expect.objectContaining({
            previousStatus: 'REFUND_EXPECTED',
            newStatus: 'REFUND_NOTIFIED',
          }),
        }),
      });
    });
  });

  describe('checkSla', () => {
    it('should report no SLA breaches at day 0', () => {
      const now = new Date();
      const result = service.checkSla(now, now);

      expect(result.daysElapsed).toBe(0);
      expect(result.day14Due).toBe(false);
      expect(result.day30Due).toBe(false);
      expect(result.day60Due).toBe(false);
      expect(result.nextSlaLabel).toContain('14 days');
    });

    it('should report day 14 SLA at 15 days', () => {
      const created = new Date('2026-02-01');
      const asAt = new Date('2026-02-16');
      const result = service.checkSla(created, asAt);

      expect(result.daysElapsed).toBe(15);
      expect(result.day14Due).toBe(true);
      expect(result.day30Due).toBe(false);
      expect(result.day60Due).toBe(false);
      expect(result.nextSlaLabel).toContain('30 days');
    });

    it('should report day 30 SLA at 35 days', () => {
      const created = new Date('2026-01-15');
      const asAt = new Date('2026-02-19');
      const result = service.checkSla(created, asAt);

      expect(result.daysElapsed).toBe(35);
      expect(result.day14Due).toBe(true);
      expect(result.day30Due).toBe(true);
      expect(result.day60Due).toBe(false);
      expect(result.nextSlaLabel).toContain('60 days');
    });

    it('should report all SLA breaches at 65 days', () => {
      const created = new Date('2025-12-20');
      const asAt = new Date('2026-02-23');
      const result = service.checkSla(created, asAt);

      expect(result.daysElapsed).toBe(65);
      expect(result.day14Due).toBe(true);
      expect(result.day30Due).toBe(true);
      expect(result.day60Due).toBe(true);
      expect(result.nextSlaDate).toBeNull();
      expect(result.nextSlaLabel).toBeNull();
    });
  });

  describe('updateSlaAlerts', () => {
    it('should update flags for pending verifications past SLA dates', async () => {
      const old = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000); // 20 days ago
      mockPrisma.refundVerification.findMany.mockResolvedValue([
        {
          id: 'rv-1',
          status: 'REFUND_EXPECTED',
          createdAt: old,
          slaDay14Alert: false,
          slaDay30Alert: false,
          slaDay60Alert: false,
        },
      ]);
      mockPrisma.refundVerification.update.mockResolvedValue({});

      const results = await service.updateSlaAlerts('org-1');

      expect(results).toHaveLength(1);
      expect(results[0].updated).toBe(true);
      expect(mockPrisma.refundVerification.update).toHaveBeenCalledWith({
        where: { id: 'rv-1' },
        data: { slaDay14Alert: true },
      });
    });

    it('should skip already-alerted verifications', async () => {
      const old = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
      mockPrisma.refundVerification.findMany.mockResolvedValue([
        {
          id: 'rv-2',
          status: 'REFUND_EXPECTED',
          createdAt: old,
          slaDay14Alert: true, // Already flagged
          slaDay30Alert: false,
          slaDay60Alert: false,
        },
      ]);

      const results = await service.updateSlaAlerts('org-1');

      expect(results).toHaveLength(1);
      expect(results[0].updated).toBe(false);
      expect(mockPrisma.refundVerification.update).not.toHaveBeenCalled();
    });
  });

  describe('getMessagingTemplate', () => {
    it('should populate FOLLOW_UP template with values', () => {
      const result = service.getMessagingTemplate('FOLLOW_UP', {
        expectedAmount: '$500.00',
        basReturnId: 'bas-123',
        orgName: 'Test Pty Ltd',
        abn: '12 345 678 901',
        lodgedDate: '2026-01-15',
        daysElapsed: '30',
      });

      expect(result.id).toBe('follow_up');
      expect(result.subject).toContain('Outstanding BAS Refund');
      expect(result.body).toContain('$500.00');
      expect(result.body).toContain('bas-123');
      expect(result.body).toContain('Test Pty Ltd');
      expect(result.body).toContain('30 days');
    });

    it('should populate INFO_RESPONSE template', () => {
      const result = service.getMessagingTemplate('INFO_RESPONSE', {
        infoRequestDate: '2026-02-01',
        expectedAmount: '$1,234.56',
        basReturnId: 'bas-456',
        periodEnd: '2025-12-31',
        orgName: 'Acme Corp',
        abn: '98 765 432 100',
        attachmentList: '- Bank statement\n- Tax invoices',
      });

      expect(result.id).toBe('info_response');
      expect(result.body).toContain('2026-02-01');
      expect(result.body).toContain('$1,234.56');
    });

    it('should populate OBJECTION template', () => {
      const result = service.getMessagingTemplate('OBJECTION', {
        expectedAmount: '$2,000.00',
        basReturnId: 'bas-789',
        orgName: 'Widget Co',
        abn: '11 222 333 444',
        objectionGrounds: 'Offset was incorrectly applied',
      });

      expect(result.id).toBe('objection');
      expect(result.body).toContain('Part IVC');
      expect(result.body).toContain('Offset was incorrectly applied');
    });

    it('should throw for unknown template', () => {
      expect(() => service.getMessagingTemplate('UNKNOWN' as any, {})).toThrow('Unknown template');
    });
  });

  describe('messaging templates exist', () => {
    it('should have all 3 templates', () => {
      expect(Object.keys(REFUND_MESSAGING_TEMPLATES)).toEqual([
        'INFO_RESPONSE',
        'OBJECTION',
        'FOLLOW_UP',
      ]);
    });
  });
});
