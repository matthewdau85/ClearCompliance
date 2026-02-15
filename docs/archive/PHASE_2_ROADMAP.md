# Phase 2 Roadmap: Closing the Gaps

**Document Version:** 1.0
**Created:** 2026-01-31
**Target Completion:** 8 weeks from start
**Predecessor:** Phase 1 (Phases A-P) - COMPLETE

---

## Executive Summary

This roadmap defines phases Q through Z to close the critical gaps identified in the comprehensive audit. Upon completion, ClearCompliance APGMS will achieve 100% Phase 1 – Compliance Core status with functional tax calculation, allocation, reconciliation, and a connected webapp.

### Gap to Phase Mapping

| Gap ID | Gap Description | Closing Phase(s) | Priority |
|--------|-----------------|------------------|----------|
| G1 | No tax rules engine | Q, R | P0 - Critical |
| G2 | No allocation engine | S | P0 - Critical |
| G3 | No reconciliation engine | T | P0 - Critical |
| G4 | No plugin system | Q | P0 - Critical |
| G5 | No real connectors | W (future) | P1 - High |
| G6 | No webapp | U, V | P1 - High |
| G7 | Tax holding enforcement | S | P1 - High |
| G8 | No backup/restore runbooks | X | P1 - High |

### Timeline Overview

```
Week 1-2:  Phase Q (Plugin System + Tax Types)
Week 2-3:  Phase R (Tax Calculation Engine)
Week 3-4:  Phase S (Allocation Engine)
Week 4-5:  Phase T (Reconciliation Engine)
Week 5-6:  Phase U (Webapp Foundation)
Week 6-7:  Phase V (Webapp Features)
Week 7-8:  Phase W (Integration + Polish)
Week 8:    Phase X (Operations + Documentation)
```

---

## Phase Q: Plugin System + Tax Type Foundation

**Duration:** 5-7 days
**Dependencies:** Phase P complete
**Closes Gaps:** G4 (partial), G1 (foundation)

### Objectives

1. Define plugin interface for versioned regulatory knowledge
2. Create plugin loader and registry
3. Implement AU 2024-25 tax year plugin (mock data)
4. Define tax type interfaces and enums

### Deliverables

#### Q1: Plugin Interface Definition

**File:** `packages/plugins/src/types.ts`

```typescript
/**
 * Plugin System Types
 *
 * Plugins provide versioned regulatory knowledge including:
 * - Tax tables (PAYGW brackets, rates)
 * - GST rules (rate, thresholds)
 * - Super guarantee rates
 * - Statutory dates and deadlines
 */

export interface PluginManifest {
  id: string;                    // e.g., "au-2024"
  name: string;                  // e.g., "Australia 2024-25"
  version: string;               // SemVer
  jurisdiction: string;          // "AU"
  effectiveFrom: string;         // ISO date
  effectiveTo: string | null;    // ISO date or null if current
  taxTypes: TaxType[];
  checksums: Record<string, string>;  // File checksums
}

export type TaxType = 'PAYGW' | 'GST' | 'SUPER' | 'FBT' | 'PAYGI';

export interface TaxTable {
  taxType: TaxType;
  tableId: string;              // e.g., "PAYGW_WEEKLY_SCALE2"
  description: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  payPeriod?: PayPeriod;
  brackets: TaxBracket[];
}

export type PayPeriod = 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'QUARTERLY';

export interface TaxBracket {
  minCents: number;
  maxCents: number | null;       // null = no upper limit
  rate: number;                  // Decimal (0.19 = 19%)
  fixedCents: number;            // Fixed amount to add
  formula?: string;              // Optional formula description
}

export interface GstConfig {
  standardRate: number;          // 0.10 = 10%
  reducedRates: GstReducedRate[];
  exemptions: string[];
  registrationThresholdCents: number;
}

export interface GstReducedRate {
  category: string;
  rate: number;
  description: string;
}

export interface SuperConfig {
  guaranteeRate: number;         // 0.115 = 11.5%
  maxContributionBaseCents: number;
  effectiveFrom: string;
}

export interface Plugin {
  manifest: PluginManifest;
  paygwTables: TaxTable[];
  gstConfig: GstConfig;
  superConfig: SuperConfig;
  statutoryDates: StatutoryDate[];
}

export interface StatutoryDate {
  id: string;
  name: string;
  date: string;                  // ISO date
  taxType: TaxType;
  description: string;
}
```

#### Q2: Plugin Loader

**File:** `packages/plugins/src/loader.ts`

```typescript
/**
 * Plugin Loader
 *
 * Loads and validates plugins from the registry.
 * MVP: In-memory plugins only.
 * Future: File-based or remote plugin loading.
 */

import { Plugin, PluginManifest } from './types.js';
import { sha256, canonicalJson } from '@clearcompliance/shared';

export class PluginLoadError extends Error {
  constructor(message: string, public pluginId: string) {
    super(message);
    this.name = 'PluginLoadError';
  }
}

export class PluginLoader {
  private plugins: Map<string, Plugin> = new Map();

  /**
   * Register a plugin
   */
  register(plugin: Plugin): void {
    // Validate manifest
    this.validateManifest(plugin.manifest);

    // Verify checksums
    this.verifyChecksums(plugin);

    this.plugins.set(plugin.manifest.id, plugin);
  }

  /**
   * Get plugin by ID
   */
  get(pluginId: string): Plugin | undefined {
    return this.plugins.get(pluginId);
  }

  /**
   * Get plugin effective for a given date
   */
  getEffective(jurisdiction: string, date: Date): Plugin | undefined {
    const dateStr = date.toISOString().split('T')[0];

    for (const plugin of this.plugins.values()) {
      if (plugin.manifest.jurisdiction !== jurisdiction) continue;

      const from = plugin.manifest.effectiveFrom;
      const to = plugin.manifest.effectiveTo;

      if (dateStr >= from && (to === null || dateStr <= to)) {
        return plugin;
      }
    }

    return undefined;
  }

  /**
   * List all registered plugins
   */
  list(): PluginManifest[] {
    return Array.from(this.plugins.values()).map(p => p.manifest);
  }

  private validateManifest(manifest: PluginManifest): void {
    if (!manifest.id) throw new PluginLoadError('Missing id', manifest.id);
    if (!manifest.jurisdiction) throw new PluginLoadError('Missing jurisdiction', manifest.id);
    if (!manifest.effectiveFrom) throw new PluginLoadError('Missing effectiveFrom', manifest.id);
  }

  private verifyChecksums(plugin: Plugin): void {
    // Verify PAYGW tables checksum
    const paygwHash = sha256(canonicalJson(plugin.paygwTables));
    if (plugin.manifest.checksums.paygwTables !== paygwHash) {
      throw new PluginLoadError('PAYGW tables checksum mismatch', plugin.manifest.id);
    }

    // Verify GST config checksum
    const gstHash = sha256(canonicalJson(plugin.gstConfig));
    if (plugin.manifest.checksums.gstConfig !== gstHash) {
      throw new PluginLoadError('GST config checksum mismatch', plugin.manifest.id);
    }
  }
}

// Global plugin loader instance
export const pluginLoader = new PluginLoader();
```

