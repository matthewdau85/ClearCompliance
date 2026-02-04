# Phase S Complete: Allocation Engine

**Completed:** 2026-01-31
**Tag:** v0.2.2-phase-s

## Summary

Phase S implements the allocation engine for calculating expected tax obligations, enforcing one-way tax account rules, and generating allocation recommendations. This phase closes Gaps G2 (No allocation engine) and G7 (Tax holding enforcement).

## Components Implemented

### 1. Allocation Service

**File:** `apps/api-gateway/src/services/allocationService.ts`

Core allocation functionality:
- Calculate expected tax obligations from source transactions
- Generate allocation recommendations by tax type
- Execute allocations with audit trail
- Enforce one-way tax account rules
- Track tax account balances

**Key Methods:**
- `calculateAllocations()` - Analyze ledger entries and calculate expected obligations
- `executeAllocations()` - Create ledger entries for allocations
- `validateTaxAccountWithdrawal()` - Enforce one-way rules
- `getTaxAccountBalances()` - Get current tax account balances
- `getAllocationHistory()` - Get allocation audit events

### 2. Allocation Routes

**File:** `apps/api-gateway/src/routes/allocations.ts`

API endpoints:
- `POST /api/allocations/calculate` - Calculate allocation recommendations
- `POST /api/allocations/execute` - Execute allocations
- `GET /api/allocations/balances` - Get tax account balances
- `GET /api/allocations/history/:periodId` - Get allocation history
- `POST /api/allocations/validate-withdrawal` - Validate tax account withdrawal

### 3. Enhanced Ledger Validation

**File:** `apps/api-gateway/src/services/ledgerService.ts`

Updated ledger posting to use AllocationService for one-way tax account rule enforcement:
- Positive amounts (deposits) always allowed on tax accounts
- Negative amounts (withdrawals) only allowed for BAS_PAYMENT entries
- Non-BAS withdrawals from tax accounts are rejected

## One-Way Tax Account Rules

Designated tax accounts have special rules to ensure tax obligations are properly held:

| Operation | Entry Type | Allowed |
|-----------|------------|---------|
| Deposit (+) | Any | Yes |
| Withdrawal (-) | BAS_PAYMENT | Yes |
| Withdrawal (-) | ADJUSTMENT | No |
| Withdrawal (-) | REVERSAL | No |
| Withdrawal (-) | Other | No |

This ensures funds allocated for tax obligations can only be released via proper BAS payments to the ATO.

## Test Results

```
Total: 405 tests passing (up from 377)
- packages/shared: 199 tests
- packages/plugins: 52 tests
- apps/api-gateway: 154 tests (+28)
```

### New Tests by Category

**Allocation Calculation (8 tests)**
- Empty period handling
- PAYGW recommendations from payroll entries
- GST recommendations from GST collected entries
- Super recommendations from payroll entries
- Gap calculation between expected and allocated
- Plugin ID inclusion
- Timestamp validation

**Allocation Execution (7 tests)**
- Ledger entry creation
- Period not found handling
- Locked period rejection
- Non-tax account rejection
- Zero/negative amount rejection
- Audit event creation
- Multiple allocation execution

**One-Way Rule Enforcement (5 tests)**
- Deposits allowed on tax accounts
- Non-BAS withdrawals blocked
- BAS_PAYMENT withdrawals allowed
- Non-tax accounts unrestricted
- Zero amounts allowed

**Tax Account Balances (3 tests)**
- Balance retrieval for all tax accounts
- Empty when no tax accounts
- Sum all entries per account

**Allocation History (2 tests)**
- History retrieval for period
- Empty when no history

**Determinism (2 tests)**
- Identical results for same inputs
- Consistent tax amounts for same source entries

## Files Changed

### New Files

```
apps/api-gateway/src/
├── services/allocationService.ts
├── services/allocationService.test.ts
└── routes/allocations.ts
```

### Modified Files

- `apps/api-gateway/src/server.ts` - Register allocation routes
- `apps/api-gateway/src/services/ledgerService.ts` - Integrate one-way rule validation
- `apps/api-gateway/src/services/ledgerService.test.ts` - Update tests for new behavior

## Acceptance Criteria

- [x] Allocation recommendations calculated correctly
- [x] One-way tax account rules enforced
- [x] Allocations create proper ledger entries
- [x] All allocations are audited
- [x] 28 new tests passing (exceeds 25 target)

## Gap Closure

| Gap | Description | Status |
|-----|-------------|--------|
| G2 | No allocation engine | **CLOSED** |
| G7 | Tax holding enforcement | **CLOSED** |

## Usage Example

```typescript
import { AllocationService } from './services/allocationService';

const service = new AllocationService(prisma);

// Calculate recommendations
const result = await service.calculateAllocations(
  'org_123',
  'period_456'
);
// Returns: { recommendations: [...], totalGapCents: 50000, ... }

// Execute allocations
const executed = await service.executeAllocations('org_123', {
  periodId: 'period_456',
  allocations: [
    { taxType: 'PAYGW', amountCents: 30000, targetAccountId: 'acc_paygw' },
    { taxType: 'GST', amountCents: 20000, targetAccountId: 'acc_gst' },
  ],
  actorUserId: 'user_789',
});
// Returns: { entriesCreated: 2, entryIds: [...] }

// Validate withdrawal
const validation = await service.validateTaxAccountWithdrawal(
  'org_123',
  'acc_paygw',
  -10000, // withdrawal
  'ADJUSTMENT'
);
// Returns: { allowed: false, reason: 'Only BAS payments can withdraw...' }
```

## API Examples

### Calculate Allocations
```bash
curl -X POST http://localhost:3000/api/allocations/calculate \
  -H "Content-Type: application/json" \
  -H "X-Organisation-Id: demo_org" \
  -H "X-User-Id: demo_user" \
  -d '{"periodId": "period_123"}'
```

### Execute Allocations
```bash
curl -X POST http://localhost:3000/api/allocations/execute \
  -H "Content-Type: application/json" \
  -H "X-Organisation-Id: demo_org" \
  -H "X-User-Id: demo_user" \
  -d '{
    "periodId": "period_123",
    "allocations": [
      {"taxType": "PAYGW", "amountCents": 50000, "targetAccountId": "acc_paygw"}
    ]
  }'
```

### Get Tax Account Balances
```bash
curl -X GET http://localhost:3000/api/allocations/balances \
  -H "X-Organisation-Id: demo_org" \
  -H "X-User-Id: demo_user"
```

## Determinism Guarantee

The allocation engine is designed for deterministic operation:
- Same source entries always produce identical recommendations
- Tax calculations use the deterministic calculators from Phase R
- No external state or randomness in calculations
- All allocations are fully audited for traceability

## Next Phase

**Phase T: Reconciliation Engine**
- Compare expected allocations vs actual account balances
- Generate variance reports
- Block period locking if variances exceed threshold
- Provide reconciliation history
