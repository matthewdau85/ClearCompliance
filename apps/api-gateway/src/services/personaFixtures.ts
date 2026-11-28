// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Persona Fixtures — one base fixture + per-persona deltas.
 *
 * The four demo personas (cafe, online-seller, sole-trader, tradie) used to
 * each carry full copies of the v1 identity fixtures
 * (`accounts.json`, `config.json`, `organisation.json`, `periods.json`,
 * `users.json`). The copies were near-identical: same account codes, same
 * period dates, same password hash — differing only in organisation
 * identity (id / name / ABN), the email subdomain, and two flags
 * (which users are kept, `paygwRegistered`).
 *
 * The canonical identity fixtures now live in exactly one place,
 * `fixtures/demo/v1/`. Each persona directory holds only a small
 * `persona.json` delta plus its own `scenarios/` (scenario event data is
 * genuinely different per persona — different amounts, dates and event
 * counts — so scenarios stay as per-persona files).
 *
 * Derivation rules (implemented in `buildPersonaFixtures`, pure and tested):
 * - Every `demo_*` id is re-prefixed: `demo_acc_operating` becomes
 *   `<orgId>_acc_operating` (the `demo_` prefix is replaced by `<orgId>_`);
 *   `lockedByUserId` is re-prefixed the same way.
 * - Users: only the roles listed in the delta are kept (default OWNER +
 *   ADMIN); email becomes `<local>@<subdomain>.demo.clearcompliance.local`
 *   (subdomain defaults to the persona key); name becomes
 *   `<OrgName> Owner` / `<OrgName> Admin` (or the name given in the delta);
 *   `passwordHash` is copied unchanged from the base user.
 * - Accounts and periods are copied verbatim apart from the id re-prefix.
 * - Config is the base config with `demo.organisationId`,
 *   `demo.defaultUserId` (the derived admin id) and `taxProfile.abn`
 *   replaced, plus any `taxProfile` overrides from the delta.
 *
 * `DemoSeedService.seed()` is unchanged for directory-based seeding; the
 * persona script calls `seedFixtures()` with the derived fixture set.
 */

import { readFile } from 'fs/promises';
import { join } from 'path';
import type {
  AccountFixture,
  OrganisationFixture,
  PeriodFixture,
  SeedFixtureSet,
  UserFixture,
} from './demoSeedService.js';

export interface PersonaTaxProfileOverride {
  gstRegistered?: boolean;
  paygwRegistered?: boolean;
  basLodgmentFrequency?: string;
}

export interface PersonaDeltaUser {
  role: UserFixture['role'];
  name: string;
}

export interface PersonaDelta {
  key: string;
  organisation: {
    id: string;
    name: string;
    abn: string;
  };
  /**
   * Email subdomain inserted after `@` (defaults to `key`).
   * e.g. key `cafe` -> `owner@cafe.demo.clearcompliance.local`.
   */
  emailSubdomain?: string;
  /**
   * Base users to keep, in order (defaults to OWNER + ADMIN named
   * `<OrgName> Owner` / `<OrgName> Admin`).
   */
  users?: PersonaDeltaUser[];
  taxProfile?: PersonaTaxProfileOverride;
}

export interface DemoConfig {
  version: string;
  demo: {
    organisationId: string;
    defaultUserId: string;
    fiscalYearStart: string;
    timezone: string;
    currency: string;
  };
  taxProfile: {
    abn: string;
    gstRegistered: boolean;
    paygwRegistered: boolean;
    basLodgmentFrequency: string;
  };
}

export interface BaseFixtureSet extends SeedFixtureSet {
  config: DemoConfig;
}

export interface PersonaFixtureSet extends SeedFixtureSet {
  config: DemoConfig;
}

const DEMO_ID_PREFIX = 'demo_';
const DEMO_EMAIL_DOMAIN = '@demo.clearcompliance.local';

/**
 * Re-prefix a base `demo_*` id for a persona organisation.
 * `demo_acc_operating` + org `demo_org_cafe` -> `demo_org_cafe_acc_operating`.
 */
