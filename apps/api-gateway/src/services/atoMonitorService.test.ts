// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO Page Change Monitoring Service Tests
 *
 * Tests for baseline storage, change detection, alert creation,
 * custom URL management, event recording, and error handling.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHash } from 'crypto';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';

const mockLogger = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
};
vi.mock('../utils/logger.js', () => ({
  createLogger: () => mockLogger,
}));

import { AtoMonitorService, ATO_DEFAULT_URLS, normaliseHtml } from './atoMonitorService.js';

/** Compute the same SHA-256 hash the service computes internally. */
function expectedHash(html: string): string {
  const normalised = normaliseHtml(html);
  return createHash('sha256').update(normalised).digest('hex');
}

const SAMPLE_HTML = '<html><body><h1>ATO Tax Rates</h1></body></html>';

/** Helper: create a mock monitor record */
function mockMonitor(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'mon-1',
    url: 'https://example.com',
    name: 'Test URL',
    lastHash: expectedHash(SAMPLE_HTML),
    lastChecked: new Date(),
    lastResponseMs: 200,
    lastStatusCode: 200,
    checkFrequency: 'daily',
    enabled: true,
    isCustom: false,
    uptimeCount: 10,
    downtimeCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('AtoMonitorService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: AtoMonitorService;
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    service = new AtoMonitorService(prisma as any);
    originalFetch = globalThis.fetch;
    mockLogger.info.mockClear();
    mockLogger.warn.mockClear();
    mockLogger.error.mockClear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function mockFetchReturning(html: string) {
    const mockFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve(html),
    });
    globalThis.fetch = mockFn as any;
    return mockFn;
  }

  // --------------------------------------------------------------------------
  // seedDefaults
  // --------------------------------------------------------------------------
  describe('seedDefaults', () => {
    it('should create records for missing default URLs', async () => {
      // Batch findMany returns empty → all need creating
      prisma.atoMonitorHash.findMany.mockResolvedValue([]);
      prisma.atoMonitorHash.create.mockResolvedValue({} as any);

      const seeded = await service.seedDefaults();

      expect(seeded).toBe(7);
      expect(prisma.atoMonitorHash.create).toHaveBeenCalledTimes(7);
      expect(prisma.atoMonitorHash.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          url: ATO_DEFAULT_URLS[0]!.url,
          name: ATO_DEFAULT_URLS[0]!.name,
          isCustom: false,
        }),
      });
    });

    it('should include the GIC rates page (quarterly rate source)', () => {
      const gic = ATO_DEFAULT_URLS.find((u) => u.name === 'GIC Rates');
      expect(gic?.url).toBe(
        'https://www.ato.gov.au/tax-rates-and-codes/general-interest-charge-rates',
      );
    });

    it('should include the Schedule 8 STSL page', () => {
      const stsl = ATO_DEFAULT_URLS.find((u) => u.name === 'Schedule 8 STSL Components');
      expect(stsl?.url).toContain('schedule-8-statement-of-formulas');
    });

    it('should skip existing URLs and backfill missing names', async () => {
      // Batch findMany returns all URLs as existing with empty names
      prisma.atoMonitorHash.findMany.mockResolvedValue(
        ATO_DEFAULT_URLS.map((u) => mockMonitor({ url: u.url, name: '' }) as any),
      );
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);

      const seeded = await service.seedDefaults();

      expect(seeded).toBe(0);
      expect(prisma.atoMonitorHash.create).not.toHaveBeenCalled();
      // Should backfill name
      expect(prisma.atoMonitorHash.update).toHaveBeenCalled();
    });
  });

  // --------------------------------------------------------------------------
  // getStatus
  // --------------------------------------------------------------------------
  describe('getStatus', () => {
    it('should return monitors with uptime percent', async () => {
      prisma.atoMonitorHash.findMany.mockResolvedValue([
        mockMonitor({ uptimeCount: 9, downtimeCount: 1 }) as any,
      ]);

      const result = await service.getStatus();

      expect(result).toHaveLength(1);
      expect(result[0]!.uptimePercent).toBe(90);
    });

    it('should return 100% for monitors with no checks', async () => {
      prisma.atoMonitorHash.findMany.mockResolvedValue([
        mockMonitor({ uptimeCount: 0, downtimeCount: 0 }) as any,
      ]);

      const result = await service.getStatus();
      expect(result[0]!.uptimePercent).toBe(100);
    });
  });

  // --------------------------------------------------------------------------
  // getEvents
  // --------------------------------------------------------------------------
  describe('getEvents', () => {
    it('should return events for a specific monitor', async () => {
      prisma.atoMonitorEvent.findMany.mockResolvedValue([
        { id: 'evt-1', monitorId: 'mon-1', eventType: 'CHECK_OK' } as any,
      ]);

      const events = await service.getEvents('mon-1', 10);

      expect(events).toHaveLength(1);
      expect(prisma.atoMonitorEvent.findMany).toHaveBeenCalledWith({
        where: { monitorId: 'mon-1' },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });
    });

    it('should return all events when no monitorId given', async () => {
      prisma.atoMonitorEvent.findMany.mockResolvedValue([]);

      await service.getEvents(undefined, 50);

      expect(prisma.atoMonitorEvent.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
    });
  });

  // --------------------------------------------------------------------------
  // addUrl
  // --------------------------------------------------------------------------
  describe('addUrl', () => {
    it('should create a custom monitor with CREATED event', async () => {
      prisma.atoMonitorHash.create.mockResolvedValue(
        mockMonitor({ id: 'new-1', isCustom: true }) as any,
      );
      prisma.atoMonitorEvent.create.mockResolvedValue({} as any);

      const result = await service.addUrl('https://example.com', 'Test', 'weekly');

      expect(result.isCustom).toBe(true);
      expect(prisma.atoMonitorHash.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          url: 'https://example.com',
          name: 'Test',
          isCustom: true,
          checkFrequency: 'weekly',
        }),
      });
      expect(prisma.atoMonitorEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ eventType: 'CREATED' }),
      });
    });
  });

  // --------------------------------------------------------------------------
  // updateUrl
  // --------------------------------------------------------------------------
  describe('updateUrl', () => {
    it('should update monitor settings', async () => {
      prisma.atoMonitorHash.update.mockResolvedValue(
        mockMonitor({ name: 'New Name', enabled: false }) as any,
      );

      const result = await service.updateUrl('mon-1', {
        name: 'New Name',
        enabled: false,
      });

      expect(result.name).toBe('New Name');
      expect(prisma.atoMonitorHash.update).toHaveBeenCalledWith({
        where: { id: 'mon-1' },
        data: { name: 'New Name', enabled: false },
      });
    });
  });

  // --------------------------------------------------------------------------
  // removeUrl
  // --------------------------------------------------------------------------
  describe('removeUrl', () => {
    it('should delete custom URLs', async () => {
      prisma.atoMonitorHash.findUnique.mockResolvedValue(mockMonitor({ isCustom: true }) as any);
      prisma.atoMonitorEvent.create.mockResolvedValue({} as any);
      prisma.atoMonitorEvent.deleteMany.mockResolvedValue({ count: 0 } as any);
      prisma.atoMonitorHash.delete.mockResolvedValue({} as any);

      await service.removeUrl('mon-1');

      expect(prisma.atoMonitorHash.delete).toHaveBeenCalledWith({
        where: { id: 'mon-1' },
      });
    });

    it('should reject deletion of built-in URLs', async () => {
      prisma.atoMonitorHash.findUnique.mockResolvedValue(mockMonitor({ isCustom: false }) as any);

      await expect(service.removeUrl('mon-1')).rejects.toThrow('built-in');
    });

    it('should throw for non-existent monitors', async () => {
      prisma.atoMonitorHash.findUnique.mockResolvedValue(null);

      await expect(service.removeUrl('missing')).rejects.toThrow('not found');
    });
  });

  // --------------------------------------------------------------------------
  // checkForChanges
  // --------------------------------------------------------------------------
  describe('checkForChanges', () => {
    it('should check all enabled monitors from DB', async () => {
      const monitors = [
        mockMonitor({ id: 'mon-1', url: 'https://a.com', lastHash: '' }),
        mockMonitor({ id: 'mon-2', url: 'https://b.com', lastHash: '' }),
      ];
      prisma.atoMonitorHash.findMany.mockResolvedValue(monitors as any);
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);
      prisma.atoMonitorEvent.create.mockResolvedValue({} as any);
      mockFetchReturning(SAMPLE_HTML);

      const result = await service.checkForChanges();

      expect(result.checked).toBe(2);
      // First check stores baselines — no "change"
      expect(result.changed).toBe(0);
    });

    it('should detect changes and create alerts', async () => {
      const monitor = mockMonitor({
        id: 'mon-1',
        url: 'https://a.com',
        lastHash: 'old_hash',
      });
      prisma.atoMonitorHash.findMany.mockResolvedValue([monitor as any]);
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);
      prisma.atoMonitorEvent.create.mockResolvedValue({} as any);
      prisma.organisation.findMany.mockResolvedValue([{ id: 'org-1' }] as any);
      prisma.alert.createMany.mockResolvedValue({ count: 1 } as any);
      mockFetchReturning(SAMPLE_HTML);

      const result = await service.checkForChanges();

      expect(result.changed).toBe(1);
      expect(prisma.alert.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            organisationId: 'org-1',
            alertType: 'ATO_CHANGE_DETECTED',
            severity: 'WARNING',
          }),
        ]),
      });
      expect(prisma.atoMonitorEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ eventType: 'CHANGE_DETECTED' }),
      });
    });

    it('should record CHECK_OK events when hash unchanged', async () => {
      const hash = expectedHash(SAMPLE_HTML);
      const monitor = mockMonitor({ lastHash: hash });
      prisma.atoMonitorHash.findMany.mockResolvedValue([monitor as any]);
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);
      prisma.atoMonitorEvent.create.mockResolvedValue({} as any);
      mockFetchReturning(SAMPLE_HTML);

      const result = await service.checkForChanges();

      expect(result.changed).toBe(0);
      expect(prisma.atoMonitorEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ eventType: 'CHECK_OK' }),
      });
    });

    it('should handle HTTP errors and record CHECK_FAILED', async () => {
      const monitor = mockMonitor({ id: 'mon-1', url: 'https://fail.com' });
      prisma.atoMonitorHash.findMany.mockResolvedValue([monitor as any]);
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);
      prisma.atoMonitorEvent.create.mockResolvedValue({} as any);

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        text: () => Promise.resolve(''),
      }) as any;

      const result = await service.checkForChanges();

      expect(result.checked).toBe(1);
      expect(result.changed).toBe(0);
      expect(prisma.atoMonitorEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          eventType: 'CHECK_FAILED',
          statusCode: 503,
        }),
      });
    });

    it('should handle network errors gracefully', async () => {
      const monitors = [
        mockMonitor({ id: 'mon-1', url: 'https://fail.com' }),
        mockMonitor({ id: 'mon-2', url: 'https://ok.com', lastHash: '' }),
      ];
      prisma.atoMonitorHash.findMany.mockResolvedValue(monitors as any);
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);
      prisma.atoMonitorEvent.create.mockResolvedValue({} as any);

      globalThis.fetch = vi.fn().mockImplementation((url: string) => {
        if (url === 'https://fail.com') {
          return Promise.reject(new Error('Network failure'));
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          text: () => Promise.resolve(SAMPLE_HTML),
        });
      }) as any;

      const result = await service.checkForChanges();

      // First URL fails (caught), second succeeds
      expect(result.checked).toBe(1);
      expect(mockLogger.error).toHaveBeenCalled();
    });
  });

  // --------------------------------------------------------------------------
  // checkSingle
  // --------------------------------------------------------------------------
  describe('checkSingle', () => {
    it('should check a single URL by ID', async () => {
      prisma.atoMonitorHash.findUnique.mockResolvedValue(mockMonitor({ lastHash: 'old' }) as any);
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);
      prisma.atoMonitorEvent.create.mockResolvedValue({} as any);
      prisma.organisation.findMany.mockResolvedValue([{ id: 'org-1' }] as any);
      prisma.alert.create.mockResolvedValue({} as any);
      mockFetchReturning(SAMPLE_HTML);

      const result = await service.checkSingle('mon-1');

      expect(result.changed).toBe(true);
    });

    it('should throw for non-existent monitor', async () => {
      prisma.atoMonitorHash.findUnique.mockResolvedValue(null);

      await expect(service.checkSingle('missing')).rejects.toThrow('not found');
    });
  });

  // --------------------------------------------------------------------------
  // HTML normalisation
  // --------------------------------------------------------------------------
  describe('normaliseHtml', () => {
    it('should strip scripts and styles', () => {
      const html =
        '<html><body><script>var x=1;</script><h1>Content</h1><style>.a{}</style></body></html>';
      const clean = '<html><body><h1>Content</h1></body></html>';
      expect(normaliseHtml(html)).toBe(normaliseHtml(clean));
    });

    it('should strip HTML comments and data attributes', () => {
      const html = '<!-- comment --><div data-id="123">Hello</div>';
      const clean = '<div >Hello</div>';
      expect(normaliseHtml(html)).toBe(normaliseHtml(clean));
    });

    it('should strip nonce attributes', () => {
      const html = '<script nonce="abc123">x</script><p>Hello</p>';
      const clean = '<p>Hello</p>';
      expect(normaliseHtml(html)).toBe(normaliseHtml(clean));
    });
  });

  // --------------------------------------------------------------------------
  // fetch configuration
  // --------------------------------------------------------------------------
  describe('fetch configuration', () => {
    it('should pass correct User-Agent and timeout', async () => {
      const fetchMock = mockFetchReturning(SAMPLE_HTML);
      const monitor = mockMonitor({ lastHash: '' });
      prisma.atoMonitorHash.findMany.mockResolvedValue([monitor as any]);
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);
      prisma.atoMonitorEvent.create.mockResolvedValue({} as any);

      await service.checkForChanges();

      const call = fetchMock.mock.calls[0]!;
      const options = call[1] as RequestInit;
      expect((options.headers as Record<string, string>)['User-Agent']).toBe(
        'ClearCompliance-Monitor/1.0',
      );
      expect(options.signal).toBeDefined();
    });
  });
});
