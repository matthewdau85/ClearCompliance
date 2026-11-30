# Plugin Specification

**Version:** 1.0
**Phase:** Q (Plugin System + Tax Type Foundation)
**Status:** Implemented

## Overview

The plugin system provides versioned regulatory knowledge for ClearCompliance. Plugins encapsulate tax tables, GST rules, superannuation rates, and statutory dates for a specific jurisdiction and time period.

## Design Principles

1. **Determinism**: Same plugin version + same inputs = identical outputs
2. **Integrity**: Checksums verify plugin data hasn't been tampered with
3. **Isolation**: Plugins are self-contained with no external dependencies
4. **Versioning**: Multiple plugins can coexist for different tax years

## Architecture

```
packages/plugins/
├── src/
│   ├── types.ts           # Plugin interface definitions (+ YearPluginData)
│   ├── engine.ts          # One engine: buildPlugin() turns year data into a Plugin
│   ├── data/              # Per-year data only — no logic, no checksums
│   │   ├── index.ts       # Registry: AU_YEAR_DATA (one entry per year)
│   │   ├── au-2021.ts     # Australia 2021-22 numbers
│   │   ├── au-2022.ts     # Australia 2022-23 numbers
│   │   ├── au-2023.ts     # Australia 2023-24 numbers
│   │   ├── au-2024.ts     # Australia 2024-25 numbers
│   │   └── au-2025.ts     # Australia 2025-26 numbers (+ marginal STSL tables)
│   ├── loader.ts          # Plugin loader and registry (+ registerAuYearPlugins)
│   ├── index.ts           # Public exports
│   └── au-2024/           # Australia 2024-25 plugin (thin shim over data/)
│       └── index.ts       # Re-exports buildPlugin(au2024Data) + named data exports
├── package.json
└── tsconfig.json
```

One engine, one loader, data per year. Before the consolidation each
`au-YYYY/index.ts` was a ~500-line near-copy of the others (same checksum
builder, same plugin assembly, only the numbers differed). The numbers now
live in `data/au-YYYY.ts` as `YearPluginData`; `buildPlugin()` in `engine.ts`
is the only place that computes checksums and assembles a `Plugin`, and
`registerAuYearPlugins()` in `loader.ts` is the one call that registers every
year. Each `au-YYYY/index.ts` is a thin shim keeping the old import path and
named exports working unchanged. Behaviour is pinned by the per-year tests
and the conformance tests, which are unchanged — the engine-built plugins
are deep-equal to the old modules, including checksums.

## Plugin Interface

### PluginManifest

Every plugin must have a manifest with:

| Field | Type | Description |
|-------|------|-------------|
| id | string | Unique identifier, e.g., "au-2024" |
| name | string | Human-readable name |
| version | string | Semantic version (SemVer) |
| jurisdiction | string | Jurisdiction code, e.g., "AU" |
| effectiveFrom | string | ISO date when plugin becomes effective |
| effectiveTo | string \| null | ISO date when plugin expires (null = current) |
| taxTypes | TaxType[] | Supported tax types |
| checksums | object | SHA-256 checksums of plugin data |

### TaxTable

Tax tables contain brackets for tax calculation:

| Field | Type | Description |
|-------|------|-------------|
| taxType | TaxType | Tax type this table applies to |
| tableId | string | Unique table identifier |
| description | string | Human-readable description |
| effectiveFrom | string | ISO date when table is effective |
| effectiveTo | string \| null | ISO date when table expires |
| payPeriod | PayPeriod | Pay period (WEEKLY, FORTNIGHTLY, MONTHLY) |
| brackets | TaxBracket[] | Tax brackets ordered by minCents |

### TaxBracket

Tax brackets define the calculation formula:

| Field | Type | Description |
|-------|------|-------------|
| minCents | number | Minimum gross amount (inclusive) |
| maxCents | number \| null | Maximum gross amount (null = no limit) |
| rate | number | Tax rate as decimal (0.19 = 19%) |
| fixedCents | number | Fixed tax amount to add |
| formula | string | Optional formula description |

