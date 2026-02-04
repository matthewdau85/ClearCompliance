# ClearCompliance APGMS — Mocked Prototype Plan

**Purpose:** Define the scope and design of a fully mocked prototype that mimics production behaviour while allowing development and testing without external dependencies.

---

## Mock Boundary Compliance

Per the Authoritative Product Specification, the following boundaries apply:

### ALLOWED TO MOCK (External Dependencies)
| Component | Mock Implementation | Location |
|-----------|---------------------|----------|
| Bank API | `MockConnectorService.generateBankTransactions()` | `services/mockConnectorService.ts` |
| Payroll API | `MockConnectorService.generatePayrollEvents()` | `services/mockConnectorService.ts` |
| POS API | `MockConnectorService.generatePosTransactions()` | `services/mockConnectorService.ts` |
| Accounting API | `MockConnectorService.generateInvoiceEvents()` | `services/mockConnectorService.ts` |

### MUST BE REAL (Core Compliance)
| Component | Real Implementation | Location | Status |
|-----------|---------------------|----------|--------|
| Periods & Sealing | `PeriodService` | `services/periodService.ts` | ✅ Real |
| Snapshots | `PeriodSnapshot` model | `schema.prisma` | ✅ Real |
| Hashing | `sha256()`, `canonicalJson()` | `packages/shared/src/utils/` | ✅ Real |
| Ledgers | `LedgerService` | `services/ledgerService.ts` | ✅ Real |
| Evidence Pack Generation | `EvidenceService` | `services/evidenceService.ts` | ✅ Real |
| Manifest Verification | `verifyEvidencePack()` | `packages/shared/src/evidence/` | ✅ Real |
| Tenant Isolation | Org scoping middleware | `middleware/auth.ts` | ✅ Real |
| RBAC | `authorize()` | `packages/shared/src/rbac/` | ✅ Real |

---

## Prototype Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│                         MOCKED PROTOTYPE                                    │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌──────────────────┐      ┌──────────────────┐      ┌─────────────────┐  │
│  │  Mock Connectors │      │   Real Services   │      │   Real Evidence │  │
│  │  ───────────────  │      │  ───────────────  │      │  ─────────────  │  │
│  │  • Bank API      │─────▶│  • LedgerService  │─────▶│  • Generator    │  │
│  │  • Payroll API   │      │  • PeriodService  │      │  • Verifier     │  │
│  │  • POS API       │      │  • Allocation     │      │  • Storage      │  │
│  │  • Invoice API   │      │  • Reconciliation │      │                 │  │
│  └──────────────────┘      └──────────────────┘      └─────────────────┘  │
│           │                         │                         │            │
│           │                         │                         │            │
│           ▼                         ▼                         ▼            │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         PostgreSQL (Real)                             │  │
│  │  • Periods, Snapshots, LedgerEntries, Accounts                       │  │
│  │  • AuditLogs (hash-chained), IdempotencyRecords                      │  │
│  │  • ConnectorCredentials (encrypted), RegulatorTokens                 │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## Mock Connector Design

### MockConnectorService

```typescript
interface MockConnector {
  // Generate realistic payroll events for a period
  generatePayrollEvents(periodId: string, options: {
    employeeCount: number;
    grossRange: [min: number, max: number];
    includeSuper: boolean;
  }): Promise<NormalizedPayrollEvent[]>;

  // Generate bank transactions (funding, payments)
  generateBankTransactions(periodId: string, options: {
    fundingAmount: number;
    basPaymentAmount?: number;
  }): Promise<NormalizedBankEvent[]>;

  // Generate GST-liable sales
  generatePosTransactions(periodId: string, options: {
    transactionCount: number;
    avgAmount: number;
    gstExemptRatio: number;
  }): Promise<NormalizedPosEvent[]>;
}
```

### Normalized Event Schema

All mock connectors output events in a normalized format:

```typescript
interface NormalizedEvent {
  eventId: string;           // Unique event identifier
  connectorType: 'BANK' | 'PAYROLL' | 'POS' | 'INVOICE';
  eventType: string;         // Connector-specific type
  effectiveDate: string;     // ISO-8601 UTC
  amountCents: number;       // Integer cents
  metadata: Record<string, unknown>;
  rawPayload?: string;       // Original connector response (for audit)
}

interface NormalizedPayrollEvent extends NormalizedEvent {
  connectorType: 'PAYROLL';
  eventType: 'PAYROLL_RUN';
  metadata: {
    employeeId: string;
    grossCents: number;
    paygwCents: number;
    netCents: number;
    superCents: number;
    payPeriod: 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY';
  };
}
```

---

## Demo Scenario Flow

### Scenario: Quarterly BAS Cycle

```
1. SETUP
   └── Create organisation "Demo Corp"
   └── Create accounts (Operating, PAYGW-Holding, GST-Holding)
   └── Create Q1 2026 period (OPEN)

2. INGEST
   └── Mock payroll connector generates 10 payroll runs
   └── Mock POS connector generates 500 sales transactions
   └── Mock bank connector generates funding deposit

3. CALCULATE
   └── Tax engine calculates PAYGW withheld ($45,000)
   └── Tax engine calculates GST collected ($12,000)
   └── Allocation engine recommends transfers to holding accounts

4. ALLOCATE
   └── Execute allocation entries
   └── PAYGW-Holding balance: $45,000
   └── GST-Holding balance: $12,000

5. RECONCILE
   └── Run reconciliation
   └── Expected: $57,000, Actual: $57,000, Variance: 0%
   └── Status: BALANCED, canLock: true

6. LOCK
   └── Lock period
   └── Snapshot created with rootHash
   └── Version incremented

7. EVIDENCE
   └── Generate evidence pack
   └── Manifest includes all file checksums
   └── Pack stored to filesystem/S3

8. VERIFY
   └── Regulator token issued
   └── Regulator downloads evidence pack
   └── Verification confirms integrity
```

