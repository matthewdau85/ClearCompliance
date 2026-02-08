# ClearCompliance Demo Recording Script

**Duration:** ~8-10 minutes
**Resolution:** 1920x1080 (recommended)
**Browser:** Chrome (dark mode optional)

---

## Pre-Recording Setup

### 1. Start Services (if not already running)

```bash
# Terminal 1 — API Server
pnpm dev
# Wait for: Server running on http://localhost:3000

# Terminal 2 — Webapp
pnpm dev:webapp
# Wait for: Local: http://localhost:5173
```

### 2. Verify Everything Works

```bash
curl http://localhost:3000/health
# Should return: {"ok":true}
```

### 3. Browser Prep

- Open http://localhost:5173 in Chrome
- Clear browser cache if needed (Ctrl+Shift+Delete)
- Close other tabs
- Set window to 1920x1080
- Optional: Open Chrome DevTools Network tab (collapsed) for showing API calls

---

## Recording Script

### SCENE 1: Dashboard Overview (0:00 - 1:30)

**URL:** http://localhost:5173

**Narration:**
> "This is ClearCompliance — an automated PAYGW and GST management system built for Australian tax compliance. Let me walk you through the key features."

**What to show:**
1. The **demo banner** at the top (acknowledges demo mode)
2. The **context bar** showing: Tenant > Organisation > Period selection
3. **Stat cards**: Open Periods, Locked Periods, Tax Holdings, Alerts
4. **"What Needs Doing" panel** — prioritised action items with severity badges
5. **Period Status donut chart** — OPEN/LOCKED/ARCHIVED distribution
6. **Alert Severity bar chart** — CRITICAL/HIGH/MEDIUM/LOW breakdown
7. **Tax Account Balances bar chart** — PAYGW, GST, SUPER holdings
8. **BAS Payment Trend area chart** — PAYGW vs GST over time
9. **Role-based gradient avatar** in navbar (purple for OWNER, blue for ADMIN)

**Script:**
> "The dashboard shows our compliance overview with interactive charts. We have six periods across two financial years. The 'What Needs Doing' panel prioritises outstanding actions. The charts show period status distribution, alert severity breakdown, and tax account balances. The BAS trend shows payment patterns over time."

---

### SCENE 2: Period Management (1:30 - 3:00)

**Click:** "Periods" in the navbar

**Narration:**
> "Let's look at period management. Periods follow a strict lifecycle: OPEN, LOCKED, then ARCHIVED."

**What to show:**
1. The **periods table** with both periods listed
2. **Status badges** — green for OPEN, blue/locked icon for LOCKED
3. Click **"View"** on the Q1 2026 (OPEN) period

**On Period Detail page, show:**
4. The **Period State Machine** visualisation (OPEN -> LOCKED transition)
5. **Reconciliation status** section
6. Note any blocking conditions displayed

**Script:**
> "Each period has a state machine. To lock a period, reconciliation must pass first. The system checks that expected tax amounts match actual allocations. If there's a variance beyond the threshold, locking is blocked — this prevents filing incorrect BAS returns."

**Then click:** "View" on Q4 2025 (LOCKED) period
7. Show the **locked state** — greyed out actions, locked badge
8. Note the **snapshot hash** if visible

**Script:**
> "Once locked, the period becomes immutable. Every ledger entry is hash-chained. This gives us a tamper-evident audit trail suitable for regulator submission."

---

### SCENE 3: Ledger (3:00 - 4:30)

**Click:** "Ledger" in the navbar

**Narration:**
> "The ledger is append-only and immutable. No entries can be modified or deleted after posting."

**What to show:**
1. **Period selector** — click on Q1 2026 to show its entries
2. **Entry type filter buttons** — show the different types (FUNDING_ALLOCATED, PAYROLL_GROSS, PAYGW_WITHHELD, GST_COLLECTED)
3. Click a few **filter buttons** to show filtering in action
4. **Summary cards** at the top — Total Debits, Total Credits, Net, Entry Count
5. **Colour-coded entries** — green for credits, red for debits
6. Point out the **entry types** and amounts

**Script:**
> "We have 24 ledger entries for Q1 2026. These were generated from payroll and sales scenarios. You can see funding allocations, payroll gross entries, PAYGW withholding, and GST collected. The summary shows total debits and credits. Each entry type has a specific colour code for quick identification."

