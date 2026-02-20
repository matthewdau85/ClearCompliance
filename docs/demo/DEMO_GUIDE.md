# ClearCompliance Demo Guide

This guide provides step-by-step instructions for demonstrating the ClearCompliance PAYGW/GST compliance platform.

## Preconditions

### System Requirements
- Node.js 20+
- pnpm 9.15+
- PostgreSQL 15+ (or Docker)
- Terminal with UTF-8 support

### Environment Setup
1. Copy `.env.example` to `.env` and configure:
   ```bash
   cp .env.example .env
   ```
2. Required environment variables:
   ```
   DATABASE_URL=postgresql://user:pass@localhost:5432/clearcompliance
   ENCRYPTION_KEY=<32-byte-hex-key>
   JWT_SECRET=<secure-random-string>
   ```

### Database Setup
```bash
pnpm prisma:generate
pnpm prisma:migrate
```

## Demo Options

### Option 1: Full Stack (API + Database)

Run the complete demo setup with a single command:

```bash
./scripts/demo-up.sh
```

This script will:
1. Check prerequisites
2. Run database migrations
3. Seed demo data (organisation, users, accounts, periods)
4. Run demo scenarios (payroll and sales events)
5. Start the API server
6. Print demo credentials and endpoints

Then start the webapp separately:
```bash
cd apps/webapp && pnpm dev
```

### Option 2: Client-Side Only (No Backend Required)

For a quick demo without any database or API server:

```bash
cd apps/webapp
echo "VITE_DEMO_MODE=true" > .env
pnpm dev
# → http://localhost:5173 with full mock data
```

The webapp's `DemoApiClient` provides comprehensive mock data for all 25+ pages:
- 6 periods, 8 accounts, 34 ledger entries, 4 BAS returns
- 17 connectors (Xero, MYOB, QuickBooks, Reckon, ANZ, CBA, Westpac, NAB, Basiq, KeyPay, Employment Hero, Square, Lightspeed, ATO STP, ATO BAS, PayTo, MockData)
- 3 active integrations, 8 alerts, 10 obligations
- AI anomaly alerts, BAS forecasts, compliance chat
- 5 ClearLearn courses with lessons, progress, and certificates
- Recharts visualizations on Dashboard, Alerts, Allocations, BAS, Ledger, Obligations, Reconciliation
- BAS Workflow guided 5-step lodgement process with global period/BAS selector and auto-return navigation
- Team management with RBAC roles
- Billing & subscription management
- Outbound payment automation (PayTo, BPAY, NPP, EFT routing)
- Progressive disclosure sidebar (hides advanced features until wizard is complete)
- Connector settings panel (click any connected integration to view/edit settings)

## Short Demo Path (5-8 minutes)

### Step 1: Start the Demo Environment
```bash
./scripts/demo-up.sh
```
**Say:** "Starting the ClearCompliance demo environment with pre-seeded Australian business data."

### Step 2: View Period Status
```bash
curl -s http://localhost:3000/v1/periods \
  -H "Authorization: Bearer $DEMO_TOKEN" | jq
```
**Say:** "Here we see Q1 2026 period in OPEN status, ready to receive transactions."

### Step 3: Review Ledger Entries
```bash
curl -s "http://localhost:3000/v1/periods/$PERIOD_ID/entries" \
  -H "Authorization: Bearer $DEMO_TOKEN" | jq
```
**Say:** "The ledger shows payroll and sales entries imported from connected systems, each with cryptographic idempotency keys."

### Step 4: Lock the Period
```bash
curl -s -X POST "http://localhost:3000/v1/periods/$PERIOD_ID/lock" \
  -H "Authorization: Bearer $DEMO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}' | jq
```
**Say:** "Locking the period creates an immutable snapshot with a deterministic hash of all entries."

### Step 5: Generate Evidence Pack
```bash
curl -s -X POST "http://localhost:3000/v1/evidence/generate" \
  -H "Authorization: Bearer $DEMO_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"periodId\": \"$PERIOD_ID\"}" | jq
```
**Say:** "The evidence pack bundles all compliance data with SHA-256 hashes for regulator verification."

### Step 6: Verify Evidence (CLI)
```bash
pnpm evidence:verify ./evidence-packs/latest.zip
```
**Say:** "Independent verification confirms data integrity - any tampering would break the hash chain."

### Step 7: Regulator Access
```bash
# Create regulator token
curl -s -X POST "http://localhost:3000/v1/regulator/tokens" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"organisationId\": \"$ORG_ID\", \"expiresInDays\": 30}" | jq

# Use regulator token (read-only access)
curl -s "http://localhost:3000/regulator/evidence/$EVIDENCE_ID" \
  -H "Authorization: Bearer $REGULATOR_TOKEN" | jq
```
**Say:** "Regulators receive time-limited, read-only tokens scoped to specific evidence packs."

### Step 8: Show Audit Trail
```bash
curl -s "http://localhost:3000/v1/audit?limit=10" \
  -H "Authorization: Bearer $DEMO_TOKEN" | jq
```
**Say:** "Every action is recorded in a hash-chained audit log - immutable and cryptographically linked."

## Long Demo Path (15-20 minutes)

Includes all short demo steps plus:

