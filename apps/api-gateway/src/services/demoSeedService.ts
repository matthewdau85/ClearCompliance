// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { PrismaClient } from '@prisma/client';
import { readFile } from 'fs/promises';
import { join } from 'path';

export interface OrganisationFixture {
  id: string;
  name: string;
  abn?: string;
  createdAt?: string;
}

export interface UserFixture {
  id: string;
  email: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'REGULATOR_READONLY' | 'SYSTEM';
  name: string;
  passwordHash?: string;
}

export interface AccountFixture {
  id: string;
  code: string;
  name: string;
  accountType: 'OPERATING' | 'TAX_OBLIGATION' | 'REVENUE' | 'EXPENSE' | 'ASSET' | 'LIABILITY';
  isDesignatedTaxAccount: boolean;
}

export interface PeriodFixture {
  id: string;
  periodType: 'QUARTERLY' | 'MONTHLY';
  startDate: string;
  endDate: string;
  status: 'OPEN' | 'LOCKED';
  version: number;
  lockedAt: string | null;
  lockedByUserId: string | null;
}

/**
 * A full identity fixture set: the four files `seed()` reads from a
 * directory. `seedFixtures()` accepts the same set as objects, so callers
 * that derive fixtures (e.g. persona deltas over the v1 base, see
 * `personaFixtures.ts`) do not need a directory of copied files.
 */
export interface SeedFixtureSet {
  organisation: OrganisationFixture;
  users: UserFixture[];
  accounts: AccountFixture[];
  periods: PeriodFixture[];
}

export interface SeedResult {
  organisation: { id: string; name: string };
  users: { id: string; email: string; role: string }[];
  accounts: { id: string; code: string; name: string }[];
  periods: { id: string; periodType: string; status: string }[];
}

const DEMO_ORG_PREFIX = 'demo_';

