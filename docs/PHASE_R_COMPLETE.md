# Phase R Complete: Tax Calculation Engine

**Completed:** 2026-01-31
**Tag:** v0.2.1-phase-r

## Summary

Phase R implements the tax calculation engine with deterministic PAYGW, GST, and Superannuation Guarantee calculators. This phase closes Gap G1 (No tax rules engine) completely.

## Components Implemented

### 1. PAYGW Calculator

**File:** `packages/shared/src/tax/paygwCalculator.ts`

Calculates Pay As You Go Withholding using ATO tax tables:
- Bracket-based tax calculation
- Support for Weekly, Fortnightly, Monthly pay periods
- Tax-free threshold handling (Scale 2)
- Deterministic rounding (half up)

**Algorithm:**
```
tax = fixedCents + ((grossCents - minCents) * rate)
```

### 2. GST Calculator

**File:** `packages/shared/src/tax/gstCalculator.ts`

Calculates Goods and Services Tax:
- GST-exclusive mode: GST = amount × 10%
- GST-inclusive mode: GST = amount ÷ 11
- Exemption handling by category
- Helper methods: `calculateFromExclusive()`, `calculateFromInclusive()`

### 3. Super Calculator

**File:** `packages/shared/src/tax/superCalculator.ts`

Calculates Superannuation Guarantee:
- 11.5% rate (2024-25)
- Maximum contribution base capping ($62,090/quarter)
- Quarterly calculation support

### 4. Tax Calculation Service

**File:** `apps/api-gateway/src/services/taxCalculationService.ts`

Unified service for all tax calculations:
- Automatic plugin selection by date
- Type-safe calculation routing
- Plugin management utilities

### 5. Tax API Routes

**File:** `apps/api-gateway/src/routes/tax.ts`

API endpoints:
- `POST /api/tax/calculate` - Calculate single tax
- `POST /api/tax/calculate/batch` - Batch calculations (max 100)
- `GET /api/tax/plugins` - List available plugins
- `GET /api/tax/plugins/effective` - Get effective plugin for date

## Test Results

```
Total: 377 tests passing (up from 304)
- packages/shared: 199 tests (+54)
- packages/plugins: 52 tests
- apps/api-gateway: 126 tests (+19)
```

### New Tests by Category

**PAYGW Calculator (17 tests)**
- Basic calculations for all pay periods
- Tax-free threshold handling
- Bracket transitions
- Edge cases (zero, negative, boundaries)
- Determinism verification
- Rounding consistency

**GST Calculator (20 tests)**
- Inclusive/exclusive calculations
- Exemption handling
- Reversibility tests
- Edge cases
- Determinism verification

**Super Calculator (17 tests)**
- Basic calculations
- Maximum contribution base capping
- Rate verification
- Edge cases
- Determinism verification

**Tax Calculation Service (19 tests)**
- PAYGW, GST, SUPER calculations
- Plugin management
- Error handling
- Determinism verification

## Files Changed

### New Files

```
packages/shared/src/tax/
├── paygwCalculator.ts
├── paygwCalculator.test.ts
├── gstCalculator.ts
├── gstCalculator.test.ts
├── superCalculator.ts
├── superCalculator.test.ts
└── index.ts (updated)

apps/api-gateway/src/
├── services/taxCalculationService.ts
├── services/taxCalculationService.test.ts
├── routes/tax.ts
└── server.ts (updated)
```

### Modified Files

- `packages/shared/src/tax/index.ts` - Added calculator exports
- `apps/api-gateway/package.json` - Added workspace dependencies
- `apps/api-gateway/src/server.ts` - Registered tax routes

## Acceptance Criteria

- [x] PAYGW calculation matches ATO tax tables
- [x] GST calculation handles inclusive/exclusive correctly
- [x] Super calculation applies contribution cap
- [x] All calculations are deterministic (verified by tests)
- [x] API endpoints return correct results
- [x] 73 new tests passing (exceeds 40 target)

## Gap Closure

| Gap | Description | Status |
|-----|-------------|--------|
| G1 | No tax rules engine | **CLOSED** |

## Usage Example

```typescript
import { TaxCalculationService } from './services/taxCalculationService';

const service = new TaxCalculationService();

// Calculate PAYGW for $1000 weekly gross
const paygw = await service.calculate({
  taxType: 'PAYGW',
  amountCents: 100000,
  effectiveDate: new Date('2024-08-15'),
  options: {
    payPeriod: 'WEEKLY',
    claimsTaxFreeThreshold: true,
  },
});
// Result: { taxAmountCents: 14700, resultAmountCents: 85300, ... }

// Calculate GST on $100 exclusive
const gst = await service.calculate({
  taxType: 'GST',
  amountCents: 10000,
  effectiveDate: new Date('2024-08-15'),
});
// Result: { taxAmountCents: 1000, resultAmountCents: 11000, ... }

// Calculate Super on $50,000 quarterly OTE
const super_ = await service.calculate({
  taxType: 'SUPER',
  amountCents: 5000000,
  effectiveDate: new Date('2024-08-15'),
});
// Result: { taxAmountCents: 575000, ... }
```

## API Examples

### Calculate PAYGW
```bash
curl -X POST http://localhost:3000/api/tax/calculate \
  -H "Content-Type: application/json" \
  -H "X-Organisation-Id: demo_org" \
  -H "X-User-Id: demo_user" \
  -d '{
    "taxType": "PAYGW",
    "amountCents": 100000,
    "effectiveDate": "2024-08-15T00:00:00Z",
    "options": {
      "payPeriod": "WEEKLY",
      "claimsTaxFreeThreshold": true
    }
  }'
```

### Calculate GST
```bash
curl -X POST http://localhost:3000/api/tax/calculate \
  -H "Content-Type: application/json" \
  -H "X-Organisation-Id: demo_org" \
  -H "X-User-Id: demo_user" \
  -d '{
    "taxType": "GST",
    "amountCents": 11000,
    "effectiveDate": "2024-08-15T00:00:00Z",
    "options": {
      "isGstInclusive": true
    }
  }'
```

## Determinism Guarantee

All calculators are designed for deterministic operation:
- Same inputs always produce identical outputs
- Rounding is consistent (Math.round for half-up)
- No external state or randomness
- Plugin data is immutable and checksum-verified

This ensures compliance calculations are reproducible and auditable.

## Next Phase

**Phase S: Allocation Engine**
- Calculate expected tax holding allocations
- Enforce one-way tax account rules
- Generate allocation recommendations
- Track allocation history for audit