**Filter demo:**
- Click "PAYGW_WITHHELD" — show just the withholding entries
- Click "GST_COLLECTED" — show just the GST entries
- Click "All" to reset

---

### SCENE 4: Tax Calculation (4:30 - 5:30)

**Open a new browser tab** or use the API docs.

**Option A: Show via OpenAPI Docs**
- Navigate to http://localhost:3000/docs
- Show the Swagger UI with all endpoints listed
- Point out the `/v1/tax/calculate` endpoint
- Show the available tax types: PAYGW, GST, SUPER, FBT

**Option B: Show via curl (if you prefer terminal)**

```bash
# PAYGW calculation — $1,000 weekly with tax-free threshold
curl -s -X POST http://localhost:3000/v1/tax/calculate \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: demo-paygw-1" \
  -d '{
    "taxType": "PAYGW",
    "amountCents": 100000,
    "effectiveDate": "2024-07-01T00:00:00.000Z",
    "options": {
      "payPeriod": "WEEKLY",
      "claimsTaxFreeThreshold": true
    }
  }'

# GST calculation — $1,100 inclusive
curl -s -X POST http://localhost:3000/v1/tax/calculate \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: demo-gst-1" \
  -d '{
    "taxType": "GST",
    "amountCents": 110000,
    "effectiveDate": "2024-07-01T00:00:00.000Z",
    "options": {
      "isGstInclusive": true
    }
  }'
```

**Script:**
> "The tax engine uses ATO-certified coefficients from NAT 1004. For a $1,000 weekly gross with the tax-free threshold, the system calculates $143 in withholding — a 14.3% effective rate. This is a deterministic calculation: same inputs always produce the same output, which is critical for compliance. The engine also handles GST, Superannuation, and FBT."

---

### SCENE 5: Evidence Packs (5:30 - 6:30)

**Click:** "Evidence" in the navbar

**Narration:**
> "Evidence packs are cryptographically signed compliance bundles for regulator submission."

**What to show:**
1. The **locked periods list** — only LOCKED periods can generate packs
2. Click **"Generate Evidence Pack"** for Q4 2025
3. Show the **generated pack** with:
   - Manifest summary (Period Type, Entry Count, Snapshot Hash, Chain Hash)
   - **Verification badges** — Hash Chain Verified, Snapshot Verified
   - Download button
4. Click **"Download"** to save the JSON file

**Script:**
> "For the locked Q4 2025 period, we generate an evidence pack. This includes the period snapshot, all ledger entries, the audit chain, and a verification manifest. Each file is SHA-256 hashed and the entire pack is hash-chained. This creates a tamper-evident bundle that a regulator can independently verify."

---

### SCENE 6: Obligations & Alerts (6:30 - 7:30)

**Click:** "Obligations" in the navbar

**What to show:**
1. The **obligations table** (may be empty in demo)
2. **Status filters** — PENDING, OVERDUE, SATISFIED, WAIVED
3. Explain the obligation types: PAYGW_MONTHLY, GST_QUARTERLY, etc.

**Click:** "Alerts" in the navbar

**What to show:**
4. The **alerts page** with severity filters
5. Explain the alert types: RECONCILIATION_VARIANCE, OVERDUE_OBLIGATION, etc.
6. Show the **ComplianceAlert** component structure — rule name, evidence, remediation

**Script:**
> "The system tracks compliance obligations with due dates and alerts for variances. When a reconciliation detects a variance beyond the threshold — say PAYGW withholding is under-allocated by more than 1% — it generates an alert. Each alert shows the evidence, the expected vs actual amounts, and required remediation steps."

---

### SCENE 7: Integrations (7:30 - 8:00)

**Click:** "Integrations" in the sidebar

**What to show:**
1. **Available Connectors** section — 8 connectors across 4 categories
2. Categories: Accounting Software (Xero, MYOB, QuickBooks, Reckon), Bank Feeds (ANZ, CommBank, NAB, Westpac), Payroll Systems, ATO Portal
3. **Active Integrations** — Xero (CONNECTED), ANZ (CONNECTED), CommBank (PENDING)
4. Status badges and last sync times
5. Connect modal with auth-method-specific inputs (OAuth2 vs API Key)