### Step 9: Admin Audit Log Deep Dive
```bash
# View audit log with hash chain verification
curl -s "http://localhost:3000/v1/audit/verify" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq
```
**Say:** "The audit log uses hash chaining - each entry links to the previous, making tampering detectable."

### Step 10: Idempotency Replay Demo
```bash
# Run the same scenario twice - should produce identical results
pnpm demo:scenario payroll
pnpm demo:scenario payroll
```
**Say:** "Running the same import twice demonstrates idempotency - no duplicate entries are created."

### Step 11: Reopen and Re-lock Period
```bash
# Reopen the period (requires ADMIN role)
curl -s -X POST "http://localhost:3000/v1/periods/$PERIOD_ID/reopen" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"reason": "Adding late adjustment"}' | jq
```
**Say:** "Periods can be reopened for corrections - the version increments and a new snapshot will be created."

```bash
# Add a correction entry
curl -s -X POST "http://localhost:3000/v1/ledger/entries" \
  -H "Authorization: Bearer $DEMO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "periodId": "'$PERIOD_ID'",
    "accountId": "'$ACCOUNT_ID'",
    "entryType": "ADJUSTMENT",
    "amountCents": -5000,
    "description": "Late payroll adjustment",
    "idempotencyKey": "adjustment-001"
  }' | jq
```
**Say:** "Corrections are added as new entries - we never modify existing data, only append."

```bash
# Re-lock with new version
curl -s -X POST "http://localhost:3000/v1/periods/$PERIOD_ID/lock" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq
```
**Say:** "Re-locking creates version 2 with a new root hash that includes all corrections."

### Step 12: Cross-Tenant Security Demo
```bash
# Attempt to access another organisation's data (should fail)
curl -s "http://localhost:3000/v1/periods" \
  -H "Authorization: Bearer $OTHER_ORG_TOKEN"
# Returns empty array or 404 - no cross-tenant leakage
```
**Say:** "Multi-tenant isolation ensures organisations can never see each other's data."

### Step 13: Rate Limiting Demo
```bash
# Rapid requests trigger rate limiting
for i in {1..50}; do
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/health
done | sort | uniq -c
```
**Say:** "Rate limiting protects the system - excessive requests receive 429 responses."

## Proof Artifacts

| Proof Point | Screen/Output | What It Demonstrates |
|-------------|---------------|---------------------|
| Period Lock | `POST /periods/:id/lock` response | Shows `rootHash` and `version` |
| Evidence Pack | Generated ZIP file | Contains `manifest.json` with all hashes |
| Verify CLI | `pnpm evidence:verify` output | Shows hash verification results |
| Audit Chain | `GET /audit-logs/verify` | Shows hash chain integrity |
| Idempotency | Duplicate import response | Shows `entriesCreated: 0` on replay |
| Regulator Access | Regulator token endpoint | Shows scoped, read-only access |

## Demo Reset

To reset the demo environment:

```bash
./scripts/demo-cleanup.sh
./scripts/demo-up.sh
```

This removes all demo data and re-seeds fresh data.

## Troubleshooting

### Database Connection Failed
- Ensure PostgreSQL is running
- Check `DATABASE_URL` in `.env`
- Run `pnpm prisma:migrate` to apply migrations

### Evidence Verification Failed
- Ensure the evidence pack wasn't modified after generation
- Check that the period was locked before evidence generation

### Rate Limited During Demo
- Wait 60 seconds for rate limit window to reset
- Or restart the server to clear in-memory rate limit state

## Environment Variables for Demo

```bash
# Set these after running demo-up.sh
export DEMO_TOKEN="<from demo-up.sh output>"
export ADMIN_TOKEN="<from demo-up.sh output>"
export REGULATOR_TOKEN="<from regulator token creation>"
export ORG_ID="demo_org_clearcompliance_v1"
export PERIOD_ID="<from periods list>"
export ACCOUNT_ID="<from accounts list>"
```

## Data Integrity Rules

### Deterministic Dates
All demo fixtures use explicit dates that sit inside the seeded period. **Never use "today"-relative fixtures** — this ensures demo output is reproducible regardless of when the demo is run.

## Stress Testing

### Edge Case Validation
```bash
# Run 9 negative test scenarios (cross-tenant access, immutability, etc.)
./scripts/demo-edgecases.sh
```

### Comprehensive Stress Tests
```bash
# Run all stress tests (idempotency, evidence integrity, concurrency)
./scripts/demo-stress.sh all
```

Stress tests validate:
- Idempotent seed re-runs (rerun seed and confirm no duplicates)
- Duplicate submissions with same idempotency key
- Cross-tenant access attempts (confirm 403/404)
- Period lock immutability enforcement
- Evidence pack checksum verification
- Concurrent request handling at 10x load

## Edge Cases to Demonstrate

| Scenario | Expected Behaviour |
|----------|--------------------|
| Period rollover | New period created, previous period remains locked |
| Lock/reopen cycle | Predictable version increment on re-lock |
| Missing connector events | Obligations remain deterministic with empty inputs |
| Redaction in stored responses | Sensitive fields masked in connector sync logs |
| Rate limiting | 429 responses after rapid requests (100 req/min default) |
| Cross-tenant isolation | Empty results returned (not errors) — no data leakage |
