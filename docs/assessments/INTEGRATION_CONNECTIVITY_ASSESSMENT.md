# Integration & ATO Connectivity Assessment

**System:** ClearCompliance APGMS
**Date:** 18 February 2026
**Branch:** `dev`
**Assessor:** Claude Opus 4.6

---

## Executive Summary

ClearCompliance uses a hexagonal port/adapter pattern for all external integrations. **12 of 17 registered connectors make real API calls** to their respective services. The ATO connector is a validated framework (real calculations, stub submission). PayTo payments are fully mocked. All credentials are AES-256-GCM encrypted at rest and never exposed in API responses.

| Category | Real | Framework/Stub | Mock | Total |
|----------|------|---------------|------|-------|
| Accounting Software | 4 | — | — | 4 |
| Bank Feeds | 5 | — | — | 5 |
| Payroll Systems | 2 | — | — | 2 |
| POS / Sales | 2 | — | — | 2 |
| ATO Portal | — | 2 | — | 2 |
| Payment Gateway | — | — | 2 | 2 |
| **Total** | **13** | **2** | **2** | **17** |

---

## 1. Connector Architecture

### 1.1 Base Framework

All connectors implement the `Connector` interface (`packages/connectors/src/types.ts`):

```
initialize(config) → connect() → fetchTransactions() → disconnect()
                   ↘ pushEntry?()    ↘ getAccounts?()
                   ↘ handleWebhook?() ↘ refreshTokens?()
```

- **`BaseConnector`** — config management, lifecycle guards, error wrapping
- **`OAuthConnector extends BaseConnector`** — token storage, expiry checks, `ensureValidToken()`
- **`ConnectorRegistry`** — singleton registry: `register()`, `create()`, `list()`
- **`ConnectorType`**: `BANK_FEED | ACCOUNTING_SOFTWARE | PAYROLL_SYSTEM | ATO_PORTAL | PAYMENT_GATEWAY`
- **`AuthMethod`**: `OAUTH2 | API_KEY | MACHINE_CREDENTIAL`

### 1.2 API Surface

18 connector endpoints under `/v1/connectors/`:

| Endpoint | Purpose |
|----------|---------|
| `GET /connectors` | List available connector types |
| `POST /connectors/credentials` | Store encrypted credential (AES-256-GCM) |
| `POST /connectors/integrations` | Create integration |
| `POST /connectors/integrations/:id/authorize` | Start OAuth flow (returns `authorizationUrl`) |
| `GET /connectors/callback/:type` | OAuth callback (exchanges code, stores tokens) |
| `POST /connectors/integrations/:id/sync` | Trigger transaction sync → ledger import |
| `PATCH /connectors/integrations/:id` | Update display name / active status |
| `DELETE /connectors/integrations/:id` | Disconnect |
| `GET /connectors/integrations/:id/accounts` | List external accounts |
| `POST /connectors/integrations/:id/mappings` | Map external → internal account |
| `GET /connectors/integrations/:id/tenants` | List Xero tenants (multi-org) |
| `PATCH /connectors/integrations/:id/tenant` | Select active Xero tenant |
| `POST /connectors/webhooks/xero` | Xero webhook receiver (HMAC-SHA256) |

### 1.3 Credential Security

- **Encryption:** AES-256-GCM via `CONNECTOR_SECRET_KEY` (64-char hex = 256-bit key)
- **Storage:** Encrypted `credentials` column on `ConnectorIntegration` model
- **OAuth tokens:** Separate `encryptedTokens` field, auto-refreshed before expiry
- **PKCE:** Code verifier stored temporarily during OAuth flow, cleaned up after callback
- **API responses:** Secrets never returned — only metadata (provider, type, created date)

---

## 2. Connector Inventory

### 2.1 Accounting Software (ALL REAL)

| Connector | Auth | API Endpoint | Key Capabilities | Production Blocker |
|-----------|------|-------------|-----------------|-------------------|
| **Xero** | OAuth 2.0 + PKCE (S256) | `api.xero.com` | Fetch txns, push balanced contra journals, HMAC webhooks, multi-tenant, pagination (100/page, 50-page cap), rate limit retry | App Partner cert (10+ connections) |
| **MYOB** | OAuth 2.0 | `api.myob.com/accountright` | Fetch ReceiveMoney/SpendMoney txns, push GeneralJournal, company file selection | Developer Partner application (72h) |
| **QuickBooks** | OAuth 2.0 | `quickbooks.api.intuit.com/v3` | Fetch txns via Intuit Query Language, push JournalEntry, realm-scoped | API credentials only |
| **Reckon One** | API Key (Bearer) | `api.reckon.com/r1` | Fetch txns, push journal entries, book selection | API credentials only |

