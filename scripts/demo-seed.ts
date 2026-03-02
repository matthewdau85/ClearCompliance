#!/usr/bin/env tsx
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Demo Seed Script (Phase I)
 *
 * Seeds the database with demo organisation, users, accounts, and periods.
 * This script is idempotent - running it multiple times is safe.
 *
 * Usage: pnpm demo:seed
 */

import { PrismaClient } from '@prisma/client';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { DemoSeedService } from '../apps/api-gateway/src/services/demoSeedService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main() {
  console.log('═'.repeat(60));
  console.log('ClearCompliance Demo Seed');
  console.log('═'.repeat(60));
  console.log('');

  const prisma = new PrismaClient();

  try {
    const fixturesPath = join(__dirname, '..', 'fixtures', 'demo', 'v1');
    console.log(`Loading fixtures from: ${fixturesPath}`);
    console.log('');

    const seedService = new DemoSeedService(prisma);
    const result = await seedService.seed(fixturesPath);

    console.log('─'.repeat(60));
    console.log('SEEDED ENTITIES');
    console.log('─'.repeat(60));
    console.log('');

    console.log('Organisation:');
    console.log(`  ID:   ${result.organisation.id}`);
    console.log(`  Name: ${result.organisation.name}`);
    console.log('');

    console.log('Users:');
    for (const user of result.users) {
      console.log(`  - ${user.email} (${user.role})`);
      console.log(`    ID: ${user.id}`);
    }
    console.log('');

    console.log('Accounts:');
    for (const account of result.accounts) {
      console.log(`  - ${account.code}: ${account.name}`);
    }
    console.log('');

    console.log('Periods:');
    for (const period of result.periods) {
      console.log(`  - ${period.id}: ${period.periodType} (${period.status})`);
    }
    console.log('');

    console.log('─'.repeat(60));
    console.log('DEMO CREDENTIALS');
    console.log('─'.repeat(60));
    console.log('');
    console.log('For API testing, use these headers:');
    console.log('');
    console.log('  X-Organisation-Id: demo_org_clearcompliance_v1');
    console.log('  X-User-Id: demo_user_admin');
    console.log('');
    console.log('Example curl:');
    console.log('  curl http://localhost:3000/periods \\');
    console.log('    -H "X-Organisation-Id: demo_org_clearcompliance_v1" \\');
    console.log('    -H "X-User-Id: demo_user_admin"');
    console.log('');

    console.log('═'.repeat(60));
    console.log('SEED COMPLETE');
    console.log('═'.repeat(60));
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
