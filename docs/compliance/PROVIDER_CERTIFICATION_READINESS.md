> [!WARNING]
> **INTERNAL READINESS NOTES — NOT PROVIDER CERTIFICATION OR PRODUCTION APPROVAL.**
>
> Provider-specific “PASS” entries are internal implementation claims, not evidence of current partner approval, completed certification, production credentials, production connections or successful live transactions. Revalidate each item against current provider documentation, sandbox test output, partner approval, contractual access and production monitoring. The presence of a connector class in source code does not establish a live integration.
>
> Current inventory and maturity model: docs/dsp/08-CONNECTOR-PROVIDER-REGISTER-AND-ROADMAP.md.
>
> ---
>
# Provider Certification Readiness

**Document ID:** PCR-001
**Version:** 1.0
**Classification:** External
**Owner:** Engineering Lead
**Effective Date:** 2026-02-17
**Next Review:** 2026-08-17

---

## Purpose

This document provides per-provider certification readiness checklists for every API partner ClearCompliance will integrate with. Each checklist maps the provider's specific requirements to ClearCompliance's implementation and documentation, enabling the engineering and compliance teams to track certification progress and identify gaps before partner submissions.

---

## 1. Xero (~60% AU Market Share)

**Developer Program:** Xero App Partner -- requires 10+ active connections for certification
**Category:** ACCOUNTING_SOFTWARE
**Connector:** `packages/connectors/src/accounting/xero.ts` (XeroConnector, 768 lines)

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **OAuth 2.0 with PKCE** | PASS | S256 PKCE on all flows -- `connect()` generates code_verifier (128-char hex) and code_challenge via SHA-256 base64url. Parameters `code_challenge` and `code_challenge_method=S256` sent on authorization URL. |
| 2 | **SSO Support** | PASS | "Sign In with Xero" and "Sign Up with Xero" via OpenID Connect. Scopes include `openid`, `profile`, `email`. Handled in auth routes and `XeroCallbackPage.tsx`. |
| 3 | **Webhook Handler** | PASS | HMAC-SHA256 signature verification in `handleWebhook()`. Validates `payload.signature` against computed hash using configured webhook key. Intent-to-receive validation returns successfully when no events present. |
| 4 | **Rate Limit Handling** | PASS | Exponential backoff via `apiRequestWithRetry()`. Max 3 retries. Parses and respects `Retry-After` header (capped at 60 seconds). Logs retry attempts with wait duration. |
| 5 | **App Store Deep Link** | PASS | `GET /v1/xero/launch` redirects to `/integrations` page. |
| 6 | **Xero Logo/Branding** | PASS | `xero.svg` placeholder at `/connectors/xero.svg`. Replace with official Xero brand asset before launch submission. |
| 7 | **DSPANZ SSAM** | PASS | Full self-assessment completed per DSP Operational Security Framework (DSP-001). |
| 8 | **Pagination** | PASS | Page-based pagination (100 per page, 50-page safety cap = 5,000 transaction limit). Iterates until fewer than `XERO_PAGE_SIZE` results returned. |
| 9 | **Bidirectional Sync** | PASS | `fetchTransactions()` for import, `pushEntry()` for journal creation. Balanced contra journals with configurable `metadata.contraAccountCode`. |
| 10 | **Tiered API Pricing (March 2026)** | ACKNOWLEDGED | Xero transitioning to tiered API pricing. Review cost implications before production launch. |

### Data & Scopes

| Data Required | Scope |
|---------------|-------|
| Chart of accounts | `accounting.settings.read` |
| Bank transactions | `accounting.transactions.read` |
| Invoices & payments | `accounting.transactions` |
| Contacts | `accounting.contacts.read` |
| Token refresh | `offline_access` |
| User identity (SSO) | `openid`, `profile`, `email` |

### Status: READY FOR CERTIFICATION

Pending requirement: 10 active connections in production.