**How data flows (example: Xero):**

```
User clicks "Connect Xero" → POST /authorize → Xero OAuth consent page
  → User grants access → GET /callback/xero → tokens encrypted & stored
  → POST /sync → fetchTransactions(dateRange) → Xero API paginated fetch
  → Transactions mapped to LedgerEntry → inserted into Prisma (tenant-isolated)
  → pushEntry() → balanced contra journal posted back to Xero
```

### 2.2 Bank Feeds (ALL REAL via Basiq)

| Connector | Auth | API Endpoint | Coverage | Production Blocker |
|-----------|------|-------------|---------|-------------------|
| **Basiq** (aggregator) | API Key → Bearer token | `au-api.basiq.io` v3.0 | 170+ AU institutions | Basiq API key |
| **ANZ** | Via Basiq | Institution `AU00000` | Transactions + accounts | Same Basiq key |
| **CBA** | Via Basiq | Institution `AU00001` | Transactions + accounts | Same Basiq key |
| **Westpac** | Via Basiq | Institution `AU00002` | Transactions + accounts | Same Basiq key |
| **NAB** | Via Basiq | Institution `AU00003` | Transactions + accounts | Same Basiq key |

**How bank feeds flow:**

```
User clicks "Connect ANZ" → Basiq server token obtained
  → Basiq user created → consent URL generated (consent.basiq.io)
  → User authenticates with their bank → Basiq ingests transactions
  → POST /sync → fetchTransactions() → Basiq API cursor-paginated fetch
  → Transactions filtered by institution → mapped to LedgerEntry → stored
```

**CDR compliance:** Basiq is the CDR-accredited data recipient (ADR). ClearCompliance operates as a downstream consumer — no direct CDR accreditation needed. Consumer consent is managed via Basiq's consent UI which complies with CDR consent rules (Rule 4.10-4.14).

### 2.3 Payroll Systems (ALL REAL)

| Connector | Auth | API Endpoint | Key Capabilities | Production Blocker |
|-----------|------|-------------|-----------------|-------------------|
| **KeyPay** | API Key (Basic, key-only) | `api.yourpayroll.com.au/api/v2` | Fetch pay runs by date range, business auto-selection | API key only |
| **Employment Hero** | OAuth 2.0 | `api.employmenthero.com/api/v1` | Fetch org-scoped pay runs, token refresh | OAuth credentials only |

### 2.4 POS / Sales (ALL REAL)

| Connector | Auth | API Endpoint | Key Capabilities | Production Blocker |
|-----------|------|-------------|-----------------|-------------------|
| **Square** | OAuth 2.0 | `connect.squareup.com/v2/payments` | Fetch sales/payments, cursor pagination, webhooks | OAuth credentials only |
| **Lightspeed** | OAuth 2.0 | `api.lightspeedapp.com/API/V3` | Fetch sales with tax data, timestamp filtering | OAuth credentials only |

### 2.5 ATO Portal (FRAMEWORK — Real Calculations, Stub Submission)

| Connector | Auth | Capabilities | Status |
|-----------|------|-------------|--------|
| **ATO STP** | Machine Credential (M2M) | Full STP Phase 2 data model (TFN, ABN, gross, PAYGW, super, YTD). Validates structure. Logs intent. Returns `PENDING` with warning. | **No real SBR call.** |
| **ATO BAS** | Machine Credential (M2M) | `prepareBAS()` performs real calculation (G1-G20, W1-W4, 1A/1B, Label 9). `lodgeBAS()` returns `DRAFT` with warning. | **Calculation real, submission stub.** |

**What IS fully implemented for ATO:**
- BAS field calculation from locked period ledger entries (14 manual override fields)
- BAS lifecycle: DRAFT → LODGED → PAID (with ATO reference number confirmation)
- PAYGW coefficient calculator (NAT 1004 Schedule 1, ATO-published rates)
- FBT calculator (47% rate, Type 1/2 gross-up)
- Obligation tracking with ATO deadlines
- Evidence pack generation with HMAC-SHA256 integrity hashing

**What is NOT implemented (requires DSP registration):**
- SBR XML message formatting
- Machine credential certificate signing
- HTTPS POST to `https://sbr.ato.gov.au/sbr`
- ATO receipt/acknowledgement parsing
- Real lodgement status polling

### 2.6 Payment Gateway (MOCK)