#### Q3: AU 2024-25 Plugin

**File:** `packages/plugins/src/au-2024/index.ts`

```typescript
/**
 * Australia 2024-25 Tax Year Plugin
 *
 * Effective: 1 July 2024 - 30 June 2025
 *
 * IMPORTANT: This is MOCK DATA for prototype demonstration.
 * Production systems must use ATO-published tables.
 *
 * Sources (for production):
 * - PAYGW: NAT 1004 Tax tables
 * - GST: A New Tax System (Goods and Services Tax) Act 1999
 * - Super: Superannuation Guarantee (Administration) Act 1992
 */

import type { Plugin, TaxTable, GstConfig, SuperConfig } from '../types.js';
import { sha256, canonicalJson } from '@clearcompliance/shared';

// PAYGW Weekly Tax Table - Scale 2 (with tax-free threshold)
// Simplified brackets for prototype
const paygwWeeklyScale2: TaxTable = {
  taxType: 'PAYGW',
  tableId: 'PAYGW_WEEKLY_SCALE2_2024',
  description: 'Weekly tax table - employees claiming tax-free threshold',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
  payPeriod: 'WEEKLY',
  brackets: [
    // $0 - $359 = no tax
    { minCents: 0, maxCents: 35900, rate: 0, fixedCents: 0 },
    // $359 - $438 = 19% of excess over $359
    { minCents: 35900, maxCents: 43800, rate: 0.19, fixedCents: 0 },
    // $438 - $548 = $15 + 29% of excess over $438
    { minCents: 43800, maxCents: 54800, rate: 0.29, fixedCents: 1500 },
    // $548 - $721 = $47 + 21% of excess over $548
    { minCents: 54800, maxCents: 72100, rate: 0.21, fixedCents: 4700 },
    // $721 - $865 = $83 + 29% of excess over $721
    { minCents: 72100, maxCents: 86500, rate: 0.29, fixedCents: 8300 },
    // $865 - $932 = $125 + 30% of excess over $865
    { minCents: 86500, maxCents: 93200, rate: 0.30, fixedCents: 12500 },
    // $932 - $1,200 = $145 + 32.5% of excess over $932
    { minCents: 93200, maxCents: 120000, rate: 0.325, fixedCents: 14500 },
    // $1,200 - $3,111 = $232 + 37% of excess over $1,200
    { minCents: 120000, maxCents: 311100, rate: 0.37, fixedCents: 23200 },
    // $3,111+ = $939 + 45% of excess over $3,111
    { minCents: 311100, maxCents: null, rate: 0.45, fixedCents: 93900 },
  ],
};

// PAYGW Fortnightly Tax Table - Scale 2
const paygwFortnightlyScale2: TaxTable = {
  taxType: 'PAYGW',
  tableId: 'PAYGW_FORTNIGHTLY_SCALE2_2024',
  description: 'Fortnightly tax table - employees claiming tax-free threshold',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
  payPeriod: 'FORTNIGHTLY',
  brackets: [
    { minCents: 0, maxCents: 71800, rate: 0, fixedCents: 0 },
    { minCents: 71800, maxCents: 87600, rate: 0.19, fixedCents: 0 },
    { minCents: 87600, maxCents: 109600, rate: 0.29, fixedCents: 3000 },
    { minCents: 109600, maxCents: 144200, rate: 0.21, fixedCents: 9400 },
    { minCents: 144200, maxCents: 173000, rate: 0.29, fixedCents: 16600 },
    { minCents: 173000, maxCents: 186400, rate: 0.30, fixedCents: 25000 },
    { minCents: 186400, maxCents: 240000, rate: 0.325, fixedCents: 29000 },
    { minCents: 240000, maxCents: 622200, rate: 0.37, fixedCents: 46400 },
    { minCents: 622200, maxCents: null, rate: 0.45, fixedCents: 187800 },
  ],
};

// PAYGW Monthly Tax Table - Scale 2
const paygwMonthlyScale2: TaxTable = {
  taxType: 'PAYGW',
  tableId: 'PAYGW_MONTHLY_SCALE2_2024',
  description: 'Monthly tax table - employees claiming tax-free threshold',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
  payPeriod: 'MONTHLY',
  brackets: [
    { minCents: 0, maxCents: 155583, rate: 0, fixedCents: 0 },
    { minCents: 155583, maxCents: 189800, rate: 0.19, fixedCents: 0 },
    { minCents: 189800, maxCents: 237467, rate: 0.29, fixedCents: 6500 },
    { minCents: 237467, maxCents: 312433, rate: 0.21, fixedCents: 20400 },
    { minCents: 312433, maxCents: 374833, rate: 0.29, fixedCents: 36000 },
    { minCents: 374833, maxCents: 403867, rate: 0.30, fixedCents: 54200 },
    { minCents: 403867, maxCents: 520000, rate: 0.325, fixedCents: 62900 },
    { minCents: 520000, maxCents: 1348100, rate: 0.37, fixedCents: 100600 },
    { minCents: 1348100, maxCents: null, rate: 0.45, fixedCents: 407000 },
  ],
};

const paygwTables: TaxTable[] = [
  paygwWeeklyScale2,
  paygwFortnightlyScale2,
  paygwMonthlyScale2,
];

const gstConfig: GstConfig = {
  standardRate: 0.10,  // 10%
  reducedRates: [],    // Australia has no reduced rates
  exemptions: [
    'HEALTH_SERVICES',
    'EDUCATION',
    'FINANCIAL_SERVICES',
    'RESIDENTIAL_RENT',
    'FRESH_FOOD',
  ],
  registrationThresholdCents: 7500000,  // $75,000
};

const superConfig: SuperConfig = {
  guaranteeRate: 0.115,  // 11.5% from 1 July 2024
  maxContributionBaseCents: 6209000,  // $62,090 per quarter
  effectiveFrom: '2024-07-01',
};

// Build plugin with checksums
const manifest = {
  id: 'au-2024',
  name: 'Australia 2024-25 Tax Year',
  version: '1.0.0',
  jurisdiction: 'AU',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
  taxTypes: ['PAYGW', 'GST', 'SUPER'] as const,
  checksums: {
    paygwTables: '', // Computed below
    gstConfig: '',
    superConfig: '',
  },
};

// Compute checksums
manifest.checksums.paygwTables = sha256(canonicalJson(paygwTables));
manifest.checksums.gstConfig = sha256(canonicalJson(gstConfig));
manifest.checksums.superConfig = sha256(canonicalJson(superConfig));

export const au2024Plugin: Plugin = {
  manifest,
  paygwTables,
  gstConfig,
  superConfig,
  statutoryDates: [
    {
      id: 'BAS_Q1_DUE',
      name: 'Q1 BAS Due Date',
      date: '2024-10-28',
      taxType: 'GST',
      description: 'Business Activity Statement for July-September quarter',
    },
    {
      id: 'BAS_Q2_DUE',
      name: 'Q2 BAS Due Date',
      date: '2025-02-28',
      taxType: 'GST',
      description: 'Business Activity Statement for October-December quarter',
    },
    {
      id: 'BAS_Q3_DUE',
      name: 'Q3 BAS Due Date',
      date: '2025-04-28',
      taxType: 'GST',
      description: 'Business Activity Statement for January-March quarter',
    },
    {
      id: 'BAS_Q4_DUE',
      name: 'Q4 BAS Due Date',
      date: '2025-07-28',
      taxType: 'GST',
      description: 'Business Activity Statement for April-June quarter',
    },
  ],
};
```

