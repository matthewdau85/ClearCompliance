import { describe, it, expect, beforeEach } from 'vitest';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';
import { AuditLogService } from './auditLogService.js';
import { sha256, canonicalJson } from '@clearcompliance/shared';

describe('AuditLogService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: AuditLogService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    service = new AuditLogService(prisma as any);
  });

  describe('emitAuditEvent', () => {
    it('should create audit log with hash when no previous event exists', async () => {
      prisma.auditLog.findFirst.mockResolvedValue(null);
      prisma.auditLog.create.mockResolvedValue({
        id: 'audit_1',
        organisationId: 'org_1',
        entityType: 'ConnectorCredential',
        entityId: 'cred_1',
        action: 'CREATE',
        actorUserId: 'user_1',
        previousHash: null,
        currentHash: 'somehash',
        changes: null,
        metadata: null,
        createdAt: new Date(),
      });

      await service.emitAuditEvent({
        organisationId: 'org_1',
        entityType: 'ConnectorCredential',
        entityId: 'cred_1',
        action: 'CREATE',
        actorUserId: 'user_1',
      });

      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organisationId: 'org_1',
          entityType: 'ConnectorCredential',
          entityId: 'cred_1',
          action: 'CREATE',
          actorUserId: 'user_1',
          previousHash: null,
          currentHash: expect.any(String),
        }),
      });
    });

    it('should chain hash from previous event', async () => {
      const previousHash = 'abc123previoushash';
      prisma.auditLog.findFirst.mockResolvedValue({
        currentHash: previousHash,
      } as any);

      let capturedData: any;
      prisma.auditLog.create.mockImplementation((args: any) => {
        capturedData = args.data;
        return Promise.resolve({ id: 'audit_2', ...args.data });
      });

      await service.emitAuditEvent({
        organisationId: 'org_1',
        entityType: 'ConnectorCredential',
        entityId: 'cred_1',
        action: 'DELETE',
        actorUserId: 'user_1',
      });

      expect(capturedData.previousHash).toBe(previousHash);
      expect(capturedData.currentHash).not.toBe(previousHash);
    });

    it('should compute deterministic hash from event fields', async () => {
      prisma.auditLog.findFirst.mockResolvedValue(null);

      let capturedHash: string | undefined;
      prisma.auditLog.create.mockImplementation((args: any) => {
        capturedHash = args.data.currentHash;
        return Promise.resolve({ id: 'audit_1', ...args.data });
      });

      await service.emitAuditEvent({
        organisationId: 'org_1',
        entityType: 'Account',
        entityId: 'acc_1',
        action: 'UPDATE',
        actorUserId: 'user_1',
        changes: { name: { old: 'Old Name', new: 'New Name' } },
      });

      // Compute expected hash
      const expectedFields = {
        organisationId: 'org_1',
        entityType: 'Account',
        entityId: 'acc_1',
        action: 'UPDATE',
        actorUserId: 'user_1',
        changes: { name: { old: 'Old Name', new: 'New Name' } },
        metadata: null,
        previousHash: null,
      };
      const expectedHash = sha256(canonicalJson(expectedFields));

      expect(capturedHash).toBe(expectedHash);
    });

    it('should store changes as JSON string', async () => {
      prisma.auditLog.findFirst.mockResolvedValue(null);

      let capturedData: any;
      prisma.auditLog.create.mockImplementation((args: any) => {
        capturedData = args.data;
        return Promise.resolve({ id: 'audit_1', ...args.data });
      });

      const changes = { balance: { old: 1000, new: 2000 } };
      await service.emitAuditEvent({
        organisationId: 'org_1',
        entityType: 'Account',
        entityId: 'acc_1',
        action: 'UPDATE',
        changes,
      });

      expect(capturedData.changes).toBe(JSON.stringify(changes));
    });

    it('should store metadata as JSON string', async () => {
      prisma.auditLog.findFirst.mockResolvedValue(null);

      let capturedData: any;
      prisma.auditLog.create.mockImplementation((args: any) => {
        capturedData = args.data;
        return Promise.resolve({ id: 'audit_1', ...args.data });
      });

      const metadata = { reason: 'soft delete', requestId: 'req_123' };
      await service.emitAuditEvent({
        organisationId: 'org_1',
        entityType: 'ConnectorCredential',
        entityId: 'cred_1',
        action: 'DELETE',
        metadata,
      });

      expect(capturedData.metadata).toBe(JSON.stringify(metadata));
    });

    it('should handle null actorUserId', async () => {
      prisma.auditLog.findFirst.mockResolvedValue(null);

      let capturedData: any;
      prisma.auditLog.create.mockImplementation((args: any) => {
        capturedData = args.data;
        return Promise.resolve({ id: 'audit_1', ...args.data });
      });

      await service.emitAuditEvent({
        organisationId: 'org_1',
        entityType: 'System',
        entityId: 'sys_1',
        action: 'CREATE',
        actorUserId: null,
      });

      expect(capturedData.actorUserId).toBeNull();
    });
  });
});