---

## Demo Seed Implementation

### `scripts/demo-seed.ts`

```typescript
async function seedDemo() {
  // Create organisation
  const org = await prisma.organisation.create({
    data: { id: 'demo_org', name: 'Demo Corporation Pty Ltd' }
  });

  // Create accounts
  const accounts = await createDemoAccounts(org.id);

  // Create period
  const period = await createDemoPeriod(org.id, 'Q1-2026');

  // Generate mock events
  const payrollEvents = await mockConnector.generatePayrollEvents(period.id, {
    employeeCount: 10,
    grossRange: [3000_00, 8000_00],
    includeSuper: true
  });

  // Post ledger entries from events
  for (const event of payrollEvents) {
    await ledgerService.postEntry({
      accountId: accounts.operating.id,
      periodId: period.id,
      entryType: 'PAYROLL_GROSS',
      amountCents: -event.metadata.grossCents,
      description: `Payroll for employee ${event.metadata.employeeId}`,
      metadata: JSON.stringify(event.metadata)
    });
  }

  // Run allocation
  const allocation = await allocationService.calculateAllocations(org.id, period.id);
  await allocationService.executeAllocations(org.id, period.id, allocation.recommendations);

  console.log('Demo seed complete');
}
```

---

## Golden Path Commands

### 1. Determinism Replay Test

```bash
# Command
pnpm test:determinism:replay

# Expected outcome
# 1. Seed database with fixed inputs
# 2. Run tax calculations
# 3. Compare outputs to golden fixtures
# 4. Assert all hashes match

# Implementation
// tests/determinism/replay.test.ts
describe('Determinism Replay', () => {
  it('produces identical outputs for same inputs', async () => {
    const input = loadFixture('payroll-jan-2026.json');
    const result1 = await taxCalculationService.calculate(input);
    const result2 = await taxCalculationService.calculate(input);
    expect(sha256(canonicalJson(result1))).toBe(sha256(canonicalJson(result2)));
    expect(result1.taxCents).toBe(goldenFixture.taxCents);
  });
});
```

### 2. Evidence Verification Test

```bash
# Command
pnpm test:evidence:verify

# Expected outcome
# 1. Generate evidence pack for locked period
# 2. Verify manifest checksums
# 3. Verify audit chain integrity
# 4. Assert all files present and valid

# Implementation
// tests/evidence/verify.test.ts
describe('Evidence Verification', () => {
  it('verifies a valid evidence pack', async () => {
    const pack = await evidenceService.generatePack(orgId, periodId);
    const result = await verifyEvidencePack(pack);
    expect(result.valid).toBe(true);
    expect(result.manifestValid).toBe(true);
    expect(result.filesValid).toBe(true);
    expect(result.auditChainValid).toBe(true);
  });
});
```

### 3. End-to-End Golden Path Test

```bash
# Command
pnpm test:e2e:golden-path

# Expected outcome
# 1. Create org, accounts, period
# 2. Post payroll entries
# 3. Calculate and execute allocations
# 4. Run reconciliation
# 5. Lock period
# 6. Generate evidence pack
# 7. Verify all invariants maintained

# Implementation
// tests/e2e/golden-path.test.ts
describe('Golden Path E2E', () => {
  it('completes full compliance cycle', async () => {
    // Setup
    const { org, accounts, period } = await setupDemo();

    // Ingest
    const entries = await postPayrollEntries(period.id, 10);
    expect(entries.length).toBe(10);

    // Allocate
    const allocation = await calculateAllocations(period.id);
    expect(allocation.totalGapCents).toBe(0);

    // Reconcile
    const recon = await reconcilePeriod(period.id);
    expect(recon.status).toBe('BALANCED');
    expect(recon.canLock).toBe(true);

    // Lock
    const locked = await lockPeriod(period.id);
    expect(locked.status).toBe('LOCKED');
    expect(locked.snapshot).toBeDefined();

    // Evidence
    const evidence = await generateEvidence(period.id);
    const verified = await verifyEvidence(evidence);
    expect(verified.valid).toBe(true);
  });
});
```

---

## Prototype Deployment

### Docker Compose (Development)

```yaml
# docker-compose.dev.yml (already exists)
services:
  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: clearcompliance
    ports:
      - "5432:5432"
```

### Startup Sequence

```bash
# 1. Start database
docker-compose -f docker-compose.dev.yml up -d

# 2. Run migrations
pnpm prisma:migrate

# 3. Seed demo data
pnpm demo:seed

# 4. Start API server
pnpm dev

# 5. Start webapp
pnpm dev:webapp

# 6. Run golden path tests
pnpm test:e2e:golden-path
```

---

## Prototype Success Criteria

| Criterion | Metric | Target |
|-----------|--------|--------|
| Determinism | Same input → same output | 100% |
| Integrity | Hash chain valid | 100% |
| Tenant Isolation | Cross-org queries blocked | 100% |
| Evidence Verification | All packs verify | 100% |
| Reconciliation Accuracy | Expected = Actual | Within 1% |
| Test Coverage (Core) | Line coverage | > 80% |
| E2E Golden Path | All steps pass | 100% |