#### Q4: Tax Type Enums and Shared Types

**File:** `packages/shared/src/tax/types.ts`

```typescript
/**
 * Tax Calculation Types
 *
 * Shared types for tax calculation across the application.
 */

export type TaxType = 'PAYGW' | 'GST' | 'SUPER' | 'FBT' | 'PAYGI';

export type PayPeriod = 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';

export interface TaxCalculationInput {
  taxType: TaxType;
  grossAmountCents: number;
  payPeriod?: PayPeriod;
  effectiveDate: string;  // ISO date
  options?: TaxCalculationOptions;
}

export interface TaxCalculationOptions {
  // PAYGW options
  claimsTaxFreeThreshold?: boolean;
  hasHelpDebt?: boolean;
  hasSfssDebt?: boolean;

  // GST options
  isGstInclusive?: boolean;
  gstCategory?: string;
}

export interface TaxCalculationResult {
  taxType: TaxType;
  grossAmountCents: number;
  taxAmountCents: number;
  netAmountCents: number;
  effectiveRate: number;      // Actual rate applied
  pluginId: string;
  tableId?: string;
  calculatedAt: string;       // ISO timestamp
  deterministic: true;        // Always true for compliance
}

export interface GstCalculationResult extends TaxCalculationResult {
  taxType: 'GST';
  gstAmountCents: number;
  gstExclusiveAmountCents: number;
  gstInclusiveAmountCents: number;
}

export interface SuperCalculationResult {
  grossOteCents: number;      // Ordinary Time Earnings
  superAmountCents: number;
  rate: number;
  cappedAt?: number;          // If max contribution base applied
  pluginId: string;
}
```

### Q5: Tests

**Files:**
- `packages/plugins/src/loader.test.ts` (10 tests)
- `packages/plugins/src/au-2024/index.test.ts` (15 tests)
- `packages/shared/src/tax/types.test.ts` (5 tests)

### Q6: Documentation

**File:** `docs/PLUGIN_SPECIFICATION.md`

### Phase Q Acceptance Criteria

- [ ] Plugin interface defined with full type coverage
- [ ] Plugin loader can register and retrieve plugins
- [ ] Plugin loader validates checksums
- [ ] AU 2024-25 plugin loads successfully
- [ ] 30+ new tests passing
- [ ] Plugin specification documented

### Phase Q Commit

```
feat(plugins): implement Phase Q - plugin system + tax types

- Define plugin interface for versioned regulatory knowledge
- Create plugin loader with checksum verification
- Implement AU 2024-25 mock plugin (PAYGW, GST, Super)
- Add tax calculation type definitions
- Add 30 new tests

Closes G4 (partial), G1 (foundation)

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
```

---

## Phase R: Tax Calculation Engine

**Duration:** 5-7 days
**Dependencies:** Phase Q complete
**Closes Gaps:** G1 (complete)

### Objectives

1. Implement PAYGW withholding calculation
2. Implement GST calculation (inclusive/exclusive)
3. Implement Superannuation Guarantee calculation
4. Create tax calculation service with API endpoints
5. Add determinism tests for all calculations

### Deliverables

#### R1: PAYGW Calculator

**File:** `packages/shared/src/tax/paygwCalculator.ts`

```typescript
/**
 * PAYGW (Pay As You Go Withholding) Calculator
 *
 * Calculates tax withholding from gross pay based on ATO tax tables.
 *
 * Algorithm:
 * 1. Look up applicable tax table from plugin
 * 2. Find bracket for gross amount
 * 3. Apply formula: tax = fixedCents + (excess * rate)
 * 4. Round to nearest cent (half up)
 *
 * MUST be deterministic: same inputs → same outputs
 */

import type { TaxTable, TaxBracket, PayPeriod } from './types.js';
import type { Plugin } from '../../plugins/src/types.js';

export interface PaygwInput {
  grossCents: number;
  payPeriod: PayPeriod;
  claimsTaxFreeThreshold: boolean;
  effectiveDate: Date;
}

export interface PaygwResult {
  grossCents: number;
  taxCents: number;
  netCents: number;
  effectiveRate: number;
  tableId: string;
  bracketIndex: number;
}

export class PaygwCalculator {
  constructor(private plugin: Plugin) {}

  /**
   * Calculate PAYGW withholding
   */
  calculate(input: PaygwInput): PaygwResult {
    // Get appropriate table
    const table = this.getTable(input.payPeriod, input.claimsTaxFreeThreshold);
    if (!table) {
      throw new Error(
        `No PAYGW table found for ${input.payPeriod} with ` +
        `taxFreeThreshold=${input.claimsTaxFreeThreshold}`
      );
    }

    // Find applicable bracket
    const { bracket, index } = this.findBracket(table, input.grossCents);

    // Calculate tax
    const excess = input.grossCents - bracket.minCents;
    const taxFromRate = Math.round(excess * bracket.rate);
    const taxCents = bracket.fixedCents + taxFromRate;

    // Calculate effective rate
    const effectiveRate = input.grossCents > 0
      ? taxCents / input.grossCents
      : 0;

    return {
      grossCents: input.grossCents,
      taxCents,
      netCents: input.grossCents - taxCents,
      effectiveRate,
      tableId: table.tableId,
      bracketIndex: index,
    };
  }

  /**
   * Get table for pay period and threshold claim
   */
  private getTable(payPeriod: PayPeriod, claimsTaxFreeThreshold: boolean): TaxTable | undefined {
    // For now, only Scale 2 (with tax-free threshold) is implemented
    if (!claimsTaxFreeThreshold) {
      throw new Error('Scale 1 (no tax-free threshold) not yet implemented');
    }

    const tableId = `PAYGW_${payPeriod}_SCALE2_2024`;
    return this.plugin.paygwTables.find(t => t.tableId === tableId);
  }

  /**
   * Find the applicable tax bracket
   */
  private findBracket(table: TaxTable, grossCents: number): { bracket: TaxBracket; index: number } {
    for (let i = table.brackets.length - 1; i >= 0; i--) {
      const bracket = table.brackets[i]!;
      if (grossCents >= bracket.minCents) {
        return { bracket, index: i };
      }
    }

    // Default to first bracket (should always match with minCents: 0)
    return { bracket: table.brackets[0]!, index: 0 };
  }
}
```

