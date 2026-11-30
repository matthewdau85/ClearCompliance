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
      expect(service.maskTFN('123 456 782')).toBe('*** 6782');
    });

    it('should mask 8-digit TFN', () => {
      const service = new TfnService({} as PrismaClient);
      expect(service.maskTFN('12345678')).toBe('*** 5678');
    });

    it('should handle short input gracefully', () => {
      const service = new TfnService({} as PrismaClient);
      expect(service.maskTFN('12345')).toBe('*** 2345');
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

    it('should NOT fall back to CONNECTOR_SECRET_KEY (key split)', () => {
      delete process.env.TFN_ENCRYPTION_KEY;
      process.env.CONNECTOR_SECRET_KEY = TEST_KEY;
      const service = new TfnService({} as PrismaClient);
      expect(service.isEncryptionAvailable()).toBe(false);
      expect(() => service.encryptTFN('123456782')).toThrow(
        'TFN_ENCRYPTION_KEY',
      );
      delete process.env.CONNECTOR_SECRET_KEY;
    });

    it('should decrypt rows encrypted under the previous key during rotation', () => {
      const oldKey = TEST_KEY;
      const newKey = 'b'.repeat(64);
      process.env.TFN_ENCRYPTION_KEY = oldKey;
      const before = new TfnService({} as PrismaClient);
      const encrypted = before.encryptTFN('123456782');
      // Rotate: new key current, old key previous.
      process.env.TFN_ENCRYPTION_KEY = newKey;
      process.env.TFN_ENCRYPTION_KEY_PREVIOUS = oldKey;
      const after = new TfnService({} as PrismaClient);
      expect(after.decryptTFN(encrypted)).toBe('123456782');
      // New writes use the new key: decryptable without the previous key.
      const fresh = after.encryptTFN('123456782');
      delete process.env.TFN_ENCRYPTION_KEY_PREVIOUS;
      const noPrevious = new TfnService({} as PrismaClient);
      expect(noPrevious.decryptTFN(fresh)).toBe('123456782');
    });
  });

  describe('storeEmployeeTFN', () => {
    it('should store encrypted TFN and clear plain text', async () => {
      const prisma = createMockPrisma();
      (prisma as any)._store['emp_001'] = { id: 'emp_001', tfn: '123456782' };
      const service = new TfnService(prisma);

      const result = await service.storeEmployeeTFN('emp_001', '123456782', 'user_001', 'org_001');

      expect(result.masked).toBe('*** 6782');
      const updateCall = (prisma.employee.update as any).mock.calls[0][0];
      expect(updateCall.data.tfn).toBeNull();
      expect(updateCall.data.tfnEncrypted).toBeTruthy();
      expect(updateCall.data.tfnMasked).toBe('*** 6782');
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
        tfn: null,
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

    it('should fall back to plain text for pre-migration employees', async () => {
      const prisma = createMockPrisma();
      const service = new TfnService(prisma);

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

      expect(result).toBe('123456782');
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
});
