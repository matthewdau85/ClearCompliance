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
│   ├── types.ts           # Plugin interface definitions
│   ├── loader.ts          # Plugin loader and registry
│   ├── index.ts           # Public exports
│   └── au-2024/           # Australia 2024-25 plugin
│       └── index.ts       # Plugin implementation
├── package.json
└── tsconfig.json
```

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
import { pluginLoader, au2024Plugin } from '@clearcompliance/plugins';

// Register a plugin
pluginLoader.register(au2024Plugin);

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

### AU 2024-25 (au-2024)

Australia 2024-25 tax year plugin.

| Property | Value |
|----------|-------|
| Effective | 1 July 2024 - 30 June 2025 |
| Tax Types | PAYGW, GST, SUPER |
| GST Rate | 10% |
| Super Rate | 11.5% |
| Max Super Base | $62,090/quarter |

**IMPORTANT**: This plugin contains mock data for prototype demonstration. Production systems must use ATO-published tables from NAT 1004.

### PAYGW Tables

Scale 2 (with tax-free threshold) tables available for:
- Weekly (`PAYGW_WEEKLY_SCALE2_2024`)
- Fortnightly (`PAYGW_FORTNIGHTLY_SCALE2_2024`)
- Monthly (`PAYGW_MONTHLY_SCALE2_2024`)

### Statutory Dates

Key compliance deadlines included:
- BAS quarterly due dates
- Super quarterly due dates
- PAYGW annual summary due date

## Creating a New Plugin

1. Create plugin directory: `packages/plugins/src/<jurisdiction>-<year>/`

2. Define tax tables, GST config, and super config

3. Compute checksums:
```typescript
import { sha256, canonicalJson } from '@clearcompliance/shared';

const checksums = {
  paygwTables: sha256(canonicalJson(paygwTables)),
  gstConfig: sha256(canonicalJson(gstConfig)),
  superConfig: sha256(canonicalJson(superConfig)),
};
```

4. Create manifest with checksums

5. Export plugin from `packages/plugins/src/index.ts`

6. Add tests verifying checksum integrity

## Usage Example

```typescript
import { pluginLoader, au2024Plugin } from '@clearcompliance/plugins';

// Initialize plugins (typically at app startup)
pluginLoader.register(au2024Plugin);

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