#### R2: GST Calculator

**File:** `packages/shared/src/tax/gstCalculator.ts`

```typescript
/**
 * GST (Goods and Services Tax) Calculator
 *
 * Australian GST is 10% on most goods and services.
 *
 * Two modes:
 * - GST-exclusive: GST = amount * 0.10
 * - GST-inclusive: GST = amount / 11
 *
 * MUST be deterministic: same inputs → same outputs
 */

import type { GstConfig } from '../../plugins/src/types.js';

export interface GstInput {
  amountCents: number;
  isGstInclusive: boolean;
  category?: string;  // For exemptions or reduced rates
}

export interface GstResult {
  inputAmountCents: number;
  gstAmountCents: number;
  gstExclusiveAmountCents: number;
  gstInclusiveAmountCents: number;
  rate: number;
  isExempt: boolean;
}

export class GstCalculator {
  constructor(private config: GstConfig) {}

  /**
   * Calculate GST
   */
  calculate(input: GstInput): GstResult {
    // Check for exemptions
    if (input.category && this.config.exemptions.includes(input.category)) {
      return {
        inputAmountCents: input.amountCents,
        gstAmountCents: 0,
        gstExclusiveAmountCents: input.amountCents,
        gstInclusiveAmountCents: input.amountCents,
        rate: 0,
        isExempt: true,
      };
    }

    const rate = this.config.standardRate;

    if (input.isGstInclusive) {
      // GST-inclusive: amount already includes GST
      // GST = amount / 11 (for 10% rate)
      const divisor = 1 + (1 / rate);  // 11 for 10%
      const gstAmountCents = Math.round(input.amountCents / divisor);
      const gstExclusiveAmountCents = input.amountCents - gstAmountCents;

      return {
        inputAmountCents: input.amountCents,
        gstAmountCents,
        gstExclusiveAmountCents,
        gstInclusiveAmountCents: input.amountCents,
        rate,
        isExempt: false,
      };
    } else {
      // GST-exclusive: need to add GST
      const gstAmountCents = Math.round(input.amountCents * rate);
      const gstInclusiveAmountCents = input.amountCents + gstAmountCents;

      return {
        inputAmountCents: input.amountCents,
        gstAmountCents,
        gstExclusiveAmountCents: input.amountCents,
        gstInclusiveAmountCents,
        rate,
        isExempt: false,
      };
    }
  }
}
```

#### R3: Super Calculator

**File:** `packages/shared/src/tax/superCalculator.ts`

```typescript
/**
 * Superannuation Guarantee Calculator
 *
 * Calculates employer super contributions based on OTE.
 *
 * 2024-25 rate: 11.5%
 * Maximum contribution base: $62,090 per quarter
 */

import type { SuperConfig } from '../../plugins/src/types.js';

export interface SuperInput {
  oteCents: number;           // Ordinary Time Earnings
  payPeriod: 'QUARTERLY';     // Currently only quarterly supported
}

export interface SuperResult {
  oteCents: number;
  superAmountCents: number;
  rate: number;
  wasCapped: boolean;
  cappedOteCents?: number;
}

export class SuperCalculator {
  constructor(private config: SuperConfig) {}

  calculate(input: SuperInput): SuperResult {
    let applicableOte = input.oteCents;
    let wasCapped = false;

    // Apply maximum contribution base
    if (input.oteCents > this.config.maxContributionBaseCents) {
      applicableOte = this.config.maxContributionBaseCents;
      wasCapped = true;
    }

    const superAmountCents = Math.round(applicableOte * this.config.guaranteeRate);

    return {
      oteCents: input.oteCents,
      superAmountCents,
      rate: this.config.guaranteeRate,
      wasCapped,
      cappedOteCents: wasCapped ? this.config.maxContributionBaseCents : undefined,
    };
  }
}
```

#### R4: Tax Calculation Service

**File:** `apps/api-gateway/src/services/taxCalculationService.ts`

