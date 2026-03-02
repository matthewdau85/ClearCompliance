// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi } from 'vitest';
import { AccountBootstrapService } from './accountBootstrapService.js';
import type { PrismaClient } from '@prisma/client';

function createMockPrisma(existingCodes: string[] = []) {
  return {
    account: {
      findMany: vi.fn().mockResolvedValue(existingCodes.map((code) => ({ code }))),
      create: vi.fn().mockImplementation((args) => ({
        id: `acc_${args.data.code}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    },
  } as unknown as PrismaClient;
}

const ALL_FLAGS = {
  gstRegistered: true,
  paygwRegistered: true,
  isEmployer: true,
  fbtLiable: true,
  paygiLiable: true,
  fuelTaxCredits: true,
  wetLiable: true,
  lctLiable: true,
};

const NO_FLAGS = {
  gstRegistered: false,
  paygwRegistered: false,
  isEmployer: false,
  fbtLiable: false,
  paygiLiable: false,
  fuelTaxCredits: false,
  wetLiable: false,
  lctLiable: false,
};

describe('AccountBootstrapService', () => {
  describe('getApplicableAccounts', () => {
    it('should always include base accounts', () => {
      const service = new AccountBootstrapService({} as PrismaClient);
      const accounts = service.getApplicableAccounts(NO_FLAGS);
      const codes = accounts.map((a) => a.code);

      expect(codes).toContain('OPERATING-001');
      expect(codes).toContain('REVENUE-001');
      expect(codes).toContain('EXPENSE-001');
      expect(accounts).toHaveLength(3);
    });

    it('should include GST accounts when GST registered', () => {
      const service = new AccountBootstrapService({} as PrismaClient);
      const accounts = service.getApplicableAccounts({ ...NO_FLAGS, gstRegistered: true });
      const codes = accounts.map((a) => a.code);

      expect(codes).toContain('TAX-GST-COLLECTED');
      expect(codes).toContain('TAX-GST-PAID');
    });

    it('should include PAYGW account when PAYGW registered', () => {
      const service = new AccountBootstrapService({} as PrismaClient);
      const accounts = service.getApplicableAccounts({ ...NO_FLAGS, paygwRegistered: true });
      const codes = accounts.map((a) => a.code);

      expect(codes).toContain('TAX-PAYGW');
    });

    it('should include wages + super when employer', () => {
      const service = new AccountBootstrapService({} as PrismaClient);
      const accounts = service.getApplicableAccounts({ ...NO_FLAGS, isEmployer: true });
      const codes = accounts.map((a) => a.code);

      expect(codes).toContain('EXPENSE-WAGES');
      expect(codes).toContain('TAX-SUPER');
    });

    it('should include FBT account when FBT liable', () => {
      const service = new AccountBootstrapService({} as PrismaClient);
      const accounts = service.getApplicableAccounts({ ...NO_FLAGS, fbtLiable: true });
      expect(accounts.some((a) => a.code === 'TAX-FBT')).toBe(true);
    });

    it('should include PAYGI account when PAYGI liable', () => {
      const service = new AccountBootstrapService({} as PrismaClient);
      const accounts = service.getApplicableAccounts({ ...NO_FLAGS, paygiLiable: true });
      expect(accounts.some((a) => a.code === 'TAX-PAYGI')).toBe(true);
    });

    it('should include FTC account when fuel tax credits eligible', () => {
      const service = new AccountBootstrapService({} as PrismaClient);
      const accounts = service.getApplicableAccounts({ ...NO_FLAGS, fuelTaxCredits: true });
      expect(accounts.some((a) => a.code === 'TAX-FTC')).toBe(true);
    });

    it('should include WET and LCT accounts', () => {
      const service = new AccountBootstrapService({} as PrismaClient);
      const accounts = service.getApplicableAccounts({
        ...NO_FLAGS,
        wetLiable: true,
        lctLiable: true,
      });
      const codes = accounts.map((a) => a.code);
      expect(codes).toContain('TAX-WET');
      expect(codes).toContain('TAX-LCT');
    });

    it('should include all accounts when all flags enabled', () => {
      const service = new AccountBootstrapService({} as PrismaClient);
      const accounts = service.getApplicableAccounts(ALL_FLAGS);
      // 3 base + 2 GST + 1 PAYGW + 2 employer + 1 FBT + 1 PAYGI + 1 FTC + 1 WET + 1 LCT = 13
      expect(accounts).toHaveLength(13);
    });

    it('should set correct BAS labels', () => {
      const service = new AccountBootstrapService({} as PrismaClient);
      const accounts = service.getApplicableAccounts(ALL_FLAGS);
      const labelMap = Object.fromEntries(
        accounts.filter((a) => a.basLabel).map((a) => [a.code, a.basLabel]),
      );

      expect(labelMap['TAX-GST-COLLECTED']).toBe('1A');
      expect(labelMap['TAX-GST-PAID']).toBe('1B');
      expect(labelMap['TAX-PAYGW']).toBe('W2');
      expect(labelMap['EXPENSE-WAGES']).toBe('W1');
      expect(labelMap['TAX-FBT']).toBe('6A');
      expect(labelMap['TAX-PAYGI']).toBe('5A');
      expect(labelMap['TAX-FTC']).toBe('7D');
      expect(labelMap['TAX-WET']).toBe('1C');
      expect(labelMap['TAX-LCT']).toBe('7A');
    });
  });

  describe('bootstrapAccounts', () => {
    it('should create applicable accounts', async () => {
      const prisma = createMockPrisma();
      const service = new AccountBootstrapService(prisma);

      const count = await service.bootstrapAccounts('org_001', {
        ...NO_FLAGS,
        gstRegistered: true,
        paygwRegistered: true,
      });

      // 3 base + 2 GST + 1 PAYGW = 6
      expect(count).toBe(6);
      expect(prisma.account.create).toHaveBeenCalledTimes(6);
    });

    it('should skip already-existing accounts', async () => {
      const prisma = createMockPrisma(['OPERATING-001', 'REVENUE-001']);
      const service = new AccountBootstrapService(prisma);

      const count = await service.bootstrapAccounts('org_001', NO_FLAGS);

      // Only EXPENSE-001 is new
      expect(count).toBe(1);
      expect(prisma.account.create).toHaveBeenCalledTimes(1);
    });

    it('should return 0 when all accounts exist', async () => {
      const prisma = createMockPrisma(['OPERATING-001', 'REVENUE-001', 'EXPENSE-001']);
      const service = new AccountBootstrapService(prisma);

      const count = await service.bootstrapAccounts('org_001', NO_FLAGS);

      expect(count).toBe(0);
      expect(prisma.account.create).not.toHaveBeenCalled();
    });

    it('should set basLabel on created accounts', async () => {
      const prisma = createMockPrisma();
      const service = new AccountBootstrapService(prisma);

      await service.bootstrapAccounts('org_001', { ...NO_FLAGS, gstRegistered: true });

      const calls = (prisma.account.create as any).mock.calls;
      const gstCollected = calls.find((c: any) => c[0].data.code === 'TAX-GST-COLLECTED');
      expect(gstCollected[0].data.basLabel).toBe('1A');
    });
  });
});
