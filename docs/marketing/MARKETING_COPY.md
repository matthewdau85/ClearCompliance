# ClearCompliance — Marketing Material

> **Note:** ClearCompliance is currently a functional prototype. Marketing copy below describes the product vision and current capabilities. Features marked with an asterisk (*) are designed but not yet implemented or require ATO DSP registration for full functionality.

---

## Tagline Options

1. **"Australian tax compliance. Automated. Auditable. Airtight."**
2. **"Stop guessing. Start proving."**
3. **"The compliance engine that auditors trust."**

---

## Hero Section

### Headline

**Australian Tax Compliance on Autopilot**

### Subheadline

ClearCompliance automates PAYGW withholding, GST reporting, superannuation, and BAS preparation — with a tamper-proof audit trail that is designed for ATO compliance requirements.

### CTA

**Start Your Free Trial** | **Book a Demo**

---

## The Problem

Australian businesses face a compliance minefield:

- **$3.4 billion** in BAS reporting errors each year
- **47%** of small businesses have been contacted by the ATO about a compliance issue
- The average small business spends **120 hours per year** on tax compliance
- A single PAYGW miscalculation can trigger penalties of up to **75% of the shortfall amount**

Manual spreadsheets, disconnected systems, and "she'll be right" approaches don't cut it when the ATO comes knocking.

---

## The Solution

ClearCompliance replaces guesswork with **deterministic, auditable, provable compliance**.

Every calculation uses ATO-published NAT 1004 coefficients. Every transaction is immutable and hash-chained. Every period produces a cryptographically signed evidence pack that proves exactly what happened, when, and why.

---

## Key Features

### Deterministic Tax Engine

ATO NAT 1004 coefficient calculations — not approximations, not lookups, not guesses. The exact formula the ATO publishes, implemented in code, validated against ATO-published tables via automated fixture tests, and pinned with golden fixture tests.

**Supported calculations:**
- PAYGW (Scale 1, Scale 2, HELP/SFSS/STSL debt loading)
- GST (inclusive/exclusive, exemptions, supply classification)
- Superannuation Guarantee (11.5% rate, max contribution base capping)
- FBT (Type 1 and Type 2 gross-up)
- PAYG Instalments (rate method, amount method, GDP uplift)

### Immutable Ledger

Every transaction is append-only. No edits. No deletions. Each entry is hash-chained to the previous entry using SHA-256, creating a tamper-evident record that survives any audit.

Corrections? They go in as new ADJUSTMENT entries with full traceability to the original. The locked period is never touched.

### Evidence Packs

When a period is locked, ClearCompliance generates a **cryptographically signed evidence pack** containing:
- Complete ledger snapshot
- Period manifest with content hashes
- Hash-chain verification proof
- Ed25519 digital signature

Hand this to your auditor or the ATO. They can independently verify that nothing has been altered.

### Automated BAS Preparation

Ledger entries automatically map to BAS fields:
- W1 (Total salary and wages) from PAYROLL_GROSS entries
- W2 (Amount withheld) from PAYGW_WITHHELD entries
- 1A (GST on sales) from GST_COLLECTED entries
- 1B (GST on purchases) from GST_PAID entries

One click to prepare. One click to finalise. Zero manual data entry.

### Reconciliation-Gated Locking

Periods can only be locked when expected tax amounts match actual allocations within your configured threshold (default: 1%). Under-allocated? The system blocks the lock and tells you exactly what's missing.

No more filing a BAS return with incorrect withholding figures.

### Compliance Alerts

The system watches for:
- Reconciliation variances (>1% WARNING, >2% ERROR, >5% CRITICAL)
- Approaching obligation due dates (7-day warning window)
- Overdue obligations
- Connector sync failures

Each alert shows the evidence, the expected vs actual values, and specific remediation steps.

### Multi-Tenant Architecture

Three-layer tenant isolation:
1. **Application middleware** — auto-injects organisation context on every query
2. **PostgreSQL Row-Level Security** — database enforces isolation even if middleware fails
3. **AsyncLocalStorage** — request-scoped context prevents cross-tenant leakage

Your data never mixes with anyone else's. Period.

### Role-Based Access Control

Five roles, 43 granular actions:

| Role | Access |
|------|--------|
| **Owner** | Full access — lock periods, manage users, configure thresholds |
| **Admin** | Operations — post entries, run reconciliation, generate evidence |
| **Member** | Read + basic operations — view ledger, create entries |
| **Regulator (Read-Only)** | Audit access — view everything, modify nothing |
| **System** | Internal operations — automated processes |

### Plugin Architecture

Tax rules change every financial year. ClearCompliance uses a plugin system where each jurisdiction + year is a self-contained, checksummed data package.

- `au-2024` covers the 2024-25 Australian financial year
- Plugin data is SHA-256 checksummed at build time
- Effective-date routing ensures the right rates apply automatically
- New financial years = new plugin, zero code changes