```typescript
/**
 * Tax Calculation Service
 *
 * Unified service for all tax calculations.
 * Uses plugin system for tax tables and rates.
 */

import { pluginLoader } from '@clearcompliance/plugins';
import { PaygwCalculator, GstCalculator, SuperCalculator } from '@clearcompliance/shared';
import type { PayPeriod, TaxType } from '@clearcompliance/shared';

export interface CalculateTaxInput {
  taxType: TaxType;
  amountCents: number;
  effectiveDate: Date;
  options?: {
    payPeriod?: PayPeriod;
    claimsTaxFreeThreshold?: boolean;
    isGstInclusive?: boolean;
    gstCategory?: string;
  };
}

export interface CalculateTaxResult {
  taxType: TaxType;
  inputAmountCents: number;
  taxAmountCents: number;
  resultAmountCents: number;  // Net for PAYGW, inclusive for GST
  effectiveRate: number;
  pluginId: string;
  calculatedAt: string;
  details: Record<string, unknown>;
}

export class TaxCalculationService {
  /**
   * Calculate tax based on type
   */
  async calculate(input: CalculateTaxInput): Promise<CalculateTaxResult> {
    // Get effective plugin
    const plugin = pluginLoader.getEffective('AU', input.effectiveDate);
    if (!plugin) {
      throw new Error(`No plugin found for date ${input.effectiveDate.toISOString()}`);
    }

    const calculatedAt = new Date().toISOString();

    switch (input.taxType) {
      case 'PAYGW': {
        const calculator = new PaygwCalculator(plugin);
        const result = calculator.calculate({
          grossCents: input.amountCents,
          payPeriod: input.options?.payPeriod ?? 'WEEKLY',
          claimsTaxFreeThreshold: input.options?.claimsTaxFreeThreshold ?? true,
          effectiveDate: input.effectiveDate,
        });

        return {
          taxType: 'PAYGW',
          inputAmountCents: input.amountCents,
          taxAmountCents: result.taxCents,
          resultAmountCents: result.netCents,
          effectiveRate: result.effectiveRate,
          pluginId: plugin.manifest.id,
          calculatedAt,
          details: {
            tableId: result.tableId,
            bracketIndex: result.bracketIndex,
            grossCents: result.grossCents,
            netCents: result.netCents,
          },
        };
      }

      case 'GST': {
        const calculator = new GstCalculator(plugin.gstConfig);
        const result = calculator.calculate({
          amountCents: input.amountCents,
          isGstInclusive: input.options?.isGstInclusive ?? false,
          category: input.options?.gstCategory,
        });

        return {
          taxType: 'GST',
          inputAmountCents: input.amountCents,
          taxAmountCents: result.gstAmountCents,
          resultAmountCents: result.gstInclusiveAmountCents,
          effectiveRate: result.rate,
          pluginId: plugin.manifest.id,
          calculatedAt,
          details: {
            gstExclusiveAmountCents: result.gstExclusiveAmountCents,
            gstInclusiveAmountCents: result.gstInclusiveAmountCents,
            isExempt: result.isExempt,
          },
        };
      }

      case 'SUPER': {
        const calculator = new SuperCalculator(plugin.superConfig);
        const result = calculator.calculate({
          oteCents: input.amountCents,
          payPeriod: 'QUARTERLY',
        });

        return {
          taxType: 'SUPER',
          inputAmountCents: input.amountCents,
          taxAmountCents: result.superAmountCents,
          resultAmountCents: result.superAmountCents,
          effectiveRate: result.rate,
          pluginId: plugin.manifest.id,
          calculatedAt,
          details: {
            wasCapped: result.wasCapped,
            cappedOteCents: result.cappedOteCents,
          },
        };
      }

      default:
        throw new Error(`Unsupported tax type: ${input.taxType}`);
    }
  }
}
```

#### R5: Tax Routes

**File:** `apps/api-gateway/src/routes/tax.ts`

```typescript
/**
 * Tax Calculation Routes
 */

import type { FastifyPluginAsync } from 'fastify';
import { requireAuth } from '../middleware/auth.js';
import { TaxCalculationService } from '../services/taxCalculationService.js';
import { z } from 'zod';

const CalculateTaxRequestSchema = z.object({
  taxType: z.enum(['PAYGW', 'GST', 'SUPER']),
  amountCents: z.number().int().positive(),
  effectiveDate: z.string().datetime(),
  options: z.object({
    payPeriod: z.enum(['WEEKLY', 'FORTNIGHTLY', 'MONTHLY', 'QUARTERLY']).optional(),
    claimsTaxFreeThreshold: z.boolean().optional(),
    isGstInclusive: z.boolean().optional(),
    gstCategory: z.string().optional(),
  }).optional(),
});

export const taxRoutes: FastifyPluginAsync = async (fastify) => {
  const service = new TaxCalculationService();

  /**
   * Calculate tax
   * POST /api/tax/calculate
   */
  fastify.post('/tax/calculate', async (request, reply) => {
    requireAuth(request);
    const body = CalculateTaxRequestSchema.parse(request.body);

    const result = await service.calculate({
      taxType: body.taxType,
      amountCents: body.amountCents,
      effectiveDate: new Date(body.effectiveDate),
      options: body.options,
    });

    return { calculation: result };
  });

  /**
   * Get available tax tables
   * GET /api/tax/tables
   */
  fastify.get('/tax/tables', async (request) => {
    requireAuth(request);

    const plugins = pluginLoader.list();
    return { plugins };
  });
};
```

### R6: Determinism Tests

**File:** `packages/shared/src/tax/paygwCalculator.test.ts`

Key test cases:
- Same inputs always produce same outputs
- Rounding is consistent (half up)
- Bracket transitions are correct
- Edge cases (zero, maximum, exact bracket boundaries)

### Phase R Acceptance Criteria

- [ ] PAYGW calculation matches ATO tax tables
- [ ] GST calculation handles inclusive/exclusive correctly
- [ ] Super calculation applies contribution cap
- [ ] All calculations are deterministic (verified by tests)
- [ ] API endpoints return correct results
- [ ] 40+ new tests passing

### Phase R Commit

```
feat(tax): implement Phase R - tax calculation engine

- Add PAYGW calculator with bracket-based withholding
- Add GST calculator (inclusive/exclusive modes)
- Add Super calculator with contribution cap
- Create unified TaxCalculationService
- Add tax calculation API routes
- Add 40 determinism tests

Closes G1 (complete)

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
```

---

## Phase S: Allocation Engine

**Duration:** 4-5 days
**Dependencies:** Phase R complete
**Closes Gaps:** G2, G7

### Objectives

1. Calculate expected tax holding allocations from source transactions
2. Enforce one-way tax holding account rules
3. Generate allocation recommendations
4. Track allocation history for audit

### Deliverables

#### S1: Allocation Service

**File:** `apps/api-gateway/src/services/allocationService.ts`

