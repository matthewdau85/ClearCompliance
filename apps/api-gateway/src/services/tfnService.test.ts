// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TfnService } from './tfnService.js';
import type { PrismaClient } from '@prisma/client';

// Valid test encryption key (64 hex chars = 32 bytes)
const TEST_KEY = 'a'.repeat(64);

function createMockPrisma() {
  const employeeStore: Record<string, any> = {};

  const prisma: Record<string, any> = {
    employee: {
      update: vi.fn().mockImplementation((args) => {
        const id = args.where.id;
        employeeStore[id] = { ...employeeStore[id], ...args.data };
        return employeeStore[id];
      }),
      findFirst: vi.fn().mockImplementation((args) => {
        return employeeStore[args.where.id] ?? null;
      }),
      findMany: vi.fn().mockResolvedValue([]),
    },
    auditLog: {
      create: vi.fn().mockResolvedValue({ id: 'audit_001' }),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    $executeRaw: vi.fn().mockResolvedValue(0),
    _store: employeeStore,
  };
  prisma.$transaction = vi
    .fn()
    .mockImplementation(async (fn: (tx: any) => Promise<unknown>) => fn(prisma));

  return prisma as unknown as PrismaClient & { _store: Record<string, any> };
}

describe('TfnService', () => {
  beforeEach(() => {
    process.env.TFN_ENCRYPTION_KEY = TEST_KEY;
  });

  describe('isValidTFN', () => {
    it('should accept valid 9-digit TFN', () => {
      const service = new TfnService({} as PrismaClient);
      // 123 456 782 is a valid TFN (check digit passes)
      expect(service.isValidTFN('123 456 782')).toBe(true);
    });

    it('should accept valid TFN without spaces', () => {
      const service = new TfnService({} as PrismaClient);
      expect(service.isValidTFN('123456782')).toBe(true);
    });

    it('should accept 8-digit legacy TFN', () => {
      const service = new TfnService({} as PrismaClient);
      expect(service.isValidTFN('12345678')).toBe(true);
    });

    it('should reject too-short TFN', () => {
      const service = new TfnService({} as PrismaClient);
      expect(service.isValidTFN('1234567')).toBe(false);
    });

    it('should reject too-long TFN', () => {
      const service = new TfnService({} as PrismaClient);
      expect(service.isValidTFN('1234567890')).toBe(false);
    });

    it('should reject TFN with letters', () => {
      const service = new TfnService({} as PrismaClient);
      expect(service.isValidTFN('12345678A')).toBe(false);
    });

    it('should reject 9-digit TFN with invalid check digit', () => {
      const service = new TfnService({} as PrismaClient);
      // 123 456 789 fails check digit (sum % 11 != 0)
      expect(service.isValidTFN('123456789')).toBe(false);
    });
  });

  describe('maskTFN', () => {
    it('should mask showing last 6 digits', () => {
      const service = new TfnService({} as PrismaClient);
      expect(service.maskTFN('123 456 782')).toBe('***456 782');
    });

    it('should mask 8-digit TFN', () => {
      const service = new TfnService({} as PrismaClient);
      expect(service.maskTFN('12345678')).toBe('***345 678');
    });

    it('should handle short input gracefully', () => {
      const service = new TfnService({} as PrismaClient);
      expect(service.maskTFN('12345')).toBe('***12345');
    });
  });

  describe('encrypt/decrypt roundtrip', () => {
    it('should encrypt and decrypt TFN correctly', () => {
      const service = new TfnService({} as PrismaClient);
      const tfn = '123456782';
      const encrypted = service.encryptTFN(tfn);
      expect(encrypted).not.toBe(tfn);
      expect(encrypted.length).toBeGreaterThan(0);
      const decrypted = service.decryptTFN(encrypted);
      expect(decrypted).toBe(tfn);
    });

    it('should strip spaces before encryption', () => {
      const service = new TfnService({} as PrismaClient);
      const encrypted = service.encryptTFN('123 456 782');
      const decrypted = service.decryptTFN(encrypted);
      expect(decrypted).toBe('123456782');
    });

    it('should produce different ciphertext each time (random IV)', () => {
      const service = new TfnService({} as PrismaClient);
      const e1 = service.encryptTFN('123456782');
      const e2 = service.encryptTFN('123456782');
      expect(e1).not.toBe(e2); // Different IVs
    });
  });

  describe('isEncryptionAvailable', () => {
    it('should return true when key is configured', () => {
      const service = new TfnService({} as PrismaClient);
      expect(service.isEncryptionAvailable()).toBe(true);
    });

    it('should return false when key is not configured', () => {
      delete process.env.TFN_ENCRYPTION_KEY;
      delete process.env.CONNECTOR_SECRET_KEY;
      const service = new TfnService({} as PrismaClient);
      expect(service.isEncryptionAvailable()).toBe(false);
    });
  });

  describe('storeEmployeeTFN', () => {
    it('should store encrypted TFN and never write a plaintext field', async () => {
      const prisma = createMockPrisma();
      (prisma as any)._store['emp_001'] = { id: 'emp_001' };
      const service = new TfnService(prisma);

      const result = await service.storeEmployeeTFN('emp_001', '123456782', 'user_001', 'org_001');

      expect(result.masked).toBe('***456 782');
      const updateCall = (prisma.employee.update as any).mock.calls[0][0];
      // The plaintext column is dropped: the write must not reference `tfn`
      // at all (Prisma rejects unknown fields against the new schema).
      expect(updateCall.data).not.toHaveProperty('tfn');
      expect(updateCall.data.tfnEncrypted).toBeTruthy();
      expect(updateCall.data.tfnMasked).toBe('***456 782');
    });

    it('should run the write inside an RLS-scoped transaction (app.current_org set)', async () => {
      const prisma = createMockPrisma();
      const service = new TfnService(prisma);

      await service.storeEmployeeTFN('emp_001', '123456782', 'user_001', 'org_001');

      // The audit emit runs its own $transaction afterwards, so assert on
      // ORDER, not counts: the set_config call must be the first $executeRaw
      // call and must precede the employee write.
      const rawMock = (prisma as any).$executeRaw;
      expect(rawMock).toHaveBeenCalled();
      const setConfigCall = rawMock.mock.calls[0];
      expect(String(setConfigCall[0][0])).toContain('set_config');
      expect(String(setConfigCall[0][0])).toContain('app.current_org');
      expect(setConfigCall).toContain('org_001');
      const rawOrder = rawMock.mock.invocationCallOrder[0];
      const updateOrder = (prisma.employee.update as any).mock.invocationCallOrder[0];
      expect(rawOrder).toBeLessThan(updateOrder);
    });

    it('should reject invalid TFN', async () => {
      const prisma = createMockPrisma();
      const service = new TfnService(prisma);

      await expect(
        service.storeEmployeeTFN('emp_001', 'invalid', 'user_001', 'org_001'),
      ).rejects.toThrow('Invalid TFN format');
    });

    it('should emit audit event', async () => {
      const prisma = createMockPrisma();
      const service = new TfnService(prisma);

      await service.storeEmployeeTFN('emp_001', '123456782', 'user_001', 'org_001');

      expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('retrieveEmployeeTFN', () => {
    it('should decrypt and return TFN with audit logging', async () => {
      const prisma = createMockPrisma();
      const service = new TfnService(prisma);
      const encrypted = service.encryptTFN('123456782');

      (prisma.employee.findFirst as any).mockResolvedValue({
        tfnEncrypted: encrypted,
      });

      const result = await service.retrieveEmployeeTFN(
        'emp_001',
        'user_001',
        'org_001',
        'STP lodgment',
      );

      expect(result).toBe('123456782');
      expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
    });

    it('should run the read inside an RLS-scoped transaction (app.current_org set)', async () => {
      const prisma = createMockPrisma();
      const service = new TfnService(prisma);

      (prisma.employee.findFirst as any).mockResolvedValue({ tfnEncrypted: null });

      await service.retrieveEmployeeTFN('emp_001', 'user_001', 'org_001', 'STP lodgment');

      // The audit emit runs its own $transaction afterwards, so assert on
      // ORDER, not counts: the set_config call must be the first $executeRaw
      // call and must precede the employee read.
      const rawMock = (prisma as any).$executeRaw;
      expect(rawMock).toHaveBeenCalled();
      const setConfigCall = rawMock.mock.calls[0];
      expect(String(setConfigCall[0][0])).toContain('set_config');
      expect(String(setConfigCall[0][0])).toContain('app.current_org');
      expect(setConfigCall).toContain('org_001');
      const rawOrder = rawMock.mock.invocationCallOrder[0];
      const findOrder = (prisma.employee.findFirst as any).mock.invocationCallOrder[0];
      expect(rawOrder).toBeLessThan(findOrder);
      // The read selects ONLY the encrypted column — no plaintext field.
      const findCall = (prisma.employee.findFirst as any).mock.calls[0][0];
      expect(findCall.select).toEqual({ tfnEncrypted: true });
    });

    it('should return null when no encrypted TFN is stored (no plaintext fallback)', async () => {
      const prisma = createMockPrisma();
      const service = new TfnService(prisma);

      // The mocked row simulates a pre-drop row that still carries a
      // plaintext `tfn`. Pre-drop, retrieve fell back to it and returned
      // '123456782'. The column is dropped: there is nothing to fall back
      // to, so the answer must be null even when such a value is present.
      (prisma.employee.findFirst as any).mockResolvedValue({
        tfnEncrypted: null,
        tfn: '123456782',
      });

      const result = await service.retrieveEmployeeTFN(
        'emp_001',
        'user_001',
        'org_001',
        'STP lodgment',
      );

      expect(result).toBeNull();
    });

    it('should fail closed when organisationId is missing (no unscoped TFN read)', async () => {
      const prisma = createMockPrisma();
      const service = new TfnService(prisma);

      await expect(
        service.retrieveEmployeeTFN('emp_001', 'user_001', '', 'STP lodgment'),
      ).rejects.toThrow(/RLS enforcement requires a tenant context/);
      expect(prisma.employee.findFirst).not.toHaveBeenCalled();
    });

    it('should throw for non-existent employee', async () => {
      const prisma = createMockPrisma();
      const service = new TfnService(prisma);

      (prisma.employee.findFirst as any).mockResolvedValue(null);

      await expect(
        service.retrieveEmployeeTFN('bad_id', 'user_001', 'org_001', 'test'),
      ).rejects.toThrow('Employee not found');
    });
  });

  describe('plaintext TFN removal (gap 4)', () => {
    it('should have no migrateOrgTFNs method (plaintext source is dropped)', () => {
      const service = new TfnService({} as PrismaClient);
      expect((service as unknown as Record<string, unknown>).migrateOrgTFNs).toBeUndefined();
    });
  });
});
