#!/usr/bin/env tsx
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Demo Scenario Runner (Phase O)
 *
 * Runs deterministic demo scenarios to populate ledger data.
 * Events are idempotent - safe to run multiple times.
 *
 * Usage:
 *   pnpm demo:scenario              # Run all scenarios
 *   pnpm demo:scenario payroll      # Run payroll scenario only
 *   pnpm demo:scenario sales        # Run sales scenario only
 */

import { PrismaClient } from '@prisma/client';
import { MockConnectorService } from '../apps/api-gateway/src/services/mockConnectorService.js';
import { join } from 'path';
import { readdir } from 'fs/promises';

const FIXTURES_PATH = 'fixtures/demo/v1';
const DEMO_ORG_ID = 'demo_org_clearcompliance_v1';
const DEMO_USER_ID = 'demo_user_admin';

async function main() {
  console.log('═'.repeat(60));
  console.log('ClearCompliance Demo Scenario Runner');
  console.log('═'.repeat(60));
  console.log('');

  const prisma = new PrismaClient();
  const connectorService = new MockConnectorService(prisma);

  try {
    // Get command line filter
    const filter = process.argv[2]?.toLowerCase();

    // List available scenarios
    const scenariosDir = join(FIXTURES_PATH, 'scenarios');
    const files = await readdir(scenariosDir);
    const scenarioFiles = files
      .filter((f) => f.endsWith('.json'))
      .filter((f) => !filter || f.toLowerCase().includes(filter));

    if (scenarioFiles.length === 0) {
      console.log('No scenarios found matching filter:', filter || '(none)');
      console.log('');
      console.log('Available scenarios:');
      for (const file of files.filter((f) => f.endsWith('.json'))) {
        console.log(`  - ${file.replace('.json', '')}`);
      }
      process.exit(1);
    }

    console.log('─'.repeat(60));
    console.log('PROCESSING SCENARIOS');
    console.log('─'.repeat(60));
    console.log('');

    let totalEvents = 0;
    let totalEntries = 0;
    let totalErrors = 0;

    for (const file of scenarioFiles) {
      const scenarioPath = join(scenariosDir, file);
      console.log(`Processing: ${file}`);

      const result = await connectorService.processScenario(
        DEMO_ORG_ID,
        scenarioPath,
        DEMO_USER_ID,
      );

      console.log(`  Events processed: ${result.eventsProcessed}`);
      console.log(`  Entries created:  ${result.entriesCreated}`);
      if (result.errors.length > 0) {
        console.log(`  Errors: ${result.errors.length}`);
        for (const error of result.errors) {
          console.log(`    - ${error}`);
        }
      }
      console.log('');

      totalEvents += result.eventsProcessed;
      totalEntries += result.entriesCreated;
      totalErrors += result.errors.length;
    }

    console.log('─'.repeat(60));
    console.log('SUMMARY');
    console.log('─'.repeat(60));
    console.log('');
    console.log(`Scenarios processed: ${scenarioFiles.length}`);
    console.log(`Total events:        ${totalEvents}`);
    console.log(`Total entries:       ${totalEntries}`);
    console.log(`Total errors:        ${totalErrors}`);
    console.log('');

    // Show ledger summary
    const entries = await prisma.ledgerEntry.groupBy({
      by: ['entryType'],
      where: { organisationId: DEMO_ORG_ID },
      _sum: { amountCents: true },
      _count: true,
    });

    if (entries.length > 0) {
      console.log('─'.repeat(60));
      console.log('LEDGER SUMMARY');
      console.log('─'.repeat(60));
      console.log('');
      for (const entry of entries) {
        const amount = (entry._sum.amountCents ?? 0) / 100;
        console.log(`  ${entry.entryType}: ${entry._count} entries, $${amount.toFixed(2)}`);
      }
      console.log('');
    }

    console.log('═'.repeat(60));
    console.log('SCENARIO RUN COMPLETE');
    console.log('═'.repeat(60));
  } catch (error) {
    console.error('Scenario run failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