```typescript
/**
 * Allocation Service
 *
 * Calculates and manages tax holding allocations.
 *
 * The allocation engine:
 * 1. Analyzes source transactions (payroll, sales)
 * 2. Calculates expected tax obligations
 * 3. Recommends allocations to designated tax accounts
 * 4. Enforces one-way rules on tax accounts
 */

import type { PrismaClient } from '@prisma/client';
import { TaxCalculationService } from './taxCalculationService.js';
import { AuditLogService } from './auditLogService.js';

export interface AllocationRecommendation {
  taxType: 'PAYGW' | 'GST' | 'SUPER';
  sourceEntryIds: string[];
  expectedAmountCents: number;
  currentAllocatedCents: number;
  recommendedAllocationCents: number;
  targetAccountId: string;
  targetAccountCode: string;
}

export interface AllocationResult {
  periodId: string;
  calculatedAt: string;
  recommendations: AllocationRecommendation[];
  totalExpectedCents: number;
  totalAllocatedCents: number;
  totalGapCents: number;
  pluginId: string;
}

export interface ExecuteAllocationInput {
  periodId: string;
  allocations: Array<{
    taxType: string;
    amountCents: number;
    targetAccountId: string;
  }>;
  actorUserId: string;
  requestId?: string;
}

export class AllocationService {
  private taxService: TaxCalculationService;
  private auditService: AuditLogService;

  constructor(private prisma: PrismaClient) {
    this.taxService = new TaxCalculationService();
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Calculate recommended allocations for a period
   */
  async calculateAllocations(
    organisationId: string,
    periodId: string
  ): Promise<AllocationResult> {
    // Verify period exists and is open
    const period = await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    });

    if (!period) {
      throw new Error('Period not found');
    }

    // Get all ledger entries for period
    const entries = await this.prisma.ledgerEntry.findMany({
      where: { organisationId, periodId },
      include: { account: true },
    });

    // Get designated tax accounts
    const taxAccounts = await this.prisma.account.findMany({
      where: { organisationId, isDesignatedTaxAccount: true },
    });

    const paygwAccount = taxAccounts.find(a => a.code.includes('PAYGW'));
    const gstAccount = taxAccounts.find(a => a.code.includes('GST'));

    const recommendations: AllocationRecommendation[] = [];
    const effectiveDate = period.startDate;

    // Calculate PAYGW allocations from gross pay entries
    const grossPayEntries = entries.filter(e => e.entryType === 'PAYROLL_GROSS');
    let expectedPaygw = 0;
    const paygwSourceIds: string[] = [];

    for (const entry of grossPayEntries) {
      const result = await this.taxService.calculate({
        taxType: 'PAYGW',
        amountCents: Math.abs(entry.amountCents),
        effectiveDate,
        options: {
          payPeriod: period.periodType === 'MONTHLY' ? 'MONTHLY' : 'WEEKLY',
          claimsTaxFreeThreshold: true,
        },
      });
      expectedPaygw += result.taxAmountCents;
      paygwSourceIds.push(entry.id);
    }

    // Get current PAYGW allocations
    const currentPaygwAllocated = entries
      .filter(e => e.entryType === 'PAYGW_WITHHELD')
      .reduce((sum, e) => sum + e.amountCents, 0);

    if (paygwAccount) {
      recommendations.push({
        taxType: 'PAYGW',
        sourceEntryIds: paygwSourceIds,
        expectedAmountCents: expectedPaygw,
        currentAllocatedCents: currentPaygwAllocated,
        recommendedAllocationCents: Math.max(0, expectedPaygw - currentPaygwAllocated),
        targetAccountId: paygwAccount.id,
        targetAccountCode: paygwAccount.code,
      });
    }

    // Calculate GST allocations from sales entries
    const salesEntries = entries.filter(e =>
      e.entryType === 'GST_COLLECTED' || e.entryType === 'SALES_REVENUE'
    );

    let expectedGst = 0;
    const gstSourceIds: string[] = [];

    for (const entry of salesEntries) {
      if (entry.entryType === 'GST_COLLECTED') {
        // GST already calculated at point of sale
        expectedGst += entry.amountCents;
      } else if (entry.entryType === 'SALES_REVENUE') {
        // Need to calculate GST from revenue (if GST-inclusive)
        const result = await this.taxService.calculate({
          taxType: 'GST',
          amountCents: Math.abs(entry.amountCents),
          effectiveDate,
          options: { isGstInclusive: true },
        });
        expectedGst += result.taxAmountCents;
      }
      gstSourceIds.push(entry.id);
    }

    const currentGstAllocated = entries
      .filter(e => e.entryType === 'GST_COLLECTED')
      .reduce((sum, e) => sum + e.amountCents, 0);

    if (gstAccount) {
      recommendations.push({
        taxType: 'GST',
        sourceEntryIds: gstSourceIds,
        expectedAmountCents: expectedGst,
        currentAllocatedCents: currentGstAllocated,
        recommendedAllocationCents: Math.max(0, expectedGst - currentGstAllocated),
        targetAccountId: gstAccount.id,
        targetAccountCode: gstAccount.code,
      });
    }

    const totalExpected = recommendations.reduce((sum, r) => sum + r.expectedAmountCents, 0);
    const totalAllocated = recommendations.reduce((sum, r) => sum + r.currentAllocatedCents, 0);

    return {
      periodId,
      calculatedAt: new Date().toISOString(),
      recommendations,
      totalExpectedCents: totalExpected,
      totalAllocatedCents: totalAllocated,
      totalGapCents: totalExpected - totalAllocated,
      pluginId: 'au-2024',
    };
  }

  /**
   * Execute allocations (create ledger entries)
   */
  async executeAllocations(
    organisationId: string,
    input: ExecuteAllocationInput
  ): Promise<{ entriesCreated: number }> {
    const period = await this.prisma.period.findFirst({
      where: { id: input.periodId, organisationId },
    });

    if (!period) {
      throw new Error('Period not found');
    }

    if (period.status === 'LOCKED') {
      throw new Error('Cannot allocate to locked period');
    }

    let entriesCreated = 0;

    for (const allocation of input.allocations) {
      // Verify target account is designated tax account
      const account = await this.prisma.account.findFirst({
        where: { id: allocation.targetAccountId, organisationId },
      });

      if (!account?.isDesignatedTaxAccount) {
        throw new Error(`Account ${allocation.targetAccountId} is not a designated tax account`);
      }

      // Create allocation entry
      const entry = await this.prisma.ledgerEntry.create({
        data: {
          organisationId,
          accountId: allocation.targetAccountId,
          periodId: input.periodId,
          entryType: allocation.taxType === 'PAYGW' ? 'PAYGW_WITHHELD' : 'GST_COLLECTED',
          amountCents: allocation.amountCents,
          description: `Allocation for ${allocation.taxType}`,
          idempotencyKey: `allocation_${input.periodId}_${allocation.taxType}_${Date.now()}`,
        },
      });

      // Audit the allocation
      await this.auditService.emitAuditEvent({
        organisationId,
        entityType: 'Allocation',
        entityId: entry.id,
        action: 'CREATE',
        actorUserId: input.actorUserId,
        requestId: input.requestId,
        metadata: {
          taxType: allocation.taxType,
          amountCents: allocation.amountCents,
          targetAccountId: allocation.targetAccountId,
        },
      });

      entriesCreated++;
    }

    return { entriesCreated };
  }

  /**
   * Validate tax account withdrawal (enforce one-way rule)
   */
  async validateTaxAccountWithdrawal(
    organisationId: string,
    accountId: string,
    amountCents: number,
    entryType: string
  ): Promise<{ allowed: boolean; reason?: string }> {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId, organisationId },
    });

    if (!account?.isDesignatedTaxAccount) {
      return { allowed: true };  // Not a tax account, allow
    }

    // Only BAS_PAYMENT entries can withdraw from tax accounts
    if (entryType !== 'BAS_PAYMENT' && amountCents < 0) {
      return {
        allowed: false,
        reason: 'Only BAS payments can withdraw from designated tax accounts',
      };
    }

    return { allowed: true };
  }
}
```

