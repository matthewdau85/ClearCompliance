# Phase I: Demo Seed - Core Identities - COMPLETE

**Completion Date:** 2026-01-30
**Phase:** I (9th of 16 phases, A-P)

---

## Overview

Phase I creates the demo seed infrastructure for the ClearCompliance MVP. The seed script is idempotent and creates core identity data (organisation, users, accounts, periods) with fixed dates to avoid "today drift". All demo entities use a `demo_` prefix to prevent production data contamination.

---

## What Was Built

### 1. Demo Fixtures

**Directory:** `fixtures/demo/v1/`

| File | Description |
|------|-------------|
| `organisation.json` | Demo organisation (ClearCompliance Demo Pty Ltd) |
| `users.json` | Three demo users (owner, admin, member) |
| `accounts.json` | Five accounts including designated tax accounts |
| `periods.json` | Two periods (Q4 2025 locked, Q1 2026 open) |
| `config.json` | Tax profile and configuration |
| `README.md` | Fixtures documentation |

**Entity IDs (all prefixed with `demo_`):**

```
Organisation: demo_org_clearcompliance_v1
Users:        demo_user_owner, demo_user_admin, demo_user_member
Accounts:     demo_acc_operating, demo_acc_paygw, demo_acc_gst, ...
Periods:      demo_period_2025_q4, demo_period_2026_q1
```

---

### 2. Demo Seed Service

**File:** `apps/api-gateway/src/services/demoSeedService.ts`

**Methods:**

| Method | Description |
|--------|-------------|
| `seed(fixturesPath)` | Load fixtures and upsert all entities |
| `cleanup()` | Remove all demo data (demo_* prefix) |

**Features:**
- Idempotent (upsert, not insert)
- Validates all IDs have `demo_` prefix
- Transaction-based (all-or-nothing)
- Loads from JSON fixtures

---

### 3. Demo Scripts

**Files:** `scripts/demo-seed.ts`, `scripts/demo-cleanup.ts`

**Usage:**

```bash
# Seed demo data
pnpm demo:seed

# Clean up demo data
pnpm demo:cleanup
```

**Seed output:**

```
════════════════════════════════════════════════════════════
ClearCompliance Demo Seed
════════════════════════════════════════════════════════════

Loading fixtures from: fixtures/demo/v1

────────────────────────────────────────────────────────────
SEEDED ENTITIES
────────────────────────────────────────────────────────────

Organisation:
  ID:   demo_org_clearcompliance_v1
  Name: ClearCompliance Demo Pty Ltd

Users:
  - owner@demo.clearcompliance.local (OWNER)
  - admin@demo.clearcompliance.local (ADMIN)
  - member@demo.clearcompliance.local (MEMBER)

Accounts:
  - OPERATING-001: Main Operating Account
  - TAX-PAYGW-001: PAYGW Withholding Account
  - TAX-GST-001: GST Collected Account
  - REVENUE-001: Sales Revenue
  - EXPENSE-001: Operating Expenses

Periods:
  - demo_period_2025_q4: QUARTERLY (LOCKED)
  - demo_period_2026_q1: QUARTERLY (OPEN)

────────────────────────────────────────────────────────────
DEMO CREDENTIALS
────────────────────────────────────────────────────────────

For API testing, use these headers:

  X-Organisation-Id: demo_org_clearcompliance_v1
  X-User-Id: demo_user_admin

════════════════════════════════════════════════════════════
SEED COMPLETE
════════════════════════════════════════════════════════════
```

---

## Fixture Details

### Organisation

```json
{
  "id": "demo_org_clearcompliance_v1",
  "name": "ClearCompliance Demo Pty Ltd",
  "abn": "12345678901"
}
```

### Users

| ID | Email | Role |
|----|-------|------|
| `demo_user_owner` | owner@demo.clearcompliance.local | OWNER |
| `demo_user_admin` | admin@demo.clearcompliance.local | ADMIN |
| `demo_user_member` | member@demo.clearcompliance.local | MEMBER |

### Accounts

| ID | Code | Type | Tax Account |
|----|------|------|-------------|
| `demo_acc_operating` | OPERATING-001 | OPERATING | No |
| `demo_acc_paygw` | TAX-PAYGW-001 | TAX_OBLIGATION | Yes |
| `demo_acc_gst` | TAX-GST-001 | TAX_OBLIGATION | Yes |
| `demo_acc_revenue` | REVENUE-001 | REVENUE | No |
| `demo_acc_expense` | EXPENSE-001 | EXPENSE | No |

### Periods (Fixed Dates)

| ID | Type | Start | End | Status |
|----|------|-------|-----|--------|
| `demo_period_2025_q4` | QUARTERLY | 2025-10-01 | 2025-12-31 | LOCKED |
| `demo_period_2026_q1` | QUARTERLY | 2026-01-01 | 2026-03-31 | OPEN |

