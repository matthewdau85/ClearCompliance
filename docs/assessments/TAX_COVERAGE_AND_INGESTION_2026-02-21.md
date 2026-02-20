# Federal Tax Coverage & Ingestion Mechanics — ClearCompliance

> **Date:** 2026-02-21
> **Scope:** Tax type coverage across all plugins, data ingestion pathways, sweep configuration

---

## 1. Federal Tax Coverage

ClearCompliance supports **10 tax types** across 5 financial year plugins (`au-2021` through `au-2025`). Each plugin is a self-contained, SHA-256 checksummed data package with effective date routing.

### Tax Type Summary

| Tax Type | Calculator | Key Details |
|----------|-----------|-------------|
| **PAYGW** | NAT 1004 coefficient formula (`y = ax - b`) | Scale 1, Scale 2, HELP/SFSS/STSL debt loading, weekly/fortnightly/monthly conversion |
| **GST** | Standard 10% rate | Inclusive/exclusive, exempt supplies, BAS field mapping (1A/1B) |
| **Superannuation** | 11.5% SG rate (FY2025) | Max contribution base capping, quarterly frequency |
| **FBT** | 47% rate | Type 1 (2.0802 gross-up) and Type 2 (1.8868 gross-up) |
| **PAYG Instalments** | Rate method + amount method | GDP uplift factor, quarterly/annual |
| **Medicare Levy** | 2% rate | Shade-in formula for low-income threshold |
| **Fuel Tax Credits** | Per-litre rate | Road/off-road distinction, plugin-defined rates |
| **Wine Equalisation Tax** | 29% rate | Producer rebate cap |
| **Luxury Car Tax** | 33% above threshold | Fuel-efficient threshold variant |
| **Payroll Tax** | 8 state/territory jurisdictions | NSW, VIC, QLD, SA, WA, TAS, NT, ACT — each with unique rates and thresholds |

### Calculation Principles

- **Integer cents arithmetic** throughout — prevents floating-point rounding errors
- **Deterministic** — same inputs produce the same outputs, every time
- **ATO NAT 1004 coefficients** — not approximations or lookup tables; the exact published formula
- **Period conversion** uses ATO's exact multiplier: `monthly = (grossDollars * 3) / 13` (not `/12`)
- **Audit trail** — `PaygwResult` carries `tableId` and `coefficientIndex` for exact reproduction
- **Plugin-versioned rates** — new financial year = new plugin, zero code changes

### Plugin Architecture

Each plugin contains:
```
PluginManifest {
  version: semver
  jurisdiction: 'AU'
  effectiveFrom: '2024-07-01'
  effectiveTo: '2025-06-30'
  checksums: {
    coefficientTables: sha256,
    gstConfig: sha256,
    superConfig: sha256,
    fbtConfig: sha256,
    medicareLevyConfig: sha256,
    paygiConfig: sha256,
    ftcConfig: sha256,
    wetConfig: sha256,
    lctConfig: sha256,
    payrollTaxConfig: sha256,
    penaltyConfig: sha256
  }
}
```

`PluginLoader.getEffective(jurisdiction, date)` resolves the correct plugin for a given calculation date automatically.

### BAS Field Mapping

Ledger entries map to BAS fields:

| BAS Field | Source | Ledger Entry Type |
|-----------|--------|-------------------|
| W1 (Total salary and wages) | Payroll gross | `PAYROLL_GROSS` |
| W2 (Amount withheld) | PAYGW withheld | `PAYGW_WITHHELD` |
| 1A (GST on sales) | GST collected | `GST_COLLECTED` |
| 1B (GST on purchases) | GST paid | `GST_PAID` |
| T1-T4 (PAYG Instalment) | Calculated | Via allocation |
| 5A/5B, 6A/6B (FBT) | FBT amounts | Via allocation |
| 7C (Fuel tax credits) | FTC amounts | Via allocation |

