#!/usr/bin/env tsx
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Audit Log Hash Chain Verification CLI
 *
 * Independently verifies the integrity of the SHA-256 hash chain
 * in the audit_logs table by recomputing every hash from raw fields.
 *
 * Usage:
 *   pnpm verify:chain --org <orgId>
 *   pnpm verify:chain --all
 *
 * Output:
 *   stdout   JSON verification report
 *   stderr   Human-readable summary
 *
 * Exit codes:
 *   0   All chains valid
 *   1   Chain integrity violation detected
 *   2   Runtime error
 */

import { PrismaClient } from '@prisma/client';
import { canonicalJson, sha256 } from '@clearcompliance/shared';

interface ChainResult {
  organisationId: string;
  valid: boolean;
  totalEvents: number;
  verifiedEvents: number;
  brokenAt?: {
    eventId: string;
    position: number;
    issue: string;
    expected: string;
    actual: string;
  };
}

interface Report {
  timestamp: string;
  scope: string;
  results: ChainResult[];
  summary: {
    totalOrgs: number;
    validOrgs: number;
    invalidOrgs: number;
    totalEvents: number;
    verifiedEvents: number;
  };
}

async function verifyChain(prisma: PrismaClient, organisationId: string): Promise<ChainResult> {
  const events = await prisma.auditLog.findMany({
    where: { organisationId },
    orderBy: { createdAt: 'asc' },
  });

  if (events.length === 0) {
    return { organisationId, valid: true, totalEvents: 0, verifiedEvents: 0 };
  }

  let verifiedEvents = 0;
  let expectedPreviousHash: string | null = null;

  for (let i = 0; i < events.length; i++) {
    const event = events[i]!;

    // Check previousHash chain link
    if (event.previousHash !== expectedPreviousHash) {
      return {
        organisationId,
        valid: false,
        totalEvents: events.length,
        verifiedEvents,
        brokenAt: {
          eventId: event.id,
          position: i,
          issue: 'previousHash mismatch',
          expected: expectedPreviousHash ?? '(null)',
          actual: event.previousHash ?? '(null)',
        },
      };
    }

    // Recompute hash from raw fields
    const eventFields = {
      organisationId: event.organisationId,
      entityType: event.entityType,
      entityId: event.entityId,
      action: event.action,
      actorUserId: event.actorUserId,
      requestId: event.requestId,
      changes: event.changes ? JSON.parse(event.changes) : null,
      metadata: event.metadata ? JSON.parse(event.metadata) : null,
      previousHash: event.previousHash,
    };

    const computedHash = sha256(canonicalJson(eventFields));

    if (computedHash !== event.currentHash) {
      return {
        organisationId,
        valid: false,
        totalEvents: events.length,
        verifiedEvents,
        brokenAt: {
          eventId: event.id,
          position: i,
          issue: 'currentHash mismatch (data tampered)',
          expected: computedHash,
          actual: event.currentHash,
        },
      };
    }

    verifiedEvents++;
    expectedPreviousHash = event.currentHash;
  }

  return {
    organisationId,
    valid: true,
    totalEvents: events.length,
    verifiedEvents,
  };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.error(`
Audit Log Hash Chain Verification CLI

Usage:
  pnpm verify:chain --org <orgId>    Verify a single organisation
  pnpm verify:chain --all            Verify all organisations

Output:
  stdout   JSON verification report
  stderr   Human-readable progress and summary

Exit codes:
  0   All chains valid
  1   Integrity violation detected
  2   Runtime error
`);
    process.exit(2);
  }

  const allMode = args.includes('--all');
  const orgIndex = args.indexOf('--org');
  const orgId = orgIndex !== -1 ? args[orgIndex + 1] : undefined;

  if (!allMode && !orgId) {
    console.error('Error: Specify --org <orgId> or --all');
    process.exit(2);
  }

  const prisma = new PrismaClient();

  try {
    let orgIds: string[];

    if (allMode) {
      const orgs = await prisma.organisation.findMany({ select: { id: true } });
      orgIds = orgs.map((o) => o.id);
      console.error(`Found ${orgIds.length} organisations to verify`);
    } else {
      orgIds = [orgId!];
    }

    const results: ChainResult[] = [];
    let totalEvents = 0;
    let verifiedEvents = 0;

    for (const id of orgIds) {
      console.error(`  Verifying org ${id}...`);
      const result = await verifyChain(prisma, id);
      results.push(result);
      totalEvents += result.totalEvents;
      verifiedEvents += result.verifiedEvents;

      const status = result.valid ? 'VALID' : 'BROKEN';
      console.error(`    ${status} (${result.verifiedEvents}/${result.totalEvents} events)`);
    }

    const validOrgs = results.filter((r) => r.valid).length;
    const invalidOrgs = results.filter((r) => !r.valid).length;

    const report: Report = {
      timestamp: new Date().toISOString(),
      scope: allMode ? 'all' : orgId!,
      results,
      summary: {
        totalOrgs: results.length,
        validOrgs,
        invalidOrgs,
        totalEvents,
        verifiedEvents,
      },
    };

    // JSON report to stdout
    console.log(JSON.stringify(report, null, 2));

    // Summary to stderr
    console.error(`\n--- Summary ---`);
    console.error(`Organisations: ${validOrgs}/${results.length} valid`);
    console.error(`Events: ${verifiedEvents}/${totalEvents} verified`);

    if (invalidOrgs > 0) {
      console.error(`\nINTEGRITY VIOLATIONS DETECTED in ${invalidOrgs} organisation(s)`);
      process.exit(1);
    } else {
      console.error(`\nAll hash chains verified successfully`);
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