**Calculation Formula:**
```
tax = fixedCents + ((grossCents - minCents) * rate)
```

### GstConfig

GST configuration for a jurisdiction:

| Field | Type | Description |
|-------|------|-------------|
| standardRate | number | Standard GST rate (0.10 = 10%) |
| reducedRates | GstReducedRate[] | Reduced rate categories |
| exemptions | string[] | Exempt categories |
| registrationThresholdCents | number | GST registration threshold |

### SuperConfig

Superannuation Guarantee configuration:

| Field | Type | Description |
|-------|------|-------------|
| guaranteeRate | number | SG rate (0.115 = 11.5%) |
| maxContributionBaseCents | number | Maximum contribution base per quarter |
| effectiveFrom | string | ISO date when rate is effective |

## Plugin Loader

The `PluginLoader` class manages plugin registration and retrieval:

```typescript
import { pluginLoader, registerAuYearPlugins } from '@clearcompliance/plugins';

// Register every AU tax-year plugin (one call)
registerAuYearPlugins();

// Get plugin by ID
const plugin = pluginLoader.get('au-2024');

// Get effective plugin for a date
const plugin = pluginLoader.getEffective('AU', new Date('2024-08-15'));

// List all registered plugins
const manifests = pluginLoader.list();
```

### Validation

On registration, the loader validates:

1. **Manifest completeness**: All required fields present
2. **Date format**: YYYY-MM-DD format
3. **Date range**: effectiveTo >= effectiveFrom
4. **Checksums**: SHA-256 of plugin data matches manifest

If validation fails, `PluginLoadError` is thrown.

## Checksum Verification

Plugin data integrity is verified using SHA-256 checksums of canonical JSON:

```typescript
import { sha256, canonicalJson } from '@clearcompliance/shared';

// Compute checksum
const checksum = sha256(canonicalJson(plugin.paygwTables));

// Verify
if (checksum !== plugin.manifest.checksums.paygwTables) {
  throw new Error('Checksum mismatch');
}
```

Checksums are computed for:
- `paygwTables`: All PAYGW tax tables
- `gstConfig`: GST configuration
- `superConfig`: Superannuation configuration

## Available Plugins

### AU tax years (au-2021 … au-2025)

Australia tax-year plugins, one per year. Each is data in `data/au-YYYY.ts`
built by the one engine (`buildPlugin()`); see the per-year module headers
for the ATO sources (PAYGW NAT 1004 Schedule 1, STSL Schedule 8, HELP
repayment thresholds, SG rates).

| Plugin | Effective | SG rate | Max super base / quarter |
|----------|-----------|---------|--------------------------|
| au-2021 | 1 Jul 2021 – 30 Jun 2022 | 10% | $58,920 |
| au-2022 | 1 Jul 2022 – 30 Jun 2023 | 10.5% | $60,220 |
| au-2023 | 1 Jul 2023 – 30 Jun 2024 | 11% | $62,270 |
| au-2024 | 1 Jul 2024 – 30 Jun 2025 | 11.5% | $65,070 |
| au-2025 | 1 Jul 2025 – 30 Jun 2026 | 12% | $62,500 |

All years: GST 10%, FBT 47%, Medicare Levy 2%. 2025-26 adds marginal STSL
coefficient tables (`stslCoefficientTables`, y = ax − b, from 1 Sep 2025)
alongside the legacy flat-rate STSL tables, and PAYGI quarterly due dates.

**Note:** the numbers are transcribed from ATO publications (see the source
comments in each `data/au-YYYY.ts`). They are not mock data — the per-year
and conformance tests assert ATO-published values. Production use still
needs the usual verification against the ATO source for the year in use.

### PAYGW Tables