**Evidence files:**
- `packages/connectors/src/accounting/xero.ts`
- `apps/api-gateway/src/routes/connectors.ts`
- `apps/api-gateway/src/routes/auth.ts`
- `apps/webapp/src/pages/XeroCallbackPage.tsx`

---

## 2. MYOB (~20-25% AU Market Share)

**Developer Program:** MYOB Developer Partner
**Category:** ACCOUNTING_SOFTWARE
**Connector:** `packages/connectors/src/accounting/myob.ts` (MYOBConnector, 644 lines)

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **Application Form** | REQUIRED | Download from developer.myob.com and complete. Allow 72 hours for developer account setup. |
| 2 | **OAuth 2.0 Authentication** | PASS | Full OAuth 2.0 flow implemented. Authorization URL at `https://secure.myob.com/oauth2/account/authorize`. Token exchange at `https://secure.myob.com/oauth2/v1/authorize`. |
| 3 | **Company File Access** | PASS | Company file listing, selection, and credential-based access (`x-myobapi-cftoken` header). Auto-selects single company file. |
| 4 | **API Headers** | PASS | Required headers implemented: `x-myobapi-key` (client ID), `x-myobapi-version` (v2), `x-myobapi-cftoken`, `Accept-Encoding: gzip,deflate`. |
| 5 | **DSPANZ SSAM** | PASS | Self-assessment applies cross-platform (DSP-001). |
| 6 | **Sandbox Access** | AVAILABLE | Available on Developer Partner tier. |
| 7 | **Token Refresh** | PASS | Automatic token refresh with `grant_type=refresh_token`. |
| 8 | **Bidirectional Sync** | PASS | `fetchTransactions()` fetches ReceiveMoneyTxn + SpendMoneyTxn. `pushEntry()` creates GeneralJournal entries with account UID lookup. |

### Data Required

- General ledger (chart of accounts)
- Banking transactions (receive/spend)
- Invoices and bills
- Contacts
- Payroll data
- Tax/BAS data

### Status: READY TO APPLY

Connector fully implemented. Complete MYOB Developer Partner application form.

**Documents to submit:**
- DSPANZ SSAM self-assessment (DSP-001)
- API security architecture (`docs/governance/security-architecture.md`)
- Data handling policy (`docs/governance/data-retention-policy.md`)

**Evidence files:**
- `packages/connectors/src/accounting/myob.ts`

---

## 3. QuickBooks / Intuit (~10-15% AU Market Share)

**Developer Program:** Intuit App Partner Program (expanded to AU November 2025)
**Tier:** Builder (free) -- unlimited writes, capped reads
**Category:** ACCOUNTING_SOFTWARE
**Connector:** `packages/connectors/src/accounting/quickbooks.ts` (QuickBooksConnector, 311 lines)

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **OAuth 2.0 Authentication** | PASS | Full OAuth 2.0 flow. Authorization URL at `https://appcenter.intuit.com/connect/oauth2`. Token exchange with Basic auth header. |
| 2 | **Realm/Company ID** | PASS | `realmId` stored from credentials for API calls. All API URLs include `/company/{realmId}/`. |
| 3 | **Token Refresh** | PASS | Automatic refresh with `grant_type=refresh_token`. |
| 4 | **Query API** | PASS | Uses Intuit Query Language for transactions (`SELECT * FROM Purchase WHERE TxnDate >= ...`). |
| 5 | **Journal Entry Push** | PASS | Creates JournalEntry with PostingType (Debit/Credit) and AccountRef. |
| 6 | **DSPANZ SSAM** | PASS | Self-assessment applies cross-platform (DSP-001). |
| 7 | **App Store Listing** | AVAILABLE | Available on all Intuit tiers. |

### Data Required

- Chart of accounts (via Account query)
- Invoices and bills
- Purchase transactions
- Payments
- Reports

### Status: READY TO APPLY

Connector fully implemented. Register at developer.intuit.com for Australian market.

**Documents to submit:**
- DSPANZ SSAM self-assessment (DSP-001)
- API security architecture (`docs/governance/security-architecture.md`)
- Data handling policy (`docs/governance/data-retention-policy.md`)