14-field manual override capability for accountant adjustments: G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C.

### Payroll Tax Jurisdictions

| Jurisdiction | Rate | Tax-Free Threshold |
|-------------|------|-------------------|
| NSW | 5.45% | $1,200,000 |
| VIC | 4.85% | $700,000 |
| QLD | 4.75% | $1,300,000 |
| SA | 4.95% | $1,500,000 |
| WA | 5.50% | $1,000,000 |
| TAS | 4.00% | $1,250,000 |
| NT | 5.50% | $1,500,000 |
| ACT | 6.85% | $2,000,000 |

Rates and thresholds are plugin-versioned per financial year.

---

## 2. Ingestion Mechanics

Data flows into ClearCompliance through **three pathways**:

### Path 1: Manual Ledger Entry

**Endpoints:**
- `POST /v1/ledger/entries` — single entry with idempotency key
- `POST /v1/ledger/entries/batch` — bulk entries

**Key properties:**
- Entries are immutable (append-only, Prisma middleware enforced)
- Each entry requires a `LedgerEntryType` (one of 8: `PAYROLL_GROSS`, `PAYGW_WITHHELD`, `GST_COLLECTED`, `GST_PAID`, `SUPER_CONTRIBUTION`, `FBT_LIABILITY`, `ADJUSTMENT`, `BAS_PAYMENT`)
- Hash-chained via `AuditLog` on creation
- Idempotency key prevents duplicates on retry
- Wrapped in `$transaction` (atomic with idempotency check)

### Path 2: Connector Sync (Per-Integration)

**Endpoint:** `POST /v1/integrations/:id/sync`

**Flow:**
1. Fetches transactions from the connector (Xero, MYOB, bank feed, etc.)
2. `TransactionImportService` processes each transaction
3. Deduplicates via idempotency key: `connector:${integrationId}:${transaction.externalId}`
4. Creates ledger entries in a `$transaction`
5. Updates `ConnectorIntegration.lastSyncAt`

**Supported connectors (17 total):**

| Category | Connectors |
|----------|------------|
| Accounting Software | Xero, MYOB, QuickBooks, Reckon |
| Bank Feeds | ANZ, CBA, Westpac, NAB, Basiq |
| Payroll Systems | KeyPay, Employment Hero |
| ATO Services | ATO STP, ATO BAS |
| Payment Gateways | PayTo (NPP) |

**Authentication methods:** OAuth 2.0, API Key, Machine Credential (X.509). Credentials encrypted with AES-256-GCM.

### Path 3: Auto-Ingest Sweep (All Integrations at Once)

**Endpoint:** `POST /v1/ingest-sweep/trigger` (on-demand)

**Also triggered by:** `SchedulerService` on a configurable frequency

**Implementation:** `IngestSweepService.runForOrg()` — two-phase pipeline:

**Phase 1 — Sync:**
1. Iterates all `CONNECTED` integrations for the org
2. Calls each connector's `fetchTransactions()` since `lastSyncAt`
3. Imports via `TransactionImportService` (same dedup as Path 2)
4. Records per-integration result (success/fail/count)

**Phase 2 — Allocate:**
1. Runs `AllocationService.autoAllocate()` for each open period
2. Distributes tax amounts to designated accounts based on entry types
3. Uses deterministic idempotency keys: `allocation:${orgId}:${periodId}:${taxType}:${runId}`
4. Creates allocation ledger entries in designated tax accounts

**Pipeline properties:**
- Creates `IngestSweepLog` record per run: status (`COMPLETED`/`PARTIAL`/`FAILED`), counts, errors
- Uses `runWithTenantContext()` for AsyncLocalStorage isolation
- Batch mode: up to 5 orgs processed in parallel via `runAll()`
- Eligibility check: `isDue(lastIngestAt, sweepFrequency)` — respects per-org frequency

