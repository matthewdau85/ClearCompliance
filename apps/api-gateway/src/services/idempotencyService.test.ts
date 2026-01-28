/**
 * Tests for Idempotency Service (Phase C)
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { IdempotencyService } from './idempotencyService.js';

const mockPrisma = {
  idempotencyRecord: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
} as unknown as PrismaClient;

describe('IdempotencyService', () => {
  let service: IdempotencyService;

  beforeEach(() => {
    service = new IdempotencyService(mockPrisma);
    vi.clearAllMocks();
  });

  describe('checkDuplicate', () => {
    it('should return null if no duplicate found', async () => {
      vi.mocked(mockPrisma.idempotencyRecord.findUnique).mockResolvedValue(
        null
      );

      const result = await service.checkDuplicate(
        'org-1',
        'POST',
        '/ledger/entries',
        { accountId: 'acc-1' }
      );

      expect(result).toBeNull();
      expect(mockPrisma.idempotencyRecord.findUnique).toHaveBeenCalledWith({
        where: {
          idempotency_unique_fingerprint: {
            organisationId: 'org-1',
            requestFingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
          },
        },
      });
    });

    it('should return cached response if duplicate found', async () => {
      const cachedRecord = {
        id: 'idem-1',
        organisationId: 'org-1',
        requestFingerprint: 'abc123',
        endpoint: 'POST /ledger/entries',
        responseStatusCode: 201,
        responseBodyJson: JSON.stringify({
          entry: { id: 'entry-cached', amountCents: 100 },
        }),
        createdAt: new Date(),
        expiresAt: new Date(),
      };

      vi.mocked(mockPrisma.idempotencyRecord.findUnique).mockResolvedValue(
        cachedRecord as any
      );

      const result = await service.checkDuplicate(
        'org-1',
        'POST',
        '/ledger/entries',
        { accountId: 'acc-1' }
      );

      expect(result).toBeDefined();
      expect(result?.statusCode).toBe(201);
      expect((result?.body as any).entry.id).toBe('entry-cached');
      expect((result?.body as any).entry.amountCents).toBe(100);
    });

    it('should parse JSON response correctly', async () => {
      const cachedRecord = {
        id: 'idem-1',
        responseStatusCode: 422,
        responseBodyJson: JSON.stringify({
          error: 'Validation Error',
          message: 'Amount cannot be zero',
        }),
      };

      vi.mocked(mockPrisma.idempotencyRecord.findUnique).mockResolvedValue(
        cachedRecord as any
      );

      const result = await service.checkDuplicate(
        'org-1',
        'POST',
        '/ledger/entries',
        { accountId: 'acc-1' }
      );

      expect(result?.statusCode).toBe(422);
      expect((result?.body as any).error).toBe('Validation Error');
    });
  });

  describe('storeResponse', () => {
    it('should store redacted response', async () => {
      const createdRecord = {
        id: 'idem-new',
        organisationId: 'org-1',
        requestFingerprint: 'abc123',
        endpoint: 'POST /ledger/entries',
        responseStatusCode: 201,
        responseBodyJson: '{"entry":{"id":"entry-1","metadata":"[REDACTED]"}}',
        createdAt: new Date(),
        expiresAt: new Date(),
      };

      vi.mocked(mockPrisma.idempotencyRecord.create).mockResolvedValue(
        createdRecord as any
      );

      await service.storeResponse(
        'org-1',
        'POST',
        '/ledger/entries',
        { accountId: 'acc-1', amountCents: 100 },
        201,
        { entry: { id: 'entry-1', metadata: 'sensitive data' } }
      );

      expect(mockPrisma.idempotencyRecord.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organisationId: 'org-1',
          endpoint: 'POST /ledger/entries',
          requestFingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
          responseStatusCode: 201,
          responseBodyJson: expect.stringContaining('[REDACTED]'),
          expiresAt: expect.any(Date),
        }),
      });
    });

    it('should set expiry 24 hours in future', async () => {
      vi.mocked(mockPrisma.idempotencyRecord.create).mockResolvedValue({
        id: 'idem-1',
      } as any);

      const beforeStore = new Date();
      await service.storeResponse(
        'org-1',
        'POST',
        '/ledger/entries',
        {},
        201,
        { success: true }
      );
      const afterStore = new Date();

      const createCall = vi.mocked(
        mockPrisma.idempotencyRecord.create
      ).mock.calls[0][0];
      const expiresAt = createCall.data.expiresAt as Date;

      // Verify expiresAt is ~24 hours from now
      const expectedMin = new Date(beforeStore.getTime() + 23.5 * 60 * 60 * 1000);
      const expectedMax = new Date(afterStore.getTime() + 24.5 * 60 * 60 * 1000);

      expect(expiresAt.getTime()).toBeGreaterThan(expectedMin.getTime());
      expect(expiresAt.getTime()).toBeLessThan(expectedMax.getTime());
    });

    it('should store success response', async () => {
      vi.mocked(mockPrisma.idempotencyRecord.create).mockResolvedValue({
        id: 'idem-1',
      } as any);

      await service.storeResponse(
        'org-1',
        'POST',
        '/ledger/entries',
        { accountId: 'acc-1' },
        201,
        { entry: { id: 'entry-new' } }
      );

      expect(mockPrisma.idempotencyRecord.create).toHaveBeenCalled();
      const createCall = vi.mocked(
        mockPrisma.idempotencyRecord.create
      ).mock.calls[0][0];

      expect(createCall.data.responseStatusCode).toBe(201);
      const responseJson = JSON.parse(createCall.data.responseBodyJson as string);
      expect(responseJson.entry.id).toBe('entry-new');
    });
  });
});
