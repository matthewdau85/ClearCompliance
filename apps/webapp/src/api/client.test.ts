// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * API Client Tests
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApiClient, ApiError, createDemoClient } from './client';

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('ApiClient', () => {
  let client: ApiClient;

  beforeEach(() => {
    client = new ApiClient('org_123', 'user_456', 'http://localhost:3000');
    mockFetch.mockReset();
  });

  describe('constructor', () => {
    it('should create client with credentials', () => {
      expect(client).toBeInstanceOf(ApiClient);
    });
  });

  describe('createDemoClient', () => {
    it('should create client with demo credentials', () => {
      const demoClient = createDemoClient();
      expect(demoClient).toBeInstanceOf(ApiClient);
    });
  });

  describe('health', () => {
    it('should return health status', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ ok: true }),
      });

      const result = await client.health();

      expect(result).toEqual({ ok: true });
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/health',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            'X-Organisation-Id': 'org_123',
            'X-User-Id': 'user_456',
          }),
        }),
      );
    });
  });

  describe('listPeriods', () => {
    it('should return periods list', async () => {
      const mockPeriods = [
        { id: 'p1', status: 'OPEN' },
        { id: 'p2', status: 'LOCKED' },
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ periods: mockPeriods }),
      });

      const result = await client.listPeriods();

      expect(result.periods).toHaveLength(2);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/v1/periods',
        expect.any(Object),
      );
    });
  });

  describe('error handling', () => {
    it('should throw ApiError on non-ok response', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ message: 'Not found' }),
      });

      await expect(client.health()).rejects.toThrow(ApiError);
      await expect(client.health()).rejects.toThrow('Not found');
    });

    it('should include status code in ApiError', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 422,
        json: () => Promise.resolve({ message: 'Validation error' }),
      });

      try {
        await client.health();
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).statusCode).toBe(422);
      }
    });
  });

  describe('lockPeriod', () => {
    it('should lock period without force', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ period: { id: 'p1', status: 'LOCKED' } }),
      });

      await client.lockPeriod('p1');

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/v1/periods/p1/lock',
        expect.any(Object),
      );
    });

    it('should lock period with force', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ period: { id: 'p1', status: 'LOCKED' } }),
      });

      await client.lockPeriod('p1', true);

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/v1/periods/p1/lock?force=true',
        expect.any(Object),
      );
    });
  });

  describe('calculateTax', () => {
    it('should send correct request body', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ calculation: {} }),
      });

      await client.calculateTax({
        taxType: 'PAYGW',
        amountCents: 100000,
        effectiveDate: '2024-08-15',
        options: { payPeriod: 'WEEKLY' },
      });

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/v1/tax/calculate',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('PAYGW'),
        }),
      );
    });
  });
});
