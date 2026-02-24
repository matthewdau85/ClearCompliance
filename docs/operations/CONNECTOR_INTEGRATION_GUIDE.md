# Connector Integration Guide

Practical guide for setting up external service integrations with the ClearCompliance connector framework. Covers every registered connector, what you need from each provider, how to configure the platform, risk mitigation, and a recommended implementation sequence.

**Last updated:** 2026-02-24

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [External Connectors Required](#2-external-connectors-required)
3. [What You Need From Each Provider](#3-what-you-need-from-each-provider)
4. [Platform Configuration Required](#4-platform-configuration-required)
5. [Risk Mitigation](#5-risk-mitigation)
6. [Implementation Priority and Sequencing](#6-implementation-priority-and-sequencing)

---

## 1. Architecture Overview

### Connector Framework

All connectors implement a common `Connector` interface defined in `packages/connectors/src/types.ts`. The framework provides:

- **BaseConnector** -- abstract class with lifecycle management (initialize, connect, disconnect, healthCheck)
- **OAuthConnector** -- extends BaseConnector with token management, expiry checking, and refresh
- **ConnectorRegistry** -- singleton registry for factory-based instantiation (`packages/connectors/src/registry.ts`)

### 18 Registered Connectors

| Registry Key | Connector Class | Category | Auth Method |
|---|---|---|---|
| `BASIQ` | BasiqConnector | BANK_FEED | API_KEY |
| `BANK_ANZ` | ANZConnector | BANK_FEED | API_KEY |
| `BANK_CBA` | CBAConnector | BANK_FEED | API_KEY |
| `BANK_WESTPAC` | WestpacConnector | BANK_FEED | API_KEY |
| `BANK_NAB` | NABConnector | BANK_FEED | API_KEY |
| `XERO` | XeroConnector | ACCOUNTING_SOFTWARE | OAUTH2 |
| `MYOB` | MYOBConnector | ACCOUNTING_SOFTWARE | OAUTH2 |
| `QUICKBOOKS` | QuickBooksConnector | ACCOUNTING_SOFTWARE | OAUTH2 |
| `RECKON` | ReckonConnector | ACCOUNTING_SOFTWARE | API_KEY |
| `KEYPAY` | KeyPayConnector | PAYROLL_SYSTEM | API_KEY |
| `EMPLOYMENT_HERO` | EmploymentHeroConnector | PAYROLL_SYSTEM | OAUTH2 |
| `SQUARE` | SquareConnector | POS_SALES | OAUTH2 |
| `LIGHTSPEED` | LightspeedConnector | POS_SALES | OAUTH2 |
| `ATO_STP` | STPConnector | ATO_PORTAL | MACHINE_CREDENTIAL |
| `ATO_BAS` | BASConnector | ATO_PORTAL | MACHINE_CREDENTIAL |
| `PAYTO` | PayToConnector | PAYMENT_GATEWAY | API_KEY |
| `MOCK_DATA` | MockDataConnector | BANK_FEED | API_KEY |

Registration happens at module load in `apps/api-gateway/src/routes/connectors.ts`.

### Data Flow

```
External Provider
       |
       v
  Connector.fetchTransactions()  (or pushEntry() for outbound)
       |
       v
  normalizeTransaction()   -->  NormalizedEntry[]
       |
       v
  TransactionImportService.importTransactions()
       |
       v
  LedgerEntry rows in PostgreSQL  (idempotent via idempotencyKey)
       |
       v
  BAS preparation, compliance rules, anomaly detection
```

### Database Models

- **ConnectorCredential** -- AES-256-GCM encrypted secrets, per-org, audit-logged
- **ConnectorIntegration** -- represents an active connection (status, tokens, settings)
- **ConnectorSyncLog** -- sync history (fetched/imported/skipped/failed counts, duration)
- **ConnectorAccountMapping** -- maps external account IDs to internal Account records

### API Endpoints (under `/v1/`)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/connectors` | List available connector types |
| GET | `/connectors/:type` | Get connector info |
| POST | `/connectors/credentials` | Store encrypted credential |
| GET | `/connectors/credentials` | List credentials (no secrets) |
| DELETE | `/connectors/credentials/:id` | Soft-delete credential |
| POST | `/connectors/integrations` | Create integration |
| GET | `/connectors/integrations` | List integrations |
| GET | `/connectors/integrations/:id` | Get integration details |
| PATCH | `/connectors/integrations/:id` | Update integration |
| DELETE | `/connectors/integrations/:id` | Disconnect integration |
| POST | `/connectors/integrations/:id/authorize` | Start OAuth flow |
| GET | `/connectors/callback/:type` | OAuth callback handler |
| POST | `/connectors/integrations/:id/sync` | Trigger transaction sync |
| GET | `/connectors/integrations/:id/sync-history` | Get sync history |
| GET | `/connectors/integrations/:id/import-stats` | Get import statistics |
| GET | `/connectors/integrations/:id/accounts` | Get external accounts |
| POST | `/connectors/integrations/:id/mappings` | Add account mapping |
| GET | `/connectors/integrations/:id/mappings` | Get account mappings |
| DELETE | `/connectors/integrations/:id/mappings/:mid` | Delete mapping |
| GET | `/connectors/integrations/:id/tenants` | List tenants (Xero) |
| PATCH | `/connectors/integrations/:id/tenant` | Select tenant |
| POST | `/connectors/webhooks/xero` | Xero webhook receiver |
| POST | `/connectors/webhooks/payto` | PayTo webhook receiver |
| GET | `/xero/launch` | Xero App Store deep link |

---

## 2. External Connectors Required

### 2.1 BANK_FEED -- Bank Transaction Feeds

#### Basiq (Primary Bank Aggregator)

- **Provider:** Basiq (https://basiq.io)
- **Implementation status:** Live connector with full API integration. Uses Basiq v3 API.
- **Data flows in:** Bank transactions (date, amount, description, direction, category, balance) from any Australian institution Basiq supports (170+).
- **Data flows out:** None (read-only).
- **What ClearCompliance uses it for:**
  - Daily bank transaction import for reconciliation
  - GST amount extraction from business transactions
  - Cash flow monitoring and compliance anomaly detection
  - BAS preparation (matching payments to tax obligations)
- **Capabilities:** Fetch transactions, fetch accounts, receive webhooks (transaction.created, consent.expired)

#### ANZ, CBA, Westpac, NAB (Big 4 Convenience Wrappers)

- **Provider:** These are thin wrappers around Basiq that pre-filter by institution ID.
- **Implementation status:** Live (delegates to Basiq API). Each has a hardcoded `institutionId` (AU00000-AU00003).
- **Same data/purpose as Basiq**, but presents a simplified per-bank connection in the UI.
- **Capabilities:** Fetch transactions, fetch accounts (no webhooks)

### 2.2 ACCOUNTING_SOFTWARE -- Accounting Platforms

#### Xero

- **Provider:** Xero (https://developer.xero.com)
- **Implementation status:** Live. Most mature connector -- full OAuth 2.0 with PKCE, ID token verification (JWKS), pagination (100/page, 50-page cap), rate-limit retry (exponential backoff, Retry-After header), webhook support with HMAC-SHA256 signature verification, balanced journal push-back.
- **Data flows in:** Bank transactions, chart of accounts, contacts, organisation info.
- **Data flows out:** Manual journal entries (balanced debit/credit pairs with configurable contra account).
- **What ClearCompliance uses it for:**
  - Primary accounting data source for most Australian SMBs
  - Chart of accounts sync for account mapping
  - Journal push-back for compliance adjustments
  - Webhook-driven incremental sync
  - GST reconciliation (line item tax amounts)
- **Capabilities:** Fetch transactions, push entries, receive webhooks, fetch accounts, fetch contacts

#### QuickBooks Online

- **Provider:** Intuit (https://developer.intuit.com)
- **Implementation status:** Live. OAuth 2.0, Purchase query with pagination, journal entry push-back (balanced debit/credit), account listing.
- **Data flows in:** Purchase transactions, chart of accounts.
- **Data flows out:** Journal entries.
- **What ClearCompliance uses it for:**
  - Alternative accounting data source
  - GST tracking for Australian QBO entities
  - Journal entry push-back for adjustments
- **Capabilities:** Fetch transactions, push entries, receive webhooks, fetch accounts, fetch contacts

#### MYOB AccountRight

- **Provider:** MYOB (https://developer.myob.com)
- **Implementation status:** Live. OAuth 2.0 with company file selection, receive/spend money transaction fetch, general journal push, chart of accounts listing. Pagination TODO noted in code.
- **Data flows in:** Banking transactions (receive money + spend money), chart of accounts.
- **Data flows out:** General journal entries.
- **What ClearCompliance uses it for:**
  - Payroll data, BAS figures, general ledger synchronisation
  - Second most popular accounting platform in Australia
- **Capabilities:** Fetch transactions, push entries, fetch accounts, fetch contacts (no webhooks)

#### Reckon One

- **Provider:** Reckon (https://developer.reckon.com)
- **Implementation status:** Live. API key auth (simpler than OAuth). Transaction and journal entry support, account listing.
- **Data flows in:** Transactions, chart of accounts.
- **Data flows out:** Journal entries.
- **What ClearCompliance uses it for:**
  - Popular with Australian bookkeepers and small businesses
  - Transaction and payroll data import
- **Capabilities:** Fetch transactions, push entries, fetch accounts (no webhooks, no contacts)

### 2.3 PAYROLL_SYSTEM -- Payroll Platforms

#### KeyPay (now Employment Hero Payroll)

- **Provider:** KeyPay / Employment Hero (https://api.keypay.com.au)
- **Implementation status:** Live. API key auth. Pay run listing with date filtering, detailed employee-level pay run breakdown (gross, tax, super per employee). Webhook support for PayRunCompleted/PayRunModified events.
- **Data flows in:** Pay runs (total gross, net, tax withheld, super, deductions, employee count), employee-level detail (gross earnings, tax withheld, super contribution, allowances, employment basis).
- **Data flows out:** None.
- **What ClearCompliance uses it for:**
  - PAYGW withholding reconciliation (primary data source)
  - Super guarantee compliance tracking
  - BAS W1/W2 label population
  - Employee-level PAYGW coefficient validation against NAT 1004
- **Capabilities:** Fetch transactions, receive webhooks, fetch contacts (no push, no accounts)

#### Employment Hero

- **Provider:** Employment Hero (https://developer.employmenthero.com)
- **Implementation status:** Live. OAuth 2.0. Pay run listing with date filtering.
- **Data flows in:** Pay runs (id, pay period ending, total gross earnings, status).
- **Data flows out:** None.
- **What ClearCompliance uses it for:**
  - Alternative payroll data source
  - PAYGW, super guarantee, and leave liability compliance tracking
- **Capabilities:** Fetch transactions, receive webhooks, fetch contacts (no push, no accounts)

### 2.4 POS_SALES -- Point of Sale Systems

#### Square

- **Provider:** Square (https://developer.squareup.com)
- **Implementation status:** Live. OAuth 2.0. Payments listing with date range, webhook support.
- **Data flows in:** Payment transactions (amount, receipt number, status, note).
- **Data flows out:** None.
- **What ClearCompliance uses it for:**
  - GST reconciliation for retail/hospitality businesses
  - Revenue tracking and categorisation
- **Capabilities:** Fetch transactions, receive webhooks (no push, no accounts, no contacts)

#### Lightspeed

- **Provider:** Lightspeed (https://developers.lightspeedhq.com)
- **Implementation status:** Live. OAuth 2.0. Completed sales listing with timestamp filtering.
- **Data flows in:** Sales (total, tax total, reference number, completion date).
- **Data flows out:** None.
- **What ClearCompliance uses it for:**
  - GST reconciliation for retail businesses
  - Revenue categorisation and compliance reporting
- **Capabilities:** Fetch transactions only (no push, no webhooks, no accounts, no contacts)

### 2.5 ATO_PORTAL -- ATO Integrations

#### STP (Single Touch Payroll) Phase 2

- **Provider:** Australian Taxation Office (https://softwaredevelopers.ato.gov.au/stpphase2)
- **Implementation status:** Framework only. The connector defines full STP Phase 2 data structures (employee details, payroll events, submission results) but actual ATO submission is stubbed. Returns `PENDING` status with a warning that DSP registration is required.
- **Data flows in:** Submission status responses from ATO.
- **Data flows out:** STP payroll events (employee TFN, gross, PAYGW, super, YTD figures).
- **What ClearCompliance uses it for:**
  - PAYGW reporting to ATO
  - Year-end finalisation events
- **Capabilities:** Push entries, receive webhooks (no fetch)

#### BAS (Business Activity Statement) Lodgment

- **Provider:** Australian Taxation Office (https://softwaredevelopers.ato.gov.au/sbr)
- **Implementation status:** Framework only. BAS data preparation is implemented (GST labels G1-G11, PAYGW W1-W4, PAYGI T1-T9, FTC 7D, calculated totals). Electronic lodgment is stubbed.
- **Data flows in:** Lodgment status responses from ATO.
- **Data flows out:** BAS data (all GST, PAYGW, PAYGI, FTC labels).
- **What ClearCompliance uses it for:**
  - BAS preparation from ledger data
  - Future: electronic BAS lodgment via SBR
- **Capabilities:** Push entries only (no fetch, no webhooks)

### 2.6 PAYMENT_GATEWAY -- Payment Processing

#### PayTo (NPP Payments)

- **Provider:** Would integrate with Zepto, Monoova, or Assembly Payments in production.
- **Implementation status:** Mock only. All operations (mandate creation, payment submission, revocation) succeed immediately. Webhook handler for agreement and payment lifecycle events is implemented.
- **Data flows in:** Payment settlement/failure notifications via webhooks.
- **Data flows out:** Mandate creation requests, payment submission requests.
- **What ClearCompliance uses it for:**
  - Automatic BAS remittance from trust accounts
  - PayTo mandate-based payments to ATO
  - Trust account payment reconciliation
- **Capabilities:** Receive webhooks only (no fetch, no push in standard interface)

### 2.7 Internal / Testing

#### Mock Data Generator

- **Implementation status:** Complete. Generates deterministic (seeded) Australian business transactions across payroll, tax, revenue, and expense categories. Used to test the ingest-sweep pipeline without real integrations.
- **Not a real external service** -- no provider setup needed.

---

## 3. What You Need From Each Provider

### 3.1 Basiq (Bank Feeds)

| Item | Details |
|------|---------|
| **Developer account** | Sign up at https://dashboard.basiq.io |
| **Partner program** | Apply for Basiq Partner access (required for production) |
| **API key** | Generated in Basiq Dashboard after partner approval |
| **Sandbox** | Yes -- same API endpoint, sandbox mode determined by API key type |
| **Scopes** | `SERVER_ACCESS` (server-to-server token) |
| **Consent flow** | Basiq provides hosted consent UI (`consent.basiq.io`) -- no custom redirect URI needed |
| **Webhook registration** | Configure in Basiq Dashboard (transaction.created, connection.updated, consent.expired) |
| **CDR compliance** | Basiq handles CDR (Consumer Data Right) accreditation as an intermediary |
| **Certification** | None required on your side -- Basiq is the accredited data holder |
| **Lead time** | 1-2 weeks for sandbox access, 4-8 weeks for production partner approval |
| **Cost** | Sandbox: free. Production: per-user pricing, typically $0.50-2.00/user/month. Contact Basiq for volume pricing. |
| **One key for all banks** | Yes -- a single Basiq API key provides access to all 170+ supported institutions. The Big 4 (ANZ, CBA, Westpac, NAB) connectors are convenience wrappers that filter by institution ID. |

### 3.2 Xero (Accounting)

| Item | Details |
|------|---------|
| **Developer account** | Sign up at https://developer.xero.com |
| **OAuth app registration** | Create app in Xero Developer Portal (Web app type) |
| **Client ID + Secret** | Generated during app creation |
| **Redirect URI** | `https://your-domain.com/v1/connectors/callback/XERO` |
| **OAuth scopes** | `openid profile email accounting.transactions.read accounting.transactions accounting.settings.read accounting.contacts.read offline_access` |
| **PKCE** | Required (S256 code challenge). The connector handles this automatically. |
| **Sandbox** | Yes -- Xero Demo Company (available to all developer accounts) |
| **Webhook key** | Optional. Register webhook URL in Xero Developer Portal, receive webhook signing key. Set as `XERO_WEBHOOK_KEY` env var. |
| **Xero App Store** | Required for production distribution. Submit app for review (compliance, security, UX). |
| **Lead time** | Sandbox: immediate. App Store approval: 2-6 weeks. |
| **Cost** | Free for development. No per-API-call charges. Xero App Store listing is free but requires partner agreement. |
| **Multi-tenant** | Xero supports multiple organisations per OAuth connection. After OAuth, the connector auto-selects if only one org; otherwise user must select via `/tenants` endpoint. |

### 3.3 QuickBooks Online (Accounting)

| Item | Details |
|------|---------|
| **Developer account** | Sign up at https://developer.intuit.com |
| **OAuth app registration** | Create app in Intuit Developer Portal |
| **Client ID + Secret** | Generated during app creation |
| **Redirect URI** | `https://your-domain.com/v1/connectors/callback/QUICKBOOKS` |
| **OAuth scopes** | `com.intuit.quickbooks.accounting openid profile email` |
| **Sandbox** | Yes -- Intuit provides sandbox company |
| **Realm ID** | Returned during OAuth flow (identifies the QBO company) |
| **Certification** | Required for production. Intuit reviews security and data handling practices. |
| **Lead time** | Sandbox: immediate. Production review: 2-4 weeks. |
| **Cost** | Free for development. No per-call charges. |

### 3.4 MYOB AccountRight (Accounting)

| Item | Details |
|------|---------|
| **Developer account** | Sign up at https://developer.myob.com |
| **OAuth app registration** | Register app in MYOB Developer Portal |
| **Client ID + Secret** | Generated during app registration |
| **Redirect URI** | `https://your-domain.com/v1/connectors/callback/MYOB` |
| **OAuth scope** | `CompanyFile` |
| **Company file credentials** | MYOB AccountRight requires username/password for company file access (in addition to OAuth). Online files may use empty credentials. |
| **Sandbox** | Yes -- MYOB provides test company files |
| **Certification** | MYOB Connected App Partner program (recommended for production) |
| **Lead time** | Sandbox: 1-2 days. Partner program: 2-4 weeks. |
| **Cost** | Free for development. Partner program may have annual fees. |

### 3.5 Reckon One (Accounting)

| Item | Details |
|------|---------|
| **Developer account** | Sign up at https://developer.reckon.com |
| **API key** | Generated in Reckon Developer Portal |
| **Auth method** | API key (Bearer token) -- no OAuth flow needed |
| **Sandbox** | Yes -- test books available in developer portal |
| **Book ID** | Returned from `/books` endpoint after connecting |
| **Certification** | None required |
| **Lead time** | Sandbox: immediate. Production: 1-2 days. |
| **Cost** | Free API access for registered developers |

### 3.6 KeyPay (Payroll)

| Item | Details |
|------|---------|
| **Developer account** | Sign up at https://keypay.com.au or contact Employment Hero |
| **API key** | Generated in KeyPay settings for the business |
| **Auth method** | API key (HTTP Basic auth, key as username, empty password) |
| **Business ID** | Returned from `/business` endpoint after connecting. Auto-selects first if only one. |
| **Webhook registration** | Configure in KeyPay settings (PayRunCompleted, PayRunModified, EmployeeUpdated) |
| **Webhook URL** | No built-in webhook endpoint yet -- would need custom route |
| **Sandbox** | Yes -- KeyPay provides sandbox environments |
| **Lead time** | Immediate for existing KeyPay customers. New account: 1-2 days. |
| **Cost** | API access included with KeyPay subscription. No separate API fees. |

### 3.7 Employment Hero (Payroll)

| Item | Details |
|------|---------|
| **Developer account** | Apply at https://developer.employmenthero.com |
| **OAuth app registration** | Register app in EH Developer Portal |
| **Client ID + Secret** | Generated during app registration |
| **Redirect URI** | `https://your-domain.com/v1/connectors/callback/EMPLOYMENT_HERO` |
| **OAuth scopes** | `read:payroll read:employees` |
| **Organisation ID** | Set in connector credentials after OAuth |
| **Sandbox** | Yes -- test organisations available |
| **Certification** | EH Partner Program (recommended for production access) |
| **Lead time** | Sandbox: 1-2 weeks. Partner approval: 4-6 weeks. |
| **Cost** | Free for development. Production may require partner tier. |

### 3.8 Square (POS)

| Item | Details |
|------|---------|
| **Developer account** | Sign up at https://developer.squareup.com |
| **OAuth app registration** | Create app in Square Developer Dashboard |
| **Client ID + Secret** | Generated during app creation (called Application ID and Application Secret) |
| **Redirect URI** | `https://your-domain.com/v1/connectors/callback/SQUARE` |
| **OAuth scopes** | `PAYMENTS_READ ITEMS_READ MERCHANT_PROFILE_READ` |
| **Sandbox** | Yes -- Square provides sandbox environment with test data |
| **Certification** | Square Marketplace review required for public listing |
| **Lead time** | Sandbox: immediate. Marketplace review: 2-4 weeks. |
| **Cost** | Free API access. No per-call charges. |

### 3.9 Lightspeed (POS)

| Item | Details |
|------|---------|
| **Developer account** | Apply at https://developers.lightspeedhq.com |
| **OAuth app registration** | Register app in Lightspeed Developer Portal |
| **Client ID + Secret** | Generated during app registration |
| **Redirect URI** | `https://your-domain.com/v1/connectors/callback/LIGHTSPEED` |
| **OAuth scope** | `employee:sales` |
| **Account ID** | Set in connector credentials. Identifies the Lightspeed account. |
| **Sandbox** | Yes -- test environments available after developer approval |
| **Lead time** | Developer access: 1-2 weeks. Production: 2-4 weeks. |
| **Cost** | Free for approved developers |

### 3.10 ATO STP and BAS (ATO Portal)

| Item | Details |
|------|---------|
| **DSP registration** | Register as a Digital Service Provider with the ATO at https://softwaredevelopers.ato.gov.au |
| **Software ID** | Issued by ATO during DSP registration |
| **Machine credential (M2M)** | ATO machine-to-machine authentication credential. Set up via ATO Online Services for Agents or Developer Portal. |
| **ABN** | The business's Australian Business Number (stored in connector settings) |
| **SBR compliance** | Must comply with Standard Business Reporting (SBR) message formats (XML with specific schemas) |
| **Testing environment** | ATO provides Evte (Electronic Verification and Testing Environment) for SBR testing |
| **Certification** | STP Phase 2 certification required before production submissions. ATO validates message formatting and handling. |
| **Lead time** | DSP registration: 4-8 weeks. STP certification: 4-12 weeks. Total: 3-6 months. |
| **Cost** | Free to register. Significant development effort for SBR XML compliance. |
| **Current status** | Framework only -- production implementation requires the above. BAS preparation (calculating labels from ledger data) works now. |

### 3.11 PayTo / Payment Gateway

| Item | Details |
|------|---------|
| **Provider** | Choose one: Zepto (https://zepto.money), Monoova (https://monoova.com), or Assembly Payments (https://assemblypayments.com) |
| **Account registration** | Apply for a business account with chosen provider |
| **API key** | Provider-specific API key or OAuth credentials |
| **Webhook URL** | `https://your-domain.com/v1/connectors/webhooks/payto` |
| **Webhook secret** | Set as `PAYTO_WEBHOOK_SECRET` for HMAC-SHA256 signature verification |
| **Sandbox** | All three providers offer sandbox/test environments |
| **Financial licensing** | Provider handles AFSL/ADI licensing. You need to comply with their T&Cs for payment initiation. |
| **Lead time** | Account setup: 2-4 weeks. Integration testing: 2-4 weeks. |
| **Cost** | Transaction fees vary: typically $0.10-0.50/transaction for PayTo, $1-2 for BPAY. |
| **Current status** | Mock implementation only. Production requires choosing a provider and implementing their specific API. |

---

## 4. Platform Configuration Required

### 4.1 Global Environment Variables

These must be set for the connector system to function:

```bash
# REQUIRED: 32-byte hex key for encrypting connector credentials and OAuth tokens
# Generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
CONNECTOR_SECRET_KEY=<64-character-hex-string>

# OPTIONAL: Xero webhook signature verification key
XERO_WEBHOOK_KEY=<from-xero-developer-portal>

# OPTIONAL: PayTo webhook signature verification secret
PAYTO_WEBHOOK_SECRET=<from-payment-provider>
```

### 4.2 Per-Connector Configuration

#### Basiq + Big 4 Banks

```bash
# Store via API:
POST /v1/connectors/credentials
{
  "name": "Basiq Production Key",
  "connectorType": "BANK_FEED",
  "secret": "<basiq-api-key>"
}

# Create integration:
POST /v1/connectors/integrations
{
  "connectorType": "BASIQ",
  "displayName": "Bank Feed - All Accounts",
  "credentialId": "<credential-id-from-above>",
  "settings": {
    "userEmail": "org-admin@example.com"
  }
}

# Authorize (gets consent URL):
POST /v1/connectors/integrations/<id>/authorize
{
  "redirectUri": "https://your-domain.com/integrations"
}
# Returns: { authorizationUrl: "https://consent.basiq.io/home?..." }
# User completes bank authorisation in Basiq consent UI
```

For the Big 4 bank-specific connectors (BANK_ANZ, BANK_CBA, etc.), use the same Basiq API key but set `connectorType` to the specific bank.

#### Xero

```bash
# Store credentials:
POST /v1/connectors/credentials
{
  "name": "Xero OAuth",
  "connectorType": "ACCOUNTING_SOFTWARE",
  "secret": "{\"clientId\":\"<xero-client-id>\",\"clientSecret\":\"<xero-client-secret>\"}"
}

# Create integration:
POST /v1/connectors/integrations
{
  "connectorType": "XERO",
  "displayName": "Xero - Primary",
  "credentialId": "<credential-id>"
}

# Start OAuth:
POST /v1/connectors/integrations/<id>/authorize
{
  "redirectUri": "https://your-domain.com/v1/connectors/callback/XERO"
}
# Returns: { authorizationUrl: "https://login.xero.com/identity/connect/authorize?..." }
# User authorises, Xero redirects to callback, tokens are stored automatically

# If multi-org, select tenant:
PATCH /v1/connectors/integrations/<id>/tenant
{ "tenantId": "<xero-tenant-id>" }

# Configure webhook (in Xero Developer Portal):
# URL: https://your-domain.com/v1/connectors/webhooks/xero
# Set XERO_WEBHOOK_KEY env var with the key Xero provides
```

#### QuickBooks Online

```bash
# Store credentials:
POST /v1/connectors/credentials
{
  "name": "QuickBooks OAuth",
  "connectorType": "ACCOUNTING_SOFTWARE",
  "secret": "{\"clientId\":\"<qbo-client-id>\",\"clientSecret\":\"<qbo-client-secret>\",\"realmId\":\"<realm-id>\"}"
}

# Create integration + authorize (same pattern as Xero)
```

#### MYOB

```bash
# Store credentials:
POST /v1/connectors/credentials
{
  "name": "MYOB OAuth",
  "connectorType": "ACCOUNTING_SOFTWARE",
  "secret": "{\"clientId\":\"<myob-client-id>\",\"clientSecret\":\"<myob-client-secret>\"}"
}

# Create integration, authorize, then set company file:
# Company file selection happens during OAuth callback (auto-selects if only one)
# If multiple company files, use the settings to specify
```

#### Reckon

```bash
# Store credentials:
POST /v1/connectors/credentials
{
  "name": "Reckon API Key",
  "connectorType": "ACCOUNTING_SOFTWARE",
  "secret": "<reckon-api-key>"
}

# Create integration (no OAuth needed -- connects immediately on authorize):
POST /v1/connectors/integrations
{
  "connectorType": "RECKON",
  "displayName": "Reckon One"
}
```

#### KeyPay

```bash
# Store credentials:
POST /v1/connectors/credentials
{
  "name": "KeyPay API Key",
  "connectorType": "PAYROLL_SYSTEM",
  "secret": "<keypay-api-key>"
}

# Create integration (connects immediately):
POST /v1/connectors/integrations
{
  "connectorType": "KEYPAY",
  "displayName": "KeyPay Payroll"
}
```

#### Employment Hero

```bash
# Store credentials:
POST /v1/connectors/credentials
{
  "name": "Employment Hero OAuth",
  "connectorType": "PAYROLL_SYSTEM",
  "secret": "{\"clientId\":\"<eh-client-id>\",\"clientSecret\":\"<eh-client-secret>\",\"organisationId\":\"<eh-org-id>\"}"
}
```

#### Square / Lightspeed

Same OAuth pattern as Xero. Store `clientId` + `clientSecret` as JSON in the credential secret.

#### ATO STP / BAS

```bash
# Store DSP credentials:
POST /v1/connectors/credentials
{
  "name": "ATO DSP Credentials",
  "connectorType": "ATO_PORTAL",
  "secret": "{\"apiKey\":\"<dsp-software-id>\",\"clientSecret\":\"<machine-credential>\"}"
}

# Create integration:
POST /v1/connectors/integrations
{
  "connectorType": "ATO_STP",
  "displayName": "ATO STP Phase 2",
  "credentialId": "<credential-id>",
  "settings": { "abn": "12345678901" }
}
```

### 4.3 OAuth Callback URL Configuration

All OAuth connectors redirect to: `https://your-domain.com/v1/connectors/callback/:type`

Register these exact URLs in each provider's developer portal:

| Provider | Callback URL |
|----------|-------------|
| Xero | `https://your-domain.com/v1/connectors/callback/XERO` |
| QuickBooks | `https://your-domain.com/v1/connectors/callback/QUICKBOOKS` |
| MYOB | `https://your-domain.com/v1/connectors/callback/MYOB` |
| Employment Hero | `https://your-domain.com/v1/connectors/callback/EMPLOYMENT_HERO` |
| Square | `https://your-domain.com/v1/connectors/callback/SQUARE` |
| Lightspeed | `https://your-domain.com/v1/connectors/callback/LIGHTSPEED` |

### 4.4 Webhook Endpoint Registration

| Provider | Webhook URL | Notes |
|----------|-------------|-------|
| Xero | `https://your-domain.com/v1/connectors/webhooks/xero` | Verify HMAC-SHA256 with `XERO_WEBHOOK_KEY`. Must return 200 for intent-to-receive validation. |
| PayTo | `https://your-domain.com/v1/connectors/webhooks/payto` | Verify HMAC-SHA256 with `PAYTO_WEBHOOK_SECRET`. |
| Basiq | Configure in Basiq Dashboard | Events: transaction.created, connection.updated, consent.expired |
| KeyPay | Configure in KeyPay settings | Events: PayRunCompleted, PayRunModified |

### 4.5 Testing Procedure

For each connector, verify the integration works:

1. **Create credential** via API (or startup wizard UI)
2. **Create integration** via API
3. **Authorize** (OAuth connectors: complete browser flow; API key connectors: should return CONNECTED immediately)
4. **Verify status:** `GET /v1/connectors/integrations/<id>` should show `status: "CONNECTED"`
5. **Test sync:** `POST /v1/connectors/integrations/<id>/sync` with a 30-day date range
6. **Verify import:** Check `importedCount > 0` in the sync response
7. **Check sync history:** `GET /v1/connectors/integrations/<id>/sync-history`
8. **Test account mapping** (for accounting connectors): `GET /v1/connectors/integrations/<id>/accounts` should return external accounts

---

## 5. Risk Mitigation

### 5.1 API Rate Limiting Strategy

| Provider | Rate Limits | Our Strategy |
|----------|-------------|-------------|
| Xero | 60 calls/minute (with Retry-After header) | Exponential backoff retry up to 3 attempts, cap at 60s wait. `apiRequestWithRetry()` in XeroConnector handles this automatically. |
| QuickBooks | 500 calls/minute | Standard retry on 429 (not yet implemented in connector) |
| MYOB | Undocumented (varies) | 429 handling in `apiRequest()` |
| Basiq | 30 calls/minute per user | Server token caching, paginated fetches |
| KeyPay | 100 calls/minute | Basic auth, no special handling needed at current scale |
| Square | 1,000 calls/15 min | Well within limits for typical usage |

**Recommendation:** Add a generic rate-limit retry wrapper to `BaseConnector` that all connectors inherit. The Xero pattern (exponential backoff with Retry-After header parsing) is the gold standard.

### 5.2 Credential Rotation and Encryption

- **Encryption:** AES-256-GCM via `CONNECTOR_SECRET_KEY` environment variable (64-hex-char / 32 bytes)
- **Key rotation:** `keyVersion` field on `ConnectorCredential` supports re-encryption. Rotate by:
  1. Setting new `CONNECTOR_SECRET_KEY`
  2. Re-encrypting all active credentials (not yet automated -- add to backlog)
- **Token storage:** OAuth tokens (access + refresh) are encrypted in `ConnectorIntegration.encryptedTokens` using the same key
- **Audit trail:** All credential create/update/delete operations emit `AuditLog` entries
- **No plaintext secrets in DB** -- enforced by `ConnectorCredentialService`
- **Secrets never returned in API responses** -- `encryptedSecret` and `encryptedTokens` are excluded from all response schemas

**Recommendation:** Migrate to AWS KMS or HashiCorp Vault for production. The current application-managed key approach is acceptable for MVP but has the weakness of the key living in an environment variable.

### 5.3 Fallback Behaviour When Connectors Are Unavailable

- **Sync failures are logged** -- `ConnectorSyncLog` records status=FAILED with error message and duration
- **Integration status tracking** -- `ConnectorIntegration.lastSyncStatus` and `lastSyncError` show current state
- **Manual data entry** -- BAS preparation supports 14 manual override fields (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C) for when connectors are down
- **Demo/mock mode** -- `MockDataConnector` generates realistic test transactions without any external dependencies
- **Graceful degradation** -- the application works without any connectors connected; all tax calculations and compliance rules operate on whatever ledger data is present

### 5.4 Data Validation on Ingested Data

- **Transaction normalization** -- `normalizeTransaction()` in `packages/connectors/src/utils/normalize.ts` ensures consistent format
- **Idempotency keys** -- `generateIdempotencyKey()` prevents duplicate imports using `connectorType_externalId` format
- **Amount validation** -- all amounts are integer cents (no floating point)
- **GST extraction** -- optional GST component calculation with configurable rate (default 10%)
- **Category detection** -- `detectCategory()` provides heuristic categorisation from descriptions

### 5.5 Monitoring and Alerting for Sync Failures

- **Sync logs** -- `ConnectorSyncLog` table with per-sync metrics (fetched, imported, skipped, failed, duration)
- **Import stats endpoint** -- `GET /v1/connectors/integrations/:id/import-stats`
- **Integration status** -- queryable via `GET /v1/connectors/integrations?status=ERROR`
- **Audit log** -- all connector operations are audit-logged for compliance

**Recommendation:** Add scheduled health checks that call `connector.healthCheck()` on all active integrations and alert on `unhealthy` status. Add a daily sync job that retries failed syncs.

### 5.6 Multi-Tenant Isolation for Connector Credentials

- **Organisation scoping** -- all credential and integration queries filter by `organisationId`
- **Prisma tenant isolation middleware** -- `ConnectorCredential`, `ConnectorIntegration`, `ConnectorSyncLog`, and `ConnectorAccountMapping` are all in the 30-model tenant isolation list
- **RBAC enforcement** -- credential create/delete requires `CONNECTOR_CREATE` / `CONNECTOR_DELETE` permissions (OWNER/ADMIN only)
- **Token isolation** -- each integration stores its own encrypted tokens, scoped to the organisation

### 5.7 OAuth Token Refresh Handling

- **OAuthConnector base class** handles token lifecycle:
  - `isTokenExpired(bufferMinutes=5)` checks with 5-minute buffer before actual expiry
  - `ensureValidToken()` automatically calls `refreshTokens()` if expired
  - Each connector implements provider-specific `refreshTokens()` method
- **Token persistence** -- after OAuth callback, tokens are encrypted and stored in `ConnectorIntegration.encryptedTokens`
- **Token expiry tracking** -- `ConnectorIntegration.tokenExpiresAt` for monitoring
- **PKCE support** -- Xero connector implements RFC 7636 PKCE with S256 code challenge. Code verifier is temporarily stored in integration settings during the OAuth flow and cleaned up after callback.

### 5.8 Compliance Considerations

- **Data sovereignty** -- all data is stored in Australian-region PostgreSQL. Basiq is an Australian company with AU data residency. Other providers (Xero, MYOB) offer AU-region hosting.
- **PII handling** -- employee payroll data (TFN, names, addresses in STP) is only held in-memory during connector operations. Ledger entries store aggregated amounts, not individual employee details.
- **CDR compliance** -- Basiq handles Consumer Data Right obligations as an accredited intermediary. ClearCompliance does not need direct CDR accreditation when using Basiq.
- **Audit trail** -- all credential access, sync operations, and data imports are logged in the immutable AuditLog table with hash chaining.

### 5.9 Vendor Lock-in Mitigation

- **Connector interface abstraction** -- all connectors implement the same `Connector` interface. Swapping providers requires only a new connector class, not changes to the core platform.
- **Registry pattern** -- connectors are registered by key (e.g., `BASIQ`, `XERO`). Adding a new bank aggregator (e.g., replacing Basiq with Frollo) means registering a new connector under a new key without breaking existing integrations.
- **Normalized transaction format** -- all external transactions are converted to a common `Transaction` type before ingestion. Business logic never depends on provider-specific formats.
- **PaymentGateway port** -- the outbound payment interface (`PaymentGateway`) is a hexagonal architecture port. `MockPaymentGateway` exists for testing; real providers (Zepto, Monoova) would implement the same interface.

### 5.10 Provider API Changes or Deprecation

- **Versioned connectors** -- each connector has an explicit `version` field. When APIs change, create a new version of the connector class.
- **Capability flags** -- `ConnectorCapabilities` lets the platform gracefully handle connectors that gain or lose features.
- **Error classification** -- `ConnectorError` uses typed error codes (`API_ERROR`, `AUTHENTICATION_FAILED`, `RATE_LIMITED`, etc.) so the platform can respond appropriately to different failure modes.
- **Health checks** -- regular health checks (`healthCheck()` on each connector) detect API changes early.

---

## 6. Implementation Priority and Sequencing

### Tier 1: MVP (Weeks 1-4) -- Get data flowing

These are the minimum connectors needed for a working compliance product.

| Priority | Connector | Reason | Effort |
|----------|-----------|--------|--------|
| **1** | Basiq (BASIQ) | Bank transaction import is the foundation of everything. One API key covers all Australian banks. | 1 day (already live) |
| **2** | Xero (XERO) | 60%+ of Australian SMBs use Xero. Provides chart of accounts, transactions, and journal push-back. | 1 day (already live) |
| **3** | KeyPay (KEYPAY) | PAYGW reconciliation requires payroll data. KeyPay is the most common standalone payroll system. | 0.5 day (already live) |

**MVP connector set delivers:** Bank feeds + accounting sync + payroll data = full BAS preparation capability.

**External account setup needed:**
1. Basiq partner application (start immediately -- longest lead time)
2. Xero developer account + app registration
3. KeyPay API key from customer's account

### Tier 2: Coverage Expansion (Weeks 5-8) -- Support more customers

| Priority | Connector | Reason | Effort |
|----------|-----------|--------|--------|
| **4** | MYOB (MYOB) | Second most popular accounting software in Australia. | 0.5 day (already live) |
| **5** | QuickBooks (QUICKBOOKS) | Growing Australian market share. OAuth already implemented. | 0.5 day (already live) |
| **6** | Employment Hero (EMPLOYMENT_HERO) | Major payroll platform, especially for SMBs using EH for HR+payroll. | 0.5 day (already live) |
| **7** | Reckon (RECKON) | Popular with bookkeepers. Simple API key auth -- easy to support. | 0.5 day (already live) |

### Tier 3: POS and Enhanced Coverage (Weeks 9-12) -- Niche but valuable

| Priority | Connector | Reason | Effort |
|----------|-----------|--------|--------|
| **8** | Square (SQUARE) | GST reconciliation for retail/hospitality. | 0.5 day (already live) |
| **9** | Lightspeed (LIGHTSPEED) | Retail POS. Important for hospitality/retail verticals. | 0.5 day (already live) |

### Tier 4: ATO Direct Integration (Weeks 13-26) -- Significant effort

| Priority | Connector | Reason | Effort |
|----------|-----------|--------|--------|
| **10** | ATO BAS (ATO_BAS) | Electronic BAS lodgment. Requires DSP registration and SBR compliance. | 6-12 weeks (framework exists, SBR XML implementation + certification needed) |
| **11** | ATO STP (ATO_STP) | Direct STP reporting. Most businesses already file via their payroll software, so this is lower priority than BAS lodgment. | 4-8 weeks (framework exists, needs SBR implementation + STP Phase 2 certification) |

### Tier 5: Payment Automation (Weeks 20-30) -- Revenue-enabling

| Priority | Connector | Reason | Effort |
|----------|-----------|--------|--------|
| **12** | PayTo (PAYTO) | Automatic BAS remittance. Choose provider (Zepto/Monoova), implement their specific API against the existing PaymentGateway interface. | 3-4 weeks (mock exists, need real provider integration + trust account setup) |

### Dependencies Between Connectors

```
Basiq ────> (enables) ────> Bank transaction import
                                   |
                                   v
Xero/MYOB/QBO ──> (enables) ──> Chart of accounts mapping + GST reconciliation
                                   |
                                   v
KeyPay/EH ────> (enables) ────> PAYGW reconciliation + BAS W1/W2 labels
                                   |
                                   v
ATO BAS ──────> (enables) ────> Electronic BAS lodgment (requires all above)
                                   |
                                   v
PayTo ────────> (enables) ────> Automatic BAS payment (requires ATO BAS)
```

### Summary: What to Do First

1. **Today:** Apply for Basiq partner access (4-8 week lead time).
2. **Today:** Register Xero developer account and create an OAuth app.
3. **Week 1:** Set `CONNECTOR_SECRET_KEY` in all environments. Test Basiq sandbox + Xero demo company.
4. **Week 2:** Get a KeyPay API key from a test/demo business. Test payroll import.
5. **Week 3:** Register developer accounts for MYOB, QuickBooks, Employment Hero, Square, Lightspeed.
6. **Week 4:** End-to-end test: bank import + accounting sync + payroll sync + BAS preparation.
7. **Month 2-3:** Apply for Xero App Store listing, Intuit production certification.
8. **Month 3-6:** Start ATO DSP registration process for BAS/STP.
9. **Month 5-7:** Choose and integrate a PayTo provider for payment automation.

---

## Appendix: Key Source Files

| File | Purpose |
|------|---------|
| `packages/connectors/src/types.ts` | Core interfaces (Connector, ConnectorConfig, Transaction, etc.) |
| `packages/connectors/src/base.ts` | BaseConnector and OAuthConnector abstract classes |
| `packages/connectors/src/registry.ts` | ConnectorRegistry singleton |
| `packages/connectors/src/index.ts` | Package exports |
| `packages/connectors/src/accounting/xero.ts` | Xero connector (most complete reference implementation) |
| `packages/connectors/src/accounting/quickbooks.ts` | QuickBooks Online connector |
| `packages/connectors/src/accounting/myob.ts` | MYOB AccountRight connector |
| `packages/connectors/src/accounting/reckon.ts` | Reckon One connector |
| `packages/connectors/src/bank/basiq.ts` | Basiq bank aggregator connector |
| `packages/connectors/src/bank/big4.ts` | ANZ, CBA, Westpac, NAB wrappers |
| `packages/connectors/src/payroll/keypay.ts` | KeyPay payroll connector |
| `packages/connectors/src/payroll/employment-hero.ts` | Employment Hero connector |
| `packages/connectors/src/pos/square.ts` | Square POS connector |
| `packages/connectors/src/pos/lightspeed.ts` | Lightspeed POS connector |
| `packages/connectors/src/ato/index.ts` | ATO STP and BAS connectors |
| `packages/connectors/src/payments/payto.ts` | PayTo connector (mock) |
| `packages/connectors/src/payments/gateway.ts` | PaymentGateway interface |
| `packages/connectors/src/payments/mockGateway.ts` | Mock payment gateway |
| `packages/connectors/src/mock/mock-data.ts` | Mock data generator |
| `packages/connectors/src/utils/normalize.ts` | Transaction normalization utilities |
| `packages/shared/src/contracts/validators/connector.ts` | ConnectorType Zod validator |
| `apps/api-gateway/src/routes/connectors.ts` | All connector API routes + registry setup |
| `apps/api-gateway/src/services/connectorCredentialService.ts` | Credential encryption/decryption |
| `apps/api-gateway/src/services/connectorIntegrationService.ts` | Integration lifecycle management |
| `infra/prisma/schema.prisma` | ConnectorCredential, ConnectorIntegration, ConnectorSyncLog, ConnectorAccountMapping models |
| `docs/adr/0005-connector-credential-storage.md` | Architecture decision record for credential storage |
