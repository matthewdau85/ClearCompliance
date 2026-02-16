# Stress Testing and Edge Cases

This document describes the stress testing approach and edge case scenarios for ClearCompliance.

## Stress Testing

### Overview

Stress tests verify system behavior under load. ClearCompliance uses simple bash/curl scripts rather than heavy tooling like k6 for MVP simplicity.

### Entry Points

#### 1. Idempotency Replay Stress
Tests repeated imports to verify idempotency handling.

```bash
./scripts/demo-stress.sh idempotency
```

**What it does:**
- Runs the same payroll scenario 100 times in rapid succession
- Verifies no duplicate ledger entries are created
- Measures response times and throughput

**Expected outcome:**
- All requests succeed (200 OK)
- `entriesCreated` is 0 for all but the first run
- Response times remain stable (<500ms p95)

#### 2. Evidence Generation Loop
Tests evidence pack generation under repeated requests.

```bash
./scripts/demo-stress.sh evidence
```

**What it does:**
- Generates evidence packs 20 times for the same period
- Verifies all packs have identical root hashes
- Measures generation time

**Expected outcome:**
- All packs generated successfully
- Identical `rootHash` in each manifest
- Generation time <5s per pack

#### 3. Concurrent Requests
Tests basic concurrency handling.

```bash
./scripts/demo-stress.sh concurrent
```

**What it does:**
- Sends 50 concurrent read requests
- Sends 10 concurrent write requests (different idempotency keys)
- Verifies no data corruption

**Expected outcome:**
- All reads succeed
- All writes with unique keys succeed
- Database constraints prevent duplicates

### Running All Stress Tests

```bash
./scripts/demo-stress.sh all
```

Runs all stress tests and produces a JSON summary at `./stress-results.json`.

## Edge Cases

### Test Harness

Run all edge case tests:

```bash
./scripts/demo-edgecases.sh
```

### Edge Case Scenarios

#### 1. Duplicate Webhook/Import
**Scenario:** Same event ID submitted twice.

```bash
curl -X POST http://localhost:3000/v1/ledger/entries \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"idempotencyKey": "duplicate-test-001", ...}'

# Second request with same idempotency key
curl -X POST http://localhost:3000/v1/ledger/entries \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"idempotencyKey": "duplicate-test-001", ...}'
```

**Expected:** Second request returns existing entry, no duplicate created.

#### 2. Missing Required Fields
**Scenario:** Payload missing required validation fields.

```bash
curl -X POST http://localhost:3000/v1/ledger/entries \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"periodId": "xxx"}'  # Missing accountId, entryType, amountCents
```

**Expected:** 400 Bad Request with Zod validation errors.

#### 3. Invalid Amount Format
**Scenario:** Non-integer cents value.

```bash
curl -X POST http://localhost:3000/v1/ledger/entries \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amountCents": 100.50, ...}'  # Should be integer
```

**Expected:** 400 Bad Request - amountCents must be integer.

#### 4. Period Boundary Crossing
**Scenario:** Entry date outside period range.

```bash
# Period is Q1 2026 (Jan 1 - Mar 31)
curl -X POST http://localhost:3000/v1/ledger/entries \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"periodId": "q1-2026", "postedAt": "2025-12-15T00:00:00Z", ...}'
```

**Expected:** 400 Bad Request - entry date must be within period bounds.

#### 5. Mutation on Locked Period
**Scenario:** Attempt to add entry to locked period.

```bash
# Lock the period first
curl -X POST http://localhost:3000/v1/periods/$PERIOD_ID/lock \
  -H "Authorization: Bearer $TOKEN"

# Try to add entry
curl -X POST http://localhost:3000/v1/ledger/entries \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"periodId": "'$PERIOD_ID'", ...}'
```

**Expected:** 400 Bad Request - cannot modify locked period.

#### 6. Cross-Tenant Access
**Scenario:** User from Org A tries to access Org B data.

```bash
# Token is for org-a, but accessing org-b period
curl http://localhost:3000/v1/periods/org-b-period-id \
  -H "Authorization: Bearer $ORG_A_TOKEN"
```

