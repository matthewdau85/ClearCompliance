# Stress Testing and Edge Cases

This document describes the stress testing approach and edge case scenarios for ClearCompliance.

## Prerequisites

- API server running on localhost:3000 (`pnpm dev`)
- Demo data seeded (`pnpm demo:seed`)

## Authentication

Both scripts authenticate automatically:
1. **JWT login** (preferred): Logs in as `admin@demo.clearcompliance.local` via `/v1/auth/login`
2. **X-header fallback** (dev mode): Uses `X-Organisation-Id` + `X-User-Id` headers if JWT login fails

## Stress Testing

### Overview

Stress tests verify system behavior under load with **authenticated** requests against real business endpoints. All tests report latency percentiles (p50/p95/p99).

### Entry Points

#### 1. Idempotency (Concurrent)
Tests concurrent writes with the same idempotency key.

```bash
./scripts/demo-stress.sh idempotency
```

**What it does:**
- Sends 20 concurrent POST `/v1/ledger/entries` with the same idempotency key
- Sends 10 sequential replay requests with a different key
- Verifies exactly 1 entry created per key, rest return cached responses

**Expected outcome:**
- Concurrent: <= 1 returns 201, rest return 200
- Serial: First returns 201, remaining 9 return 200
- No duplicate ledger entries created

#### 2. Evidence Determinism
Tests evidence pack generation produces deterministic root hashes.

```bash
./scripts/demo-stress.sh evidence
```

**What it does:**
- Generates evidence packs 10 times for locked period `demo_period_2025_q4`
- Calls GET `/v1/periods/:id/evidence` with authentication
- Extracts `rootHash` from each response's `ledger_snapshot.json`

**Expected outcome:**
- All 10 requests return 200
- All `rootHash` values are identical (deterministic)

#### 3. Concurrent Reads + Writes
Tests concurrency under mixed workload.

```bash
./scripts/demo-stress.sh concurrent
```

**What it does:**
- Sends 50 concurrent authenticated GET `/v1/periods` requests
- Sends 20 concurrent POST `/v1/ledger/entries` with unique idempotency keys

**Expected outcome:**
- >= 90% of reads succeed (some may be rate-limited)
- All 20 writes return 201

#### 4. Rate Limit Saturation
Tests that rate limiting actually triggers.

```bash
./scripts/demo-stress.sh ratelimit
```

**What it does:**
- Sends 30 rapid POST `/v1/auth/login` requests (auth tier: 20/min)
- Counts 429 vs 401 responses

**Expected outcome:**
- At least 5 requests return 429 Too Many Requests
- First ~20 return 401 (invalid credentials)

### Running All Stress Tests

```bash
./scripts/demo-stress.sh all
```

Runs all 6 stress tests and produces a JSON summary at `./stress-results.json` with latency percentiles.

## Edge Cases

### Test Harness

Run all 13 edge case tests:

```bash
./scripts/demo-edgecases.sh
```

### Automated Edge Case Tests

The script tests the following scenarios with proper authentication:

| # | Test | Endpoint | Expected |
|---|------|----------|----------|
| 1 | Missing required fields | POST `/v1/ledger/entries` | 400 or 422 |
| 2 | Invalid JSON payload | POST `/v1/ledger/entries` | 400 |
| 3 | Cross-tenant access | GET `/v1/periods/:fake-id` | 404 |
| 4 | Rate limit trigger | 30x POST `/v1/auth/login` | >= 5x 429 |
| 5 | Invalid HTTP method | DELETE `/v1/periods` | 404 or 405 |
| 6 | Nonexistent endpoint | GET `/v1/nonexistent/...` | 404 |
| 7 | Oversized payload (2MB) | POST `/v1/ledger/entries` | 413 or 400 |
| 8 | SQL injection (query) | GET `/v1/periods?id=...` | NOT 500 |
| 9 | SQL injection (body) | POST `/v1/ledger/entries` | NOT 500 |
| 10 | XSS in input | POST `/v1/ledger/entries` | NOT 500 |
| 11 | Path traversal | GET `/v1/periods/../../etc/passwd` | 400 or 404 |
| 12 | Locked period mutation | POST `/v1/ledger/entries` | 400 or 422 |
| 13 | RBAC violation | POST `/v1/regulator/tokens` (member) | 403 |

### Additional Manual Edge Cases

These scenarios are documented for manual testing:

#### Duplicate Webhook/Import
**Scenario:** Same idempotency key submitted twice.

```bash
curl -X POST http://localhost:3000/v1/ledger/entries \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: duplicate-test-001" \
  -d '{"accountId":"demo_acc_operating","periodId":"demo_period_2026_q1","entryType":"FUNDING_ALLOCATED","amountCents":10000}'
```

**Expected:** First returns 201, subsequent returns 200 with same entry (no duplicate).

#### Invalid Amount Format
**Scenario:** Non-integer cents value.

**Expected:** 400 Bad Request - amountCents must be integer.

#### Expired Regulator Token
**Scenario:** Using a regulator token past its expiry.

**Expected:** 401 Unauthorized - token expired.

#### Invalid Regulator Token Scope
**Scenario:** Regulator token accessing non-evidence endpoints.

**Expected:** 403 Forbidden - regulator tokens are evidence-only.

#### Reopen Already Open Period
**Scenario:** Attempting to reopen a period that's already open.

**Expected:** 400 Bad Request - period is not locked.

### Rate Limit Tiers

Rate limits are enforced per IP, per minute:

| Category | Limit | Endpoints |
|----------|-------|-----------|
| Auth | 20/min | `/v1/auth/*` |
| Regulator | 60/min | `/v1/regulator/*` |
| Evidence | 30/min | `/v1/*/evidence/*` |
| Default | 100/min | All other `/v1/*` endpoints |
| Health | Excluded | `/health` only |

Note: `/health/ready` is rate-limited at the default tier.

## Demo Reset

To reset the demo tenant after testing:

```bash
pnpm demo:cleanup
pnpm demo:seed
```

This removes all demo data (entities with `demo_` prefix) and re-seeds fresh data.

## Results Output

Both scripts produce:
- Console output with pass/fail status and auth mode
- JSON summary file:
  - `./stress-results.json` (stress tests, includes latency percentiles)
  - `./edgecase-results.json` (edge cases)

Stress test JSON includes per-test latency:
```json
{
  "timestamp": "2026-02-16T12:00:00Z",
  "authMode": "jwt",
  "testsRun": 6,
  "passed": 6,
  "failed": 0,
  "results": [
    {
      "name": "idempotency-concurrent",
      "passed": true,
      "duration_ms": 450,
      "details": "1 created, 19 cached",
      "latency": { "p50_ms": 22, "p95_ms": 45, "p99_ms": 52 }
    }
  ]
}
```

## k6 Load Tests

For sustained load testing beyond bash/curl, k6 tests are available in `tests/load/`:

```bash
k6 run tests/load/baseline.js        # 5 VUs, 2 min baseline
k6 run tests/load/load-test.js       # Up to 100 VUs, ~18 min
k6 run tests/load/stress-test.js     # Up to 400 VUs, ~40 min
k6 run tests/load/spike-test.js      # Spike to 500 VUs
```

Performance targets: p50 < 100ms, p95 < 500ms, p99 < 1000ms, error rate < 0.1%.