#### S2: Allocation Routes

**File:** `apps/api-gateway/src/routes/allocations.ts`

#### S3: Enhanced Ledger Validation

Update `ledgerService.ts` to call `AllocationService.validateTaxAccountWithdrawal()` before posting entries to tax accounts.

### Phase S Acceptance Criteria

- [ ] Allocation recommendations calculated correctly
- [ ] One-way tax account rules enforced
- [ ] Allocations create proper ledger entries
- [ ] All allocations are audited
- [ ] 25+ new tests passing

### Phase S Commit

```
feat(allocation): implement Phase S - allocation engine

- Add AllocationService with tax obligation calculation
- Enforce one-way designated tax account rules
- Add allocation execution with audit trail
- Integrate with ledger posting validation
- Add 25 new tests

Closes G2, G7

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
```

---

## Phase T: Reconciliation Engine

**Duration:** 4-5 days
**Dependencies:** Phase S complete
**Closes Gaps:** G3

### Objectives

1. Compare expected allocations vs actual account balances
2. Generate variance reports
3. Block period locking if variances exceed threshold
4. Provide reconciliation history

### Deliverables

#### T1: Reconciliation Service

**File:** `apps/api-gateway/src/services/reconciliationService.ts`

```typescript
/**
 * Reconciliation Service
 *
 * Compares expected tax obligations against actual allocations.
 *
 * The reconciliation engine:
 * 1. Gets expected allocations from AllocationService
 * 2. Gets actual balances from designated tax accounts
 * 3. Calculates variances
 * 4. Determines if period can be locked
 */

import type { PrismaClient } from '@prisma/client';
import { AllocationService } from './allocationService.js';
import { LedgerService } from './ledgerService.js';

export interface ReconciliationVariance {
  taxType: string;
  accountId: string;
  accountCode: string;
  expectedCents: number;
  actualCents: number;
  varianceCents: number;
  variancePercent: number;
  status: 'MATCHED' | 'UNDER' | 'OVER';
}

export interface ReconciliationResult {
  periodId: string;
  reconciledAt: string;
  status: 'BALANCED' | 'UNBALANCED';
  canLock: boolean;
  variances: ReconciliationVariance[];
  totalExpectedCents: number;
  totalActualCents: number;
  totalVarianceCents: number;
  thresholdPercent: number;
}

export interface ReconciliationConfig {
  varianceThresholdPercent: number;  // e.g., 0.01 = 1%
  allowOverAllocation: boolean;
}

const DEFAULT_CONFIG: ReconciliationConfig = {
  varianceThresholdPercent: 0.01,  // 1% variance allowed
  allowOverAllocation: true,        // Over-allocation is OK
};

export class ReconciliationService {
  private allocationService: AllocationService;
  private ledgerService: LedgerService;

  constructor(
    private prisma: PrismaClient,
    private config: ReconciliationConfig = DEFAULT_CONFIG
  ) {
    this.allocationService = new AllocationService(prisma);
    this.ledgerService = new LedgerService(prisma);
  }

  /**
   * Reconcile a period
   */
  async reconcilePeriod(
    organisationId: string,
    periodId: string
  ): Promise<ReconciliationResult> {
    // Get expected allocations
    const allocations = await this.allocationService.calculateAllocations(
      organisationId,
      periodId
    );

    // Get actual balances from tax accounts
    const taxAccounts = await this.prisma.account.findMany({
      where: { organisationId, isDesignatedTaxAccount: true },
    });

    const variances: ReconciliationVariance[] = [];
    let totalExpected = 0;
    let totalActual = 0;

    for (const recommendation of allocations.recommendations) {
      const actualBalance = await this.ledgerService.recomputeAccountBalanceCents(
        organisationId,
        recommendation.targetAccountId,
        periodId
      );

      const varianceCents = actualBalance - recommendation.expectedAmountCents;
      const variancePercent = recommendation.expectedAmountCents > 0
        ? varianceCents / recommendation.expectedAmountCents
        : 0;

      let status: 'MATCHED' | 'UNDER' | 'OVER' = 'MATCHED';
      if (varianceCents < 0) status = 'UNDER';
      else if (varianceCents > 0) status = 'OVER';

      variances.push({
        taxType: recommendation.taxType,
        accountId: recommendation.targetAccountId,
        accountCode: recommendation.targetAccountCode,
        expectedCents: recommendation.expectedAmountCents,
        actualCents: actualBalance,
        varianceCents,
        variancePercent,
        status,
      });

      totalExpected += recommendation.expectedAmountCents;
      totalActual += actualBalance;
    }

    const totalVariance = totalActual - totalExpected;
    const totalVariancePercent = totalExpected > 0 ? totalVariance / totalExpected : 0;

    // Determine if period can be locked
    let canLock = true;
    let status: 'BALANCED' | 'UNBALANCED' = 'BALANCED';

    for (const v of variances) {
      // Under-allocation is never allowed
      if (v.status === 'UNDER') {
        const underPercent = Math.abs(v.variancePercent);
        if (underPercent > this.config.varianceThresholdPercent) {
          canLock = false;
          status = 'UNBALANCED';
        }
      }

      // Over-allocation check
      if (v.status === 'OVER' && !this.config.allowOverAllocation) {
        const overPercent = v.variancePercent;
        if (overPercent > this.config.varianceThresholdPercent) {
          canLock = false;
          status = 'UNBALANCED';
        }
      }
    }

    return {
      periodId,
      reconciledAt: new Date().toISOString(),
      status,
      canLock,
      variances,
      totalExpectedCents: totalExpected,
      totalActualCents: totalActual,
      totalVarianceCents: totalVariance,
      thresholdPercent: this.config.varianceThresholdPercent,
    };
  }

  /**
   * Check if period can be locked (quick check)
   */
  async canLockPeriod(
    organisationId: string,
    periodId: string
  ): Promise<{ canLock: boolean; reason?: string }> {
    const result = await this.reconcilePeriod(organisationId, periodId);

    if (!result.canLock) {
      const underAllocated = result.variances
        .filter(v => v.status === 'UNDER')
        .map(v => `${v.taxType}: ${Math.abs(v.varianceCents / 100).toFixed(2)} under`)
        .join(', ');

      return {
        canLock: false,
        reason: `Period has under-allocated tax accounts: ${underAllocated}`,
      };
    }

    return { canLock: true };
  }
}
```

#### T2: Reconciliation Routes

