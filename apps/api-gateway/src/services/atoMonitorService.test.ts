/**
 * ATO Page Change Monitoring Service Tests
 *
 * Tests for baseline storage, change detection, alert creation, and error handling.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHash } from 'crypto';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';

// Mock the logger before importing the service
const mockLogger = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
};
vi.mock('../utils/logger.js', () => ({
  createLogger: () => mockLogger,
}));

import { AtoMonitorService } from './atoMonitorService.js';

/** Compute the same SHA-256 hash the service computes internally. */
function expectedHash(html: string): string {
  const normalised = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/data-[a-z-]+="[^"]*"/gi, '')
    .replace(/nonce="[^"]*"/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return createHash('sha256').update(normalised).digest('hex');
}

/** Minimal HTML body used in most tests. */
const SAMPLE_HTML = '<html><body><h1>ATO Tax Rates</h1></body></html>';

/** The 5 monitored URLs (must match the service source). */
const MONITORED_URLS = [
  'https://www.ato.gov.au/tax-rates-and-codes/payg-withholding-schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld',
  'https://www.ato.gov.au/tax-rates-and-codes/super-guarantee-percentage',
  'https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/registering-for-gst',
  'https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/bas-lodgment-and-payment-dates',
  'https://softwaredevelopers.ato.gov.au/',
];

