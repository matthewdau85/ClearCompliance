// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  buildPersonaFixtures,
  loadPersonaFixtures,
  reprefixDemoId,
  type BaseFixtureSet,
  type PersonaDelta,
} from './personaFixtures.js';

/**
 * Regression proof for the base + delta fixture refactor.
 *
 * EXPECTED below is the exact content of the per-persona identity files
 * (`accounts.json`, `config.json`, `organisation.json`, `periods.json`,
 * `users.json`) as they existed before this refactor deleted them, minus
 * `$comment` / `$schema` keys (seed-irrelevant metadata). If derivation
 * ever drifts from what those files contained, these tests fail.
 */
const EXPECTED: Record<string, unknown> = {
  "cafe": {
    "organisation": {
      "$schema": "../../../schemas/organisation.json",
      "$comment": "Demo organisation for ClearCompliance MVP",
      "id": "demo_org_cafe",
      "name": "Corner Cafe Pty Ltd",
      "abn": "22333444555",
      "createdAt": "2025-01-01T00:00:00.000Z"
    },
    "users": [
      {
        "id": "demo_org_cafe_user_owner",
        "email": "owner@cafe.demo.clearcompliance.local",
        "role": "OWNER",
        "name": "Corner Cafe Pty Ltd Owner",
        "passwordHash": "$2b$10$EWS5og954Lu5cPmqk95UM./l1VQQlchs6Qyb1gxJbE0WkyjrADKte"
      },
      {
        "id": "demo_org_cafe_user_admin",
        "email": "admin@cafe.demo.clearcompliance.local",
        "role": "ADMIN",
        "name": "Corner Cafe Pty Ltd Admin",
        "passwordHash": "$2b$10$EWS5og954Lu5cPmqk95UM./l1VQQlchs6Qyb1gxJbE0WkyjrADKte"
      }
    ],
    "accounts": [
      {
        "id": "demo_org_cafe_acc_operating",
        "code": "OPERATING-001",
        "name": "Main Operating Account",
        "accountType": "OPERATING",
        "isDesignatedTaxAccount": false
      },
      {
        "id": "demo_org_cafe_acc_paygw",
        "code": "TAX-PAYGW-001",
        "name": "PAYGW Withholding Account",
        "accountType": "TAX_OBLIGATION",
        "isDesignatedTaxAccount": true
      },
      {
        "id": "demo_org_cafe_acc_gst",
        "code": "TAX-GST-001",
        "name": "GST Collected Account",
        "accountType": "TAX_OBLIGATION",
        "isDesignatedTaxAccount": true
      },
      {
        "id": "demo_org_cafe_acc_revenue",
        "code": "REVENUE-001",
        "name": "Sales Revenue",
        "accountType": "REVENUE",
        "isDesignatedTaxAccount": false
      },
      {
        "id": "demo_org_cafe_acc_expense",
        "code": "EXPENSE-001",
        "name": "Operating Expenses",
        "accountType": "EXPENSE",
        "isDesignatedTaxAccount": false
      }
    ],
    "periods": [
      {
        "id": "demo_org_cafe_period_2025_q4",
        "periodType": "QUARTERLY",
        "startDate": "2025-10-01T00:00:00.000Z",
        "endDate": "2025-12-31T23:59:59.999Z",
        "status": "LOCKED",
        "version": 1,
        "lockedAt": "2026-01-05T10:00:00.000Z",
        "lockedByUserId": "demo_org_cafe_user_admin"
      },
      {
        "id": "demo_org_cafe_period_2026_q1",
        "periodType": "QUARTERLY",
        "startDate": "2026-01-01T00:00:00.000Z",
        "endDate": "2026-03-31T23:59:59.999Z",
        "status": "OPEN",
        "version": 1,
        "lockedAt": null,
        "lockedByUserId": null
      }
    ],
    "config": {
      "$schema": "../../../schemas/config.json",
      "$comment": "Demo configuration for ClearCompliance MVP",
      "version": "1.0",
      "demo": {
        "organisationId": "demo_org_cafe",
        "defaultUserId": "demo_org_cafe_user_admin",
        "fiscalYearStart": "07-01",
        "timezone": "Australia/Sydney",
        "currency": "AUD"
      },
      "taxProfile": {
        "abn": "22333444555",
        "gstRegistered": true,
        "paygwRegistered": true,
        "basLodgmentFrequency": "QUARTERLY"
      }
    }
  },
  "online-seller": {
    "organisation": {
      "$schema": "../../../schemas/organisation.json",
      "$comment": "Demo organisation for ClearCompliance MVP",
      "id": "demo_org_onlineseller",
      "name": "PixelGoods Online",
      "abn": "44555666777",
      "createdAt": "2025-01-01T00:00:00.000Z"
    },
    "users": [
      {
        "id": "demo_org_onlineseller_user_owner",
        "email": "owner@online-seller.demo.clearcompliance.local",
        "role": "OWNER",
        "name": "PixelGoods Online Owner",
        "passwordHash": "$2b$10$EWS5og954Lu5cPmqk95UM./l1VQQlchs6Qyb1gxJbE0WkyjrADKte"
      },
      {
        "id": "demo_org_onlineseller_user_admin",
        "email": "admin@online-seller.demo.clearcompliance.local",
        "role": "ADMIN",
        "name": "PixelGoods Online Admin",
        "passwordHash": "$2b$10$EWS5og954Lu5cPmqk95UM./l1VQQlchs6Qyb1gxJbE0WkyjrADKte"
      }
    ],
    "accounts": [
      {
        "id": "demo_org_onlineseller_acc_operating",
        "code": "OPERATING-001",
        "name": "Main Operating Account",
        "accountType": "OPERATING",
        "isDesignatedTaxAccount": false
      },
      {
        "id": "demo_org_onlineseller_acc_paygw",
        "code": "TAX-PAYGW-001",
        "name": "PAYGW Withholding Account",
        "accountType": "TAX_OBLIGATION",
        "isDesignatedTaxAccount": true
      },
      {
        "id": "demo_org_onlineseller_acc_gst",
        "code": "TAX-GST-001",
        "name": "GST Collected Account",
        "accountType": "TAX_OBLIGATION",
        "isDesignatedTaxAccount": true
      },
      {
        "id": "demo_org_onlineseller_acc_revenue",
        "code": "REVENUE-001",
        "name": "Sales Revenue",
        "accountType": "REVENUE",
        "isDesignatedTaxAccount": false
      },
      {
        "id": "demo_org_onlineseller_acc_expense",
        "code": "EXPENSE-001",
        "name": "Operating Expenses",
        "accountType": "EXPENSE",
        "isDesignatedTaxAccount": false
      }
    ],
    "periods": [
      {
        "id": "demo_org_onlineseller_period_2025_q4",
        "periodType": "QUARTERLY",
        "startDate": "2025-10-01T00:00:00.000Z",
        "endDate": "2025-12-31T23:59:59.999Z",
        "status": "LOCKED",
        "version": 1,
        "lockedAt": "2026-01-05T10:00:00.000Z",
        "lockedByUserId": "demo_org_onlineseller_user_admin"
      },
      {
        "id": "demo_org_onlineseller_period_2026_q1",
        "periodType": "QUARTERLY",
        "startDate": "2026-01-01T00:00:00.000Z",
        "endDate": "2026-03-31T23:59:59.999Z",
        "status": "OPEN",
        "version": 1,
        "lockedAt": null,
        "lockedByUserId": null
      }
    ],
    "config": {
      "$schema": "../../../schemas/config.json",
      "$comment": "Demo configuration for ClearCompliance MVP",
      "version": "1.0",
      "demo": {
        "organisationId": "demo_org_onlineseller",
        "defaultUserId": "demo_org_onlineseller_user_admin",
        "fiscalYearStart": "07-01",
        "timezone": "Australia/Sydney",
        "currency": "AUD"
      },
      "taxProfile": {
        "abn": "44555666777",
        "gstRegistered": true,
        "paygwRegistered": true,
        "basLodgmentFrequency": "QUARTERLY"
      }
    }
  },
  "sole-trader": {
    "organisation": {
      "$schema": "../../../schemas/organisation.json",
      "$comment": "Demo organisation for ClearCompliance MVP",
      "id": "demo_org_soletrader",
      "name": "Jordan Smith Consulting",
      "abn": "11222333444",
      "createdAt": "2025-01-01T00:00:00.000Z"
    },
    "users": [
      {
        "id": "demo_org_soletrader_user_owner",
        "email": "owner@sole-trader.demo.clearcompliance.local",
        "role": "OWNER",
        "name": "Jordan Smith Consulting Owner",
        "passwordHash": "$2b$10$EWS5og954Lu5cPmqk95UM./l1VQQlchs6Qyb1gxJbE0WkyjrADKte"
      },
      {
        "id": "demo_org_soletrader_user_admin",
        "email": "admin@sole-trader.demo.clearcompliance.local",
        "role": "ADMIN",
        "name": "Jordan Smith Consulting Admin",
        "passwordHash": "$2b$10$EWS5og954Lu5cPmqk95UM./l1VQQlchs6Qyb1gxJbE0WkyjrADKte"
      }
    ],
    "accounts": [
      {
        "id": "demo_org_soletrader_acc_operating",
        "code": "OPERATING-001",
        "name": "Main Operating Account",
        "accountType": "OPERATING",
        "isDesignatedTaxAccount": false
      },
      {
        "id": "demo_org_soletrader_acc_paygw",
        "code": "TAX-PAYGW-001",
        "name": "PAYGW Withholding Account",
        "accountType": "TAX_OBLIGATION",
        "isDesignatedTaxAccount": true
      },
      {
        "id": "demo_org_soletrader_acc_gst",
        "code": "TAX-GST-001",
        "name": "GST Collected Account",
        "accountType": "TAX_OBLIGATION",
        "isDesignatedTaxAccount": true
      },
      {
        "id": "demo_org_soletrader_acc_revenue",
        "code": "REVENUE-001",
        "name": "Sales Revenue",
        "accountType": "REVENUE",
        "isDesignatedTaxAccount": false
      },
      {
        "id": "demo_org_soletrader_acc_expense",
        "code": "EXPENSE-001",
        "name": "Operating Expenses",
        "accountType": "EXPENSE",
        "isDesignatedTaxAccount": false
      }
    ],
    "periods": [
      {
        "id": "demo_org_soletrader_period_2025_q4",
        "periodType": "QUARTERLY",
        "startDate": "2025-10-01T00:00:00.000Z",
        "endDate": "2025-12-31T23:59:59.999Z",
        "status": "LOCKED",
        "version": 1,
        "lockedAt": "2026-01-05T10:00:00.000Z",
        "lockedByUserId": "demo_org_soletrader_user_admin"
      },
      {
        "id": "demo_org_soletrader_period_2026_q1",
        "periodType": "QUARTERLY",
        "startDate": "2026-01-01T00:00:00.000Z",
        "endDate": "2026-03-31T23:59:59.999Z",
        "status": "OPEN",
        "version": 1,
        "lockedAt": null,
        "lockedByUserId": null
      }
    ],
    "config": {
      "$schema": "../../../schemas/config.json",
      "$comment": "Demo configuration for ClearCompliance MVP",
      "version": "1.0",
      "demo": {
        "organisationId": "demo_org_soletrader",
        "defaultUserId": "demo_org_soletrader_user_admin",
        "fiscalYearStart": "07-01",
        "timezone": "Australia/Sydney",
        "currency": "AUD"
      },
      "taxProfile": {
        "abn": "11222333444",
        "gstRegistered": true,
        "paygwRegistered": false,
        "basLodgmentFrequency": "QUARTERLY"
      }
    }
  },
  "tradie": {
    "organisation": {
      "$schema": "../../../schemas/organisation.json",
      "$comment": "Demo organisation for ClearCompliance MVP",
      "id": "demo_org_tradie",
      "name": "BuildRight Plumbing",
      "abn": "33444555666",
      "createdAt": "2025-01-01T00:00:00.000Z"
    },
    "users": [
      {
        "id": "demo_org_tradie_user_owner",
        "email": "owner@tradie.demo.clearcompliance.local",
        "role": "OWNER",
        "name": "BuildRight Plumbing Owner",
        "passwordHash": "$2b$10$EWS5og954Lu5cPmqk95UM./l1VQQlchs6Qyb1gxJbE0WkyjrADKte"
      },
      {
        "id": "demo_org_tradie_user_admin",
        "email": "admin@tradie.demo.clearcompliance.local",
        "role": "ADMIN",
        "name": "BuildRight Plumbing Admin",
        "passwordHash": "$2b$10$EWS5og954Lu5cPmqk95UM./l1VQQlchs6Qyb1gxJbE0WkyjrADKte"
      }
    ],
    "accounts": [
      {
        "id": "demo_org_tradie_acc_operating",
        "code": "OPERATING-001",
        "name": "Main Operating Account",
        "accountType": "OPERATING",
        "isDesignatedTaxAccount": false
      },
      {
        "id": "demo_org_tradie_acc_paygw",
        "code": "TAX-PAYGW-001",
        "name": "PAYGW Withholding Account",
        "accountType": "TAX_OBLIGATION",
        "isDesignatedTaxAccount": true
      },
      {
        "id": "demo_org_tradie_acc_gst",
        "code": "TAX-GST-001",
        "name": "GST Collected Account",
        "accountType": "TAX_OBLIGATION",
        "isDesignatedTaxAccount": true
      },
      {
        "id": "demo_org_tradie_acc_revenue",
        "code": "REVENUE-001",
        "name": "Sales Revenue",
        "accountType": "REVENUE",
        "isDesignatedTaxAccount": false
      },
      {
        "id": "demo_org_tradie_acc_expense",
        "code": "EXPENSE-001",
        "name": "Operating Expenses",
        "accountType": "EXPENSE",
        "isDesignatedTaxAccount": false
      }
    ],
    "periods": [
      {
        "id": "demo_org_tradie_period_2025_q4",
        "periodType": "QUARTERLY",
        "startDate": "2025-10-01T00:00:00.000Z",
        "endDate": "2025-12-31T23:59:59.999Z",
        "status": "LOCKED",
        "version": 1,
        "lockedAt": "2026-01-05T10:00:00.000Z",
        "lockedByUserId": "demo_org_tradie_user_admin"
      },
      {
        "id": "demo_org_tradie_period_2026_q1",
        "periodType": "QUARTERLY",
        "startDate": "2026-01-01T00:00:00.000Z",
        "endDate": "2026-03-31T23:59:59.999Z",
        "status": "OPEN",
        "version": 1,
        "lockedAt": null,
        "lockedByUserId": null
      }
    ],
    "config": {
      "$schema": "../../../schemas/config.json",
      "$comment": "Demo configuration for ClearCompliance MVP",
      "version": "1.0",
      "demo": {
        "organisationId": "demo_org_tradie",
        "defaultUserId": "demo_org_tradie_user_admin",
        "fiscalYearStart": "07-01",
        "timezone": "Australia/Sydney",
        "currency": "AUD"
      },
      "taxProfile": {
        "abn": "33444555666",
        "gstRegistered": true,
        "paygwRegistered": true,
        "basLodgmentFrequency": "QUARTERLY"
      }
    }
  }
};