Scale 1 (no tax-free threshold) and Scale 2 (tax-free threshold claimed)
coefficient tables are weekly tables (`coefficientTables`, y = ax − b);
period conversion is handled by the calculator. 2025-26 adds marginal STSL
coefficient tables (`stslCoefficientTables`).

### Statutory Dates

Key compliance deadlines included:
- BAS quarterly due dates
- Super quarterly due dates
- PAYGW annual summary due date

## Creating a New Plugin

A new tax year is data, not code:

1. Copy `packages/plugins/src/data/au-2025.ts` to `packages/plugins/src/data/au-YYYY.ts`
   and replace the numbers with the new year's ATO-published values
   (PAYGW Scales 1/2 — plus Scales 3/4/5 if the year needs them, as extra
   entries in `coefficientTables` — STSL rates, HELP brackets, SG, Medicare,
   PAYGI, FTC, WET, LCT, penalty config, statutory dates). Keep the source
   comments so the numbers stay traceable to the ATO publication.
2. Update the `manifest` block in the data file (id, name, version,
   effective dates, taxTypes).
3. Add one line to `packages/plugins/src/data/index.ts` (`AU_YEAR_DATA`).
4. Add a thin shim `packages/plugins/src/au-YYYY/index.ts` (copy
   `au-2025/index.ts`, replacing the year and the data import) so the old
   import path keeps working, and export the plugin from
   `packages/plugins/src/index.ts`.
5. Add a per-year test `packages/plugins/src/au-YYYY/index.test.ts` (copy
   `au-2025/index.test.ts`) asserting the new year's values and checksums.

No engine or loader change is needed: `buildPlugin()` computes the
checksums and `registerAuYearPlugins()` picks the new year up from the
registry. The old per-year-code approach (a ~500-line copy of another year's
module) is frozen — do not copy a whole module to add a year.

Checksums are computed by the engine, never hand-written:

```typescript
// engine.ts — computePluginChecksums()
const checksums = {
  paygwTables: sha256(canonicalJson(coefficientTables)),
  gstConfig: sha256(canonicalJson(gstConfig)),
  superConfig: sha256(canonicalJson(superConfig)),
  // ... plus stslTables when the year has stslCoefficientTables
};
```

## Usage Example

```typescript
import { pluginLoader, registerAuYearPlugins } from '@clearcompliance/plugins';

// Initialize plugins (typically at app startup)
registerAuYearPlugins();

// Get plugin for calculation
function calculatePaygw(grossCents: number, payDate: Date) {
  const plugin = pluginLoader.getEffective('AU', payDate);
  if (!plugin) {
    throw new Error('No plugin found for date');
  }

  // Find appropriate table
  const table = plugin.paygwTables.find(
    t => t.payPeriod === 'WEEKLY' && t.tableId.includes('SCALE2')
  );

  // Find bracket
  const bracket = table.brackets.findLast(b => grossCents >= b.minCents);

  // Calculate
  const excess = grossCents - bracket.minCents;
  const tax = bracket.fixedCents + Math.round(excess * bracket.rate);

  return { grossCents, taxCents: tax, netCents: grossCents - tax };
}
```

## Testing

Plugin tests verify:

1. **Manifest validity**: All required fields present and valid
2. **Checksum integrity**: Computed checksums match manifest
3. **Table structure**: Brackets are contiguous and complete
4. **Determinism**: Same inputs produce same outputs
5. **Date ranges**: Effective dates are valid

Run tests:
```bash
pnpm test --filter @clearcompliance/plugins
```

## Security Considerations

1. **Checksum verification**: Always verify before using plugin data
2. **Source trust**: Only use plugins from trusted sources
3. **Version pinning**: Lock plugin versions in production
4. **Audit trail**: Log plugin ID used for each calculation

## Future Enhancements

- File-based plugin loading
- Remote plugin registry
- Plugin hot-reloading
- Scale 1 (no tax-free threshold) tables
- HELP/HECS debt calculations
- FBT calculations
- Additional jurisdictions (NZ, etc.)
