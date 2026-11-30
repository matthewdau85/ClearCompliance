// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
    (prisma.$transaction as any).mockImplementation((cb: any) => cb(prisma));
    (prisma.$executeRaw as any).mockResolvedValue(0);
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
        requestId: null,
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
          requestId: null,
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
        requestId: null,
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

      expect(capturedData.metadata).toEqual(metadata);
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

    it('should include requestId in hash computation', async () => {
      prisma.auditLog.findFirst.mockResolvedValue(null);

      let capturedData: any;
      prisma.auditLog.create.mockImplementation((args: any) => {
        capturedData = args.data;
        return Promise.resolve({ id: 'audit_1', ...args.data });
      });

      await service.emitAuditEvent({
        organisationId: 'org_1',
        entityType: 'Account',
        entityId: 'acc_1',
        action: 'CREATE',
        actorUserId: 'user_1',
        requestId: 'req_abc123',
      });

      // Compute expected hash with requestId
      const expectedFields = {
        organisationId: 'org_1',
        entityType: 'Account',
        entityId: 'acc_1',
        action: 'CREATE',
        actorUserId: 'user_1',
        requestId: 'req_abc123',
        changes: null,
        metadata: null,
        previousHash: null,
      };
      const expectedHash = sha256(canonicalJson(expectedFields));

      expect(capturedData.requestId).toBe('req_abc123');
      expect(capturedData.currentHash).toBe(expectedHash);
    });
  });

  describe('listAuditLogs', () => {
    it('should list audit logs for organisation', async () => {
      const mockLogs = [
        {
          id: 'audit_1',
          organisationId: 'org_1',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'CREATE',
          actorUserId: 'user_1',
          requestId: null,
          previousHash: null,
          currentHash: 'hash1',
          changes: null,
          metadata: null,
          createdAt: new Date(),
        },
      ];
      prisma.auditLog.findMany.mockResolvedValue(mockLogs);

      const result = await service.listAuditLogs('org_1');

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith({
        where: { organisationId: 'org_1' },
        orderBy: { createdAt: 'desc' },
        take: 100,
        skip: 0,
      });
      expect(result).toEqual(mockLogs);
    });

    it('should filter by entityType and entityId', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);

      await service.listAuditLogs('org_1', {
        entityType: 'Account',
        entityId: 'acc_1',
      });

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith({
        where: {
          organisationId: 'org_1',
          entityType: 'Account',
          entityId: 'acc_1',
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
        skip: 0,
      });
    });

    it('should apply limit and offset', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);

      await service.listAuditLogs('org_1', { limit: 50, offset: 10 });

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith({
        where: { organisationId: 'org_1' },
        orderBy: { createdAt: 'desc' },
        take: 50,
        skip: 10,
      });
    });
  });

  describe('verifyChain', () => {
    it('should return valid for empty chain', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);

      const result = await service.verifyChain('org_1');

      expect(result).toEqual({
        valid: true,
        totalEvents: 0,
        verifiedEvents: 0,
      });
    });

    it('should verify valid chain', async () => {
      // Create a valid chain of events
      const event1Fields = {
        organisationId: 'org_1',
        entityType: 'Account',
        entityId: 'acc_1',
        action: 'CREATE',
        actorUserId: 'user_1',
        requestId: null,
        changes: null,
        metadata: null,
        previousHash: null,
      };
      const hash1 = sha256(canonicalJson(event1Fields));

      const event2Fields = {
        organisationId: 'org_1',
        entityType: 'Account',
        entityId: 'acc_1',
        action: 'UPDATE',
        actorUserId: 'user_1',
        requestId: null,
        changes: { name: { old: 'Old', new: 'New' } },
        metadata: null,
        previousHash: hash1,
      };
      const hash2 = sha256(canonicalJson(event2Fields));

      prisma.auditLog.findMany.mockResolvedValue([
        {
          id: 'audit_1',
          organisationId: 'org_1',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'CREATE',
          actorUserId: 'user_1',
          requestId: null,
          previousHash: null,
          currentHash: hash1,
          changes: null,
          metadata: null,
          createdAt: new Date('2026-01-01'),
        },
        {
          id: 'audit_2',
          organisationId: 'org_1',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'UPDATE',
          actorUserId: 'user_1',
          requestId: null,
          previousHash: hash1,
          currentHash: hash2,
          changes: JSON.stringify({ name: { old: 'Old', new: 'New' } }),
          metadata: null,
          createdAt: new Date('2026-01-02'),
        },
      ]);

      const result = await service.verifyChain('org_1');

      expect(result).toEqual({
        valid: true,
        totalEvents: 2,
        verifiedEvents: 2,
      });
    });

    it('should detect broken chain (wrong previousHash)', async () => {
      // Create a valid first event hash
      const event1Fields = {
        organisationId: 'org_1',
        entityType: 'Account',
        entityId: 'acc_1',
        action: 'CREATE',
        actorUserId: 'user_1',
        requestId: null,
        changes: null,
        metadata: null,
        previousHash: null,
      };
      const hash1 = sha256(canonicalJson(event1Fields));

      prisma.auditLog.findMany.mockResolvedValue([
        {
          id: 'audit_1',
          organisationId: 'org_1',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'CREATE',
          actorUserId: 'user_1',
          requestId: null,
          previousHash: null,
          currentHash: hash1,
          changes: null,
          metadata: null,
          createdAt: new Date('2026-01-01'),
        },
        {
          id: 'audit_2',
          organisationId: 'org_1',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'UPDATE',
          actorUserId: 'user_1',
          requestId: null,
          previousHash: 'wrong_hash', // Should be hash1
          currentHash: 'some_hash',
          changes: null,
          metadata: null,
          createdAt: new Date('2026-01-02'),
        },
      ]);

      const result = await service.verifyChain('org_1');

      expect(result.valid).toBe(false);
      expect(result.brokenAt?.eventId).toBe('audit_2');
    });

    it('should detect tampered event (hash mismatch)', async () => {
      const event1Fields = {
        organisationId: 'org_1',
        entityType: 'Account',
        entityId: 'acc_1',
        action: 'CREATE',
        actorUserId: 'user_1',
        requestId: null,
        changes: null,
        metadata: null,
        previousHash: null,
      };
      const correctHash = sha256(canonicalJson(event1Fields));

      prisma.auditLog.findMany.mockResolvedValue([
        {
          id: 'audit_1',
          organisationId: 'org_1',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'CREATE',
          actorUserId: 'user_1',
          requestId: null,
          previousHash: null,
          currentHash: 'tampered_hash', // Should be correctHash
          changes: null,
          metadata: null,
          createdAt: new Date('2026-01-01'),
        },
      ]);

      const result = await service.verifyChain('org_1');

      expect(result.valid).toBe(false);
      expect(result.brokenAt?.eventId).toBe('audit_1');
      expect(result.brokenAt?.expectedHash).toBe(correctHash);
      expect(result.brokenAt?.actualHash).toBe('tampered_hash');
    });

    it('should detect a tampered changes payload (hash mismatch via JSON.parse)', async () => {
      // Event 1 is valid. Event 2 was hashed with changes
      // { name: { old: 'Old', new: 'New' } }, but the stored changes JSON
      // was later altered to 'Tampered' — the recomputed hash no longer
      // matches currentHash, so verification must fail at audit_2. This
      // exercises the JSON.parse(changes) branch of verifyChain, which the
      // other negative tests (null changes) do not cover.
      const event1Fields = {
        organisationId: 'org_1',
        entityType: 'Account',
        entityId: 'acc_1',
        action: 'CREATE',
        actorUserId: 'user_1',
        requestId: null,
        changes: null,
        metadata: null,
        previousHash: null,
      };
      const hash1 = sha256(canonicalJson(event1Fields));

      prisma.auditLog.findMany.mockResolvedValue([
        {
          id: 'audit_1',
          organisationId: 'org_1',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'CREATE',
          actorUserId: 'user_1',
          requestId: null,
          previousHash: null,
          currentHash: hash1,
          changes: null,
          metadata: null,
          createdAt: new Date('2026-01-01'),
        },
        {
          id: 'audit_2',
          organisationId: 'org_1',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'UPDATE',
          actorUserId: 'user_1',
          requestId: null,
          previousHash: hash1,
          // currentHash was computed over changes { new: 'New' }; the
          // stored payload now says 'Tampered'.
          currentHash: sha256(
            canonicalJson({
              organisationId: 'org_1',
              entityType: 'Account',
              entityId: 'acc_1',
              action: 'UPDATE',
              actorUserId: 'user_1',
              requestId: null,
              changes: { name: { old: 'Old', new: 'New' } },
              metadata: null,
              previousHash: hash1,
            }),
          ),
          changes: JSON.stringify({ name: { old: 'Old', new: 'Tampered' } }),
          metadata: null,
          createdAt: new Date('2026-01-02'),
        },
      ]);

      const result = await service.verifyChain('org_1');

      expect(result.valid).toBe(false);
      expect(result.brokenAt?.eventId).toBe('audit_2');
    });
  });

  describe('getAuditLog', () => {
    it('should return audit log by id', async () => {
      const mockLog = {
        id: 'audit_1',
        organisationId: 'org_1',
        entityType: 'Account',
        entityId: 'acc_1',
        action: 'CREATE',
        actorUserId: 'user_1',
        requestId: null,
        previousHash: null,
        currentHash: 'hash1',
        changes: null,
        metadata: null,
        createdAt: new Date(),
      };
      prisma.auditLog.findFirst.mockResolvedValue(mockLog);

      const result = await service.getAuditLog('org_1', 'audit_1');

      expect(prisma.auditLog.findFirst).toHaveBeenCalledWith({
        where: { id: 'audit_1', organisationId: 'org_1' },
      });
      expect(result).toEqual(mockLog);
    });

    it('should return null if not found', async () => {
      prisma.auditLog.findFirst.mockResolvedValue(null);

      const result = await service.getAuditLog('org_1', 'nonexistent');

      expect(result).toBeNull();
    });
  });
});