export function reprefixDemoId(id: string, organisationId: string): string {
  if (!id.startsWith(DEMO_ID_PREFIX)) {
    throw new Error(
      `Cannot derive persona id from "${id}": base fixture ids must start with "${DEMO_ID_PREFIX}"`,
    );
  }
  return `${organisationId}_${id.slice(DEMO_ID_PREFIX.length)}`;
}

function defaultUsers(orgName: string): PersonaDeltaUser[] {
  return [
    { role: 'OWNER', name: `${orgName} Owner` },
    { role: 'ADMIN', name: `${orgName} Admin` },
  ];
}

/**
 * Derive a persona's full fixture set from the v1 base fixtures + delta.
 * Pure function — no filesystem access, fully unit-testable.
 */
export function buildPersonaFixtures(base: BaseFixtureSet, delta: PersonaDelta): PersonaFixtureSet {
  const orgId = delta.organisation.id;
  const subdomain = delta.emailSubdomain ?? delta.key;
  const wantedUsers = delta.users ?? defaultUsers(delta.organisation.name);

  const users: UserFixture[] = wantedUsers.map((wanted) => {
    const baseUser = base.users.find((u) => u.role === wanted.role);
    if (!baseUser) {
      throw new Error(
        `Persona "${delta.key}": base fixtures have no user with role "${wanted.role}"`,
      );
    }
    if (!baseUser.email.endsWith(DEMO_EMAIL_DOMAIN)) {
      throw new Error(
        `Persona "${delta.key}": cannot derive email for "${baseUser.email}": ` +
          `base user emails must end with "${DEMO_EMAIL_DOMAIN}"`,
      );
    }
    const localPart = baseUser.email.slice(0, -DEMO_EMAIL_DOMAIN.length);
    return {
      ...baseUser,
      id: reprefixDemoId(baseUser.id, orgId),
      email: `${localPart}@${subdomain}.demo.clearcompliance.local`,
      name: wanted.name,
    };
  });

  const admin = users.find((u) => u.role === 'ADMIN');
  if (!admin) {
    throw new Error(`Persona "${delta.key}": an ADMIN user is required (defaultUserId)`);
  }

  const accounts: AccountFixture[] = base.accounts.map((a) => ({
    ...a,
    id: reprefixDemoId(a.id, orgId),
  }));

  const periods: PeriodFixture[] = base.periods.map((p) => ({
    ...p,
    id: reprefixDemoId(p.id, orgId),
    lockedByUserId: p.lockedByUserId ? reprefixDemoId(p.lockedByUserId, orgId) : null,
  }));

  const organisation: OrganisationFixture = {
    ...base.organisation,
    id: orgId,
    name: delta.organisation.name,
    abn: delta.organisation.abn,
  };

  const config: DemoConfig = {
    ...base.config,
    demo: {
      ...base.config.demo,
      organisationId: orgId,
      defaultUserId: admin.id,
    },
    taxProfile: {
      ...base.config.taxProfile,
      abn: delta.organisation.abn,
      ...(delta.taxProfile ?? {}),
    },
  };

  return { organisation, users, accounts, periods, config };
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf-8')) as T;
}

/**
 * Load the v1 base fixtures and a persona delta from disk, and derive the
 * persona's full fixture set. `baseDir` is `fixtures/demo/v1`,
 * `personaDir` is `fixtures/demo/personas/<key>`.
 */
export async function loadPersonaFixtures(
  baseDir: string,
  personaDir: string,
): Promise<PersonaFixtureSet> {
  const [organisation, users, accounts, periods, config, delta] = await Promise.all([
    readJson<OrganisationFixture>(join(baseDir, 'organisation.json')),
    readJson<{ users: UserFixture[] }>(join(baseDir, 'users.json')),
    readJson<{ accounts: AccountFixture[] }>(join(baseDir, 'accounts.json')),
    readJson<{ periods: PeriodFixture[] }>(join(baseDir, 'periods.json')),
    readJson<DemoConfig>(join(baseDir, 'config.json')),
    readJson<PersonaDelta>(join(personaDir, 'persona.json')),
  ]);

  return buildPersonaFixtures(
    {
      organisation,
      users: users.users,
      accounts: accounts.accounts,
      periods: periods.periods,
      config,
    },
    delta,
  );
}
