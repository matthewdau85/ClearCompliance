#!/usr/bin/env tsx
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Period Snapshot Independent Verification CLI
 *
 * Independently recalculates period snapshot hashes from live database
 * data and compares against stored PeriodSnapshot.rootHash values.
 *
 * Usage:
 *   pnpm verify:snapshots --org <orgId>
 *   pnpm verify:snapshots --all
 *   pnpm verify:snapshots --period <periodId>
 *
 * Output:
 *   stdout   JSON verification report
 *   stderr   Human-readable summary
 *
 * Exit codes:
 *   0   All snapshots match
 *   1   Mismatch detected
 *   2   Runtime error
 */

import { PrismaClient } from '@prisma/client';
import { canonicalJson, sha256 } from '@clearcompliance/shared';

interface SnapshotCheck {
  periodId: string;
  snapshotId: string;
  storedHash: string;
  computedHash: string;
  match: boolean;
}

interface OrgResult {
  organisationId: string;
  totalSnapshots: number;
  verified: number;
  mismatches: SnapshotCheck[];
}

interface Report {
  timestamp: string;
  scope: string;
  results: OrgResult[];
  summary: {
    totalOrgs: number;
    totalSnapshots: number;
    verified: number;
    mismatches: number;
  };
}

async function verifyOrgSnapshots(
  prisma: PrismaClient,
  organisationId: string,
  periodFilter?: string,
): Promise<OrgResult> {
  // Find locked periods with snapshots
  const where: Record<string, unknown> = {
    organisationId,
    status: 'LOCKED',
  };
  if (periodFilter) {
    where.id = periodFilter;
  }

  const periods = await prisma.period.findMany({
    where,
    include: {
      snapshots: true,
    },
    orderBy: { startDate: 'asc' },
  });

  const result: OrgResult = {
    organisationId,
    totalSnapshots: 0,
    verified: 0,
    mismatches: [],
  };

  for (const period of periods) {
    for (const snapshot of period.snapshots) {
      result.totalSnapshots++;

      // Parse the stored manifest to get the userId who created it
      let storedManifest: Record<string, unknown> | null = null;
      try {
        storedManifest = JSON.parse(snapshot.canonicalManifest);
      } catch {
        // If we can't parse it, we can't verify — flag as mismatch
        result.mismatches.push({
          periodId: period.id,
          snapshotId: snapshot.id,
          storedHash: snapshot.rootHash,
          computedHash: '(unparseable manifest)',
          match: false,
        });
        continue;
      }

      // Rebuild manifest from current period data using same fields
      // as periodService.ts createSnapshot()
      const manifest = {
        periodId: period.id,
        organisationId: period.organisationId,
        periodType: period.periodType,
        startDate: period.startDate.toISOString(),
        endDate: period.endDate.toISOString(),
        status: period.status,
        version: period.version,
        lockedAt: period.lockedAt ? period.lockedAt.toISOString() : null,
        lockedByUserId: period.lockedByUserId,
        createdAt: period.createdAt.toISOString(),
        updatedAt: period.updatedAt.toISOString(),
        createdByUserId: (storedManifest as any)?.createdByUserId ?? null,
      };

      const computedHash = sha256(canonicalJson(manifest));

      const check: SnapshotCheck = {
        periodId: period.id,
        snapshotId: snapshot.id,
        storedHash: snapshot.rootHash,
        computedHash,
        match: computedHash === snapshot.rootHash,
      };

      if (check.match) {
        result.verified++;
      } else {
        result.mismatches.push(check);
      }
    }
  }

  return result;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.error(`
Period Snapshot Independent Verification CLI

Usage:
  pnpm verify:snapshots --org <orgId>         Verify snapshots for one org
  pnpm verify:snapshots --all                 Verify all organisations
  pnpm verify:snapshots --period <periodId>   Verify a single period

Output:
  stdout   JSON verification report
  stderr   Human-readable progress and summary

Exit codes:
  0   All snapshots match
  1   Mismatch detected
  2   Runtime error
`);
    process.exit(2);
  }

  const allMode = args.includes('--all');
  const orgIndex = args.indexOf('--org');
  const orgId = orgIndex !== -1 ? args[orgIndex + 1] : undefined;
  const periodIndex = args.indexOf('--period');
  const periodId = periodIndex !== -1 ? args[periodIndex + 1] : undefined;

  if (!allMode && !orgId && !periodId) {
    console.error('Error: Specify --org <orgId>, --period <periodId>, or --all');
    process.exit(2);
  }

  const prisma = new PrismaClient();

  try {
    let orgIds: string[];

    if (periodId) {
      // Find the org for this period
      const period = await prisma.period.findUnique({
        where: { id: periodId },
        select: { organisationId: true },
      });
      if (!period) {
        console.error(`Error: Period ${periodId} not found`);
        process.exit(2);
      }
      orgIds = [period.organisationId];
    } else if (allMode) {
      const orgs = await prisma.organisation.findMany({ select: { id: true } });
      orgIds = orgs.map((o) => o.id);
      console.error(`Found ${orgIds.length} organisations to verify`);
    } else {
      orgIds = [orgId!];
    }

    const results: OrgResult[] = [];
    let totalSnapshots = 0;
    let verified = 0;
    let mismatches = 0;

    for (const id of orgIds) {
      console.error(`  Verifying org ${id}...`);
      const result = await verifyOrgSnapshots(prisma, id, periodId);
      results.push(result);
      totalSnapshots += result.totalSnapshots;
      verified += result.verified;
      mismatches += result.mismatches.length;

      const status = result.mismatches.length === 0 ? 'VALID' : 'MISMATCH';
      console.error(
        `    ${status} (${result.verified}/${result.totalSnapshots} snapshots verified)`,
      );
    }

    const report: Report = {
      timestamp: new Date().toISOString(),
      scope: periodId ? `period:${periodId}` : allMode ? 'all' : orgId!,
      results,
      summary: {
        totalOrgs: results.length,
        totalSnapshots,
        verified,
        mismatches,
      },
    };

    // JSON report to stdout
    console.log(JSON.stringify(report, null, 2));

    // Summary to stderr
    console.error(`\n--- Summary ---`);
    console.error(`Organisations: ${results.length}`);
    console.error(`Snapshots: ${verified}/${totalSnapshots} verified`);

    if (mismatches > 0) {
      console.error(`\nSNAPSHOT MISMATCHES DETECTED: ${mismatches}`);
      process.exit(1);
    } else {
      console.error(`\nAll snapshots verified successfully`);
      process.exit(0);
    }
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(2);
  } finally {
    await prisma.$disconnect();
  }
}

main();