**Expected:** 404 Not Found (not 403, to avoid information leakage).

#### 7. Expired Regulator Token
**Scenario:** Using a regulator token past its expiry.

```bash
# Create token with 1-second expiry (for testing)
# Wait 2 seconds
curl http://localhost:3000/v1/regulator/evidence/xxx \
  -H "Authorization: Bearer $EXPIRED_TOKEN"
```

**Expected:** 401 Unauthorized - token expired.

#### 8. Invalid Regulator Token Scope
**Scenario:** Regulator token trying to access non-evidence endpoints.

```bash
curl http://localhost:3000/v1/periods \
  -H "Authorization: Bearer $REGULATOR_TOKEN"
```

**Expected:** 403 Forbidden - regulator tokens are evidence-only.

#### 9. Rate Limit Trigger
**Scenario:** Exceed rate limit threshold.

```bash
# Send 120 requests rapidly against a rate-limited endpoint (default: 100/min)
for i in {1..120}; do
  curl -s http://localhost:3000/v1/periods &
done
wait
```

**Expected:** After 100 requests, subsequent requests return 429 Too Many Requests with `Retry-After` header.

Rate limit tiers (per IP, per minute):
- Auth endpoints (`/v1/auth/*`): 20/min
- Regulator endpoints (`/v1/regulator/*`): 60/min
- Evidence endpoints (`/v1/*/evidence/*`): 30/min
- All other endpoints: 100/min
- Health check (`/health`): excluded

#### 10. Invalid Entry Type
**Scenario:** Unknown ledger entry type.

```bash
curl -X POST http://localhost:3000/v1/ledger/entries \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"entryType": "INVALID_TYPE", ...}'
```

**Expected:** 400 Bad Request - invalid enum value.

#### 11. Unauthorized Role Action
**Scenario:** Member trying admin-only action.

```bash
# Member token trying to create regulator token
curl -X POST http://localhost:3000/v1/regulator/tokens \
  -H "Authorization: Bearer $MEMBER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{...}'
```

**Expected:** 403 Forbidden - insufficient permissions.

#### 12. Reopen Already Open Period
**Scenario:** Attempting to reopen a period that's already open.

```bash
curl -X POST http://localhost:3000/v1/periods/$OPEN_PERIOD_ID/reopen \
  -H "Authorization: Bearer $TOKEN"
```

**Expected:** 400 Bad Request - period is not locked.

### Expected Outcomes Summary

| Edge Case | HTTP Status | Response Contains |
|-----------|-------------|-------------------|
| Duplicate import | 200 | Original entry (idempotent) |
| Missing fields | 400 | Validation errors |
| Invalid amount | 400 | "amountCents must be integer" |
| Period boundary | 400 | "outside period bounds" |
| Locked period | 400 | "period is locked" |
| Cross-tenant | 404 | "not found" |
| Expired token | 401 | "token expired" |
| Invalid scope | 403 | "forbidden" |
| Rate limited | 429 | "too many requests" |
| Invalid enum | 400 | "invalid enum value" |
| Unauthorized | 403 | "insufficient permissions" |
| Reopen open | 400 | "not locked" |

## Demo Reset

To reset the demo tenant after edge case testing:

```bash
npx tsx scripts/demo-cleanup.ts
npx tsx scripts/demo-seed.ts
```

This:
1. Removes all data for the demo organisation
2. Re-seeds fresh demo data
3. Preserves other tenants (if any)

## Results Output

Both stress and edge case scripts produce:
- Console output with pass/fail status
- JSON summary file:
  - `./stress-results.json` (stress tests)
  - `./edgecase-results.json` (edge cases)

JSON format:
```json
{
  "timestamp": "2026-01-31T12:00:00Z",
  "testsRun": 12,
  "passed": 11,
  "failed": 1,
  "results": [
    {
      "name": "duplicate-import",
      "passed": true,
      "duration_ms": 45,
      "details": "Idempotency working correctly"
    }
  ]
}
```