**File:** `apps/api-gateway/src/routes/reconciliation.ts`

#### T3: Period Lock Integration

Update period locking to optionally require reconciliation check:

```typescript
// In periodsRoutes, POST /periods/:id/lock
const reconciliationService = new ReconciliationService(fastify.prisma);
const canLock = await reconciliationService.canLockPeriod(auth.organisationId, id);

if (!canLock.canLock) {
  const forceParam = (request.query as any).force === 'true';
  if (!forceParam) {
    reply.status(422);
    return {
      error: 'Unprocessable Entity',
      message: canLock.reason,
      hint: 'Add ?force=true to lock anyway (not recommended)',
    };
  }
}
```

### Phase T Acceptance Criteria

- [ ] Reconciliation compares expected vs actual correctly
- [ ] Variance thresholds are configurable
- [ ] Under-allocation blocks period locking
- [ ] Reconciliation results are deterministic
- [ ] 20+ new tests passing

### Phase T Commit

```
feat(reconciliation): implement Phase T - reconciliation engine

- Add ReconciliationService with variance calculation
- Integrate reconciliation check with period locking
- Add configurable variance thresholds
- Add 20 new tests

Closes G3

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
```

---

## Phase U: Webapp Foundation

**Duration:** 5-7 days
**Dependencies:** Phase T complete
**Closes Gaps:** G6 (foundation)

### Objectives

1. Set up webapp project structure
2. Configure API client
3. Implement authentication flow
4. Create shared layout and navigation
5. Implement dashboard page

### Deliverables

#### U1: Project Setup

```bash
apps/webapp/
├── src/
│   ├── api/              # API client
│   │   ├── client.ts
│   │   └── hooks/        # React Query hooks
│   ├── components/
│   │   ├── ui/           # shadcn/ui components
│   │   ├── layout/       # Layout components
│   │   └── shared/       # Shared components
│   ├── pages/
│   │   ├── dashboard/
│   │   ├── periods/
│   │   ├── ledger/
│   │   └── evidence/
│   ├── lib/
│   │   └── utils.ts
│   ├── App.tsx
│   └── main.tsx
├── package.json
├── vite.config.ts
├── tailwind.config.ts
└── tsconfig.json
```

#### U2: API Client

**File:** `apps/webapp/src/api/client.ts`

```typescript
import { z } from 'zod';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export class ApiClient {
  private organisationId: string;
  private userId: string;

  constructor(organisationId: string, userId: string) {
    this.organisationId = organisationId;
    this.userId = userId;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Organisation-Id': this.organisationId,
        'X-User-Id': this.userId,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'API request failed');
    }

    return response.json();
  }

  // Periods
  async listPeriods() {
    return this.request<{ periods: Period[] }>('GET', '/api/periods');
  }

  async lockPeriod(periodId: string) {
    return this.request('POST', `/api/periods/${periodId}/lock`);
  }

  // Ledger
  async listEntries(periodId: string) {
    return this.request('GET', `/api/periods/${periodId}/ledger/entries`);
  }

  // Evidence
  async generateEvidence(periodId: string) {
    return this.request('POST', '/api/evidence/generate', { periodId });
  }

  // Reconciliation
  async reconcilePeriod(periodId: string) {
    return this.request('GET', `/api/periods/${periodId}/reconciliation`);
  }

  // Allocations
  async calculateAllocations(periodId: string) {
    return this.request('GET', `/api/periods/${periodId}/allocations`);
  }
}
```

#### U3: Dashboard Page

**File:** `apps/webapp/src/pages/dashboard/Dashboard.tsx`

### Phase U Acceptance Criteria

- [ ] Webapp builds and runs
- [ ] API client connects to backend
- [ ] Dashboard displays period summary
- [ ] Navigation works
- [ ] 10+ E2E tests passing

---

## Phase V: Webapp Features

**Duration:** 5-7 days
**Dependencies:** Phase U complete
**Closes Gaps:** G6 (complete)

### Objectives

1. Period list and detail pages
2. Ledger view with filtering
3. Evidence download
4. Allocation view
5. Reconciliation view

### Deliverables

- Period list page with status badges
- Period detail with lock/reopen actions
- Ledger entries table with sorting
- Evidence pack download button
- Allocation recommendations view
- Reconciliation variance display

### Phase V Acceptance Criteria

- [ ] All core pages implemented
- [ ] Lock/unlock flow works end-to-end
- [ ] Evidence download works
- [ ] Reconciliation displayed correctly
- [ ] 20+ E2E tests passing

---

## Phase W: Integration + Polish

**Duration:** 4-5 days
**Dependencies:** Phase V complete

### Objectives

1. End-to-end integration testing
2. Performance optimization
3. Error handling improvements
4. Demo mode toggle

### Deliverables

- Golden path E2E test suite
- Performance benchmarks
- Improved error messages
- Demo mode with watermark

---

## Phase X: Operations + Documentation

**Duration:** 3-4 days
**Dependencies:** Phase W complete
**Closes Gaps:** G8

### Objectives

1. Backup/restore runbooks
2. Deployment guide
3. User guide
4. Complete API documentation

### Deliverables

- `docs/runbooks/BACKUP_RESTORE_RUNBOOK.md`
- `docs/operations/deployment.md`
- `docs/USER_GUIDE.md`
- OpenAPI specification

---

## Summary

### Total Timeline: 8 Weeks

| Week | Phase | Focus | Gap Closed |
|------|-------|-------|------------|
| 1-2 | Q | Plugin System + Tax Types | G4 partial |
| 2-3 | R | Tax Calculation Engine | G1 |
| 3-4 | S | Allocation Engine | G2, G7 |
| 4-5 | T | Reconciliation Engine | G3 |
| 5-6 | U | Webapp Foundation | G6 partial |
| 6-7 | V | Webapp Features | G6 complete |
| 7-8 | W | Integration + Polish | — |
| 8 | X | Operations + Docs | G8 |

### Test Count Projection

| After Phase | Total Tests |
|-------------|-------------|
| Q | 270 |
| R | 310 |
| S | 335 |
| T | 355 |
| U | 365 |
| V | 385 |
| W | 400 |
| X | 410 |

### Final State

Upon completion of Phase X:

- **Compliance Score:** 100%
- **All 12 Pillars:** ≥4/5
- **All Critical Gaps:** Closed
- **Test Count:** 400+
- **Documentation:** Complete

The system will be a fully functional Phase 1 – Compliance Core prototype demonstrating:

1. Tax calculation from source transactions
2. Automated allocation to tax holding accounts
3. Reconciliation with variance reporting
4. Evidence pack generation and verification
5. Full audit trail
6. Web-based user interface
