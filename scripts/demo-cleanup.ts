#!/usr/bin/env tsx
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Demo Cleanup Script (Phase I)
 *
 * Removes data only from the dedicated demo organisation.
 * Immutable audit history is retained.
 *
 * Usage: pnpm demo:cleanup
 */

import { PrismaClient } from '@prisma/client';
import {
  DemoSeedService,
  DEMO_ORGANISATION_ID,
} from '../apps/api-gateway/src/services/demoSeedService.js';

async function main() {
  console.log('═'.repeat(60));
  console.log('ClearCompliance Demo Cleanup');
  console.log('═'.repeat(60));
  console.log('');

  const prisma = new PrismaClient();

  try {
    console.log('Removing dedicated demo-tenant data only...');
    console.log('');

    const seedService = new DemoSeedService(prisma);
    await seedService.cleanup(DEMO_ORGANISATION_ID);

    console.log('Demo data removed successfully.');
    console.log('');

    console.log('═'.repeat(60));
    console.log('CLEANUP COMPLETE');
    console.log('═'.repeat(60));
  } catch (error) {
    console.error('Cleanup failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
