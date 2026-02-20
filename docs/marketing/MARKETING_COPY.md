# ClearCompliance — Marketing Material

> **Note:** ClearCompliance is currently a functional prototype. Marketing copy below describes the product vision and current capabilities. Features marked with an asterisk (*) are designed but not yet deployed to production or require ATO DSP registration for full functionality.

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

ClearCompliance automates PAYGW withholding, GST reporting, superannuation, FBT, and BAS preparation — with a tamper-proof audit trail, AI-powered insights, and cryptographic evidence packs designed for ATO compliance.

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

Every calculation uses ATO-published NAT 1004 coefficients. Every transaction is immutable and hash-chained. Every period produces a cryptographically signed evidence pack that proves exactly what happened, when, and why. And AI-powered anomaly detection catches issues before they become penalties.

---

## Key Features

### Deterministic Tax Engine — 10 Tax Types

ATO NAT 1004 coefficient calculations — not approximations, not lookups, not guesses. The exact formula the ATO publishes, implemented in code, validated against ATO-published tables via automated fixture tests, and pinned with golden fixture tests.

**Supported calculations:**
- PAYGW (Scale 1, Scale 2, HELP/SFSS/STSL debt loading)
- GST (inclusive/exclusive, exemptions, supply classification)
- Superannuation Guarantee (11.5% rate, max contribution base capping)
- FBT (Type 1 and Type 2 gross-up, 47% rate)
- PAYG Instalments (rate method, amount method, GDP uplift)
- Medicare Levy (2% rate with shade-in formula)
- Fuel Tax Credits (per-litre rate calculation)
- Wine Equalisation Tax (29% rate with rebate cap)
- Luxury Car Tax (33% above threshold)
- Payroll Tax (8 state/territory jurisdictions with unique rates and thresholds)

All calculators operate in **integer cents** to prevent floating-point rounding errors. Every calculation is deterministic — same inputs produce the same outputs, every time.

### Immutable Ledger

Every transaction is append-only. No edits. No deletions. Each entry is hash-chained to the previous entry using SHA-256, creating a tamper-evident record that survives any audit.

Corrections? They go in as new ADJUSTMENT entries with full traceability to the original. The locked period is never touched.

### Evidence Packs

When a period is locked, ClearCompliance generates a **cryptographically signed evidence pack** containing:
- Complete ledger snapshot
- Period manifest with content hashes
- Hash-chain verification proof
- Ed25519 digital signature
- Standalone verification endpoint

Hand this to your auditor or the ATO. They can independently verify that nothing has been altered.

### Automated BAS Preparation

Ledger entries automatically map to BAS fields:
- W1 (Total salary and wages) from PAYROLL_GROSS entries
- W2 (Amount withheld) from PAYGW_WITHHELD entries
- 1A (GST on sales) from GST_COLLECTED entries
- 1B (GST on purchases) from GST_PAID entries

14-field manual override capability for accountant adjustments (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C). Two-step BAS lodgement with separate ATO confirmation to prevent accidental filing.

One click to prepare. One click to finalise. Zero manual data entry.

### Reconciliation-Gated Locking

Periods can only be locked when expected tax amounts match actual allocations within your configured threshold (default: 1%). Under-allocated? The system blocks the lock and tells you exactly what's missing.

Server-side enforcement — not just a UI suggestion. Override with explicit `?force=true` for exceptional circumstances (audit-logged).

### AI-Powered Compliance Intelligence

- **Anomaly Detection**: Z-score analysis on PAYGW rates and GST amounts identifies statistical outliers across historical periods
- **BAS Forecasting**: Linear regression on historical locked periods projects future obligations
- **Natural Language Search**: Ask questions in plain English — searches across ledger entries, obligations, and audit logs
- **Smart Categorisation**: AI-assisted categorisation of bank feed transactions with rule-based fallback
- **Compliance Chatbot**: Context-aware AI assistant that understands your organisation's compliance state

All AI features gracefully degrade to rule-based methods when API connectivity is unavailable.

### Automated ATO Payments

