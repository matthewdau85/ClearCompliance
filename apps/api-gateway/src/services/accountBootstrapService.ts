// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Account Bootstrap Service
 *
 * Auto-creates chart of accounts based on an organisation's tax registration
 * profile. Maps accounts to BAS labels for dynamic BAS form generation.
 *
 * Auto-creation rules (from PRODUCTION_ROADMAP A7):
 *   Always     → Operating Account (OPERATING)
 *   Always     → Revenue — Sales (REVENUE)
 *   Always     → Expense — Operating (EXPENSE)
 *   GST        → GST Collected liability (TAX_OBLIGATION, basLabel: '1A')
 *   GST        → GST Paid asset (TAX_OBLIGATION, basLabel: '1B')
 *   PAYGW      → PAYGW Withholding liability (TAX_OBLIGATION, basLabel: 'W2')
 *   Employer   → Expense — Salaries & Wages (EXPENSE, basLabel: 'W1')
 *   Employer   → Super Guarantee liability (TAX_OBLIGATION)
 *   FBT        → FBT Liability (TAX_OBLIGATION, basLabel: '6A')
 *   PAYGI      → PAYGI Account (TAX_OBLIGATION, basLabel: '5A')
 *   Fuel Tax   → FTC Account (TAX_OBLIGATION, basLabel: '7D')
 *   WET        → WET Account (TAX_OBLIGATION, basLabel: '1C')
 *   LCT        → LCT Account (TAX_OBLIGATION, basLabel: '7A')
 */

import type { PrismaClient } from '@prisma/client';

export interface TaxRegistrationFlags {
  gstRegistered: boolean;
  paygwRegistered: boolean;
  isEmployer: boolean;
  fbtLiable: boolean;
  paygiLiable: boolean;
  fuelTaxCredits: boolean;
  wetLiable: boolean;
  lctLiable: boolean;
}

interface AccountBlueprint {
  code: string;
  name: string;
  accountType: string;
  isDesignatedTaxAccount: boolean;
  basLabel?: string;
  condition?: (flags: TaxRegistrationFlags) => boolean;
}

const ACCOUNT_BLUEPRINTS: AccountBlueprint[] = [
  // Always created
  {
    code: 'OPERATING-001',
    name: 'Operating Account',
    accountType: 'OPERATING',
    isDesignatedTaxAccount: false,
  },
  {
    code: 'REVENUE-001',
    name: 'Revenue — Sales',
    accountType: 'REVENUE',
    isDesignatedTaxAccount: false,
  },
  {
    code: 'EXPENSE-001',
    name: 'Expense — Operating',
    accountType: 'EXPENSE',
    isDesignatedTaxAccount: false,
  },

  // GST
  {
    code: 'TAX-GST-COLLECTED',
    name: 'GST Collected',
    accountType: 'TAX_OBLIGATION',
    isDesignatedTaxAccount: true,
    basLabel: '1A',
    condition: (f) => f.gstRegistered,
  },
  {
    code: 'TAX-GST-PAID',
    name: 'GST Paid',
    accountType: 'TAX_OBLIGATION',
    isDesignatedTaxAccount: true,
    basLabel: '1B',
    condition: (f) => f.gstRegistered,
  },

  // PAYGW
  {
    code: 'TAX-PAYGW',
    name: 'PAYGW Withholding',
    accountType: 'TAX_OBLIGATION',
    isDesignatedTaxAccount: true,
    basLabel: 'W2',
    condition: (f) => f.paygwRegistered,
  },

  // Employer
  {
    code: 'EXPENSE-WAGES',
    name: 'Salaries & Wages',
    accountType: 'EXPENSE',
    isDesignatedTaxAccount: false,
    basLabel: 'W1',
    condition: (f) => f.isEmployer,
  },
  {
    code: 'TAX-SUPER',
    name: 'Super Guarantee Liability',
    accountType: 'TAX_OBLIGATION',
    isDesignatedTaxAccount: true,
    condition: (f) => f.isEmployer,
  },

  // FBT
  {
    code: 'TAX-FBT',
    name: 'FBT Liability',
    accountType: 'TAX_OBLIGATION',
    isDesignatedTaxAccount: true,
    basLabel: '6A',
    condition: (f) => f.fbtLiable,
  },

  // PAYGI
  {
    code: 'TAX-PAYGI',
    name: 'PAYG Instalment',
    accountType: 'TAX_OBLIGATION',
    isDesignatedTaxAccount: true,
    basLabel: '5A',
    condition: (f) => f.paygiLiable,
  },

  // Fuel Tax Credits
  {
    code: 'TAX-FTC',
    name: 'Fuel Tax Credits',
    accountType: 'TAX_OBLIGATION',
    isDesignatedTaxAccount: true,
    basLabel: '7D',
    condition: (f) => f.fuelTaxCredits,
  },

  // WET
  {
    code: 'TAX-WET',
    name: 'Wine Equalisation Tax',
    accountType: 'TAX_OBLIGATION',
    isDesignatedTaxAccount: true,
    basLabel: '1C',
    condition: (f) => f.wetLiable,
  },

  // LCT
  {
    code: 'TAX-LCT',
    name: 'Luxury Car Tax',
    accountType: 'TAX_OBLIGATION',
    isDesignatedTaxAccount: true,
    basLabel: '7A',
    condition: (f) => f.lctLiable,
  },
];

export class AccountBootstrapService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Get the list of accounts that would be created for the given tax profile.
   */
  getApplicableAccounts(flags: TaxRegistrationFlags): AccountBlueprint[] {
    return ACCOUNT_BLUEPRINTS.filter((bp) => !bp.condition || bp.condition(flags));
  }

  /**
   * Bootstrap chart of accounts for an organisation based on its tax registrations.
   * Skips accounts that already exist (idempotent).
   * Returns count of accounts created.
   */
  async bootstrapAccounts(organisationId: string, flags: TaxRegistrationFlags): Promise<number> {
    const applicable = this.getApplicableAccounts(flags);

    // Get existing account codes
    const existing = await this.prisma.account.findMany({
      where: { organisationId, deletedAt: null },
      select: { code: true },
    });
    const existingCodes = new Set(existing.map((a) => a.code));

    let created = 0;
    for (const bp of applicable) {
      if (existingCodes.has(bp.code)) continue;

      await this.prisma.account.create({
        data: {
          organisationId,
          code: bp.code,
          name: bp.name,
          accountType: bp.accountType as any,
          isDesignatedTaxAccount: bp.isDesignatedTaxAccount,
          basLabel: bp.basLabel ?? null,
        },
      });
      created++;
    }

    return created;
  }
}
