// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';
import { EvidenceService } from './evidenceService.js';
import { sha256, canonicalJson, generateSigningKeyPair } from '@clearcompliance/shared';

describe('EvidenceService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: EvidenceService;
  const originalEnv = process.env.EVIDENCE_SIGNING_KEY;

  beforeEach(() => {
    const { privateKey } = generateSigningKeyPair();
    process.env.EVIDENCE_SIGNING_KEY = privateKey;
    prisma = mockDeep<PrismaClient>();
    service = new EvidenceService(prisma as any);
  });

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.EVIDENCE_SIGNING_KEY;
    } else {
      process.env.EVIDENCE_SIGNING_KEY = originalEnv;
    }
  });

  describe('generateEvidencePack', () => {
    it('should throw if period not found', async () => {
      prisma.period.findFirst.mockResolvedValue(null);

      await expect(service.generateEvidencePack('org_1', 'period_1', 'user_1')).rejects.toThrow(
        'Period not found',
      );
    });

    it('should throw if period is not locked', async () => {
      prisma.period.findFirst.mockResolvedValue({
        id: 'period_1',
        organisationId: 'org_1',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-03-31'),
        status: 'OPEN', // Not locked
        version: 1,
        lockedAt: null,
        lockedByUserId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(service.generateEvidencePack('org_1', 'period_1', 'user_1')).rejects.toThrow(
        'Period must be locked',
      );
    });

    it('should generate evidence pack for locked period', async () => {
      const lockedAt = new Date('2026-04-01T10:00:00.000Z');

      prisma.period.findFirst.mockResolvedValue({
        id: 'period_1',
        organisationId: 'org_1',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        endDate: new Date('2026-03-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 1,
        lockedAt,
        lockedByUserId: 'user_1',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prisma.ledgerEntry.findMany.mockResolvedValue([
        {
          id: 'entry_1',
          organisationId: 'org_1',
          accountId: 'acc_1',
          periodId: 'period_1',
          entryType: 'FUNDING_ALLOCATED',
          amountCents: 100000,
          description: 'Initial funding',
          metadata: null,
          idempotencyKey: null,
          postedAt: new Date('2026-01-15T09:00:00.000Z'),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      prisma.account.findMany.mockResolvedValue([
        {
          id: 'acc_1',
          organisationId: 'org_1',
          code: 'OPERATING-001',
          name: 'Main Operating',
          accountType: 'OPERATING',
          isDesignatedTaxAccount: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      prisma.auditLog.findMany.mockResolvedValue([]);

      const pack = await service.generateEvidencePack('org_1', 'period_1', 'user_1');

      // Verify manifest
      expect(pack.manifest.version).toBe('1.0');
      expect(pack.manifest.organisationId).toBe('org_1');
      expect(pack.manifest.periodId).toBe('period_1');
      expect(pack.manifest.files.length).toBe(4);
      expect(pack.manifest.signature.algorithm).toBe('ED25519');

      // Verify files
      expect(pack.files.has('manifest.json')).toBe(true);
      expect(pack.files.has('period.json')).toBe(true);
      expect(pack.files.has('ledger_snapshot.json')).toBe(true);
      expect(pack.files.has('audit_chain.json')).toBe(true);
      expect(pack.files.has('run_metadata.json')).toBe(true);

      // Verify period content
      const periodJson = pack.files.get('period.json')!;
      const period = JSON.parse(periodJson);
      expect(period.id).toBe('period_1');
      expect(period.status).toBe('LOCKED');

      // Verify ledger snapshot has correct rootHash
      const ledgerJson = pack.files.get('ledger_snapshot.json')!;
      const ledger = JSON.parse(ledgerJson);
      expect(ledger.entries.length).toBe(1);
      expect(ledger.balances.length).toBe(1);
      expect(ledger.rootHash).toBeDefined();
    });

    it('should compute correct rootHash', async () => {
      const lockedAt = new Date('2026-04-01T10:00:00.000Z');

      prisma.period.findFirst.mockResolvedValue({
        id: 'period_1',
        organisationId: 'org_1',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        endDate: new Date('2026-03-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 1,
        lockedAt,
        lockedByUserId: 'user_1',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prisma.ledgerEntry.findMany.mockResolvedValue([
        {
          id: 'entry_1',
          organisationId: 'org_1',
          accountId: 'acc_1',
          periodId: 'period_1',
          entryType: 'FUNDING_ALLOCATED',
          amountCents: 100000,
          description: 'Initial funding',
          metadata: null,
          idempotencyKey: null,
          postedAt: new Date('2026-01-15T09:00:00.000Z'),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      prisma.account.findMany.mockResolvedValue([
        {
          id: 'acc_1',
          organisationId: 'org_1',
          code: 'OPERATING-001',
          name: 'Main Operating',
          accountType: 'OPERATING',
          isDesignatedTaxAccount: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      prisma.auditLog.findMany.mockResolvedValue([]);

      const pack = await service.generateEvidencePack('org_1', 'period_1', 'user_1');

      const ledgerJson = pack.files.get('ledger_snapshot.json')!;
      const ledger = JSON.parse(ledgerJson);

      // Manually compute expected hash
      const hashInput = {
        periodId: 'period_1',
        entries: [
          {
            id: 'entry_1',
            accountId: 'acc_1',
            entryType: 'FUNDING_ALLOCATED',
            amountCents: 100000,
            description: 'Initial funding',
            postedAt: '2026-01-15T09:00:00.000Z',
          },
        ],
        balances: [
          {
            accountId: 'acc_1',
            accountCode: 'OPERATING-001',
            accountName: 'Main Operating',
            balanceCents: 100000,
          },
        ],
      };
      const expectedHash = sha256(canonicalJson(hashInput));

      expect(ledger.rootHash).toBe(expectedHash);
    });

    it('should include file checksums in manifest', async () => {
      prisma.period.findFirst.mockResolvedValue({
        id: 'period_1',
        organisationId: 'org_1',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        endDate: new Date('2026-03-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 1,
        lockedAt: new Date('2026-04-01T10:00:00.000Z'),
        lockedByUserId: 'user_1',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prisma.ledgerEntry.findMany.mockResolvedValue([]);
      prisma.account.findMany.mockResolvedValue([]);
      prisma.auditLog.findMany.mockResolvedValue([]);

      const pack = await service.generateEvidencePack('org_1', 'period_1', 'user_1');

      // Verify each file's checksum matches
      for (const fileEntry of pack.manifest.files) {
        const content = pack.files.get(fileEntry.path);
        expect(content).toBeDefined();
        const computedHash = sha256(content!);
        expect(computedHash).toBe(fileEntry.sha256);
      }
    });

    it('should include bas_return.json when BAS return exists for period', async () => {
      prisma.period.findFirst.mockResolvedValue({
        id: 'period_1',
        organisationId: 'org_1',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        endDate: new Date('2026-03-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 1,
        lockedAt: new Date('2026-04-01T10:00:00.000Z'),
        lockedByUserId: 'user_1',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prisma.ledgerEntry.findMany.mockResolvedValue([]);
      prisma.account.findMany.mockResolvedValue([]);
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.basReturn.findFirst.mockResolvedValue({
        id: 'bas-1',
        organisationId: 'org_1',
        periodId: 'period_1',
        status: 'LODGED',
        label1aGstOnSalesCents: 50000,
        label1bGstOnPurchasesCents: 20000,
        labelW1GrossPaymentsCents: 100000,
        labelW2WithheldCents: 30000,
      } as any);
      prisma.alert.findMany.mockResolvedValue([]);
      prisma.obligation.findMany.mockResolvedValue([]);

      const pack = await service.generateEvidencePack('org_1', 'period_1', 'user_1');

      expect(pack.files.has('bas_return.json')).toBe(true);
      const basData = JSON.parse(pack.files.get('bas_return.json')!);
      expect(basData.basReturnId).toBe('bas-1');
      expect(basData.status).toBe('LODGED');

      // BAS file should be in manifest
      const basEntry = pack.manifest.files.find((f) => f.path === 'bas_return.json');
      expect(basEntry).toBeDefined();
      expect(basEntry!.sha256).toBe(sha256(pack.files.get('bas_return.json')!));
    });

    it('should include compliance_summary.json when alerts exist', async () => {
      prisma.period.findFirst.mockResolvedValue({
        id: 'period_1',
        organisationId: 'org_1',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        endDate: new Date('2026-03-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 1,
        lockedAt: new Date('2026-04-01T10:00:00.000Z'),
        lockedByUserId: 'user_1',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prisma.ledgerEntry.findMany.mockResolvedValue([]);
      prisma.account.findMany.mockResolvedValue([]);
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.basReturn.findFirst.mockResolvedValue(null);
      prisma.alert.findMany.mockResolvedValue([
        {
          id: 'alert-1',
          alertType: 'RECONCILIATION_VARIANCE',
          severity: 'WARNING',
          title: 'Variance 1.5%',
          acknowledged: false,
          createdAt: new Date('2026-03-15'),
        },
      ] as any);
      prisma.obligation.findMany.mockResolvedValue([
        {
          id: 'obl-1',
          obligationType: 'BAS_LODGMENT',
          status: 'PENDING',
          amountCents: 50000,
          dueDate: new Date('2026-04-28'),
        },
      ] as any);

      const pack = await service.generateEvidencePack('org_1', 'period_1', 'user_1');

      expect(pack.files.has('compliance_summary.json')).toBe(true);
      const compliance = JSON.parse(pack.files.get('compliance_summary.json')!);
      expect(compliance.alertCount).toBe(1);
      expect(compliance.unacknowledgedAlerts).toBe(1);
      expect(compliance.obligationCount).toBe(1);

      // Compliance file should be in manifest
      const compEntry = pack.manifest.files.find((f) => f.path === 'compliance_summary.json');
      expect(compEntry).toBeDefined();
    });

    it('should NOT include enrichment files when no BAS/alerts exist', async () => {
      prisma.period.findFirst.mockResolvedValue({
        id: 'period_1',
        organisationId: 'org_1',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        endDate: new Date('2026-03-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 1,
        lockedAt: new Date('2026-04-01T10:00:00.000Z'),
        lockedByUserId: 'user_1',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prisma.ledgerEntry.findMany.mockResolvedValue([]);
      prisma.account.findMany.mockResolvedValue([]);
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.basReturn.findFirst.mockResolvedValue(null);
      prisma.alert.findMany.mockResolvedValue([]);
      prisma.obligation.findMany.mockResolvedValue([]);

      const pack = await service.generateEvidencePack('org_1', 'period_1', 'user_1');

      expect(pack.files.has('bas_return.json')).toBe(false);
      expect(pack.files.has('compliance_summary.json')).toBe(false);
      // Original 4 files + README + CSV + manifest
      expect(pack.manifest.files.length).toBe(4);
    });

    it('should include enrichment file checksums in manifest', async () => {
      prisma.period.findFirst.mockResolvedValue({
        id: 'period_1',
        organisationId: 'org_1',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        endDate: new Date('2026-03-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 1,
        lockedAt: new Date('2026-04-01T10:00:00.000Z'),
        lockedByUserId: 'user_1',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prisma.ledgerEntry.findMany.mockResolvedValue([]);
      prisma.account.findMany.mockResolvedValue([]);
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.basReturn.findFirst.mockResolvedValue({
        id: 'bas-1',
        status: 'DRAFT',
      } as any);
      prisma.alert.findMany.mockResolvedValue([
        {
          id: 'a1',
          alertType: 'OVERDUE_OBLIGATION',
          severity: 'ERROR',
          title: 'Overdue',
          acknowledged: true,
          createdAt: new Date(),
        },
      ] as any);
      prisma.obligation.findMany.mockResolvedValue([]);

      const pack = await service.generateEvidencePack('org_1', 'period_1', 'user_1');

      // All files in manifest should have valid checksums
      for (const fileEntry of pack.manifest.files) {
        const content = pack.files.get(fileEntry.path);
        expect(content).toBeDefined();
        expect(sha256(content!)).toBe(fileEntry.sha256);
      }

      // Should have 6 files: 4 core + BAS + compliance
      expect(pack.manifest.files.length).toBe(6);
    });
  });
});