Event-driven outbound payment automation:
- BAS lodgement triggers automatic ATO payment initiation
- Trust account holds with 72-hour confirmation window
- ATO routing priority: PayTo (NPP) → BPAY → NPP → EFT
- Exponential backoff retry (5min/20min/80min, max 3 attempts)
- Daily reconciliation with on-demand manual trigger

### Compliance Alerts

The system watches for:
- Reconciliation variances (>1% WARNING, >2% ERROR, >5% CRITICAL)
- Approaching obligation due dates (7-day warning window)
- Overdue obligations
- Connector sync failures
- AI-detected anomalies in PAYGW rates and GST patterns

Each alert shows the evidence, the expected vs actual values, and specific remediation steps.

### ClearLearn Education Module

Built-in compliance training with 5 courses:
- PAYGW Fundamentals
- GST Compliance
- Superannuation Guarantee
- Evidence Packs
- FBT Overview

Progress tracking, quiz scoring, and completion certificates — embedded directly in the platform so staff can learn in the context of their actual compliance work.

### Multi-Tenant Architecture

Three-layer tenant isolation:
1. **Application middleware** — auto-injects organisation context on every query (30 models)
2. **Prisma middleware** — default-deny semantics with cross-tenant detection and rejection
3. **AsyncLocalStorage** — request-scoped, concurrent-safe context isolation

Your data never mixes with anyone else's. Period.

### Role-Based Access Control

Six roles, 48 granular actions:

| Role | Access |
|------|--------|
| **Owner** | Full access — lock periods, manage users, configure thresholds, ATO monitoring |
| **Admin** | Operations — post entries, run reconciliation, generate evidence, manage team |
| **Member** | Read + basic operations — view ledger, create entries, run calculations |
| **Agent** | Multi-client access — BAS preparation, read access, calculations (no admin) |
| **Regulator (Read-Only)** | Audit access — view everything, modify nothing |
| **System** | Internal operations — automated processes |

Privilege-sensitive actions (lock, lodge, user management) are logged with structured audit entries.

### PayTo Real-Time Payments

Australia's New Payments Platform (NPP) integration:
- PayTo agreement management (create, activate, suspend, revoke)
- Real-time payment initiation with auto-settle
- Trust account management with BSB/account number storage
- Dedicated RBAC permissions (PAYTO_MANAGE, PAYTO_READ)

### Plugin Architecture

Tax rules change every financial year. ClearCompliance uses a plugin system where each jurisdiction + year is a self-contained, checksummed data package.

- `au-2021` through `au-2025` — five complete financial year plugins
- Each plugin contains all 10 tax types (PAYGW, GST, Super, FBT, PAYGI, FTC, WET, LCT, Payroll Tax + Medicare Levy config)
- Plugin data is SHA-256 checksummed at load time
- Effective-date routing ensures the right rates apply automatically
- New financial years = new plugin, zero code changes

---

## How It Works

```
1. CONNECT     Bank feeds, payroll, accounting software
       ↓
2. INGEST      Auto-sweep pulls data from all connected integrations
       ↓
3. CALCULATE   Deterministic PAYGW, GST, Super, FBT calculations
       ↓
4. ALLOCATE    Auto-allocate tax amounts to designated accounts
       ↓
5. RECONCILE   Verify expected vs actual before locking
       ↓
6. LOCK        Immutably seal the period (reconciliation-gated)
       ↓
7. EVIDENCE    Generate signed evidence pack for the ATO
       ↓
8. FILE        Prepare and finalise BAS return
       ↓
9. PAY         Automated ATO payment via trust account
```

---

## Desktop & Mobile Apps

### Desktop (Windows, macOS, Linux)

Full offline-capable desktop application with embedded PostgreSQL database. No internet required for day-to-day compliance work. Automatic port allocation, splash screen, and one-click installation.

### Mobile (iOS, Android)

Native mobile app for on-the-go compliance monitoring. Dashboard, alerts, and compliance status accessible from your phone with bottom tab navigation and mobile-optimised layouts.