---

## Test Coverage

### Before Phase I
- **Shared package:** 95 tests
- **API gateway:** 79 tests
- **Total:** 174 tests

### After Phase I
- **Shared package:** 95 tests (unchanged)
- **API gateway:** 82 tests (+3)
- **Total:** 177 tests (+3)

### New Tests (demoSeedService.test.ts - 3 tests)

- `should seed all entities`
- `should reject IDs without demo_ prefix`
- `should delete all demo entities`

---

## Files Added/Modified

### New Files (9)
1. `fixtures/demo/v1/organisation.json`
2. `fixtures/demo/v1/users.json`
3. `fixtures/demo/v1/accounts.json`
4. `fixtures/demo/v1/periods.json`
5. `fixtures/demo/v1/config.json`
6. `fixtures/demo/v1/README.md`
7. `apps/api-gateway/src/services/demoSeedService.ts`
8. `apps/api-gateway/src/services/demoSeedService.test.ts`
9. `scripts/demo-seed.ts`
10. `scripts/demo-cleanup.ts`
11. `PHASE_I_COMPLETE.md`

### Modified Files (1)
1. `package.json` - Add demo:seed and demo:cleanup scripts

**Total:** 12 files (11 new, 1 modified)

---

## Verification

### Type Check
```bash
pnpm typecheck
   - packages/shared: Clean
   - apps/api-gateway: Clean
```

### Tests
```bash
pnpm test
   - 95 tests passed (shared package)
   - 82 tests passed (api-gateway)
   - 177 total tests passing
```

---

## Key Design Decisions

### 1. Demo Prefix Requirement

**Chosen:** All demo IDs must start with `demo_`

**Rationale:**
- Prevents accidental production data contamination
- Easy to identify demo entities in database
- Cleanup can target `demo_*` safely

**Validation:**
```typescript
if (!id.startsWith('demo_')) {
  throw new Error('ID must start with "demo_"');
}
```

### 2. Fixed Dates (No Today Drift)

**Chosen:** Use absolute dates (2025-Q4, 2026-Q1)

**Rationale:**
- Tests are reproducible regardless of when run
- Evidence packs have consistent dates
- No "expired period" issues in demos

**Dates:**
- Q4 2025: Oct 1 - Dec 31 (LOCKED)
- Q1 2026: Jan 1 - Mar 31 (OPEN)

### 3. Idempotent Seeding (Upsert)

**Chosen:** Use Prisma upsert instead of create

**Rationale:**
- Safe to run multiple times
- Updates existing entities
- No duplicate key errors

### 4. Transaction-Based Seeding

**Chosen:** All entities created in single transaction

**Rationale:**
- All-or-nothing semantics
- Consistent state on failure
- Avoids partial seeds

### 5. JSON Fixtures (Not Code)

**Chosen:** Store fixtures as JSON files

**Rationale:**
- Easy to read and edit
- Can be version-controlled
- Separates data from logic
- Could be loaded from external sources

---

## Security Considerations

### Demo Data Isolation
- All demo IDs prefixed with `demo_`
- Cleanup only affects `demo_*` entities
- No risk of deleting production data

### Credentials
- Demo users have no real passwords
- Mock auth uses X-User-Id header
- Not suitable for production

---

## Usage Example

### 1. Seed Demo Data

```bash
pnpm demo:seed
```

### 2. Test API

```bash
# List periods
curl http://localhost:3000/periods \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin"

# List accounts
curl http://localhost:3000/accounts \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin"
```

### 3. Generate Evidence (for locked period)

```bash
curl http://localhost:3000/periods/demo_period_2025_q4/evidence \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin"
```

### 4. Clean Up (optional)

```bash
pnpm demo:cleanup
```

---

## Known Limitations (By Design)

### 1. No Ledger Entries

**Current:** Seed creates empty periods

**Why:** Scenario data (entries, transactions) is generated in Phase O

**Phase O:** Mock connectors will generate realistic ledger data

### 2. No Passwords

**Current:** Users have no passwordHash

**Why:** Mock auth doesn't require passwords

**Future:** Phase L adds real auth if needed

### 3. Single Organisation

**Current:** Only one demo org

**Why:** MVP scope

**Future:** Could add multi-org demo fixtures

---

## Next Phase

**Phase J: Test Floor - Vitest + Playwright Smoke**

Will add:
- Vitest configuration
- Playwright setup for E2E tests
- Smoke test suite
- CI test commands

---

## References

- **Fixtures Directory:** `fixtures/demo/v1/`
- **Scripts:** `scripts/demo-seed.ts`, `scripts/demo-cleanup.ts`
- **Prisma Upsert:** https://www.prisma.io/docs/reference/api-reference/prisma-client-reference#upsert

---

**Phase I Status:** COMPLETE
**Build Status:** All tests passing (177 tests), type check clean
**Ready for:** Phase J implementation