export class DemoSeedService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Seed the demo environment with core identities
   *
   * This is idempotent - can be run multiple times safely.
   * Only touches entities with demo_ prefix.
   */
  async seed(fixturesPath: string): Promise<SeedResult> {
    // Load fixtures
    const orgFixture = await this.loadFixture<OrganisationFixture>(
      join(fixturesPath, 'organisation.json'),
    );
    const usersFixture = await this.loadFixture<{ users: UserFixture[] }>(
      join(fixturesPath, 'users.json'),
    );
    const accountsFixture = await this.loadFixture<{ accounts: AccountFixture[] }>(
      join(fixturesPath, 'accounts.json'),
    );
    const periodsFixture = await this.loadFixture<{ periods: PeriodFixture[] }>(
      join(fixturesPath, 'periods.json'),
    );

    return this.seedFixtures({
      organisation: orgFixture,
      users: usersFixture.users,
      accounts: accountsFixture.accounts,
      periods: periodsFixture.periods,
    });
  }

  /**
   * Seed the demo environment from an in-memory fixture set.
   *
   * Same behaviour and validation as `seed()`; the only difference is the
   * fixtures arrive as objects instead of files in a directory. Used by
   * the multi-persona seed, whose fixtures are derived from the v1 base
   * plus a per-persona delta (see `personaFixtures.ts`).
   */
  async seedFixtures(fixtures: SeedFixtureSet): Promise<SeedResult> {
    const orgFixture = fixtures.organisation;
    const usersFixture = { users: fixtures.users };
    const accountsFixture = { accounts: fixtures.accounts };
    const periodsFixture = { periods: fixtures.periods };

    // Validate all IDs have demo_ prefix
    this.validateDemoPrefix(orgFixture.id, 'organisation');
    usersFixture.users.forEach((u) => this.validateDemoPrefix(u.id, 'user'));
    accountsFixture.accounts.forEach((a) => this.validateDemoPrefix(a.id, 'account'));
    periodsFixture.periods.forEach((p) => this.validateDemoPrefix(p.id, 'period'));

    // Seed in transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Upsert organisation
      const org = await tx.organisation.upsert({
        where: { id: orgFixture.id },
        create: {
          id: orgFixture.id,
          name: orgFixture.name,
        },
        update: {
          name: orgFixture.name,
        },
      });

      // 2. Upsert users
      const users = await Promise.all(
        usersFixture.users.map((u) =>
          tx.user.upsert({
            where: { id: u.id },
            create: {
              id: u.id,
              email: u.email,
              passwordHash: u.passwordHash ?? null,
              role: u.role,
              organisationId: org.id,
            },
            update: {
              email: u.email,
              passwordHash: u.passwordHash ?? null,
              role: u.role,
            },
          }),
        ),
      );

      // 3. Upsert accounts
      const accounts = await Promise.all(
        accountsFixture.accounts.map((a) =>
          tx.account.upsert({
            where: { id: a.id },
            create: {
              id: a.id,
              organisationId: org.id,
              code: a.code,
              name: a.name,
              accountType: a.accountType,
              isDesignatedTaxAccount: a.isDesignatedTaxAccount,
            },
            update: {
              code: a.code,
              name: a.name,
              accountType: a.accountType,
              isDesignatedTaxAccount: a.isDesignatedTaxAccount,
            },
          }),
        ),
      );

      // 4. Upsert periods
      const periods = await Promise.all(
        periodsFixture.periods.map((p) =>
          tx.period.upsert({
            where: { id: p.id },
            create: {
              id: p.id,
              organisationId: org.id,
              periodType: p.periodType,
              startDate: new Date(p.startDate),
              endDate: new Date(p.endDate),
              status: p.status,
              version: p.version,
              lockedAt: p.lockedAt ? new Date(p.lockedAt) : null,
              lockedByUserId: p.lockedByUserId,
            },
            update: {
              periodType: p.periodType,
              startDate: new Date(p.startDate),
              endDate: new Date(p.endDate),
              status: p.status,
              version: p.version,
              lockedAt: p.lockedAt ? new Date(p.lockedAt) : null,
              lockedByUserId: p.lockedByUserId,
            },
          }),
        ),
      );

      return { org, users, accounts, periods };
    });

    return {
      organisation: { id: result.org.id, name: result.org.name },
      users: result.users.map((u) => ({ id: u.id, email: u.email, role: u.role })),
      accounts: result.accounts.map((a) => ({ id: a.id, code: a.code, name: a.name })),
      periods: result.periods.map((p) => ({
        id: p.id,
        periodType: p.periodType,
        status: p.status,
      })),
    };
  }

  /**
   * Clean up demo data (for testing)
   */
  async cleanup(): Promise<void> {
    // Delete in reverse dependency order
    await this.prisma.ledgerEntry.deleteMany({
      where: { organisationId: { startsWith: DEMO_ORG_PREFIX } },
    });
    await this.prisma.periodSnapshot.deleteMany({
      where: { period: { organisationId: { startsWith: DEMO_ORG_PREFIX } } },
    });
    await this.prisma.period.deleteMany({
      where: { organisationId: { startsWith: DEMO_ORG_PREFIX } },
    });
    await this.prisma.account.deleteMany({
      where: { organisationId: { startsWith: DEMO_ORG_PREFIX } },
    });
    await this.prisma.auditLog.deleteMany({
      where: { organisationId: { startsWith: DEMO_ORG_PREFIX } },
    });
    await this.prisma.regulatorToken.deleteMany({
      where: { organisationId: { startsWith: DEMO_ORG_PREFIX } },
    });
    await this.prisma.connectorCredential.deleteMany({
      where: { organisationId: { startsWith: DEMO_ORG_PREFIX } },
    });
    await this.prisma.idempotencyRecord.deleteMany({
      where: { organisationId: { startsWith: DEMO_ORG_PREFIX } },
    });
    await this.prisma.user.deleteMany({
      where: { organisationId: { startsWith: DEMO_ORG_PREFIX } },
    });
    await this.prisma.organisation.deleteMany({
      where: { id: { startsWith: DEMO_ORG_PREFIX } },
    });
  }

  private async loadFixture<T>(path: string): Promise<T> {
    const content = await readFile(path, 'utf-8');
    return JSON.parse(content) as T;
  }

  private validateDemoPrefix(id: string, entityType: string): void {
    if (!id.startsWith(DEMO_ORG_PREFIX)) {
      throw new Error(
        `${entityType} ID "${id}" must start with "${DEMO_ORG_PREFIX}" to prevent production data contamination`,
      );
    }
  }
}
