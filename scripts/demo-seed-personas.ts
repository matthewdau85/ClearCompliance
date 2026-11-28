#!/usr/bin/env tsx
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Multi-Persona Demo Seed (Trial)
 *
 * Seeds FOUR realistic demo businesses and populates each with a quarter
 * (Q1 2026) of GST + PAYGW activity so the Buffer Tracker and ATO Compliance
 * Calendar have something meaningful to show during the trial:
 *
 *   - sole-trader    Jordan Smith Consulting   (GST, no employees)
 *   - cafe           Corner Cafe Pty Ltd        (GST + PAYGW, 5 staff)
 *   - tradie         BuildRight Plumbing        (GST + PAYGW, 2 staff)
 *   - online-seller  PixelGoods Online          (GST, no employees)
 *
 * All data is synthetic and demo_-prefixed. Idempotent: safe to re-run.
 * Clean up with `pnpm demo:cleanup` (removes all demo_ orgs).
 * Each persona directory holds only a `persona.json` delta plus its own
 * `scenarios/` — identity fixtures (org, users, accounts, periods) are
 * derived from the v1 base in `fixtures/demo/v1/` by
 * `loadPersonaFixtures()` (see
 * `apps/api-gateway/src/services/personaFixtures.ts`). Scenario event data
 * is genuinely different per persona, so scenarios stay as per-persona
 * files.
 *
 * Usage: pnpm tsx scripts/demo-seed-personas.ts
 */

import { PrismaClient } from '@prisma/client';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { readdir } from 'fs/promises';
import { DemoSeedService } from '../apps/api-gateway/src/services/demoSeedService.js';
import { loadPersonaFixtures } from '../apps/api-gateway/src/services/personaFixtures.js';
import { MockConnectorService } from '../apps/api-gateway/src/services/mockConnectorService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface Persona {
  key: string;
  label: string;
  orgId: string;
}

const PERSONAS: Persona[] = [
  {
    key: 'sole-trader',
    label: 'Jordan Smith Consulting (sole trader)',
    orgId: 'demo_org_soletrader',
  },
  { key: 'cafe', label: 'Corner Cafe Pty Ltd', orgId: 'demo_org_cafe' },
  { key: 'tradie', label: 'BuildRight Plumbing', orgId: 'demo_org_tradie' },
  { key: 'online-seller', label: 'PixelGoods Online', orgId: 'demo_org_onlineseller' },
];

async function main() {
  console.log('═'.repeat(60));
  console.log('ClearCompliance Multi-Persona Demo Seed');
  console.log('═'.repeat(60));
  console.log('');

  const prisma = new PrismaClient();
  const seedService = new DemoSeedService(prisma);
  const connectorService = new MockConnectorService(prisma);
  const personasRoot = join(__dirname, '..', 'fixtures', 'demo', 'personas');
  const baseDir = join(__dirname, '..', 'fixtures', 'demo', 'v1');

  try {
    for (const persona of PERSONAS) {
      const dir = join(personasRoot, persona.key);
      const adminUserId = `${persona.orgId}_user_admin`;

      console.log('─'.repeat(60));
      console.log(`PERSONA: ${persona.label}`);
      console.log('─'.repeat(60));

      // 1. Seed identities (org, users, accounts, periods) — derived from
      // the v1 base fixtures + this persona's persona.json delta.
      const fixtures = await loadPersonaFixtures(baseDir, dir);
      const result = await seedService.seedFixtures(fixtures);
      console.log(
        `  Seeded: ${result.users.length} users, ${result.accounts.length} accounts, ${result.periods.length} periods`,
      );

      // 1b. Pre-onboard the persona so the startup wizard is skipped — these
      // demo orgs are fully seeded, so the wizard adds nothing. Sets the exact
      // gates the app checks (organisation.wizardCompletedAt / termsAcceptedAt).
      await prisma.organisation.update({
        where: { id: persona.orgId },
        data: { wizardCompletedAt: new Date(), termsAcceptedAt: new Date() },
      });

      // 2. Apply every scenario file (sales / payroll) for this persona
      const scenariosDir = join(dir, 'scenarios');
      const files = (await readdir(scenariosDir)).filter((f) => f.endsWith('.json'));
      let events = 0;
      let entries = 0;
      for (const file of files) {
        const r = await connectorService.processScenario(
          persona.orgId,
          join(scenariosDir, file),
          adminUserId,
        );
        events += r.eventsProcessed;
        entries += r.entriesCreated;
        if (r.errors.length > 0) {
          for (const e of r.errors) console.log(`    ! ${file}: ${e}`);
        }
      }
      console.log(`  Activity: ${events} events processed, ${entries} ledger entries created`);

      // 3. Ledger summary for this persona
      const summary = await prisma.ledgerEntry.groupBy({
        by: ['entryType'],
        where: { organisationId: persona.orgId },
        _sum: { amountCents: true },
        _count: true,
      });
      for (const s of summary) {
        const amount = (s._sum.amountCents ?? 0) / 100;
        console.log(`    ${s.entryType}: ${s._count} entries, $${amount.toFixed(2)}`);
      }
      console.log('');
    }

    console.log('═'.repeat(60));
    console.log('ALL PERSONAS SEEDED');
    console.log('═'.repeat(60));
    console.log('');
    console.log('Login (all demo users, password: Demo123!):');
    for (const p of PERSONAS) {
      console.log(`  ${p.label}`);
      console.log(`    owner@${p.key}.demo.clearcompliance.local`);
    }
    console.log('');
    console.log('Clean up with: pnpm demo:cleanup');
  } catch (error) {
    console.error('Persona seed failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