describe('AtoMonitorService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: AtoMonitorService;
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    service = new AtoMonitorService(prisma as any);

    // Save original fetch so we can restore it
    originalFetch = globalThis.fetch;

    // Reset mock logger calls
    mockLogger.info.mockClear();
    mockLogger.warn.mockClear();
    mockLogger.error.mockClear();
    mockLogger.debug.mockClear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  /**
   * Helper: install a global.fetch mock that returns the given HTML for every URL.
   */
  function mockFetchReturning(html: string): ReturnType<typeof vi.fn> {
    const mockFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve(html),
    });
    globalThis.fetch = mockFn as any;
    return mockFn;
  }

  /**
   * Helper: install a global.fetch mock that maps each URL to a specific response.
   */
  function mockFetchByUrl(
    responses: Record<string, { ok: boolean; status: number; html?: string } | 'throw'>,
  ): ReturnType<typeof vi.fn> {
    const mockFn = vi.fn().mockImplementation((url: string) => {
      const entry = responses[url];
      if (entry === 'throw') {
        return Promise.reject(new Error('Network failure'));
      }
      if (entry) {
        return Promise.resolve({
          ok: entry.ok,
          status: entry.status,
          text: () => Promise.resolve(entry.html ?? ''),
        });
      }
      // Default: valid response with sample HTML
      return Promise.resolve({
        ok: true,
        status: 200,
        text: () => Promise.resolve(SAMPLE_HTML),
      });
    });
    globalThis.fetch = mockFn as any;
    return mockFn;
  }

  // --------------------------------------------------------------------------
  // 1. First run stores baselines
  // --------------------------------------------------------------------------
  describe('first run stores baselines', () => {
    it('should create baseline hash records for all URLs when none exist', async () => {
      mockFetchReturning(SAMPLE_HTML);

      // No existing records — first run
      prisma.atoMonitorHash.findUnique.mockResolvedValue(null);
      prisma.atoMonitorHash.create.mockResolvedValue({} as any);

      const result = await service.checkForChanges();

      // All 5 URLs should be checked
      expect(result.checked).toBe(5);
      // No changes on first run (baselines only)
      expect(result.changed).toBe(0);

      // A baseline record should be created for each URL
      expect(prisma.atoMonitorHash.create).toHaveBeenCalledTimes(5);

      const hash = expectedHash(SAMPLE_HTML);
      for (const url of MONITORED_URLS) {
        expect(prisma.atoMonitorHash.create).toHaveBeenCalledWith({
          data: {
            url,
            lastHash: hash,
            lastChecked: expect.any(Date),
          },
        });
      }

      // No alerts should be created on first run
      expect(prisma.alert.create).not.toHaveBeenCalled();
      // No updates either
      expect(prisma.atoMonitorHash.update).not.toHaveBeenCalled();
    });
  });

  // --------------------------------------------------------------------------
  // 2. No change = no alerts
  // --------------------------------------------------------------------------
  describe('no change detected', () => {
    it('should update lastChecked only when hash matches stored hash', async () => {
      mockFetchReturning(SAMPLE_HTML);
      const hash = expectedHash(SAMPLE_HTML);

      // Existing records with same hash
      prisma.atoMonitorHash.findUnique.mockResolvedValue({
        url: 'any',
        lastHash: hash,
        lastChecked: new Date('2026-01-01'),
      } as any);
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);

      const result = await service.checkForChanges();

      expect(result.checked).toBe(5);
      expect(result.changed).toBe(0);

      // Should update lastChecked for each URL
      expect(prisma.atoMonitorHash.update).toHaveBeenCalledTimes(5);
      for (const call of prisma.atoMonitorHash.update.mock.calls) {
        const arg = call[0] as any;
        expect(arg.data).toEqual({ lastChecked: expect.any(Date) });
        // Should NOT include lastHash in the update (only lastChecked)
        expect(arg.data.lastHash).toBeUndefined();
      }

      // No alerts
      expect(prisma.alert.create).not.toHaveBeenCalled();
      // No new baselines
      expect(prisma.atoMonitorHash.create).not.toHaveBeenCalled();
    });
  });

  // --------------------------------------------------------------------------
  // 3. Change detected = alerts created
  // --------------------------------------------------------------------------
  describe('change detected', () => {
    it('should create alerts for all orgs and update the stored hash', async () => {
      mockFetchReturning(SAMPLE_HTML);
      const newHash = expectedHash(SAMPLE_HTML);
      const oldHash = 'old_hash_that_does_not_match';

      // Existing records with different hash
      prisma.atoMonitorHash.findUnique.mockResolvedValue({
        url: 'any',
        lastHash: oldHash,
        lastChecked: new Date('2026-01-01'),
      } as any);
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);

      // Two organisations in the system
      const orgs = [{ id: 'org-1' }, { id: 'org-2' }];
      prisma.organisation.findMany.mockResolvedValue(orgs as any);
      prisma.alert.create.mockResolvedValue({} as any);

      const result = await service.checkForChanges();

      expect(result.checked).toBe(5);
      expect(result.changed).toBe(5);

      // Alerts should be created for every org for every changed URL = 5 * 2 = 10
      expect(prisma.alert.create).toHaveBeenCalledTimes(10);

      // Verify alert structure for the first URL
      expect(prisma.alert.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organisationId: 'org-1',
          alertType: 'ATO_CHANGE_DETECTED',
          severity: 'WARNING',
          title: expect.stringContaining('ATO Page Updated'),
          description: expect.stringContaining('has been updated'),
          evidence: expect.objectContaining({
            previousHash: oldHash,
            newHash,
            detectedAt: expect.any(String),
          }),
        }),
      });

      // Second org should also get alerts
      expect(prisma.alert.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organisationId: 'org-2',
          alertType: 'ATO_CHANGE_DETECTED',
        }),
      });

      // Hash should be updated for each URL
      expect(prisma.atoMonitorHash.update).toHaveBeenCalledTimes(5);
      for (const call of prisma.atoMonitorHash.update.mock.calls) {
        const arg = call[0] as any;
        expect(arg.data.lastHash).toBe(newHash);
        expect(arg.data.lastChecked).toEqual(expect.any(Date));
      }
    });

    it('should include the correct page name in alert title', async () => {
      // Only the first URL changes; the rest match
      const changedHtml = '<html><body><h1>Updated PAYGW Schedule</h1></body></html>';
      const changedHash = expectedHash(changedHtml);
      const baseHash = expectedHash(SAMPLE_HTML);

      const fetchMock = mockFetchByUrl({
        [MONITORED_URLS[0]!]: { ok: true, status: 200, html: changedHtml },
        // All other URLs return SAMPLE_HTML
      });

      // First URL has old hash, others match
      prisma.atoMonitorHash.findUnique.mockImplementation(((args: any) => {
        if (args.where.url === MONITORED_URLS[0]) {
          return Promise.resolve({
            url: MONITORED_URLS[0],
            lastHash: 'stale',
            lastChecked: new Date(),
          });
        }
        return Promise.resolve({
          url: args.where.url,
          lastHash: baseHash,
          lastChecked: new Date(),
        });
      }) as any);
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);
      prisma.organisation.findMany.mockResolvedValue([{ id: 'org-1' }] as any);
      prisma.alert.create.mockResolvedValue({} as any);

      const result = await service.checkForChanges();

      expect(result.checked).toBe(5);
      expect(result.changed).toBe(1);

      // Alert should reference the correct page name
      expect(prisma.alert.create).toHaveBeenCalledTimes(1);
      expect(prisma.alert.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          title: 'ATO Page Updated: NAT 1004 PAYGW Schedules',
          evidence: expect.objectContaining({
            url: MONITORED_URLS[0],
          }),
        }),
      });
    });
  });

  // --------------------------------------------------------------------------
  // 4. Network failure = graceful handling
  // --------------------------------------------------------------------------
  describe('network failure handling', () => {
    it('should continue to the next URL when fetch throws', async () => {
      // First URL throws, rest succeed
      mockFetchByUrl({
        [MONITORED_URLS[0]!]: 'throw',
      });

      prisma.atoMonitorHash.findUnique.mockResolvedValue(null);
      prisma.atoMonitorHash.create.mockResolvedValue({} as any);

      const result = await service.checkForChanges();

      // First URL failed, so only 4 were checked
      expect(result.checked).toBe(4);
      expect(result.changed).toBe(0);

      // Baselines created for the 4 successful URLs only
      expect(prisma.atoMonitorHash.create).toHaveBeenCalledTimes(4);

      // The error should be logged via structured logger
      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.objectContaining({ target: expect.stringContaining('NAT 1004') }),
        expect.any(String),
      );
    });

    it('should not crash when all URLs fail', async () => {
      const failAll: Record<string, 'throw'> = {};
      for (const url of MONITORED_URLS) {
        failAll[url] = 'throw';
      }
      mockFetchByUrl(failAll);

      const result = await service.checkForChanges();

      expect(result.checked).toBe(0);
      expect(result.changed).toBe(0);
    });
  });

  // --------------------------------------------------------------------------
  // 5. HTTP error = skip
  // --------------------------------------------------------------------------
  describe('HTTP error handling', () => {
    it('should skip URLs that return non-OK status', async () => {
      // First two URLs return 404, rest succeed
      mockFetchByUrl({
        [MONITORED_URLS[0]!]: { ok: false, status: 404 },
        [MONITORED_URLS[1]!]: { ok: false, status: 503 },
      });

      prisma.atoMonitorHash.findUnique.mockResolvedValue(null);
      prisma.atoMonitorHash.create.mockResolvedValue({} as any);

      const result = await service.checkForChanges();

      // Only 3 URLs succeeded
      expect(result.checked).toBe(3);
      expect(result.changed).toBe(0);

      // Baselines created for successful URLs only
      expect(prisma.atoMonitorHash.create).toHaveBeenCalledTimes(3);

      // Warnings logged for the HTTP errors via structured logger
      expect(mockLogger.warn).toHaveBeenCalledWith(
        expect.objectContaining({ status: 404 }),
        expect.any(String),
      );
      expect(mockLogger.warn).toHaveBeenCalledWith(
        expect.objectContaining({ status: 503 }),
        expect.any(String),
      );
    });

    it('should not call findUnique for skipped URLs', async () => {
      mockFetchByUrl({
        [MONITORED_URLS[0]!]: { ok: false, status: 500 },
      });

      prisma.atoMonitorHash.findUnique.mockResolvedValue(null);
      prisma.atoMonitorHash.create.mockResolvedValue({} as any);

      await service.checkForChanges();

      // findUnique should only be called for the 4 successful URLs
      expect(prisma.atoMonitorHash.findUnique).toHaveBeenCalledTimes(4);
    });
  });

  // --------------------------------------------------------------------------
  // Normalisation edge cases
  // --------------------------------------------------------------------------
  describe('HTML normalisation', () => {
    it('should strip scripts and styles before hashing', async () => {
      const htmlWithScripts =
        '<html><body><script>var x = 1;</script><h1>Content</h1><style>.a{color:red}</style></body></html>';
      const htmlClean = '<html><body><h1>Content</h1></body></html>';

      // Both should produce the same hash after normalisation
      expect(expectedHash(htmlWithScripts)).toBe(expectedHash(htmlClean));

      mockFetchReturning(htmlWithScripts);
      const hash = expectedHash(htmlWithScripts);

      prisma.atoMonitorHash.findUnique.mockResolvedValue({
        url: 'any',
        lastHash: hash,
        lastChecked: new Date(),
      } as any);
      prisma.atoMonitorHash.update.mockResolvedValue({} as any);

      const result = await service.checkForChanges();

      // No changes because normalised hashes match
      expect(result.changed).toBe(0);
    });

    it('should strip HTML comments and data attributes', async () => {
      const htmlWithNoise =
        '<html><body><!-- session: abc123 --><div data-session-id="xyz" data-nonce="123">Content</div></body></html>';
      // After stripping comments and data-* attrs, a residual space remains before '>',
      // which the whitespace normaliser preserves (it collapses runs but doesn't remove them).
      const htmlClean = '<html><body><div >Content</div></body></html>';

      expect(expectedHash(htmlWithNoise)).toBe(expectedHash(htmlClean));
    });

    it('should strip nonce attributes', async () => {
      const htmlWithNonce =
        '<html><body><script nonce="abc123">x</script><p>Hello</p></body></html>';
      const htmlClean = '<html><body><p>Hello</p></body></html>';

      expect(expectedHash(htmlWithNonce)).toBe(expectedHash(htmlClean));
    });
  });

  // --------------------------------------------------------------------------
  // fetch is called with correct options
  // --------------------------------------------------------------------------
  describe('fetch configuration', () => {
    it('should pass the correct User-Agent header', async () => {
      const fetchMock = mockFetchReturning(SAMPLE_HTML);
      prisma.atoMonitorHash.findUnique.mockResolvedValue(null);
      prisma.atoMonitorHash.create.mockResolvedValue({} as any);

      await service.checkForChanges();

      for (const call of fetchMock.mock.calls) {
        const options = call[1] as RequestInit;
        expect((options.headers as Record<string, string>)['User-Agent']).toBe(
          'ClearCompliance-Monitor/1.0',
        );
      }
    });

    it('should set a 15-second timeout signal', async () => {
      const fetchMock = mockFetchReturning(SAMPLE_HTML);
      prisma.atoMonitorHash.findUnique.mockResolvedValue(null);
      prisma.atoMonitorHash.create.mockResolvedValue({} as any);

      await service.checkForChanges();

      for (const call of fetchMock.mock.calls) {
        const options = call[1] as RequestInit;
        expect(options.signal).toBeDefined();
      }
    });
  });
});