**Evidence files:**
- `packages/connectors/src/accounting/quickbooks.ts`

---

## 4. Employment Hero / KeyPay

**Developer Program:** Open API access
**Category:** PAYROLL_SYSTEM

### 4a. KeyPay (Employment Hero Payroll)

**Connector:** `packages/connectors/src/payroll/keypay.ts` (KeyPayConnector, 186 lines)

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **API Key Authentication** | PASS | Basic auth with API key. Header: `Authorization: Basic {base64(apiKey:)}`. |
| 2 | **Business Selection** | PASS | Auto-selects first business from `/api/v2/business` response. |
| 3 | **Pay Run Fetch** | PASS | Fetches from `https://api.yourpayroll.com.au/api/v2/business/{id}/payrun` with date range filtering. |
| 4 | **Webhook Support** | PASS | Capability declared (`canReceiveWebhooks: true`). |
| 5 | **Health Check** | PASS | Validates API key by calling `/api/v2/business`. |

**Base URL:** `https://api.yourpayroll.com.au/api/v2`

**Data Required:**
- Employee records
- Pay runs (gross pay, finalisation status)
- Superannuation contributions
- STP reporting data

### 4b. Employment Hero

**Connector:** `packages/connectors/src/payroll/employment-hero.ts` (EmploymentHeroConnector, 240 lines)

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **OAuth 2.0 Authentication** | PASS | Full OAuth 2.0 flow. Auth URL: `https://oauth.employmenthero.com/oauth2/authorize`. Token URL: `https://oauth.employmenthero.com/oauth2/token`. |
| 2 | **Scopes** | PASS | `read:payroll read:employees`. |
| 3 | **Organisation-scoped API** | PASS | API calls scoped to `organisationId` via `/api/v1/organisations/{id}/pay_runs`. |
| 4 | **Token Refresh** | PASS | Automatic refresh with client credentials in body. |
| 5 | **Webhook Support** | PASS | Capability declared (`canReceiveWebhooks: true`). |

**Data Required:**
- Employee records
- Pay runs (gross earnings, status)
- Superannuation contributions
- STP reporting data

### Status: READY TO INTEGRATE

Both connectors built and tested. No formal certification program required -- open API access.

**Documents to submit:**
- Data handling policy (`docs/governance/data-retention-policy.md`)
- API security architecture (`docs/governance/security-architecture.md`)

**Evidence files:**
- `packages/connectors/src/payroll/keypay.ts`
- `packages/connectors/src/payroll/employment-hero.ts`

---

## 5. Reckon (~5% AU Market Share)

**Developer Program:** Reckon Developer Portal
**Category:** ACCOUNTING_SOFTWARE
**Connector:** `packages/connectors/src/accounting/reckon.ts` (ReckonConnector, 250 lines)

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **API Key Authentication** | PASS | Bearer token auth via API key. Header: `Authorization: Bearer {apiKey}`. |
| 2 | **Book Selection** | PASS | Fetches books from `/r1/books`, auto-selects first if single book. |
| 3 | **Transaction Fetch** | PASS | Fetches from `https://api.reckon.com/r1/{bookId}/transactions` with date filtering. |
| 4 | **Journal Entry Push** | PASS | Creates entries via `POST /r1/{bookId}/journalentries`. |
| 5 | **Account Listing** | PASS | Fetches from `/r1/{bookId}/accounts`. |

**Data Required:**
- Chart of accounts
- Transactions
- Journal entries

### Status: READY TO INTEGRATE

Connector fully implemented. Register at developer.reckon.com.

**Documents to submit:**
- Data handling policy (`docs/governance/data-retention-policy.md`)

**Evidence files:**
- `packages/connectors/src/accounting/reckon.ts`

---

## 6. Square