**Error handling:**
- Phase 1 failures are per-integration (one connector failing doesn't block others)
- Phase 2 failures push to `errors[]` but don't roll back Phase 1 entries
- Status logic: all succeed = `COMPLETED`, some fail = `PARTIAL`, all fail = `FAILED`
- Connector auth expiry detected by error message pattern matching (updates integration to `EXPIRED`)

---

## 3. On-Demand Ingestion from Settings

### Org Settings That Control Ingestion

| Setting | Type | Description |
|---------|------|-------------|
| `autoIngestEnabled` | `boolean` | Enables/disables the scheduled sweep |
| `sweepFrequency` | `'HOURLY' \| 'DAILY' \| 'WEEKLY'` | Controls scheduler trigger frequency |
| `lastIngestAt` | `DateTime` | Tracks when the org was last swept |

**Endpoint:** `PATCH /v1/org-settings` — updates these via `useUpdateOrgSettings` hook.

### Scheduled vs On-Demand

| Trigger | Frequency Check | Endpoint |
|---------|----------------|----------|
| **Scheduled** (SchedulerService) | Respects `sweepFrequency` and `lastIngestAt` | Internal — `IngestSweepService.runAll()` |
| **On-demand** (user-initiated) | **Bypasses** frequency check — always runs immediately | `POST /v1/ingest-sweep/trigger` |

The on-demand trigger ignores `sweepFrequency` and `lastIngestAt` — it always runs immediately. This allows users to force a fresh sync regardless of schedule.

### Configuration Points

**Startup Wizard (Step 3 — "Auto-Ingest"):**
- Configures `autoIngestEnabled` and `sweepFrequency`
- Shows connected integrations and allows enabling auto-sweep

**BAS Workflow (Step 1 — "Connect & Ingest"):**
- Shows connected integration count
- "Pull Data" button triggers `useTriggerIngestSweep` mutation
- Shows spinner during sync, success/error message after

**Integrations Page:**
- Per-integration "Sync" button triggers `useSyncIntegration` (Path 2)
- Shows sync history with timestamps and record counts

### Data Flow Diagram

```
                          ┌─────────────────────┐
                          │   Manual Entry (UI)  │
                          │  POST /v1/ledger/*   │
                          └──────────┬──────────┘
                                     │
                          ┌──────────▼──────────┐
                          │    LedgerService     │
                          │  postEntry() in $tx  │
                          └──────────┬──────────┘
                                     │
  ┌──────────────────┐    ┌──────────▼──────────┐
  │  Connector Sync  │    │                      │
  │  POST /v1/       │───▶│  TransactionImport   │
  │  integrations/   │    │  Service (dedup +    │
  │  :id/sync        │    │  idempotency key)    │
  └──────────────────┘    └──────────┬──────────┘
                                     │
  ┌──────────────────┐    ┌──────────▼──────────┐
  │  Ingest Sweep    │    │                      │
  │  POST /v1/       │───▶│  IngestSweepService  │
  │  ingest-sweep/   │    │  Phase 1: Sync All   │
  │  trigger         │    │  Phase 2: Allocate   │
  └──────────────────┘    └──────────┬──────────┘
                                     │
                          ┌──────────▼──────────┐
                          │  Immutable Ledger    │
                          │  (append-only,       │
                          │   hash-chained via   │
                          │   AuditLog)          │
                          └──────────┬──────────┘
                                     │
                          ┌──────────▼──────────┐
                          │  AllocationService   │
                          │  Tax amounts →       │
                          │  designated accounts │
                          └──────────┬──────────┘
                                     │
                          ┌──────────▼──────────┐
                          │  Reconciliation      │
                          │  Expected vs Actual  │
                          │  (dual-tolerance)    │
                          └──────────┬──────────┘
                                     │
                          ┌──────────▼──────────┐
                          │  Period Lock         │
                          │  (reconciliation-    │
                          │   gated, atomic)     │
                          └──────────────────────┘
```