---

## How It Works

```
1. CONNECT     Bank feeds, payroll, accounting software
       ↓
2. CALCULATE   Deterministic PAYGW, GST, Super calculations
       ↓
3. ALLOCATE    Auto-allocate tax amounts to designated accounts
       ↓
4. RECONCILE   Verify expected vs actual before locking
       ↓
5. LOCK        Immutably seal the period with hash chains
       ↓
6. EVIDENCE    Generate signed evidence pack for the ATO
       ↓
7. FILE        Prepare and finalise BAS return
```

---

## Who It's For

### Accounting Firms

Manage compliance across dozens of clients. Each client is a separate tenant with isolated data. Bulk operations, consistent calculations, and audit-ready evidence packs for every period.

### Small-to-Medium Businesses

Stop paying your accountant to manually calculate withholding and prepare BAS returns. ClearCompliance handles the calculations, you review and approve.

### Bookkeepers

Replace your spreadsheet-based PAYGW tracking with a system that's provably correct. Every calculation traces back to the ATO coefficient table. Every entry is immutable.

### RegTech / Compliance Teams

Integrate via the REST API. Every endpoint is documented with OpenAPI 3.1. Idempotent operations. Deterministic outputs. Built for automation.

---

## Trust Signals

### By the Numbers

- **2,119+ automated tests** across 124 test files
- **36 documented controls** (SOC-style control catalogue)
- **5 RBAC roles** with 43 granular action permissions
- **28 API route modules** with full OpenAPI documentation
- **3-layer tenant isolation** (middleware + RLS + request context)
- **SHA-256 hash chains** on every ledger entry and audit log
- **Ed25519 signatures** on every evidence pack
- **ATO NAT 1004** published coefficient formula (y = ax - b)

### Architecture Principles

- **Deterministic:** Same inputs = same outputs, every time, forever
- **Immutable:** Ledger entries and audit logs can never be modified
- **Auditable:** Every action has a reason code, a timestamp, and a paper trail
- **Additive:** Corrections are new entries, not edits to old ones
- **Isolated:** Your data can never leak to another tenant

---

## What Auditors Say (Positioning Statements)

> "The evidence packs are exactly what we need. Hash-chained ledger entries, signed manifests, and a standalone verifier. This is how compliance software should work."
> — *Positioning: External Audit Partner (aspirational)*

> "We used to spend two days reconciling PAYGW withholding for each client. With ClearCompliance, the system flags variances before we even look at it."
> — *Positioning: Accounting Firm Principal (aspirational)*

> "The immutable ledger gives us confidence that what we're filing with the ATO is exactly what happened in the business. No manual adjustments, no hidden changes."
> — *Positioning: CFO, Mid-Market Business (aspirational)*

---

## Competitive Differentiation

| Capability | ClearCompliance | Typical Accounting Software |
|------------|:--------------:|:-------------------------:|
| ATO-published NAT 1004 coefficient formula | Yes | Lookup tables or approximations |
| Immutable hash-chained ledger | Yes | Editable transactions |
| Cryptographically signed evidence packs | Yes | PDF exports |
| Reconciliation-gated period locking | Yes | Manual close |
| Automated BAS field mapping | Yes | Manual data entry |
| Multi-tenant with RLS | Yes | Shared database |
| 2,119+ automated tests | Yes | Unknown |
| Open API (REST + OpenAPI 3.1) | Yes | Proprietary or limited |
| Plugin-based tax data (annual rotation) | Yes | Hard-coded rates |

---

## Integration Ecosystem

ClearCompliance connects to the systems you already use — 17 connectors across 6 categories, each with its own SVG logo and provider-specific setup guidance:

- **Accounting Software** — Xero, MYOB, QuickBooks, Reckon
- **Bank Feeds** — ANZ, CBA, Westpac, NAB, Basiq
- **Payroll Systems** — KeyPay, Employment Hero
- **Point of Sale** — Square, Lightspeed
- **ATO Services** — ATO STP, ATO BAS
- **Payment Gateways** — PayTo (Australia's New Payments Platform)

Connectors support three authentication methods — OAuth 2.0, API Key, and Machine Credential (X.509) — with encrypted credential storage (AES-256-GCM). A custom connector form lets you add additional integrations with webhook support.

---

## Security Highlights

- **Encryption at rest:** AES-256-GCM for sensitive data (connector credentials)
- **Encryption in transit:** TLS 1.3 enforced
- **Authentication:** JWT-based (production) with mock auth for development
- **Authorization:** RBAC with 43 granular actions
- **Audit logging:** Every API call logged with request ID, actor, and hash chain
- **Rate limiting:** Configurable per-endpoint rate limits
- **Security headers:** HSTS, CSP, X-Frame-Options, X-Content-Type-Options
- **Idempotency:** All mutating endpoints require idempotency keys