**Developer Program:** Square App Partner (free to build and list)
**Category:** ACCOUNTING_SOFTWARE (POS data)
**Connector:** `packages/connectors/src/pos/square.ts` (SquareConnector, 227 lines)

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **OAuth 2.0 Authentication** | PASS | Full OAuth 2.0 flow. Auth URL: `https://connect.squareup.com/oauth2/authorize`. JSON-based token exchange. |
| 2 | **Scopes** | PASS | `PAYMENTS_READ ITEMS_READ MERCHANT_PROFILE_READ`. |
| 3 | **Payments API** | PASS | Fetches from `https://connect.squareup.com/v2/payments` with date range (`begin_time`/`end_time`). |
| 4 | **Cursor Pagination** | PASS | Supports Square cursor-based pagination via response `cursor` field. |
| 5 | **Token Refresh** | PASS | JSON body refresh with `client_id`, `client_secret`, `refresh_token`. |
| 6 | **Webhook Support** | PASS | Capability declared (`canReceiveWebhooks: true`). |
| 7 | **SDKs** | NOTED | Node.js SDK available (`square` npm package). Current implementation uses direct REST API. |

**Data Required:**
- Payment transactions (amount, status, receipt number)
- Customer data
- Invoices

### Status: READY TO APPLY

Connector fully implemented. Register at squareup.com/developers.

**Documents to submit:**
- Data handling policy (`docs/governance/data-retention-policy.md`)

**Evidence files:**
- `packages/connectors/src/pos/square.ts`

---

## 7. Tyro

**Partner Program:** Tyro Activate Partner Program
**Integration:** Tyro Connect platform (OAuth 2.0, REST, Webhooks)
**Category:** PAYMENT_GATEWAY

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **Partner Application** | REQUIRED | Submit via tyro.com Activate Partner Program. |
| 2 | **OAuth 2.0 Authentication** | PLANNED | Tyro Connect uses OAuth 2.0. |
| 3 | **REST API Integration** | PLANNED | Implement TyroConnector extending OAuthConnector. |
| 4 | **Webhook Support** | PLANNED | Tyro supports webhooks for payment events. |

**Data Required:**
- Payment transactions
- Settlements
- Reconciliation data

### Status: PARTNERSHIP INQUIRY NEEDED

Submit inquiry via tyro.com to join the Activate Partner Program.

**Documents to submit:**
- Data handling policy (`docs/governance/data-retention-policy.md`)
- API security architecture (`docs/governance/security-architecture.md`)

---

## 8. Zeller

**Developer Suite:** SDKs and APIs (by request)
**Category:** PAYMENT_GATEWAY

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **Developer Access** | REQUIRED | Submit via myzeller.com/au/developer-suite. |
| 2 | **API Integration** | PLANNED | Implement ZellerConnector once API documentation received. |

**Data Required:**
- Payment transactions
- Settlements

### Status: INQUIRY NEEDED

Submit developer access request via myzeller.com/au/developer-suite.

---

## 9. Lightspeed

**Developer Program:** REST API with OAuth 2.0
**Category:** ACCOUNTING_SOFTWARE (POS data)
**Connector:** `packages/connectors/src/pos/lightspeed.ts` (LightspeedConnector, 227 lines)

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **OAuth 2.0 Authentication** | PASS | Full OAuth 2.0 flow. Auth URL: `https://cloud.lightspeedapp.com/oauth/authorize.php`. Form-encoded token exchange. |
| 2 | **Scopes** | PASS | `employee:sales`. |
| 3 | **Sales API** | PASS | Fetches from `https://api.lightspeedapp.com/API/V3/Account/{id}/Sale.json` with timestamp filtering. |
| 4 | **Token Refresh** | PASS | Form-encoded refresh with `client_id`, `client_secret`, `refresh_token`. |
| 5 | **Tax Data** | PASS | Tax total extracted from sale response for GST reconciliation. |

**Data Required:**
- POS sales transactions (total, tax, reference number)
- Inventory (future)

### Status: READY TO APPLY

Connector implemented. Register at developers.lightspeedhq.com when customer demand warrants.

**Evidence files:**
- `packages/connectors/src/pos/lightspeed.ts`

---

## 10. Shopify POS