**Script:**
> "The integrations page shows 8 available connectors grouped by category. We have active connections to Xero and ANZ Bank with a pending CommBank integration. Each connector shows its sync status and capabilities."

---

### SCENE 8: OpenAPI & Architecture (8:00 - 8:30)

**Navigate to:** http://localhost:3000/docs

**What to show:**
1. The **Swagger UI** with all endpoint groups
2. Expand one or two endpoints to show schema
3. Point out the tags: periods, ledgers, tax, evidence, alerts, etc.

**Script:**
> "The entire API is documented with OpenAPI 3.1. Every endpoint has request/response schemas, authentication requirements, and validation rules. This makes integration straightforward for third-party developers."

---

### SCENE 9: Closing (8:30 - 9:00)

**Navigate back to:** Dashboard (http://localhost:5173)

**Script:**
> "To summarise: ClearCompliance provides deterministic tax calculations using ATO-certified data, an immutable hash-chained ledger, cryptographically signed evidence packs, automated compliance alerts, and a full RBAC system with 5 roles. The system has 1,003 automated tests across 86 test files, 101 HTTP endpoints, 22 route modules, and a client-side demo mode with comprehensive mock data covering all 20+ pages."

---

## Post-Recording Notes

### Key Numbers to Mention

- **1,003 tests** across 86 test files (538 api-gw, 265 shared, 79 plugins, 83 webapp, 38 connectors)
- **101 HTTP endpoints** across 22 route modules under /v1/ prefix
- **200 source files** (62 api-gw, 42 shared, 4 plugins, 76 webapp, 16 connectors)
- **36 controls** (CC-001 through CC-036) documented
- **5 RBAC roles** with capability-based authorization
- **ATO NAT 1004** coefficient formula (y = ax - b)
- **SHA-256** hash chains + **Ed25519** evidence signing
- **3-layer tenant isolation**: Prisma middleware + AsyncLocalStorage + auth context
- **Client-side demo mode**: DemoApiClient with 25 data categories, no backend required
- **8 connectors**: Xero, MYOB, QuickBooks, Reckon, ANZ, CommBank, NAB, Westpac

### API Curl Commands for Terminal Demo

```bash
# Health check
curl -s http://localhost:3000/health | python3 -m json.tool

# List periods
curl -s http://localhost:3000/v1/periods \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin" | python3 -m json.tool

# PAYGW Tax Calculation
curl -s -X POST http://localhost:3000/v1/tax/calculate \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: demo-paygw-$(date +%s)" \
  -d '{"taxType":"PAYGW","amountCents":100000,"effectiveDate":"2024-07-01T00:00:00.000Z","options":{"payPeriod":"WEEKLY","claimsTaxFreeThreshold":true}}' \
  | python3 -m json.tool

# GST Calculation (inclusive)
curl -s -X POST http://localhost:3000/v1/tax/calculate \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: demo-gst-$(date +%s)" \
  -d '{"taxType":"GST","amountCents":110000,"effectiveDate":"2024-07-01T00:00:00.000Z","options":{"isGstInclusive":true}}' \
  | python3 -m json.tool

# Super Calculation
curl -s -X POST http://localhost:3000/v1/tax/calculate \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: demo-super-$(date +%s)" \
  -d '{"taxType":"SUPER","amountCents":2500000,"effectiveDate":"2024-07-01T00:00:00.000Z","options":{"payPeriod":"QUARTERLY"}}' \
  | python3 -m json.tool

# Search
curl -s "http://localhost:3000/v1/search?q=PAYGW" \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin" | python3 -m json.tool

# Audit Log
curl -s "http://localhost:3000/v1/audit" \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin" | python3 -m json.tool

# OpenAPI Docs (browser)
# http://localhost:3000/docs
```

### Troubleshooting

| Issue | Fix |
|-------|-----|
| API returns 401 | Check headers: `X-Organisation-Id: demo_org_clearcompliance_v1`, `X-User-Id: demo_user_admin` |
| Webapp shows blank | Check browser console; ensure API is running on :3000 |
| CORS errors | Ensure `.env` has `CORS_ORIGIN=true` and restart API |
| No ledger data | Run `pnpm demo:scenario` to populate entries |
| Database errors | Run `pnpm prisma:generate` then restart API |
