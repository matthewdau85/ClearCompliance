// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for Ledger Service (Phase B + C)
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { LedgerService, LatePostingError } from './ledgerService.js';
import goldenFixture from '../../../../fixtures/ledger/golden-v1.json';

// Mock transaction context
const mockTx = {
  period: { findFirst: vi.fn() },
  account: { findFirst: vi.fn(), findMany: vi.fn() },
  ledgerEntry: { create: vi.fn(), findMany: vi.fn(), findFirst: vi.fn() },
  idempotencyRecord: { findUnique: vi.fn(), create: vi.fn() },
};

const mockPrisma = {
  period: { findFirst: vi.fn() },
  account: { findFirst: vi.fn(), findMany: vi.fn() },
  ledgerEntry: { create: vi.fn(), findMany: vi.fn() },
  idempotencyRecord: { findUnique: vi.fn(), create: vi.fn() },
  $transaction: vi.fn((callback) => callback(mockTx)),
} as unknown as PrismaClient;

describe('LedgerService', () => {
  let service: LedgerService;

  beforeEach(() => {
    service = new LedgerService(mockPrisma);
    vi.clearAllMocks();
  });

  describe('postEntry', () => {
    it('should post valid entry', async () => {
      // Mock no duplicate found
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({
        id: 'entry-1',
      } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({
        id: 'idem-1',
      } as any);

      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'FUNDING_ALLOCATED',
        100000,
        'Test entry',
        null,
        null,
      );

      expect(result.statusCode).toBe(201);
      expect(result.body).toBeDefined();
      expect((result.body as any).entry).toBeDefined();
      expect((result.body as any).entry.id).toBe('entry-1');
      expect(mockTx.ledgerEntry.create).toHaveBeenCalled();
      expect(mockTx.idempotencyRecord.create).toHaveBeenCalled();
    });

    it('should reject non-integer amount', async () => {
      // Mock no duplicate found
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);

      await expect(
        service.postEntry(
          'org-1',
          'acc-1',
          'period-1',
          'FUNDING_ALLOCATED',
          100.5,
          null,
          null,
          null,
        ),
      ).rejects.toThrow('integer cents');
    });

    it('should reject zero amount', async () => {
      // Mock no duplicate found
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);

      await expect(
        service.postEntry('org-1', 'acc-1', 'period-1', 'FUNDING_ALLOCATED', 0, null, null, null),
      ).rejects.toThrow('Amount cannot be zero');
    });

    it('should reject posting to locked period', async () => {
      // Mock no duplicate found
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue({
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
          null,
        ),
      ).rejects.toThrow('locked period');
    });

    it('should reject negative amount on designated tax account (non-BAS entry)', async () => {
      // Phase S: One-way rule - only BAS_PAYMENT can withdraw from tax accounts
      // Mock no duplicate found
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: true,
      } as any);

      await expect(
        service.postEntry(
          'org-1',
          'acc-1',
          'period-1',
          'ADJUSTMENT', // Non-BAS entry trying to withdraw
          -1000,
          null,
          null,
          null,
        ),
      ).rejects.toThrow('BAS payments');
    });

    it('should allow BAS_PAYMENT withdrawal from designated tax account', async () => {
      // Phase S: One-way rule - BAS_PAYMENT CAN withdraw from tax accounts
      // Mock no duplicate found
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: true,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({
        id: 'entry-bas',
      } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({
        id: 'idem-1',
      } as any);

      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'BAS_PAYMENT',
        -1000, // Negative = withdrawal
        'BAS Payment to ATO',
        null,
        null,
      );

      expect(result.statusCode).toBe(201);
      expect(result.body).toBeDefined();
    });

    it('should allow positive deposits on designated tax account', async () => {
      // Phase S: Deposits are always allowed on tax accounts
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: true,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({
        id: 'entry-deposit',
      } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({
        id: 'idem-1',
      } as any);

      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'PAYGW_WITHHELD',
        1000, // Positive = deposit
        'PAYGW withholding',
        null,
        null,
      );

      expect(result.statusCode).toBe(201);
      expect(result.body).toBeDefined();
    });

    it('should reject REVERSAL without metadata.reversesEntryId', async () => {
      // Mock no duplicate found
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);

      await expect(
        service.postEntry('org-1', 'acc-1', 'period-1', 'REVERSAL', -1000, null, null, null),
      ).rejects.toThrow('reversesEntryId');
    });

    it('should accept REVERSAL with metadata.reversesEntryId', async () => {
      // Mock no duplicate found
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({
        id: 'entry-reversal',
      } as any);
      // Referenced entry: a $10 deposit on the same account; the -$10
      // reversal offsets it in full.
      vi.mocked(mockTx.ledgerEntry.findFirst).mockResolvedValue({
        id: 'entry-1',
        accountId: 'acc-1',
        amountCents: 1000,
      } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({
        id: 'idem-1',
      } as any);

      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'REVERSAL',
        -1000,
        'Reversing entry-1',
        { reversesEntryId: 'entry-1' },
        null,
      );

      expect(result.statusCode).toBe(201);
      expect(result.body).toBeDefined();
      expect((result.body as any).entry).toBeDefined();
      expect((result.body as any).entry.id).toBe('entry-reversal');
    });

    it('should return cached response for duplicate request', async () => {
      // Mock idempotency check returning cached response
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue({
        id: 'idem-1',
        organisationId: 'org-1',
        requestFingerprint: 'abc123',
        endpoint: 'POST /ledger/entries',
        responseStatusCode: 201,
        responseBodyJson: JSON.stringify({
          entry: { id: 'entry-cached', amountCents: 100000 },
        }),
        createdAt: new Date(),
        expiresAt: new Date(),
      } as any);

      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'FUNDING_ALLOCATED',
        100000,
        'Test',
        null,
        'idempotency-key-123',
      );

      expect(result.statusCode).toBe(201);
      expect((result.body as any).entry.id).toBe('entry-cached');
      expect((result.body as any).entry.amountCents).toBe(100000);
      // Should NOT create new entry
      expect(mockTx.ledgerEntry.create).not.toHaveBeenCalled();
      // Should NOT store new response
      expect(mockTx.idempotencyRecord.create).not.toHaveBeenCalled();
    });

    it('should create entry and store response for first request', async () => {
      // Mock no duplicate found
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({
        id: 'entry-new',
        amountCents: 100000,
      } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({
        id: 'idem-new',
      } as any);

      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'FUNDING_ALLOCATED',
        100000,
        'Test',
        null,
        'idempotency-key-456',
      );

      // Should create entry
      expect(mockTx.ledgerEntry.create).toHaveBeenCalled();
      // Should store response
      expect(mockTx.idempotencyRecord.create).toHaveBeenCalled();
      expect(result.statusCode).toBe(201);
      expect((result.body as any).entry.id).toBe('entry-new');
    });

    it('should store redacted response in idempotency record', async () => {
      // Mock no duplicate found
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue({
        id: 'period-1',
        status: 'OPEN',
      } as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({
        id: 'entry-1',
        metadata: '{"reversesEntryId":"entry-0"}',
      } as any);
      vi.mocked(mockTx.ledgerEntry.findFirst).mockResolvedValue({
        id: 'entry-0',
        accountId: 'acc-1',
        amountCents: 1000,
      } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({
        id: 'idem-1',
      } as any);

      await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'REVERSAL',
        -1000,
        'Test',
        { reversesEntryId: 'entry-0' },
        'idempotency-key-789',
      );

      // Verify idempotencyRecord.create was called with redacted response
      expect(mockTx.idempotencyRecord.create).toHaveBeenCalled();
      const createCall = vi.mocked(mockTx.idempotencyRecord.create).mock.calls[0][0];
      const storedResponse = JSON.parse(createCall.data.responseBodyJson);

      // Metadata should be redacted
      expect(storedResponse.entry.metadata).toBe('[REDACTED]');
      // Entry ID should still be present
      expect(storedResponse.entry.id).toBe('entry-1');
    });
  });

  describe('late-posting date guard', () => {
    const periodWithDates = {
      id: 'period-1',
      status: 'OPEN',
      startDate: new Date('2025-01-01T00:00:00.000Z'),
      endDate: new Date('2025-03-31T23:59:59.999Z'),
    };

    it('should flag late posting in WARN mode when entry is before period start', async () => {
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue(periodWithDates as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({ id: 'entry-late' } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({ id: 'idem-1' } as any);

      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'FUNDING_ALLOCATED',
        100000,
        'Late entry',
        null,
        null,
        new Date('2024-12-15T00:00:00.000Z'), // Before period start
      );

      expect(result.statusCode).toBe(201);
      // Verify metadata includes latePosting flag
      const createCall = vi.mocked(mockTx.ledgerEntry.create).mock.calls[0][0];
      const metadata = JSON.parse(createCall.data.metadata as string);
      expect(metadata.latePosting).toBe(true);
    });

    it('should flag late posting in WARN mode when entry is after period end', async () => {
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue(periodWithDates as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({ id: 'entry-late' } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({ id: 'idem-1' } as any);

      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'FUNDING_ALLOCATED',
        100000,
        'Future entry',
        null,
        null,
        new Date('2025-04-15T00:00:00.000Z'), // After period end
      );

      expect(result.statusCode).toBe(201);
      const createCall = vi.mocked(mockTx.ledgerEntry.create).mock.calls[0][0];
      const metadata = JSON.parse(createCall.data.metadata as string);
      expect(metadata.latePosting).toBe(true);
    });

    it('should NOT flag entry within period date range', async () => {
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue(periodWithDates as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({ id: 'entry-ok' } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({ id: 'idem-1' } as any);

      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'FUNDING_ALLOCATED',
        100000,
        'Normal entry',
        null,
        null,
        new Date('2025-02-15T00:00:00.000Z'), // Within range
      );

      expect(result.statusCode).toBe(201);
      const createCall = vi.mocked(mockTx.ledgerEntry.create).mock.calls[0][0];
      // metadata should be null (no late posting flag)
      expect(createCall.data.metadata).toBeNull();
    });

    it('should accept entry at period boundary dates', async () => {
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue(periodWithDates as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({ id: 'entry-boundary' } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({ id: 'idem-1' } as any);

      // Exactly at period start
      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'FUNDING_ALLOCATED',
        100000,
        'Boundary entry',
        null,
        null,
        new Date('2025-01-01T00:00:00.000Z'),
      );

      expect(result.statusCode).toBe(201);
      const createCall = vi.mocked(mockTx.ledgerEntry.create).mock.calls[0][0];
      expect(createCall.data.metadata).toBeNull();
    });

    it('should merge latePosting flag with existing metadata', async () => {
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      vi.mocked(mockTx.period.findFirst).mockResolvedValue(periodWithDates as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({ id: 'entry-merged' } as any);
      vi.mocked(mockTx.ledgerEntry.findFirst).mockResolvedValue({
        id: 'entry-old',
        accountId: 'acc-1',
        amountCents: 500,
      } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({ id: 'idem-1' } as any);

      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-1',
        'REVERSAL',
        -500,
        'Late reversal',
        { reversesEntryId: 'entry-old', customField: 'value' },
        null,
        new Date('2024-11-01T00:00:00.000Z'), // Before period
      );

      expect(result.statusCode).toBe(201);
      const createCall = vi.mocked(mockTx.ledgerEntry.create).mock.calls[0][0];
      const metadata = JSON.parse(createCall.data.metadata as string);
      expect(metadata.latePosting).toBe(true);
      expect(metadata.reversesEntryId).toBe('entry-old');
      expect(metadata.customField).toBe('value');
    });

    it('should use now() when postedAt is not provided', async () => {
      vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
      // Period in the far past — now() will be outside range
      vi.mocked(mockTx.period.findFirst).mockResolvedValue({
        id: 'period-old',
        status: 'OPEN',
        startDate: new Date('2020-01-01T00:00:00.000Z'),
        endDate: new Date('2020-03-31T23:59:59.999Z'),
      } as any);
      vi.mocked(mockTx.account.findFirst).mockResolvedValue({
        id: 'acc-1',
        isDesignatedTaxAccount: false,
      } as any);
      vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({ id: 'entry-now' } as any);
      vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({ id: 'idem-1' } as any);

      const result = await service.postEntry(
        'org-1',
        'acc-1',
        'period-old',
        'FUNDING_ALLOCATED',
        100000,
        'Entry with default date',
        null,
        null,
        // No postedAt — defaults to now(), which is outside 2020 period
      );

      expect(result.statusCode).toBe(201);
      const createCall = vi.mocked(mockTx.ledgerEntry.create).mock.calls[0][0];
      const metadata = JSON.parse(createCall.data.metadata as string);
      expect(metadata.latePosting).toBe(true);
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

      vi.mocked(mockPrisma.ledgerEntry.findMany).mockResolvedValue(mockEntries as any);

      // Test each account
      for (const account of goldenFixture.accounts) {
        const accountEntries = mockEntries.filter((e) => e.accountId === account.id);
        vi.mocked(mockPrisma.ledgerEntry.findMany).mockResolvedValue(accountEntries as any);

        const balance = await service.recomputeAccountBalanceCents(
          goldenFixture.organisationId,
          account.id,
          goldenFixture.period.id,
        );

        expect(balance).toBe(
          goldenFixture.expectedBalances[account.id as keyof typeof goldenFixture.expectedBalances],
        );
      }
    });

    it('should be deterministic - same balance on multiple runs', async () => {
      const mockEntries = [
        { id: '1', amountCents: 100, createdAt: new Date('2024-01-01') },
        { id: '2', amountCents: 200, createdAt: new Date('2024-01-02') },
        { id: '3', amountCents: -50, createdAt: new Date('2024-01-03') },
      ];

      vi.mocked(mockPrisma.ledgerEntry.findMany).mockResolvedValue(mockEntries as any);

      const balance1 = await service.recomputeAccountBalanceCents('org-1', 'acc-1', 'period-1');
      const balance2 = await service.recomputeAccountBalanceCents('org-1', 'acc-1', 'period-1');

      expect(balance1).toBe(250);
      expect(balance2).toBe(250);
    });

    it('should handle empty account (no entries)', async () => {
      vi.mocked(mockPrisma.ledgerEntry.findMany).mockResolvedValue([]);

      const balance = await service.recomputeAccountBalanceCents('org-1', 'acc-empty', 'period-1');

      expect(balance).toBe(0);
    });

    it('should handle negative balances', async () => {
      const mockEntries = [
        { id: '1', amountCents: -100, createdAt: new Date('2024-01-01') },
        { id: '2', amountCents: -200, createdAt: new Date('2024-01-02') },
      ];

      vi.mocked(mockPrisma.ledgerEntry.findMany).mockResolvedValue(mockEntries as any);

      const balance = await service.recomputeAccountBalanceCents('org-1', 'acc-1', 'period-1');

      expect(balance).toBe(-300);
    });
  });

  describe('recomputePeriodBalances', () => {
    it('should recompute all account balances for period', async () => {
      const mockAccounts = [
        { id: 'acc-1', code: '1000' },
        { id: 'acc-2', code: '2000' },
      ];

      vi.mocked(mockPrisma.account.findMany).mockResolvedValue(mockAccounts as any);

      vi.mocked(mockPrisma.ledgerEntry.findMany)
        .mockResolvedValueOnce([{ id: '1', amountCents: 100, createdAt: new Date() }] as any)
        .mockResolvedValueOnce([{ id: '2', amountCents: 200, createdAt: new Date() }] as any);

      const balances = await service.recomputePeriodBalances('org-1', 'period-1');

      expect(balances).toEqual({
        'acc-1': 100,
        'acc-2': 200,
      });
    });
  });
});

describe('LedgerService REVERSAL reference tightening (PR5 held-money guard)', () => {
  let service: LedgerService;

  const setupOpenPeriod = () => {
    vi.mocked(mockTx.idempotencyRecord.findUnique).mockResolvedValue(null);
    vi.mocked(mockTx.period.findFirst).mockResolvedValue({
      id: 'period-1',
      status: 'OPEN',
    } as any);
    vi.mocked(mockTx.account.findFirst).mockResolvedValue({
      id: 'acc-tax',
      isDesignatedTaxAccount: true,
    } as any);
    vi.mocked(mockTx.ledgerEntry.create).mockResolvedValue({ id: 'entry-rev' } as any);
    vi.mocked(mockTx.idempotencyRecord.create).mockResolvedValue({ id: 'idem-1' } as any);
  };

  beforeEach(() => {
    service = new LedgerService(mockPrisma);
    vi.clearAllMocks();
  });

  it('rejects a REVERSAL larger than the deposit it references', async () => {
    setupOpenPeriod();
    vi.mocked(mockTx.ledgerEntry.findFirst).mockResolvedValue({
      id: 'entry-dep',
      accountId: 'acc-tax',
      amountCents: 1000, // $10 deposit
    } as any);

    await expect(
      service.postEntry('org-1', 'acc-tax', 'period-1', 'REVERSAL', -1500, null, {
        reversesEntryId: 'entry-dep',
      }, null),
    ).rejects.toThrow('cannot exceed');
    expect(mockTx.ledgerEntry.create).not.toHaveBeenCalled();
  });

  it('rejects a REVERSAL referencing an entry on a different account', async () => {
    setupOpenPeriod();
    vi.mocked(mockTx.ledgerEntry.findFirst).mockResolvedValue({
      id: 'entry-dep',
      accountId: 'acc-other',
      amountCents: 5000,
    } as any);

    await expect(
      service.postEntry('org-1', 'acc-tax', 'period-1', 'REVERSAL', -1000, null, {
        reversesEntryId: 'entry-dep',
      }, null),
    ).rejects.toThrow('same account');
  });

  it('rejects a REVERSAL referencing an unknown entry', async () => {
    setupOpenPeriod();
    vi.mocked(mockTx.ledgerEntry.findFirst).mockResolvedValue(null);

    await expect(
      service.postEntry('org-1', 'acc-tax', 'period-1', 'REVERSAL', -1000, null, {
        reversesEntryId: 'entry-missing',
      }, null),
    ).rejects.toThrow('unknown entry');
  });

  it('rejects a REVERSAL with the same sign as the referenced entry', async () => {
    setupOpenPeriod();
    vi.mocked(mockTx.ledgerEntry.findFirst).mockResolvedValue({
      id: 'entry-dep',
      accountId: 'acc-tax',
      amountCents: -1000, // referenced entry was itself a withdrawal
    } as any);

    await expect(
      service.postEntry('org-1', 'acc-tax', 'period-1', 'REVERSAL', -1000, null, {
        reversesEntryId: 'entry-dep',
      }, null),
    ).rejects.toThrow('opposite sign');
  });

  it('accepts a REVERSAL that unwinds a BAS_PAYMENT in full', async () => {
    setupOpenPeriod();
    vi.mocked(mockTx.ledgerEntry.findFirst).mockResolvedValue({
      id: 'entry-pay',
      accountId: 'acc-tax',
      amountCents: -2000, // BAS_PAYMENT withdrawal
    } as any);

    const result = await service.postEntry('org-1', 'acc-tax', 'period-1', 'REVERSAL', 2000, null, {
      reversesEntryId: 'entry-pay',
    }, null);

    expect(result.statusCode).toBe(201);
  });

  it('accepts a partial REVERSAL of a deposit', async () => {
    setupOpenPeriod();
    vi.mocked(mockTx.ledgerEntry.findFirst).mockResolvedValue({
      id: 'entry-dep',
      accountId: 'acc-tax',
      amountCents: 5000,
    } as any);

    const result = await service.postEntry('org-1', 'acc-tax', 'period-1', 'REVERSAL', -2000, null, {
      reversesEntryId: 'entry-dep',
    }, null);

    expect(result.statusCode).toBe(201);
  });
});