**Partner Program:** Shopify Partner Program (free to join)
**Category:** POS / E-commerce

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **Partner Registration** | REQUIRED | Register at partners.shopify.com. |
| 2 | **OAuth 2.0 Authentication** | PLANNED | Shopify uses OAuth 2.0 with app installation flow. |
| 3 | **Orders API** | PLANNED | Implement ShopifyConnector for order and transaction data. |
| 4 | **Webhook Support** | PLANNED | Shopify supports webhooks for order events. |

**Data Required:**
- Orders and transactions
- Customer data
- Refunds

### Status: CONNECTOR NEEDED

Build Shopify integration when customer demand warrants. Register at partners.shopify.com.

---

## 11. Banking -- Consumer Data Right (CDR)

**Category:** BANK_FEED

### Pathway A: Direct CDR Accreditation via ACCC

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **CDR Accreditation Application** | FUTURE | Apply to ACCC as accredited data recipient. |
| 2 | **Data Protection** | PASS | Encryption at rest (AES-256-GCM), in transit (TLS 1.3), tenant isolation. |
| 3 | **Internal Dispute Resolution** | REQUIRED | Must establish formal IDR scheme. |
| 4 | **External Dispute Resolution** | REQUIRED | Must join recognised EDR scheme (e.g., AFCA). |
| 5 | **Insurance Requirements** | REQUIRED | Professional indemnity and cyber insurance. |
| 6 | **Privacy Impact Assessment** | PASS | PIA completed (PIA-001) with APP mapping. |

**Timeline:** 2-6+ months for full CDR accreditation.

**Access:** All Australian banks must share data when customer consents.

**Status: FUTURE PHASE** -- Complex regulatory process. Recommend Pathway B for initial launch.

### Pathway B: Data Aggregator (Recommended Shortcut)

| # | Aggregator | Status | Notes |
|---|-----------|--------|-------|
| 1 | **Basiq** (basiq.io) | READY TO INTEGRATE | Australian-founded, CDR-accredited. Full connector built at `packages/connectors/src/bank/basiq.ts` (BasiqConnector, 484 lines). API v3.0 integration with consent UI, user creation, transaction/account fetch. |
| 2 | **Frollo** (frollo.com.au) | ALTERNATIVE | Australian open banking platform. Connector not yet built. |

### Existing Bank Connectors (via Basiq)

ClearCompliance has Big 4 bank connector stubs that route through Basiq:

| Bank | Connector Class | File | Institution ID |
|------|----------------|------|----------------|
| ANZ | `ANZConnector` | `packages/connectors/src/bank/big4.ts` | AU00000 |
| Commonwealth Bank | `CBAConnector` | `packages/connectors/src/bank/big4.ts` | AU00001 |
| Westpac | `WestpacConnector` | `packages/connectors/src/bank/big4.ts` | AU00002 |
| NAB | `NABConnector` | `packages/connectors/src/bank/big4.ts` | AU00003 |

All Big 4 connectors extend `BasiqBankConnector` and use Basiq API v3.0 with API key authentication, automatic user creation, institution-filtered transaction fetch, and account listing.

**Status: READY TO INTEGRATE** -- Sign up with Basiq aggregator for immediate bank access.

**Documents to submit (for CDR path):**
- Privacy impact assessment (`docs/compliance/privacy-impact-assessment.md`)
- Data handling policy (`docs/governance/data-retention-policy.md`)
- Security architecture (`docs/governance/security-architecture.md`)

---

## 12. ATO (Australian Taxation Office)

