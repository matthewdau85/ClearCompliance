/**
 * Ingest Sweep Service Tests
 *
 * Tests for the automated ingest & sweep orchestration:
 * - isDue() frequency gate
 * - runForOrg() full cycle (sync + allocate)
 * - runAll() multi-org scheduling
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { IngestSweepService } from './ingestSweepService.js';

// ── Hoisted mock functions (available to vi.mock factories) ──

const {
  mockGetDecryptedTokens,
  mockRecordSyncResult,
  mockGetDecryptedSecret,
  mockImportTransactions,
  mockCalculateAllocations,
  mockExecuteAllocations,
  mockConnectorCreate,
  mockEmitAuditEvent,
} = vi.hoisted(() => ({
  mockGetDecryptedTokens: vi.fn(),
  mockRecordSyncResult: vi.fn(),
  mockGetDecryptedSecret: vi.fn(),
  mockImportTransactions: vi.fn(),
  mockCalculateAllocations: vi.fn(),
  mockExecuteAllocations: vi.fn(),
  mockConnectorCreate: vi.fn(),
  mockEmitAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

// ── Module-level mocks ──

vi.mock('../middleware/tenantIsolation.js', () => ({
  runWithTenantContext: vi.fn((_orgId: string, fn: () => any) => fn()),
}));

vi.mock('./connectorIntegrationService.js', () => ({
  ConnectorIntegrationService: vi.fn().mockImplementation(function () {
    return {
      getDecryptedTokens: mockGetDecryptedTokens,
      recordSyncResult: mockRecordSyncResult,
    };
  }),
}));

vi.mock('./connectorCredentialService.js', () => ({
  ConnectorCredentialService: vi.fn().mockImplementation(function () {
    return {
      getDecryptedSecret: mockGetDecryptedSecret,
    };
  }),
}));

vi.mock('./transactionImportService.js', () => ({
  TransactionImportService: vi.fn().mockImplementation(function () {
    return {
      importTransactions: mockImportTransactions,
    };
  }),
}));

vi.mock('./allocationService.js', () => ({
  AllocationService: vi.fn().mockImplementation(function () {
    return {
      calculateAllocations: mockCalculateAllocations,
      executeAllocations: mockExecuteAllocations,
    };
  }),
}));

vi.mock('./auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(function () {
    return {
      emitAuditEvent: mockEmitAuditEvent,
    };
  }),
}));

vi.mock('@clearcompliance/connectors', () => ({
  connectorRegistry: {
    create: mockConnectorCreate,
  },
}));

const mockLogger = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
};
vi.mock('../utils/logger.js', () => ({
  createLogger: () => mockLogger,
}));

// ── Helpers ──

const ORG_ID = 'org_sweep_001';
const LOG_ID = 'log_001';
const PERIOD_ID = 'period_001';

function createMockPrisma(overrides: Record<string, any> = {}) {
  const mock: Record<string, any> = {
    ingestSweepLog: {
      create: vi.fn().mockResolvedValue({ id: LOG_ID }),
      update: vi.fn().mockResolvedValue({}),
    },
    organisation: {
      findUnique: vi.fn().mockResolvedValue({
        autoIngestEnabled: true,
        enabledTaxTypes: [],
        autoSweepEnabled: true,
      }),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({}),
    },
    connectorIntegration: {
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({}),
    },
    period: {
      findFirst: vi.fn().mockResolvedValue({ id: PERIOD_ID }),
    },
    ...overrides,
  };
  return mock as any;
}

function makeIntegration(partial: Record<string, any> = {}) {
  return {
    id: 'int_001',
    organisationId: ORG_ID,
    connectorType: 'BANK_FEED',
    status: 'CONNECTED',
    isActive: true,
    credentialId: null,
    settings: '{}',
    ...partial,
  };
}

function makeImportResult(partial: Record<string, any> = {}) {
  return {
    fetchedCount: 10,
    importedCount: 8,
    skippedCount: 2,
    failedCount: 0,
    errors: [],
    ...partial,
  };
}

describe('IngestSweepService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ────────────────────────────────────────────
  // isDue()
  // ────────────────────────────────────────────

  describe('isDue', () => {
    it('should return true when lastIngestAt is null', () => {
      const prisma = createMockPrisma();
      const service = new IngestSweepService(prisma);

      expect(service.isDue(null, 'WEEKLY')).toBe(true);
    });

    it('should return true when elapsed time exceeds WEEKLY interval', () => {
      const prisma = createMockPrisma();
      const service = new IngestSweepService(prisma);

      const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
      expect(service.isDue(eightDaysAgo, 'WEEKLY')).toBe(true);
    });

    it('should return true when elapsed time exceeds FORTNIGHTLY interval', () => {
      const prisma = createMockPrisma();
      const service = new IngestSweepService(prisma);

      const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
      expect(service.isDue(fifteenDaysAgo, 'FORTNIGHTLY')).toBe(true);
    });

    it('should return true when elapsed time exceeds MONTHLY interval', () => {
      const prisma = createMockPrisma();
      const service = new IngestSweepService(prisma);

      const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
      expect(service.isDue(thirtyOneDaysAgo, 'MONTHLY')).toBe(true);
    });

    it('should return false when not enough time has elapsed for WEEKLY', () => {
      const prisma = createMockPrisma();
      const service = new IngestSweepService(prisma);

      const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      expect(service.isDue(threeDaysAgo, 'WEEKLY')).toBe(false);
    });

    it('should return false when not enough time has elapsed for FORTNIGHTLY', () => {
      const prisma = createMockPrisma();
      const service = new IngestSweepService(prisma);

      const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
      expect(service.isDue(tenDaysAgo, 'FORTNIGHTLY')).toBe(false);
    });

    it('should return false when not enough time has elapsed for MONTHLY', () => {
      const prisma = createMockPrisma();
      const service = new IngestSweepService(prisma);

      const twentyDaysAgo = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
      expect(service.isDue(twentyDaysAgo, 'MONTHLY')).toBe(false);
    });

    it('should fall back to MONTHLY interval for unknown frequency', () => {
      const prisma = createMockPrisma();
      const service = new IngestSweepService(prisma);

      // 29 days ago should be false (MONTHLY = 30 days)
      const twentyNineDaysAgo = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000);
      expect(service.isDue(twentyNineDaysAgo, 'UNKNOWN_FREQUENCY')).toBe(false);

      // 31 days ago should be true
      const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
      expect(service.isDue(thirtyOneDaysAgo, 'UNKNOWN_FREQUENCY')).toBe(true);
    });
  });

  // ────────────────────────────────────────────
  // runForOrg()
  // ────────────────────────────────────────────

  describe('runForOrg', () => {
    it('should sync connected integrations and create allocations', async () => {
      const integration = makeIntegration();
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([integration]),
          update: vi.fn().mockResolvedValue({}),
        },
      });

      mockGetDecryptedTokens.mockResolvedValue({
        accessToken: 'tok_abc',
        refreshToken: 'ref_xyz',
      });

      const mockConnector = {
        initialize: vi.fn().mockResolvedValue(undefined),
        fetchTransactions: vi.fn().mockResolvedValue({
          transactions: [{ id: 'tx_1', amountCents: 10000 }],
          nextCursor: null,
        }),
      };
      mockConnectorCreate.mockReturnValue(mockConnector);

      mockImportTransactions.mockResolvedValue(makeImportResult());
      mockRecordSyncResult.mockResolvedValue(undefined);

      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [
          {
            taxType: 'PAYGW',
            expectedAmountCents: 5000,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 5000,
            targetAccountId: 'acc_paygw',
            targetAccountCode: 'TAX-PAYGW',
            sourceEntryIds: ['e1'],
          },
        ],
        totalExpectedCents: 5000,
        totalAllocatedCents: 0,
        totalGapCents: 5000,
      });
      mockExecuteAllocations.mockResolvedValue({
        entriesCreated: 1,
        entryIds: ['entry_001'],
      });

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'SCHEDULED');

      expect(result.status).toBe('SUCCESS');
      expect(result.integrationsSynced).toBe(1);
      expect(result.transactionsFetched).toBe(10);
      expect(result.transactionsImported).toBe(8);
      expect(result.allocationsCreated).toBe(1);
      expect(result.totalSweptCents).toBe(5000);
      expect(result.sweepDetails).toHaveLength(1);
      expect(result.sweepDetails[0].taxType).toBe('PAYGW');
      expect(result.errors).toHaveLength(0);

      // Verify tenant context was set via runWithTenantContext
      const { runWithTenantContext } = await import('../middleware/tenantIsolation.js');
      expect(runWithTenantContext).toHaveBeenCalledWith(ORG_ID, expect.any(Function));
    });

    it('should filter allocations by enabledTaxTypes when set', async () => {
      const integration = makeIntegration();
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([integration]),
          update: vi.fn().mockResolvedValue({}),
        },
        organisation: {
          findUnique: vi.fn().mockResolvedValue({
            autoIngestEnabled: true,
            enabledTaxTypes: ['GST'], // Only GST enabled
            autoSweepEnabled: true,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
      });

      mockGetDecryptedTokens.mockResolvedValue({ accessToken: 'tok' });
      const mockConnector = {
        initialize: vi.fn().mockResolvedValue(undefined),
        fetchTransactions: vi.fn().mockResolvedValue({
          transactions: [],
          nextCursor: null,
        }),
      };
      mockConnectorCreate.mockReturnValue(mockConnector);
      mockImportTransactions.mockResolvedValue(makeImportResult());
      mockRecordSyncResult.mockResolvedValue(undefined);

      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [
          {
            taxType: 'PAYGW',
            expectedAmountCents: 5000,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 5000,
            targetAccountId: 'acc_paygw',
            targetAccountCode: 'TAX-PAYGW',
            sourceEntryIds: [],
          },
          {
            taxType: 'GST',
            expectedAmountCents: 2000,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 2000,
            targetAccountId: 'acc_gst',
            targetAccountCode: 'TAX-GST',
            sourceEntryIds: [],
          },
        ],
        totalExpectedCents: 7000,
        totalAllocatedCents: 0,
        totalGapCents: 7000,
      });
      mockExecuteAllocations.mockResolvedValue({
        entriesCreated: 1,
        entryIds: ['entry_gst'],
      });

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'SCHEDULED');

      // Only GST should be allocated (PAYGW is filtered out)
      expect(result.totalSweptCents).toBe(2000);
      expect(result.sweepDetails).toHaveLength(1);
      expect(result.sweepDetails[0].taxType).toBe('GST');

      // executeAllocations should only receive GST
      expect(mockExecuteAllocations).toHaveBeenCalledWith(
        ORG_ID,
        expect.objectContaining({
          allocations: [expect.objectContaining({ taxType: 'GST', amountCents: 2000 })],
        }),
      );
    });

    it('should handle MANUAL triggeredBy', async () => {
      const integration = makeIntegration();
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([integration]),
          update: vi.fn().mockResolvedValue({}),
        },
      });

      mockGetDecryptedTokens.mockResolvedValue({ accessToken: 'tok' });
      const mockConnector = {
        initialize: vi.fn().mockResolvedValue(undefined),
        fetchTransactions: vi.fn().mockResolvedValue({
          transactions: [],
          nextCursor: null,
        }),
      };
      mockConnectorCreate.mockReturnValue(mockConnector);
      mockImportTransactions.mockResolvedValue(
        makeImportResult({ fetchedCount: 0, importedCount: 0, skippedCount: 0 }),
      );
      mockRecordSyncResult.mockResolvedValue(undefined);
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [],
        totalExpectedCents: 0,
        totalAllocatedCents: 0,
        totalGapCents: 0,
      });

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'MANUAL');

      expect(result.status).toBe('SUCCESS');
      expect(result.organisationId).toBe(ORG_ID);

      // Verify log was created with MANUAL triggeredBy
      expect(prisma.ingestSweepLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organisationId: ORG_ID,
          triggeredBy: 'MANUAL',
          status: 'STARTED',
        }),
      });
    });

    it('should handle integration sync errors gracefully (partial status)', async () => {
      const goodIntegration = makeIntegration({ id: 'int_good', connectorType: 'BANK_FEED' });
      const badIntegration = makeIntegration({ id: 'int_bad', connectorType: 'PAYROLL_SYSTEM' });

      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([goodIntegration, badIntegration]),
          update: vi.fn().mockResolvedValue({}),
        },
      });

      // Good integration succeeds
      mockGetDecryptedTokens.mockImplementation((_orgId: string, intId: string) => {
        if (intId === 'int_good') {
          return Promise.resolve({ accessToken: 'tok_good' });
        }
        // Bad integration also has tokens but connector throws
        return Promise.resolve({ accessToken: 'tok_bad' });
      });

      const goodConnector = {
        initialize: vi.fn().mockResolvedValue(undefined),
        fetchTransactions: vi.fn().mockResolvedValue({
          transactions: [{ id: 'tx_1' }],
          nextCursor: null,
        }),
      };
      const badConnector = {
        initialize: vi.fn().mockResolvedValue(undefined),
        fetchTransactions: vi.fn().mockRejectedValue(new Error('Connection timeout')),
      };

      mockConnectorCreate.mockImplementation((type: string) => {
        return type === 'BANK_FEED' ? goodConnector : badConnector;
      });

      mockImportTransactions.mockResolvedValue(makeImportResult());
      mockRecordSyncResult.mockResolvedValue(undefined);
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [],
        totalExpectedCents: 0,
        totalAllocatedCents: 0,
        totalGapCents: 0,
      });

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'SCHEDULED');

      // Should be PARTIAL because one succeeded and one failed
      expect(result.status).toBe('PARTIAL');
      expect(result.integrationsSynced).toBe(1);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors.some((e) => e.includes('Connection timeout'))).toBe(true);
    });

    it('should return FAILED when no connected integrations found', async () => {
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([]), // No integrations
          update: vi.fn().mockResolvedValue({}),
        },
        period: {
          findFirst: vi.fn().mockResolvedValue(null), // No open period
        },
      });

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'SCHEDULED');

      // No integrations synced + errors about no period => FAILED
      expect(result.status).toBe('FAILED');
      expect(result.integrationsSynced).toBe(0);
    });

    it('should return FAILED when autoIngestEnabled is false', async () => {
      const prisma = createMockPrisma({
        organisation: {
          findUnique: vi.fn().mockResolvedValue({
            autoIngestEnabled: false,
            enabledTaxTypes: [],
            autoSweepEnabled: true,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
      });

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'SCHEDULED');

      expect(result.status).toBe('FAILED');
      expect(result.errors).toContain('Auto-ingest is disabled');
    });

    it('should skip allocation when autoSweepEnabled is false', async () => {
      const integration = makeIntegration();
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([integration]),
          update: vi.fn().mockResolvedValue({}),
        },
        organisation: {
          findUnique: vi.fn().mockResolvedValue({
            autoIngestEnabled: true,
            enabledTaxTypes: [],
            autoSweepEnabled: false,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
      });

      mockGetDecryptedTokens.mockResolvedValue({ accessToken: 'tok' });
      const mockConnector = {
        initialize: vi.fn().mockResolvedValue(undefined),
        fetchTransactions: vi.fn().mockResolvedValue({
          transactions: [],
          nextCursor: null,
        }),
      };
      mockConnectorCreate.mockReturnValue(mockConnector);
      mockImportTransactions.mockResolvedValue(makeImportResult());
      mockRecordSyncResult.mockResolvedValue(undefined);

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'SCHEDULED');

      expect(result.status).toBe('SUCCESS');
      expect(result.allocationsCreated).toBe(0);
      // AllocationService should not have been called
      expect(mockCalculateAllocations).not.toHaveBeenCalled();
    });

    it('should add error when no open period found', async () => {
      const integration = makeIntegration();
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([integration]),
          update: vi.fn().mockResolvedValue({}),
        },
        period: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      });

      mockGetDecryptedTokens.mockResolvedValue({ accessToken: 'tok' });
      const mockConnector = {
        initialize: vi.fn().mockResolvedValue(undefined),
        fetchTransactions: vi.fn().mockResolvedValue({
          transactions: [],
          nextCursor: null,
        }),
      };
      mockConnectorCreate.mockReturnValue(mockConnector);
      mockImportTransactions.mockResolvedValue(makeImportResult());
      mockRecordSyncResult.mockResolvedValue(undefined);

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'SCHEDULED');

      expect(result.errors).toContain('No open period found — skipped allocation');
    });

    it('should skip integration when getDecryptedTokens returns null', async () => {
      const integration = makeIntegration();
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([integration]),
          update: vi.fn().mockResolvedValue({}),
        },
      });

      mockGetDecryptedTokens.mockResolvedValue(null);
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [],
        totalExpectedCents: 0,
        totalAllocatedCents: 0,
        totalGapCents: 0,
      });

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'SCHEDULED');

      expect(result.integrationsSynced).toBe(0);
      expect(result.errors).toContain('BANK_FEED: no tokens');
    });

    it('should merge credentials from credentialId when present', async () => {
      const integration = makeIntegration({ credentialId: 'cred_001' });
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([integration]),
          update: vi.fn().mockResolvedValue({}),
        },
      });

      mockGetDecryptedTokens.mockResolvedValue({ accessToken: 'tok_abc' });
      mockGetDecryptedSecret.mockResolvedValue(JSON.stringify({ clientId: 'cid_123' }));

      const mockConnector = {
        initialize: vi.fn().mockResolvedValue(undefined),
        fetchTransactions: vi.fn().mockResolvedValue({
          transactions: [],
          nextCursor: null,
        }),
      };
      mockConnectorCreate.mockReturnValue(mockConnector);
      mockImportTransactions.mockResolvedValue(makeImportResult());
      mockRecordSyncResult.mockResolvedValue(undefined);
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [],
        totalExpectedCents: 0,
        totalAllocatedCents: 0,
        totalGapCents: 0,
      });

      const service = new IngestSweepService(prisma);
      await service.runForOrg(ORG_ID, 'SCHEDULED');

      // Connector should be created with merged credentials
      expect(mockConnectorCreate).toHaveBeenCalledWith('BANK_FEED', {
        credentials: expect.objectContaining({
          clientId: 'cid_123',
          accessToken: 'tok_abc',
        }),
        settings: {},
      });
    });

    it('should mark integration as EXPIRED on token expiry error', async () => {
      const integration = makeIntegration();
      const updateMock = vi.fn().mockResolvedValue({});
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([integration]),
          update: updateMock,
        },
      });

      mockGetDecryptedTokens.mockResolvedValue({ accessToken: 'tok' });
      const mockConnector = {
        initialize: vi.fn().mockRejectedValue(new Error('Token expired')),
      };
      mockConnectorCreate.mockReturnValue(mockConnector);
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [],
        totalExpectedCents: 0,
        totalAllocatedCents: 0,
        totalGapCents: 0,
      });

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'SCHEDULED');

      expect(updateMock).toHaveBeenCalledWith({
        where: { id: integration.id },
        data: { status: 'EXPIRED' },
      });
      expect(result.errors.some((e) => e.includes('expired'))).toBe(true);
    });

    it('should update lastIngestAt on org after completion', async () => {
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([]),
          update: vi.fn().mockResolvedValue({}),
        },
      });
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [],
        totalExpectedCents: 0,
        totalAllocatedCents: 0,
        totalGapCents: 0,
      });

      const service = new IngestSweepService(prisma);
      await service.runForOrg(ORG_ID, 'SCHEDULED');

      expect(prisma.organisation.update).toHaveBeenCalledWith({
        where: { id: ORG_ID },
        data: { lastIngestAt: expect.any(Date) },
      });
    });

    it('should finalize the sweep log with correct data', async () => {
      const integration = makeIntegration();
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([integration]),
          update: vi.fn().mockResolvedValue({}),
        },
      });

      mockGetDecryptedTokens.mockResolvedValue({ accessToken: 'tok' });
      const mockConnector = {
        initialize: vi.fn().mockResolvedValue(undefined),
        fetchTransactions: vi.fn().mockResolvedValue({
          transactions: [],
          nextCursor: null,
        }),
      };
      mockConnectorCreate.mockReturnValue(mockConnector);
      mockImportTransactions.mockResolvedValue(
        makeImportResult({ fetchedCount: 5, importedCount: 3, skippedCount: 2 }),
      );
      mockRecordSyncResult.mockResolvedValue(undefined);
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [],
        totalExpectedCents: 0,
        totalAllocatedCents: 0,
        totalGapCents: 0,
      });

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'SCHEDULED');

      // Verify the log was updated
      expect(prisma.ingestSweepLog.update).toHaveBeenCalledWith({
        where: { id: LOG_ID },
        data: expect.objectContaining({
          status: 'SUCCESS',
          integrationsSynced: 1,
          transactionsFetched: 5,
          transactionsImported: 3,
          completedAt: expect.any(Date),
          durationMs: expect.any(Number),
        }),
      });

      expect(result.logId).toBe(LOG_ID);
      expect(result.durationMs).toBeGreaterThanOrEqual(0);
    });

    it('should include import errors capped at 3 per integration', async () => {
      const integration = makeIntegration();
      const prisma = createMockPrisma({
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([integration]),
          update: vi.fn().mockResolvedValue({}),
        },
      });

      mockGetDecryptedTokens.mockResolvedValue({ accessToken: 'tok' });
      const mockConnector = {
        initialize: vi.fn().mockResolvedValue(undefined),
        fetchTransactions: vi.fn().mockResolvedValue({
          transactions: [],
          nextCursor: null,
        }),
      };
      mockConnectorCreate.mockReturnValue(mockConnector);
      mockImportTransactions.mockResolvedValue(
        makeImportResult({
          failedCount: 5,
          importedCount: 5,
          errors: ['err1', 'err2', 'err3', 'err4', 'err5'],
        }),
      );
      mockRecordSyncResult.mockResolvedValue(undefined);
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [],
        totalExpectedCents: 0,
        totalAllocatedCents: 0,
        totalGapCents: 0,
      });

      const service = new IngestSweepService(prisma);
      const result = await service.runForOrg(ORG_ID, 'SCHEDULED');

      // Only 3 errors per integration (sliced)
      const integrationErrors = result.errors.filter((e) => e.startsWith('BANK_FEED:'));
      expect(integrationErrors).toHaveLength(3);
    });
  });

  // ────────────────────────────────────────────
  // runAll()
  // ────────────────────────────────────────────

  describe('runAll', () => {
    it('should process only orgs with autoIngestEnabled=true', async () => {
      const prisma = createMockPrisma({
        organisation: {
          findUnique: vi.fn().mockResolvedValue({
            autoIngestEnabled: true,
            enabledTaxTypes: [],
            autoSweepEnabled: true,
          }),
          findMany: vi.fn().mockResolvedValue([
            { id: 'org_1', sweepFrequency: 'WEEKLY', lastIngestAt: null },
            { id: 'org_2', sweepFrequency: 'MONTHLY', lastIngestAt: null },
          ]),
          update: vi.fn().mockResolvedValue({}),
        },
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([]),
          update: vi.fn().mockResolvedValue({}),
        },
        period: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      });

      const service = new IngestSweepService(prisma);
      const { processed, results } = await service.runAll();

      // Both orgs have lastIngestAt = null so isDue returns true
      expect(processed).toBe(2);
      expect(results).toHaveLength(2);

      // findMany should have been called with autoIngestEnabled filter
      expect(prisma.organisation.findMany).toHaveBeenCalledWith({
        where: { autoIngestEnabled: true },
        select: {
          id: true,
          sweepFrequency: true,
          lastIngestAt: true,
        },
      });
    });

    it('should skip orgs where isDue() returns false', async () => {
      const recentDate = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000); // 1 day ago

      const prisma = createMockPrisma({
        organisation: {
          findUnique: vi.fn().mockResolvedValue({
            autoIngestEnabled: true,
            enabledTaxTypes: [],
            autoSweepEnabled: true,
          }),
          findMany: vi.fn().mockResolvedValue([
            // This org is NOT due (1 day ago, weekly interval)
            { id: 'org_recent', sweepFrequency: 'WEEKLY', lastIngestAt: recentDate },
            // This org IS due (null lastIngestAt)
            { id: 'org_due', sweepFrequency: 'WEEKLY', lastIngestAt: null },
          ]),
          update: vi.fn().mockResolvedValue({}),
        },
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([]),
          update: vi.fn().mockResolvedValue({}),
        },
        period: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      });

      const service = new IngestSweepService(prisma);
      const { processed, results } = await service.runAll();

      // Only org_due should have been processed
      expect(processed).toBe(1);
      expect(results).toHaveLength(1);
      expect(results[0].organisationId).toBe('org_due');
    });

    it('should return empty results when no orgs have autoIngestEnabled', async () => {
      const prisma = createMockPrisma({
        organisation: {
          findMany: vi.fn().mockResolvedValue([]),
          findUnique: vi.fn().mockResolvedValue(null),
          update: vi.fn().mockResolvedValue({}),
        },
      });

      const service = new IngestSweepService(prisma);
      const { processed, results } = await service.runAll();

      expect(processed).toBe(0);
      expect(results).toHaveLength(0);
    });

    it('should continue processing remaining orgs when one throws', async () => {
      // org_1 will fail (ingestSweepLog.create rejects), org_2 will succeed
      const logCreateMock = vi
        .fn()
        .mockRejectedValueOnce(new Error('DB error')) // org_1 fails
        .mockResolvedValueOnce({ id: LOG_ID }); // org_2 succeeds

      const prisma = createMockPrisma({
        organisation: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'org_1', sweepFrequency: 'WEEKLY', lastIngestAt: null },
            { id: 'org_2', sweepFrequency: 'WEEKLY', lastIngestAt: null },
          ]),
          findUnique: vi.fn().mockResolvedValue({
            autoIngestEnabled: true,
            enabledTaxTypes: [],
            autoSweepEnabled: false,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        ingestSweepLog: {
          create: logCreateMock,
          update: vi.fn().mockResolvedValue({}),
        },
        connectorIntegration: {
          findMany: vi.fn().mockResolvedValue([]),
          update: vi.fn().mockResolvedValue({}),
        },
        period: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      });

      const service = new IngestSweepService(prisma);

      mockLogger.error.mockClear();

      const { processed, results } = await service.runAll();

      // org_1 rejected (not counted), org_2 fulfilled (counted)
      expect(processed).toBe(1);
      expect(results).toHaveLength(1);

      // The rejected org should have been logged via structured logger
      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.objectContaining({ reason: expect.any(Error) }),
        'Ingest-sweep failed',
      );
    });
  });
});
