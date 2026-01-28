/**
 * Tests for Ledger Service (Phase B)
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { LedgerService } from './ledgerService.js';
import goldenFixture from '../../../../fixtures/ledger/golden-v1.json';

const mockPrisma = {
  period: { findFirst: vi.fn() },
  account: { findFirst: vi.fn(), findMany: vi.fn() },
  ledgerEntry: { create: vi.fn(), findMany: vi.fn() },
} as unknown as PrismaClient;

describe('LedgerService', () => {
  let service: LedgerService;

  beforeEach(() => {
    service = new LedgerService(mockPrisma);
    vi.clearAllMocks();
  });

  describe('postEntry', () => {
    it('should post valid entry', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockPrisma.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockPrisma.ledgerEntry.create).mockResolvedValue({
        id: 'entry-1',
      } as any);

      const entry = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'FUNDING_ALLOCATED',
        100000,
        'Test entry',
        null,
        null
      );

      expect(entry).toBeDefined();
      expect(mockPrisma.ledgerEntry.create).toHaveBeenCalled();
    });

    it('should reject non-integer amount', async () => {
      await expect(
        service.postEntry(
          'org-1',
          'acc-1',
          'period-1',
          'FUNDING_ALLOCATED',
          100.5,
          null,
          null,
          null
        )
      ).rejects.toThrow('integer cents');
    });

    it('should reject zero amount', async () => {
      await expect(
        service.postEntry(
          'org-1',
          'acc-1',
          'period-1',
          'FUNDING_ALLOCATED',
          0,
          null,
          null,
          null
        )
      ).rejects.toThrow('Amount cannot be zero');
    });

    it('should reject posting to locked period', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'LOCKED',
      } as any);

      await expect(
        service.postEntry(
          'org-1',
          'acc-1',
          'period-1',
          'FUNDING_ALLOCATED',
          100000,
          null,
          null,
          null
        )
      ).rejects.toThrow('locked period');
    });

    it('should reject negative amount on designated tax account', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockPrisma.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: true,
      } as any);

      await expect(
        service.postEntry(
          'org-1',
          'acc-1',
          'period-1',
          'PAYGW_WITHHELD',
          -1000,
          null,
          null,
          null
        )
      ).rejects.toThrow('negative amounts');
    });

    it('should reject BAS_PAYMENT on designated tax account', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockPrisma.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: true,
      } as any);

      await expect(
        service.postEntry(
          'org-1',
          'acc-1',
          'period-1',
          'BAS_PAYMENT',
          1000,
          null,
          null,
          null
        )
      ).rejects.toThrow('BAS_PAYMENT');
    });

    it('should reject REVERSAL without metadata.reversesEntryId', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockPrisma.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);

      await expect(
        service.postEntry(
          'org-1',
          'acc-1',
          'period-1',
          'REVERSAL',
          -1000,
          null,
          null,
          null
        )
      ).rejects.toThrow('reversesEntryId');
    });

    it('should accept REVERSAL with metadata.reversesEntryId', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockPrisma.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockPrisma.ledgerEntry.create).mockResolvedValue({
        id: 'entry-reversal',
      } as any);

      const entry = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'REVERSAL',
        -1000,
        'Reversing entry-1',
        { reversesEntryId: 'entry-1' },
        null
      );

      expect(entry).toBeDefined();
    });
  });

  describe('recomputeAccountBalanceCents - Golden Fixture', () => {
    it('should match golden fixture expected balances', async () => {
      // Mock entries from golden fixture
      const mockEntries = goldenFixture.entries.map((e) => ({
        id: e.id,
        accountId: e.accountId,
        amountCents: e.amountCents,
        createdAt: new Date(e.postedAt),
      }));

      vi.mocked(mockPrisma.ledgerEntry.findMany).mockResolvedValue(
        mockEntries as any
      );

      // Test each account
      for (const account of goldenFixture.accounts) {
        const accountEntries = mockEntries.filter(
          (e) => e.accountId === account.id
        );
        vi.mocked(mockPrisma.ledgerEntry.findMany).mockResolvedValue(
          accountEntries as any
        );

        const balance = await service.recomputeAccountBalanceCents(
          goldenFixture.organisationId,
          account.id,
          goldenFixture.period.id
        );

        expect(balance).toBe(
          goldenFixture.expectedBalances[
            account.id as keyof typeof goldenFixture.expectedBalances
          ]
        );
      }
    });

    it('should be deterministic - same balance on multiple runs', async () => {
      const mockEntries = [
        { id: '1', amountCents: 100, createdAt: new Date('2024-01-01') },
        { id: '2', amountCents: 200, createdAt: new Date('2024-01-02') },
        { id: '3', amountCents: -50, createdAt: new Date('2024-01-03') },
      ];

      vi.mocked(mockPrisma.ledgerEntry.findMany).mockResolvedValue(
        mockEntries as any
      );

      const balance1 = await service.recomputeAccountBalanceCents(
        'org-1',
        'acc-1',
        'period-1'
      );
      const balance2 = await service.recomputeAccountBalanceCents(
        'org-1',
        'acc-1',
        'period-1'
      );

      expect(balance1).toBe(250);
      expect(balance2).toBe(250);
    });

    it('should handle empty account (no entries)', async () => {
      vi.mocked(mockPrisma.ledgerEntry.findMany).mockResolvedValue([]);

      const balance = await service.recomputeAccountBalanceCents(
        'org-1',
        'acc-empty',
        'period-1'
      );

      expect(balance).toBe(0);
    });

    it('should handle negative balances', async () => {
      const mockEntries = [
        { id: '1', amountCents: -100, createdAt: new Date('2024-01-01') },
        { id: '2', amountCents: -200, createdAt: new Date('2024-01-02') },
      ];

      vi.mocked(mockPrisma.ledgerEntry.findMany).mockResolvedValue(
        mockEntries as any
      );

      const balance = await service.recomputeAccountBalanceCents(
        'org-1',
        'acc-1',
        'period-1'
      );

      expect(balance).toBe(-300);
    });
  });

  describe('recomputePeriodBalances', () => {
    it('should recompute all account balances for period', async () => {
      const mockAccounts = [
        { id: 'acc-1', code: '1000' },
        { id: 'acc-2', code: '2000' },
      ];

      vi.mocked(mockPrisma.account.findMany).mockResolvedValue(
        mockAccounts as any
      );

      vi.mocked(mockPrisma.ledgerEntry.findMany)
        .mockResolvedValueOnce([
          { id: '1', amountCents: 100, createdAt: new Date() },
        ] as any)
        .mockResolvedValueOnce([
          { id: '2', amountCents: 200, createdAt: new Date() },
        ] as any);

      const balances = await service.recomputePeriodBalances('org-1', 'period-1');

      expect(balances).toEqual({
        'acc-1': 100,
        'acc-2': 200,
      });
    });
  });
});