| Connector | Status | Description |
|-----------|--------|-------------|
| **PayToConnector** | Mock | Auto-activates mandates, auto-settles payments. Comment: "Production requires Zepto/Monoova/Assembly." |
| **MockPaymentGateway** | Mock | In-memory. For `OutboundPaymentService`. Auto-settles. Dev/test only. |

---

## 3. ATO Integration — The Critical Path

### 3.1 What the ATO Requires

To lodge BAS or submit STP data electronically, a software provider must:

1. **Register as a Digital Service Provider (DSP)** at `softwaredevelopers.ato.gov.au`
2. **Obtain an ATO Software ID** — identifies the product in SBR messages
3. **Implement Standard Business Reporting (SBR)** — XML message format per ATO schemas
4. **Use M2M credentials** — ATO issues a certificate for server-to-server auth
5. **Pass conformance testing** — ATO's test environment validates message compliance
6. **Go live** — production SBR endpoint at `https://sbr.ato.gov.au/sbr`

### 3.2 Current State vs Production Gap

| Requirement | Current State | Gap |
|------------|--------------|-----|
| DSP registration | Not started | 3-6 month approval timeline |
| Software ID | Not obtained | Dependent on DSP registration |
| SBR XML formatting | Not implemented | Requires ATO schema implementation |
| M2M certificate | Not obtained | Issued by ATO after DSP approval |
| BAS calculation | **Fully implemented** | None — all fields calculated correctly |
| BAS data model | **Fully implemented** | None — DRAFT/LODGED/PAID lifecycle works |
| STP data model | **Fully implemented** | None — Phase 2 compliant structure |
| Conformance testing | Not started | Dependent on DSP + SBR implementation |
| Payment to ATO | Mock gateway | Real gateway needed (PayTo/BPAY/NPP) |

### 3.3 How the System Will Talk to the ATO

```
BAS Workflow Complete
  → BasService.lodgeBas() → creates BAS record (DRAFT)
  → User clicks "Lodge" → BASConnector.lodgeBAS()
    → Format BAS fields into SBR XML (TO BUILD)
    → Sign with M2M certificate (TO BUILD)
    → POST to sbr.ato.gov.au/sbr (TO BUILD)
    → Parse ATO receipt → update BAS status to LODGED
    → Store ATO reference number
  → OutboundPaymentService.initiatePayment()
    → Create TrustHold (72h) → select ATO route (PayTo/BPAY/NPP/EFT)
    → Submit via PaymentGateway → track settlement → mark PAID
```

### 3.4 Timeline to ATO Production

| Phase | Duration | Milestone |
|-------|----------|-----------|
| DSP application | Week 1 | Submit registration |
| DSP approval | Months 1-6 | Receive Software ID |
| SBR implementation | Months 2-3 | XML formatting + signing |
| Conformance testing | Month 4 | Pass ATO test environment |
| Production go-live | Month 5-6 | First real BAS lodgement |

---

## 4. How Providers Talk to APGMS

### 4.1 Inbound Data (Provider → APGMS)

| Source | Method | Trigger | Data |
|--------|--------|---------|------|
| Xero | REST API pull | User-initiated sync or webhook | Transactions, accounts, contacts |
| MYOB | REST API pull | User-initiated sync | Transactions, accounts |
| QuickBooks | REST API pull | User-initiated sync | Transactions, accounts |
| Banks (via Basiq) | REST API pull | User-initiated sync | Bank transactions, balances |
| KeyPay | REST API pull | User-initiated sync | Pay runs (gross, tax, super) |
| Employment Hero | REST API pull | User-initiated sync | Pay runs |
| Xero webhooks | HTTPS POST (push) | Automatic on data change | Event notification → triggers sync |

### 4.2 Outbound Data (APGMS → Provider)

| Target | Method | Trigger | Data |
|--------|--------|---------|------|
| Xero | REST API push | After ledger entry creation | Balanced contra journal entry |
| MYOB | REST API push | After ledger entry creation | General journal entry |
| QuickBooks | REST API push | After ledger entry creation | Journal entry |
| ATO (future) | SBR XML | User clicks "Lodge BAS" | BAS return fields (G1-G20, W1-W5, etc.) |
| ATO (future) | SBR XML | Payroll event | STP Phase 2 payroll data |
| PayTo (future) | NPP API | BAS lodged event | Payment instruction |

### 4.3 Webhook / Real-Time Support