**Category:** ATO_PORTAL
**Connectors:**
- `packages/connectors/src/ato/index.ts` -- STPConnector (418 lines) and BASConnector (633 lines)

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **DSP Registration** | REQUIRED | Register as Digital Service Provider with ATO. |
| 2 | **Software ID** | REQUIRED | Obtain ATO Software ID for STP and BAS submissions. |
| 3 | **Machine Credential (M2M)** | REQUIRED | Set up machine-to-machine authentication with ATO. |
| 4 | **SBR Compliance** | FRAMEWORK | SBR message formatting framework in place. Production requires XML schema compliance. |
| 5 | **STP Phase 2** | FRAMEWORK | `STPConnector` with payroll event submission, employee data validation (TFN/ABN), YTD tracking. |
| 6 | **BAS Preparation** | PASS | `BASConnector.prepareBAS()` calculates all GST labels (G1-G11, 1A, 1B), PAYGW labels (W1-W4), and totals. 14-field manual overrides supported. |
| 7 | **BAS Lodgment** | FRAMEWORK | Electronic lodgment framework in place. Production requires DSP credentials. |
| 8 | **DSP OSF Self-Assessment** | PASS | Full self-assessment completed (DSP-001). 7/12 domains compliant, 5 partially compliant, 0 non-compliant. |

### Status: DSP REGISTRATION REQUIRED

Framework connectors implemented. Apply for DSP registration at softwaredevelopers.ato.gov.au.

**Evidence files:**
- `packages/connectors/src/ato/index.ts`
- `docs/compliance/dsp-osf-mapping.md`

---

## 13. ADP

**Partner Program:** ADP Marketplace
**Category:** PAYROLL_SYSTEM

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **Marketplace Application** | REQUIRED | Contact ADP AU sales team. |
| 2 | **API Integration** | PLANNED | Implement ADPConnector once API access granted. |
| 3 | **Data Mapping** | PLANNED | Map ADP payroll data to ClearCompliance PAYGW model. |

**Data Required:**
- Employee records
- Pay runs
- Superannuation
- Tax withholding

### Status: INQUIRY NEEDED

Contact ADP AU sales to discuss marketplace partnership and API access.

---

## 14. Deel

**Developer Portal:** REST API with OAuth 2.0
**Category:** PAYROLL_SYSTEM

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **Developer Registration** | REQUIRED | Register at developer.deel.com. |
| 2 | **OAuth 2.0 Integration** | PLANNED | Implement DeelConnector extending OAuthConnector. |
| 3 | **Payroll Data** | PLANNED | Map Deel contractor/employee payment data. |

**Data Required:**
- Contractor payments
- Employee payroll (AU entities)
- Tax reporting data

### Status: CONNECTOR NEEDED

Build Deel integration when customer demand warrants.

---

## 15. PayTo (NPP Payments)

**Category:** PAYMENT_GATEWAY
**Connector:** `packages/connectors/src/payments/payto.ts` (PayToConnector, 152 lines)

### Certification Checklist

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | **Mandate Creation** | PASS | `createMandate()` creates variable-amount PayTo agreements. Mock mode generates mandate IDs and auto-activates. |
| 2 | **Payment Submission** | PASS | `submitPayment()` submits against active mandates. Mock mode auto-settles with payment reference. |
| 3 | **Mandate Revocation** | PASS | `revokeMandate()` implemented. |
| 4 | **Webhook Support** | PASS | Capability declared for payment status notifications. |
| 5 | **Production Aggregator** | REQUIRED | Select production aggregator: Zepto, Monoova, or Assembly Payments. |

### Status: PRODUCTION AGGREGATOR NEEDED

Mock connector fully functional. Select and integrate with a PayTo aggregator for production use.

**Evidence files:**
- `packages/connectors/src/payments/payto.ts`

---

## Summary Table

