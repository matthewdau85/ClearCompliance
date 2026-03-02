// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { PrismaClient } from '@prisma/client';
import {
  canonicalJson,
  sha256,
  signData,
  type EvidenceManifest,
  type EvidencePeriod,
  type EvidenceLedgerSnapshot,
  type EvidenceAuditChain,
  type EvidenceRunMetadata,
  type EvidenceFileEntry,
} from '@clearcompliance/shared';

export interface GeneratedEvidencePack {
  manifest: EvidenceManifest;
  files: Map<string, string>; // path -> JSON content
}

export class EvidenceService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Generate an evidence pack for a locked period
   */
  async generateEvidencePack(
    organisationId: string,
    periodId: string,
    generatedBy: string | null,
  ): Promise<GeneratedEvidencePack> {
    // Fetch period
    const period = await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    });

    if (!period) {
      throw new Error('Period not found');
    }

    if (period.status !== 'LOCKED') {
      throw new Error('Period must be locked to generate evidence pack');
    }

    // Fetch ledger entries for period
    const entries = await this.prisma.ledgerEntry.findMany({
      where: { periodId, organisationId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    // Fetch accounts for balances
    const accountIds = [...new Set(entries.map((e) => e.accountId))];
    const accounts = await this.prisma.account.findMany({
      where: { id: { in: accountIds }, organisationId },
    });
    const accountMap = new Map(accounts.map((a) => [a.id, a]));

    // Compute balances per account
    const balanceMap = new Map<string, number>();
    for (const entry of entries) {
      const current = balanceMap.get(entry.accountId) ?? 0;
      balanceMap.set(entry.accountId, current + entry.amountCents);
    }

    // Fetch audit events scoped to the period's date range
    const auditEvents = await this.prisma.auditLog.findMany({
      where: {
        organisationId,
        createdAt: {
          gte: period.startDate,
          lte: period.endDate,
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const now = new Date().toISOString();

    // Build evidence period
    const evidencePeriod: EvidencePeriod = {
      id: period.id,
      organisationId: period.organisationId,
      periodType: period.periodType,
      startDate: period.startDate.toISOString(),
      endDate: period.endDate.toISOString(),
      status: period.status,
      version: period.version,
      lockedAt: period.lockedAt?.toISOString() ?? null,
      lockedByUserId: period.lockedByUserId,
    };

    // Build ledger snapshot
    const snapshotEntries = entries.map((e) => ({
      id: e.id,
      accountId: e.accountId,
      entryType: e.entryType,
      amountCents: e.amountCents,
      description: e.description,
      postedAt: e.postedAt.toISOString(),
    }));

    const snapshotBalances = Array.from(balanceMap.entries()).map(([accountId, balanceCents]) => {
      const account = accountMap.get(accountId);
      return {
        accountId,
        accountCode: account?.code ?? 'UNKNOWN',
        accountName: account?.name ?? 'Unknown',
        balanceCents,
      };
    });

    // Compute rootHash
    const hashInput = {
      periodId: period.id,
      entries: snapshotEntries.map((e) => ({
        id: e.id,
        accountId: e.accountId,
        entryType: e.entryType,
        amountCents: e.amountCents,
        description: e.description,
        postedAt: e.postedAt,
      })),
      balances: snapshotBalances.map((b) => ({
        accountId: b.accountId,
        accountCode: b.accountCode,
        accountName: b.accountName,
        balanceCents: b.balanceCents,
      })),
    };
    const rootHash = sha256(canonicalJson(hashInput));

    const ledgerSnapshot: EvidenceLedgerSnapshot = {
      periodId: period.id,
      snapshotAt: now,
      rootHash,
      entries: snapshotEntries,
      balances: snapshotBalances,
    };

    // Build audit chain
    const firstAuditEvent = auditEvents[0];
    const lastAuditEvent = auditEvents[auditEvents.length - 1];
    const auditChain: EvidenceAuditChain = {
      organisationId,
      exportedAt: now,
      totalEvents: auditEvents.length,
      firstHash: firstAuditEvent?.previousHash ?? null,
      lastHash: lastAuditEvent?.currentHash ?? null,
      events: auditEvents.map((e) => ({
        id: e.id,
        entityType: e.entityType,
        entityId: e.entityId,
        action: e.action,
        actorUserId: e.actorUserId,
        previousHash: e.previousHash,
        currentHash: e.currentHash,
        createdAt: e.createdAt.toISOString(),
      })),
    };

    // Build run metadata
    const runMetadata: EvidenceRunMetadata = {
      generatorVersion: '1.0.0',
      generatedAt: now,
      generatedBy,
      environment: process.env.NODE_ENV ?? 'development',
      checksumAlgorithm: 'SHA-256',
    };

    // Generate JSON content for each file
    const files = new Map<string, string>();
    const periodJson = canonicalJson(evidencePeriod);
    const ledgerJson = canonicalJson(ledgerSnapshot);
    const auditJson = canonicalJson(auditChain);
    const runMetadataJson = canonicalJson(runMetadata);

    files.set('period.json', periodJson);
    files.set('ledger_snapshot.json', ledgerJson);
    files.set('audit_chain.json', auditJson);
    files.set('run_metadata.json', runMetadataJson);

    // Generate human-readable README
    const readme = [
      '========================================================',
      '  APGMS Evidence Pack',
      '========================================================',
      '',
      `Organisation ID:  ${organisationId}`,
      `Period:           ${period.periodType}`,
      `Date Range:       ${period.startDate.toISOString().split('T')[0]} to ${period.endDate.toISOString().split('T')[0]}`,
      `Generated:        ${now}`,
      `Generated By:     ${generatedBy || 'System'}`,
      `Generator:        APGMS Evidence Service v1.0.0`,
      '',
      '--------------------------------------------------------',
      '  Contents',
      '--------------------------------------------------------',
      '',
      '  manifest.json         - Pack manifest with file checksums',
      '  period.json           - Period metadata and status',
      '  ledger_snapshot.json  - Ledger entries and account balances',
      '  ledger_entries.csv    - Ledger entries in CSV format',
      '  audit_chain.json      - Audit trail with hash chain',
      '  run_metadata.json     - Generation metadata',
      '  README.txt            - This file',
      '',
      '--------------------------------------------------------',
      '  Verification',
      '--------------------------------------------------------',
      '',
      '  This evidence pack is cryptographically signed. To verify:',
      '',
      '  1. Compute SHA-256 of each file and compare with manifest.json',
      '  2. Verify the rootHash in ledger_snapshot.json matches the',
      '     hash of all entries and balances',
      '  3. Verify the audit chain hash sequence is unbroken',
      '  4. Use POST /v1/evidence/verify to run automated checks',
      '',
      `  Checksum Algorithm: SHA-256`,
      '',
      '--------------------------------------------------------',
      '  ATO Compliance Notice',
      '--------------------------------------------------------',
      '',
      '  This evidence pack is generated for Australian tax compliance',
      '  purposes. Records must be retained for 5 years per the',
      '  Tax Administration Act 1953.',
      '',
      '========================================================',
      '',
    ].join('\n');
    files.set('README.txt', readme);

    // Enrichment: BAS return data for the period (Phase 10)
    let basReturn: any = null;
    try {
      basReturn = await this.prisma.basReturn.findFirst({
        where: { periodId, organisationId },
      });
    } catch {
      // BAS model may not exist — skip enrichment
    }

    if (basReturn) {
      const basJson = canonicalJson({
        basReturnId: basReturn.id,
        periodId,
        status: basReturn.status,
        label1aGstOnSalesCents: basReturn.label1aGstOnSalesCents ?? 0,
        label1bGstOnPurchasesCents: basReturn.label1bGstOnPurchasesCents ?? 0,
        labelW1GrossPaymentsCents: basReturn.labelW1GrossPaymentsCents ?? 0,
        labelW2WithheldCents: basReturn.labelW2WithheldCents ?? 0,
        exportedAt: now,
      });
      files.set('bas_return.json', basJson);
    }

    // Enrichment: Compliance summary (alerts + obligations) (Phase 10)
    let alerts: any[] = [];
    let obligations: any[] = [];
    try {
      const [a, o] = await Promise.all([
        this.prisma.alert.findMany({
          where: { organisationId, periodId },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        this.prisma.obligation.findMany({
          where: { organisationId, periodId },
        }),
      ]);
      alerts = a ?? [];
      obligations = o ?? [];
    } catch {
      // Models may not exist — skip enrichment
    }

    if (alerts.length > 0 || obligations.length > 0) {
      const complianceJson = canonicalJson({
        periodId,
        alertCount: alerts.length,
        unacknowledgedAlerts: alerts.filter((a) => !a.acknowledged).length,
        alerts: alerts.map((a) => ({
          id: a.id,
          alertType: a.alertType,
          severity: a.severity,
          title: a.title,
          acknowledged: a.acknowledged,
          createdAt: a.createdAt.toISOString(),
        })),
        obligationCount: obligations.length,
        obligations: obligations.map((o) => ({
          id: o.id,
          obligationType: (o as any).obligationType,
          status: (o as any).status,
          amountCents: (o as any).amountCents ?? 0,
          dueDate: (o as any).dueDate?.toISOString() ?? null,
        })),
        exportedAt: now,
      });
      files.set('compliance_summary.json', complianceJson);
    }

    // Generate CSV of ledger entries for spreadsheet import
    const csvHeader =
      'Entry ID,Account ID,Account Code,Account Name,Entry Type,Amount (cents),Amount ($),Description,Posted At';
    const csvRows = snapshotEntries.map((e) => {
      const account = accountMap.get(e.accountId);
      const amountDollars = (e.amountCents / 100).toFixed(2);
      const desc = (e.description || '').replace(/"/g, '""');
      return [
        e.id,
        e.accountId,
        account?.code ?? '',
        `"${(account?.name ?? '').replace(/"/g, '""')}"`,
        e.entryType,
        e.amountCents,
        amountDollars,
        `"${desc}"`,
        e.postedAt,
      ].join(',');
    });
    const csv = [csvHeader, ...csvRows].join('\n');
    files.set('ledger_entries.csv', csv);

    // Build manifest with file checksums
    const fileEntries: EvidenceFileEntry[] = [
      {
        path: 'period.json',
        sha256: sha256(periodJson),
        sizeBytes: Buffer.byteLength(periodJson, 'utf-8'),
      },
      {
        path: 'ledger_snapshot.json',
        sha256: sha256(ledgerJson),
        sizeBytes: Buffer.byteLength(ledgerJson, 'utf-8'),
      },
      {
        path: 'audit_chain.json',
        sha256: sha256(auditJson),
        sizeBytes: Buffer.byteLength(auditJson, 'utf-8'),
      },
      {
        path: 'run_metadata.json',
        sha256: sha256(runMetadataJson),
        sizeBytes: Buffer.byteLength(runMetadataJson, 'utf-8'),
      },
    ];

    // Add enrichment files to manifest checksums
    const basReturnJson = files.get('bas_return.json');
    if (basReturnJson) {
      fileEntries.push({
        path: 'bas_return.json',
        sha256: sha256(basReturnJson),
        sizeBytes: Buffer.byteLength(basReturnJson, 'utf-8'),
      });
    }
    const complianceJson = files.get('compliance_summary.json');
    if (complianceJson) {
      fileEntries.push({
        path: 'compliance_summary.json',
        sha256: sha256(complianceJson),
        sizeBytes: Buffer.byteLength(complianceJson, 'utf-8'),
      });
    }

    // Build manifest — initially unsigned
    const manifestBase = {
      version: '1.0' as const,
      generatedAt: now,
      organisationId,
      periodId,
      files: fileEntries,
    };

    // Sign the evidence pack — signing key is mandatory for tamper-proof evidence
    const signingKey = process.env.EVIDENCE_SIGNING_KEY;
    if (!signingKey) {
      throw new Error(
        'EVIDENCE_SIGNING_KEY is not configured. Evidence packs must be cryptographically signed. ' +
          'Set the EVIDENCE_SIGNING_KEY environment variable to enable evidence generation.',
      );
    }
    const signature = signData(sha256(canonicalJson(manifestBase)), signingKey);

    const manifest: EvidenceManifest = {
      ...manifestBase,
      signature,
    };

    const manifestJson = canonicalJson(manifest);
    files.set('manifest.json', manifestJson);

    return { manifest, files };
  }
}