const FIXTURES_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
  'fixtures',
  'demo',
);

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf-8')) as T;
}

async function loadBase(): Promise<BaseFixtureSet> {
  const baseDir = join(FIXTURES_DIR, 'v1');
  const [organisation, users, accounts, periods, config] = await Promise.all([
    readJson<BaseFixtureSet['organisation']>(join(baseDir, 'organisation.json')),
    readJson<{ users: BaseFixtureSet['users'] }>(join(baseDir, 'users.json')),
    readJson<{ accounts: BaseFixtureSet['accounts'] }>(join(baseDir, 'accounts.json')),
    readJson<{ periods: BaseFixtureSet['periods'] }>(join(baseDir, 'periods.json')),
    readJson<BaseFixtureSet['config']>(join(baseDir, 'config.json')),
  ]);
  return {
    organisation,
    users: users.users,
    accounts: accounts.accounts,
    periods: periods.periods,
    config,
  };
}

const PERSONA_KEYS = ['cafe', 'online-seller', 'sole-trader', 'tradie'] as const;

describe('buildPersonaFixtures', () => {
  it.each(PERSONA_KEYS)('derives %s exactly as its deleted fixture files', async (key) => {
    const base = await loadBase();
    const delta = await readJson<PersonaDelta>(
      join(FIXTURES_DIR, 'personas', key, 'persona.json'),
    );
    expect(buildPersonaFixtures(base, delta)).toEqual(EXPECTED[key]);
  });

  it('keeps only OWNER + ADMIN users (base MEMBER / REGULATOR are not seeded)', async () => {
    const base = await loadBase();
    const delta = await readJson<PersonaDelta>(
      join(FIXTURES_DIR, 'personas', 'cafe', 'persona.json'),
    );
    const derived = buildPersonaFixtures(base, delta);
    expect(derived.users.map((u) => u.role)).toEqual(['OWNER', 'ADMIN']);
    expect(base.users).toHaveLength(5);
  });

  it('sole-trader is the only persona with paygwRegistered false', async () => {
    const base = await loadBase();
    for (const key of PERSONA_KEYS) {
      const delta = await readJson<PersonaDelta>(
        join(FIXTURES_DIR, 'personas', key, 'persona.json'),
      );
      const derived = buildPersonaFixtures(base, delta);
      expect(derived.config.taxProfile.paygwRegistered).toBe(key !== 'sole-trader');
    }
  });

  it('derives the admin id as config defaultUserId', async () => {
    const base = await loadBase();
    const delta = await readJson<PersonaDelta>(
      join(FIXTURES_DIR, 'personas', 'tradie', 'persona.json'),
    );
    const derived = buildPersonaFixtures(base, delta);
    expect(derived.config.demo.defaultUserId).toBe('demo_org_tradie_user_admin');
    expect(derived.config.demo.organisationId).toBe('demo_org_tradie');
  });

  it('rejects a base id without the demo_ prefix', async () => {
    const base = await loadBase();
    const broken = { ...base, accounts: [{ ...base.accounts[0]!, id: 'prod_acc_x' }] };
    const delta = await readJson<PersonaDelta>(
      join(FIXTURES_DIR, 'personas', 'cafe', 'persona.json'),
    );
    expect(() => buildPersonaFixtures(broken, delta)).toThrow('must start with "demo_"');
  });

  it('rejects a delta asking for a role the base does not have', async () => {
    const base = await loadBase();
    const delta: PersonaDelta = {
      key: 'cafe',
      organisation: { id: 'demo_org_cafe', name: 'Corner Cafe Pty Ltd', abn: '22333444555' },
      users: [{ role: 'SYSTEM', name: 'System' }],
    };
    expect(() => buildPersonaFixtures(base, delta)).toThrow('no user with role "SYSTEM"');
  });
});

describe('reprefixDemoId', () => {
  it('replaces the demo_ prefix with the org id', () => {
    expect(reprefixDemoId('demo_acc_operating', 'demo_org_cafe')).toBe(
      'demo_org_cafe_acc_operating',
    );
    expect(reprefixDemoId('demo_period_2025_q4', 'demo_org_cafe')).toBe(
      'demo_org_cafe_period_2025_q4',
    );
  });

  it('rejects ids without the demo_ prefix', () => {
    expect(() => reprefixDemoId('prod_acc_x', 'demo_org_cafe')).toThrow(
      'must start with "demo_"',
    );
  });
});

describe('loadPersonaFixtures', () => {
  it('loads the base + delta from disk and derives the persona', async () => {
    const derived = await loadPersonaFixtures(
      join(FIXTURES_DIR, 'v1'),
      join(FIXTURES_DIR, 'personas', 'sole-trader'),
    );
    expect(derived).toEqual(EXPECTED['sole-trader']);
  });
});