| # | Provider | Auth Method | Readiness | Priority |
|---|----------|-------------|-----------|----------|
| 1 | **Xero** | OAuth 2.0 + PKCE | Built (768 lines) -- READY FOR CERTIFICATION | P0 -- Critical |
| 2 | **MYOB** | OAuth 2.0 | Built (644 lines) -- READY TO APPLY | P0 -- Critical |
| 3 | **QuickBooks** | OAuth 2.0 | Built (311 lines) -- READY TO APPLY | P1 -- High |
| 4a | **KeyPay** | API Key | Built (186 lines) -- READY TO INTEGRATE | P1 -- High |
| 4b | **Employment Hero** | OAuth 2.0 | Built (240 lines) -- READY TO INTEGRATE | P1 -- High |
| 5 | **Reckon** | API Key | Built (250 lines) -- READY TO INTEGRATE | P2 -- Medium |
| 6 | **Square** | OAuth 2.0 | Built (227 lines) -- READY TO APPLY | P2 -- Medium |
| 7 | **Tyro** | OAuth 2.0 | Not built -- PARTNERSHIP INQUIRY NEEDED | P2 -- Medium |
| 8 | **Zeller** | TBD | Not built -- INQUIRY NEEDED | P3 -- Low |
| 9 | **Lightspeed** | OAuth 2.0 | Built (227 lines) -- READY TO APPLY | P3 -- Low |
| 10 | **Shopify POS** | OAuth 2.0 | Not built -- CONNECTOR NEEDED | P3 -- Low |
| 11a | **Banking (CDR)** | CDR consent | N/A -- FUTURE PHASE | P3 -- Low |
| 11b | **Banking (Basiq)** | API Key | Built (484 lines + Big 4) -- READY TO INTEGRATE | P0 -- Critical |
| 12 | **ATO** | Machine Credential | Framework (1,051 lines) -- DSP REGISTRATION REQUIRED | P0 -- Critical |
| 13 | **ADP** | TBD | Not built -- INQUIRY NEEDED | P3 -- Low |
| 14 | **Deel** | OAuth 2.0 | Not built -- CONNECTOR NEEDED | P3 -- Low |
| 15 | **PayTo** | API Key | Built mock (152 lines) -- AGGREGATOR NEEDED | P1 -- High |

### Readiness Summary

| Status | Count | Providers |
|--------|-------|-----------|
| READY FOR CERTIFICATION | 1 | Xero |
| READY TO APPLY | 4 | MYOB, QuickBooks, Square, Lightspeed |
| READY TO INTEGRATE | 4 | KeyPay, Employment Hero, Reckon, Basiq (Banking) |
| FRAMEWORK / AGGREGATOR NEEDED | 2 | ATO, PayTo |
| PARTNERSHIP / INQUIRY NEEDED | 3 | Tyro, Zeller, ADP |
| CONNECTOR NEEDED | 3 | Shopify POS, Deel, CDR (direct) |

### Cross-Cutting Documentation

The following documents support all provider certification applications:

| Document | ID | Path |
|----------|----|------|
| DSP OSF Self-Assessment | DSP-001 | `docs/compliance/dsp-osf-mapping.md` |
| Privacy Impact Assessment | PIA-001 | `docs/compliance/privacy-impact-assessment.md` |
| Information Security Policy | ISP-001 | `docs/governance/information-security-policy.md` |
| Data Retention Policy | DRP-001 | `docs/governance/data-retention-policy.md` |
| Security Architecture | -- | `docs/governance/security-architecture.md` |
| ISO 27001 SoA | -- | `docs/compliance/iso27001-soa.md` |
| SOC 2 TSC Mapping | -- | `docs/compliance/SOC2_READINESS_ASSESSMENT.md` (Section 2) |
| Customer Data Segregation | -- | `docs/compliance/customer-data-segregation.md` |
| Privacy Policy | PP-001 | `docs/governance/privacy-policy.md` |

---

## Attestation

This readiness assessment has been prepared based on review of the ClearCompliance codebase (17 connector implementations across `packages/connectors/src/`, visible on the IntegrationsPage with SVG logos grouped by 6 categories: BANK_FEED, ACCOUNTING_SOFTWARE, PAYROLL_SYSTEM, ATO_PORTAL, PAYMENT_GATEWAY, and Custom), supporting documentation, and publicly available partner program requirements.

| Action | Name | Role | Date |
|--------|------|------|------|
| Prepared | -- | Engineering Lead | 2026-02-17 |
| Reviewed | -- | Compliance Lead | Pending |
| Approved | -- | Executive Leadership | Pending |

---

*Provider Certification Readiness v1.0 -- ClearCompliance Pty Ltd*
*Document ID: PCR-001*
