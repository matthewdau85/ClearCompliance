// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as crypto from 'crypto';
import { AtoCallbackService } from './atoCallbackService.js';
import type { PrismaClient } from '@prisma/client';

const TEST_SECRET = 'a'.repeat(64); // 64 chars, meets >=32 requirement

function createMockPrisma() {
  const prisma: Record<string, any> = {
    sbrSubmission: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockImplementation((args) => ({ id: args.where.id, ...args.data })),
    },
    basReturn: {
      update: vi.fn().mockResolvedValue({}),
    },
    auditLog: {
      create: vi.fn().mockResolvedValue({ id: 'audit_001' }),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    $executeRaw: vi.fn().mockResolvedValue(0),
  };
  prisma.$transaction = vi
    .fn()
    .mockImplementation(async (fn: (tx: any) => Promise<unknown>) => fn(prisma));

  return prisma as unknown as PrismaClient;
}

function signPayload(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function makeCallbackPayload(overrides: Record<string, any> = {}) {
  return JSON.stringify({
    submissionId: 'sub_001',
    receiptId: 'SBR-RCV-12345678',
    referenceNumber: 'SBR-REF-001',
    status: 'ACCEPTED',
    processedAt: '2025-10-28T12:00:00Z',
    messageType: 'BAS_LODGMENT',
    ...overrides,
  });
}

describe('AtoCallbackService', () => {
  beforeEach(() => {
    process.env.ATO_WEBHOOK_SECRET = TEST_SECRET;
  });

  // ─── Signature Verification ──────────────────────────────────────────

  describe('verifySignature', () => {
    it('should verify valid HMAC-SHA256 signature', () => {
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);
      const body = '{"test":"data"}';
      const sig = signPayload(body, TEST_SECRET);

      expect(service.verifySignature(body, sig)).toBe(true);
    });

    it('should reject invalid signature', () => {
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);
      const body = '{"test":"data"}';
      const badSig = 'a'.repeat(64);

      expect(service.verifySignature(body, badSig)).toBe(false);
    });

    it('should reject when signature length differs', () => {
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);

      expect(service.verifySignature('body', 'short')).toBe(false);
    });

    it('should reject when no webhook secret configured', () => {
      delete process.env.ATO_WEBHOOK_SECRET;
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);

      expect(service.verifySignature('body', 'sig')).toBe(false);
    });
  });

  // ─── processCallback ────────────────────────────────────────────────

  describe('processCallback', () => {
    it('should reject invalid signature', async () => {
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);
      const body = makeCallbackPayload();

      const result = await service.processCallback(body, 'bad_signature', 'user_001');
      expect(result.verified).toBe(false);
      expect(result.error).toBe('Invalid webhook signature');
    });

    it('should reject invalid JSON', async () => {
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);
      const body = 'not json {{{';
      const sig = signPayload(body, TEST_SECRET);

      const result = await service.processCallback(body, sig, 'user_001');
      expect(result.verified).toBe(false);
      expect(result.error).toBe('Invalid JSON payload');
    });

    it('should reject payload missing required fields', async () => {
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);
      const body = JSON.stringify({ submissionId: 'sub_001' }); // missing receiptId, status
      const sig = signPayload(body, TEST_SECRET);

      const result = await service.processCallback(body, sig, 'user_001');
      expect(result.verified).toBe(false);
      expect(result.error).toBe('Missing required fields');
    });

    it('should handle submission not found', async () => {
      const prisma = createMockPrisma();
      (prisma as any).sbrSubmission.findFirst.mockResolvedValue(null);
      const service = new AtoCallbackService(prisma);
      const body = makeCallbackPayload();
      const sig = signPayload(body, TEST_SECRET);

      const result = await service.processCallback(body, sig, 'user_001');
      expect(result.verified).toBe(true);
      expect(result.error).toBe('Submission not found for receipt ID');
      expect(result.payload).toBeDefined();
    });

    it('should update submission to ACCEPTED on success', async () => {
      const prisma = createMockPrisma();
      const mockSubmission = {
        id: 'sub_001',
        organisationId: 'org_001',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas_001',
      };
      (prisma as any).sbrSubmission.findFirst.mockResolvedValue(mockSubmission);
      const service = new AtoCallbackService(prisma);
      const body = makeCallbackPayload();
      const sig = signPayload(body, TEST_SECRET);

      const result = await service.processCallback(body, sig, 'user_001');

      expect(result.verified).toBe(true);
      expect(result.payload?.status).toBe('ACCEPTED');
      expect((prisma as any).sbrSubmission.update).toHaveBeenCalledWith({
        where: { id: 'sub_001' },
        data: expect.objectContaining({
          status: 'ACCEPTED',
          atoReferenceNumber: 'SBR-REF-001',
          isDelayed: false,
        }),
      });
    });

    it('should update BasReturn reference number on BAS acceptance', async () => {
      const prisma = createMockPrisma();
      const mockSubmission = {
        id: 'sub_001',
        organisationId: 'org_001',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas_001',
      };
      (prisma as any).sbrSubmission.findFirst.mockResolvedValue(mockSubmission);
      const service = new AtoCallbackService(prisma);
      const body = makeCallbackPayload();
      const sig = signPayload(body, TEST_SECRET);

      await service.processCallback(body, sig, 'user_001');

      expect((prisma as any).basReturn.update).toHaveBeenCalledWith({
        where: { id: 'bas_001' },
        data: { atoReferenceNumber: 'SBR-REF-001' },
      });
    });

    it('should not update BasReturn for STP submissions', async () => {
      const prisma = createMockPrisma();
      const mockSubmission = {
        id: 'sub_001',
        organisationId: 'org_001',
        type: 'STP_PAYROLL',
        sourceEntityId: 'stp_001',
      };
      (prisma as any).sbrSubmission.findFirst.mockResolvedValue(mockSubmission);
      const service = new AtoCallbackService(prisma);
      const body = makeCallbackPayload();
      const sig = signPayload(body, TEST_SECRET);

      await service.processCallback(body, sig, 'user_001');

      expect((prisma as any).basReturn.update).not.toHaveBeenCalled();
    });

    it('should handle REJECTED status with errors', async () => {
      const prisma = createMockPrisma();
      const mockSubmission = {
        id: 'sub_001',
        organisationId: 'org_001',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas_001',
      };
      (prisma as any).sbrSubmission.findFirst.mockResolvedValue(mockSubmission);
      const service = new AtoCallbackService(prisma);
      const body = makeCallbackPayload({
        status: 'REJECTED',
        errors: [
          { code: 'E001', message: 'Invalid ABN', severity: 'ERROR' },
          { code: 'E002', message: 'Period mismatch', severity: 'ERROR' },
        ],
      });
      const sig = signPayload(body, TEST_SECRET);

      await service.processCallback(body, sig, 'user_001');

      expect((prisma as any).sbrSubmission.update).toHaveBeenCalledWith({
        where: { id: 'sub_001' },
        data: expect.objectContaining({
          status: 'REJECTED',
          lastError: 'E001: Invalid ABN; E002: Period mismatch',
        }),
      });
    });

    it('should handle ERROR status', async () => {
      const prisma = createMockPrisma();
      const mockSubmission = {
        id: 'sub_001',
        organisationId: 'org_001',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas_001',
      };
      (prisma as any).sbrSubmission.findFirst.mockResolvedValue(mockSubmission);
      const service = new AtoCallbackService(prisma);
      const body = makeCallbackPayload({ status: 'ERROR' });
      const sig = signPayload(body, TEST_SECRET);

      await service.processCallback(body, sig, 'user_001');

      expect((prisma as any).sbrSubmission.update).toHaveBeenCalledWith({
        where: { id: 'sub_001' },
        data: expect.objectContaining({
          status: 'REJECTED',
          lastError: 'ATO processing error',
        }),
      });
    });

    it('should emit audit event on successful callback', async () => {
      const prisma = createMockPrisma();
      const mockSubmission = {
        id: 'sub_001',
        organisationId: 'org_001',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas_001',
      };
      (prisma as any).sbrSubmission.findFirst.mockResolvedValue(mockSubmission);
      const service = new AtoCallbackService(prisma);
      const body = makeCallbackPayload();
      const sig = signPayload(body, TEST_SECRET);

      await service.processCallback(body, sig, 'user_001');

      expect((prisma as any).auditLog.create).toHaveBeenCalledTimes(1);
    });
  });

  // ─── pollPendingSubmissions ──────────────────────────────────────────

  describe('pollPendingSubmissions', () => {
    it('should return empty array when no pending submissions', async () => {
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);

      const results = await service.pollPendingSubmissions('org_001');
      expect(results).toEqual([]);
    });

    it('should return polling results for pending submissions', async () => {
      const prisma = createMockPrisma();
      (prisma as any).sbrSubmission.findMany.mockResolvedValue([
        {
          id: 'sub_001',
          status: 'SUBMITTED',
          atoReceiptId: 'RCV-001',
          atoReferenceNumber: null,
          submittedAt: new Date(),
          isDelayed: false,
        },
      ]);
      const service = new AtoCallbackService(prisma);

      const results = await service.pollPendingSubmissions('org_001');

      expect(results).toHaveLength(1);
      expect(results[0]).toEqual({
        submissionId: 'sub_001',
        status: 'SUBMITTED',
        receiptId: 'RCV-001',
        referenceNumber: null,
        isResolved: false,
      });
    });

    it('should mark stale submissions (>24h) as delayed', async () => {
      const prisma = createMockPrisma();
      const staleDate = new Date(Date.now() - 25 * 60 * 60 * 1000); // 25 hours ago
      (prisma as any).sbrSubmission.findMany.mockResolvedValue([
        {
          id: 'sub_stale',
          status: 'SUBMITTED',
          atoReceiptId: 'RCV-002',
          submittedAt: staleDate,
          isDelayed: false,
        },
      ]);
      const service = new AtoCallbackService(prisma);

      await service.pollPendingSubmissions('org_001');

      expect((prisma as any).sbrSubmission.update).toHaveBeenCalledWith({
        where: { id: 'sub_stale' },
        data: { isDelayed: true, delayReason: 'No response after 24 hours' },
      });
    });

    it('should not re-mark already-delayed submissions', async () => {
      const prisma = createMockPrisma();
      const staleDate = new Date(Date.now() - 48 * 60 * 60 * 1000);
      (prisma as any).sbrSubmission.findMany.mockResolvedValue([
        {
          id: 'sub_delayed',
          status: 'SUBMITTED',
          atoReceiptId: 'RCV-003',
          submittedAt: staleDate,
          isDelayed: true, // Already delayed
        },
      ]);
      const service = new AtoCallbackService(prisma);

      await service.pollPendingSubmissions('org_001');

      expect((prisma as any).sbrSubmission.update).not.toHaveBeenCalled();
    });

    it('should correctly identify resolved submissions', async () => {
      const prisma = createMockPrisma();
      (prisma as any).sbrSubmission.findMany.mockResolvedValue([
        {
          id: 'sub_accepted',
          status: 'ACCEPTED',
          atoReceiptId: 'RCV-004',
          atoReferenceNumber: 'REF-004',
          submittedAt: new Date(),
          isDelayed: false,
        },
      ]);
      const service = new AtoCallbackService(prisma);

      const results = await service.pollPendingSubmissions('org_001');

      expect(results[0]!.isResolved).toBe(true);
    });
  });

  // ─── isWebhookConfigured ────────────────────────────────────────────

  describe('isWebhookConfigured', () => {
    it('should return true when secret is >=32 chars', () => {
      process.env.ATO_WEBHOOK_SECRET = 'a'.repeat(32);
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);

      expect(service.isWebhookConfigured()).toBe(true);
    });

    it('should return false when secret is too short', () => {
      process.env.ATO_WEBHOOK_SECRET = 'short';
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);

      expect(service.isWebhookConfigured()).toBe(false);
    });

    it('should return false when secret is not set', () => {
      delete process.env.ATO_WEBHOOK_SECRET;
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);

      expect(service.isWebhookConfigured()).toBe(false);
    });
  });

  // ─── generateTestSignature ──────────────────────────────────────────

  describe('generateTestSignature', () => {
    it('should generate matching signature for verification roundtrip', () => {
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);
      const body = '{"test":"roundtrip"}';
      const sig = service.generateTestSignature(body);

      expect(sig).toBeTruthy();
      expect(service.verifySignature(body, sig!)).toBe(true);
    });

    it('should return null when no secret configured', () => {
      delete process.env.ATO_WEBHOOK_SECRET;
      const prisma = createMockPrisma();
      const service = new AtoCallbackService(prisma);

      expect(service.generateTestSignature('test')).toBeNull();
    });
  });
});