---

## Who It's For

### BAS Agents & Tax Agents

Manage compliance across dozens of clients with agent org-switching. Each client is a separate tenant with isolated data. Prepare and lodge BAS returns, generate evidence packs, and track obligations — all from one interface.

### Accounting Firms

Consistent calculations across every client. Bulk operations, reconciliation-gated locking, and audit-ready evidence packs for every period. ClearLearn training ensures your team stays current on compliance requirements.

### Small-to-Medium Businesses

Stop paying your accountant to manually calculate withholding and prepare BAS returns. ClearCompliance handles the calculations, you review and approve. AI-powered anomaly detection catches errors before they become ATO penalties.

### Bookkeepers

Replace your spreadsheet-based PAYGW tracking with a system that's provably correct. Every calculation traces back to the ATO coefficient table. Every entry is immutable.

### RegTech / Compliance Teams

Integrate via the REST API. 158 endpoints documented with OpenAPI 3.1. Idempotent operations. Deterministic outputs. Built for automation.

---

## Trust Signals

### By the Numbers

- **2,253+ automated tests** across 124 test files (0 failures)
- **158 API endpoints** across 28 route modules
- **36 documented controls** (SOC-style control catalogue)
- **6 RBAC roles** with 48 granular action permissions
- **10 tax types** across 5 financial year plugins
- **30 tenant-isolated models** with default-deny semantics
- **3-layer tenant isolation** (middleware + Prisma + request context)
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
| 10 tax types with 5 financial year plugins | Yes | Limited tax types, hard-coded rates |
| Immutable hash-chained ledger | Yes | Editable transactions |
| Cryptographically signed evidence packs | Yes | PDF exports |
| Reconciliation-gated period locking | Yes | Manual close |
| Automated BAS field mapping + 14-field overrides | Yes | Manual data entry |
| AI anomaly detection + BAS forecasting | Yes | No intelligence |
| Built-in compliance training (ClearLearn) | Yes | External training |
| Automated ATO payment (PayTo/NPP) | Yes | Manual bank transfer |
| Desktop app with offline operation | Yes | Cloud-only |
| Mobile app (iOS/Android) | Yes | Limited or none |
| Multi-tenant with 3-layer isolation | Yes | Shared database |
| 2,253+ automated tests | Yes | Unknown |
| Open API (REST + OpenAPI 3.1, 158 endpoints) | Yes | Proprietary or limited |
| Plugin-based tax data (annual rotation) | Yes | Hard-coded rates |

---

## Integration Ecosystem

ClearCompliance connects to the systems you already use — 17 connectors across 5 categories, each with its own SVG logo and provider-specific setup guidance:

- **Accounting Software** — Xero, MYOB, QuickBooks, Reckon
- **Bank Feeds** — ANZ, CBA, Westpac, NAB, Basiq
- **Payroll Systems** — KeyPay, Employment Hero
- **ATO Services** — ATO STP, ATO BAS
- **Payment Gateways** — PayTo (Australia's New Payments Platform)

Connectors support three authentication methods — OAuth 2.0, API Key, and Machine Credential (X.509) — with encrypted credential storage (AES-256-GCM). Auto-ingest sweep syncs all connected integrations and runs tax allocations automatically.

---

## Security Highlights

- **Encryption at rest:** AES-256-GCM for sensitive data (connector credentials)
- **Encryption in transit:** TLS 1.3 enforced
- **Authentication:** JWT-based with 15-minute access tokens + refresh token rotation
- **Multi-Factor Authentication:** TOTP (authenticator apps) + WebAuthn (hardware keys)
- **Authorisation:** RBAC with 48 granular actions across 6 roles
- **Audit logging:** Every API call logged with request ID, actor, and hash chain
- **Rate limiting:** Configurable per-endpoint rate limits (designed)
- **Security headers:** HSTS, CSP, X-Frame-Options, X-Content-Type-Options
- **Idempotency:** Deterministic keys for all financial operations
- **Tenant isolation:** 3-layer default-deny with cross-tenant detection