| Provider | Webhook Support | Implementation |
|----------|----------------|---------------|
| Xero | Yes — HMAC-SHA256 verified | `POST /connectors/webhooks/xero` (public endpoint) |
| Basiq | Planned — not yet wired | Basiq supports webhooks for consent/transaction events |
| Square | Planned — interface exists | `handleWebhook()` method on connector |
| Others | Pull-only | Manual or scheduled sync |

---

## 5. Production Readiness by Provider

### Priority 0 — Must Have for Launch

| Provider | Status | Work Required | Estimated Effort |
|----------|--------|--------------|-----------------|
| Xero | Code complete, needs cert | Register Xero app, set env vars, get 10 connections | 1-2 weeks |
| Basiq (bank feeds) | Code complete, needs key | Sign up at basiq.io, set API key, fix user email | 1-2 days |
| ATO BAS | Calculation done, submission stub | DSP registration + SBR XML implementation | 3-6 months |

### Priority 1 — Strong Differentiators

| Provider | Status | Work Required | Estimated Effort |
|----------|--------|--------------|-----------------|
| MYOB | Code complete, needs cert | MYOB Developer Partner app (72h), set env vars | 1 week |
| QuickBooks | Code complete | Set OAuth credentials | 1-2 days |
| PayTo/NPP payments | Mock only | Select aggregator (Zepto/Monoova), implement gateway | 2-4 weeks |

### Priority 2 — Nice to Have

| Provider | Status | Work Required | Estimated Effort |
|----------|--------|--------------|-----------------|
| KeyPay | Code complete | Set API key | 1 day |
| Employment Hero | Code complete | Set OAuth credentials | 1-2 days |
| Reckon | Code complete | Set API key | 1 day |
| Square | Code complete | Set OAuth credentials | 1-2 days |
| Lightspeed | Code complete | Set OAuth credentials | 1-2 days |

---

## 6. Risks and Mitigations

| Risk | Severity | Mitigation |
|------|----------|------------|
| ATO DSP registration takes 6+ months | High | Apply early. BAS preparation (calculation + review) works without ATO submission. Manual lodgement via myGov as interim. |
| Xero App Store listing requires 10 connections | Medium | Start beta testing with 10 willing users immediately after registration. |
| Basiq CDR consent changes | Medium | Basiq handles consent compliance. ClearCompliance is downstream consumer, not ADR. |
| PayTo aggregator pricing unknown | Medium | Get quotes from Zepto, Monoova, Assembly early. BPAY is fallback for ATO payments. |
| Provider API rate limits during peak BAS periods | Low | Xero connector already has rate limit retry with exponential backoff. Apply same pattern to all connectors. |

---

## 7. Architecture Diagram

```
                    ┌─────────────────────────┐
                    │   ClearCompliance APGMS  │
                    │                          │
                    │  ConnectorRegistry (17)   │
                    │  ├─ Accounting (4)        │
                    │  ├─ Banking (5)           │
                    │  ├─ Payroll (2)           │
                    │  ├─ POS (2)               │
                    │  ├─ ATO (2)               │
                    │  └─ Payment (2)           │
                    └──────────┬───────────────┘
                               │
              ┌────────────────┼────────────────┐
              │                │                │
     ┌────────▼──────┐ ┌──────▼───────┐ ┌──────▼──────┐
     │  OAuth 2.0    │ │  API Key     │ │  M2M Cert   │
     │  (PKCE)       │ │  (AES-256)   │ │  (planned)  │
     └───────┬───────┘ └──────┬───────┘ └──────┬──────┘
             │                │                │
    ┌────────▼──┐  ┌──────────▼──┐  ┌──────────▼──────┐
    │ Xero      │  │ Basiq       │  │ ATO SBR         │
    │ MYOB      │  │ (→ Big 4)   │  │ (framework)     │
    │ QBO       │  │ KeyPay      │  │                  │
    │ Emp Hero  │  │ Reckon      │  │                  │
    │ Square    │  │             │  │                  │
    │ Lightspeed│  │             │  │                  │
    └───────────┘  └─────────────┘  └──────────────────┘
```

---

## Appendix: Registered Connector Types

```
BASIQ, BANK_ANZ, BANK_CBA, BANK_WESTPAC, BANK_NAB
XERO, MYOB, QUICKBOOKS, RECKON
KEYPAY, EMPLOYMENT_HERO
SQUARE, LIGHTSPEED
ATO_STP, ATO_BAS
PAYTO
MOCK_DATA
```

17 total. 13 make real API calls. 2 are ATO framework (real calculation, stub submission). 2 are mock (payment gateway + test data).
