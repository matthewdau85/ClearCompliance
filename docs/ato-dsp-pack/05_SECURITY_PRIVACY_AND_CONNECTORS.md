# 05 — Security, privacy, AI and third-party connector standard

**Purpose:** Set the minimum technical and operational conditions for Aegis integrations and DSP supply-chain assurance.  
**Status:** Design requirements; not a statement that controls are implemented.

## 1. Security principles

1. Tenant isolation is enforced at every application and database boundary. Missing tenant context must fail closed.
2. Each user has a unique identity. Shared user credentials are prohibited.
3. Access is least-privilege, role-based, reviewed and revocable.
4. Secrets and tokens are encrypted, never logged, never placed in browser storage or source control.
5. External integrations are disabled until provider due diligence, security tests, privacy review and production approval are complete.
6. A connector must never bypass tenant scoping, audit logging or consent/authorisation.
7. All external data flows are inventoried, classified and region-mapped.
8. AI is a separate processor/data-flow decision, not an automatic extension of a connector permission.
9. ATO credentials, product IDs, machine credentials and test credentials are separate by environment and purpose.
10. No production ATO traffic before explicit ATO production authorisation and whitelisting.

## 2. Connector integration contract

Every provider connector must implement the following controls before release:

| Area | Minimum acceptance criteria |
|---|---|
| Provider identity | Verify official API host, developer account ownership, application registration and vendor terms |
| Authentication | Use provider-supported OAuth 2.0 Authorization Code + PKCE where available; use other flows only where the provider requires them and document why |
| OAuth state | Cryptographically random, short-lived, single-use, bound to the initiating user, tenant and integration; reject replay and cross-tenant callback |
| Scopes | Request only the minimum scopes required; prefer read-only first; document each scope and user-facing purpose |
| Redirects | Exact allowlisted redirect URIs; validate issuer/provider; no open redirect; protect against code injection |
| Token storage | Encrypt access and refresh tokens with a dedicated key; separate keys by environment and purpose; no shared fallback secret |
| Tenant isolation | Every read/write includes tenant and integration identity; test cross-tenant token writes, status changes, account mapping, disconnect and webhook processing |
| Token lifecycle | Refresh securely; handle rotation/revocation; disconnect must revoke at provider where supported and clear local tokens; alert on repeated failures |
| Webhooks | Verify provider signature; enforce timestamp/replay protection; deduplicate delivery IDs; validate tenant mapping; process idempotently |
| API resilience | Rate limits, backoff, bounded retries, circuit breakers, timeout, pagination safety and clear failure states |
| Data minimisation | Store only fields needed for the declared purpose; define retention and deletion; do not copy full source datasets without a requirement |
| Auditability | Record who connected, approved scopes, data imported/exported, sync outcome, disconnect, permission change and administrative override |
| Monitoring | Alert on unusual volume, repeated failures, scope changes, token anomalies, cross-tenant attempts and provider security incidents |
| Privacy | Identify data categories, purpose, location, retention, subprocessors, onward disclosure and customer notices/consent |
| Supplier assurance | Assess security, breach notification, access control, hosting regions, certifications, vulnerability handling and contract terms |
| Exit | Document data export, token revocation, provider account closure, deletion confirmation and evidence retention |

## 3. Connector roadmap — useful coverage without uncontrolled scope

This is a proposed priority order. It is not a claim that any provider has been contracted, tested or connected.

| Priority | Connector family | Candidate providers | First safe capability |
|---|---|---|---|
| P1 | Accounting | Xero, MYOB, QuickBooks Online, Reckon | Read-only chart of accounts, invoices and transactions; reconciliation imports |
| P1 | Payroll / workforce | Employment Hero, KeyPay/PayCat, Deputy, Tanda | Read approved payroll summaries/timesheets; no employee write-back initially |
| P1 | Banking / cashflow | Accredited CDR data recipient or aggregator; direct bank feeds only where supported | Read-only transaction feed; no payment initiation |
| P2 | Payments | Stripe, PayPal and Australian payment providers | Read settlements, fees, refunds and references; no payment execution initially |
| P2 | Commerce / POS | Shopify and selected POS platforms | Read orders, refunds, sales and settlement references |
| P2 | Business identity | ABR public lookup and other official registers where permitted | Public business identity validation only; no protected data assumption |
| P3 | Government / ATO | ATO SBR services selected with DPO | Service-specific integration only after registration, EVTE, OSF and production gates |
| P3 | Superannuation | SuperStream ecosystem providers / gateways | Only after the service model and any gateway/SSP obligations are confirmed |

### Selection rule

Prioritise providers based on customer demand, coverage, API stability, Australian data handling, OAuth quality, cost, support, security posture and reduction in duplicate entry. Do not add an integration merely to increase the connector count.

## 3A. Current repository connector inventory — code only

The connector package currently exports the following adapter classes. This is a source-code inventory only. It does not prove a provider developer account, approved OAuth application, contract, working sandbox, production credential, production connection or provider approval exists.

| Domain | Exported adapter | Maturity evidenced by repository inventory | Recommended first scope |
|---|---|---|---|
| Bank data | BasiqConnector | Code inventory only | Consent-based read-only CDR data via an appropriately authorised provider; verify role and consent chain |
| Accounting | XeroConnector | Code inventory only | Read-only chart of accounts, invoices and transactions |
| Accounting | MYOBConnector | Code inventory only | Read-only import; confirm API product and commercial access tier |
| Accounting | QuickBooksConnector | Code inventory only | Read-only import with least-privilege scopes |
| Accounting | ReckonConnector | Code inventory only | Read-only import; confirm supported API/product tier |
| Payroll | KeyPayConnector | Code inventory only | Approved payroll summaries/liabilities; minimise employee-level data |
| Payroll | EmploymentHeroConnector | Code inventory only | Approved payroll summaries/liabilities; minimise employee-level data |
| ATO/SBR | BASConnector | Code inventory only | EVTE/test only until registration, OSF, conformance, PVT and production whitelisting |
| ATO/SBR | STPConnector | Code inventory only | Separate service scope, employer authority and employee-data review |
| Banking | ANZConnector | Code inventory only | Only through approved/contracted data-access path; never scrape internet banking |
| Banking | CBAConnector | Code inventory only | Only through approved/contracted data-access path; never store internet banking credentials |
| Banking | WestpacConnector | Code inventory only | Only through approved/contracted data-access path; never scrape internet banking |
| Banking | NABConnector | Code inventory only | Only through approved/contracted data-access path; never scrape internet banking |
| POS | SquareConnector | Code inventory only | Read-only sales/refunds and settlement references; signed webhooks |
| POS | LightspeedConnector | Code inventory only | Read-only sales/refunds and settlement references; signed webhooks |
| Payments | PayToConnector | Code inventory only | No initiation until mandate, consent, fraud, confirmation and legal controls are independently reviewed |
| Test only | MockPaymentGateway | Mock/test only | Synthetic fixtures; never represent as live payments |
| Test only | MockDataConnector | Mock/test only | Synthetic fixtures; never mix with production customer data |

### Connector maturity labels required in the product UI

- **Code inventory:** adapter exists in source.
- **Sandbox configured:** provider account, OAuth/API credentials and sandbox endpoint securely configured.
- **Sandbox tested:** authentication, read, pagination, refresh, error, webhook and disconnect scenarios pass.
- **Security reviewed:** tenant isolation, scopes, secrets, privacy, region and provider due diligence pass.
- **Production authorised:** provider approval/contract and production credentials exist; all relevant ATO/regulatory approvals are complete.
- **Production monitored:** monitoring, support, incident contacts, alerting and deletion processes are active.

Never display “Connected” or “Production ready” solely because a class is exported or a token has been stored.

### Secure implementation order

1. Complete the tenant-scoped write audit for every connector lifecycle operation, including sync status/logs, token persistence, external IDs, mappings, disconnect and webhooks.
2. Prove cross-tenant negative tests against real PostgreSQL and resolve RLS/default-deny gaps.
3. Bring up read-only accounting connectors first (Xero, MYOB, QuickBooks, Reckon).
4. Implement the consent lifecycle for Basiq/CDR and verify the provider's regulatory role.
5. Add read-only payroll summaries with employee-data minimisation.
6. Add POS imports and signed webhook verification.
7. Enable BAS SBR only after DPO-confirmed service scope, EVTE, OSF, conformance and production authorisation.
8. Treat STP, SuperStream and payment initiation as separate product/regulatory workstreams.

The connector PR #180 targets tenant-qualified connector writes. It remains subject to CI and real-database verification; it is not evidence that every connector is production-safe.

## 3B. Connector-specific residual security blockers

The current connector code review found additional issues that must be closed before production OAuth connections are enabled:

- The OAuth callback locates an integration by a state value stored temporarily in the external-tenant field. The callback path does not yet demonstrate a server-side expiry check or an atomic single-use consume operation.
- The PKCE code verifier is temporarily stored inside the integration settings JSON. It must be protected as a short-lived secret, not treated as ordinary configuration.
- The callback should bind the provider type, integration, organisation, initiating user/session and state; reject replay, expired state, mismatched provider and unexpected redirect/callback conditions.
- A callback failure after state consumption should require a fresh connection attempt rather than leave a reusable state token.
- Credential deletion and secret retrieval must use tenant-qualified database predicates and must not return encrypted secret material in API responses.

PR #180 is being extended to tenant-scope integration, mapping, sync and credential lifecycle writes. This does not yet close the OAuth state/PKCE items above. Keep the full connector security gate open until dedicated negative/replay tests and real-database verification pass.

## 4. ATO connection is a distinct security profile

ATO service authentication is service-specific. Do not assume every ATO service uses generic OAuth, a generic M2M certificate or the same cloud authorisation model.

For each selected service:
- obtain current ATO specifications and authentication guidance;
- confirm whether machine credentials, Cloud software Authentication and Authorisation (CAA), Hosted SBR or another method applies;
- separate EVT and production credentials/product IDs;
- store credentials in managed secret storage;
- bind every authorisation to the correct entity/client and user authority;
- handle consent, nomination, client linking, revocation and expired authority;
- retain immutable audit events for each authorisation and transaction;
- implement idempotency, correlation IDs and duplicate submission protection;
- distinguish prepared, validated, sent, acknowledged, accepted, rejected and unknown/pending states;
- never display “lodged” or “accepted” unless the authoritative ATO response supports that state.

## 5. AI data governance

AI features must remain disabled for any data class not approved by the privacy/security assessment.

Before enabling an external model:
1. Map every input, prompt, retrieved document, tool call, output, telemetry event and retention path.
2. Identify all personal, tax, payroll, bank, TFN and commercially sensitive data.
3. Minimise or redact data before transmission; pattern matching alone is not sufficient.
4. Confirm processing region, storage region, support access, subprocessors, retention and model-training terms contractually.
5. Complete a privacy impact assessment and APP 8 cross-border assessment where relevant.
6. Obtain any required customer notice/consent and DPO direction on OSF/supply-chain treatment.
7. Use a provider configuration and contract suitable for business/customer data; no consumer-account or unapproved endpoint.
8. Keep model output advisory; do not autonomously lodge, amend, transfer funds, change entity authority or make irreversible tax decisions.
9. Log model/provider/version, data class, purpose and decision provenance without retaining raw sensitive prompts unnecessarily.
10. Provide a deterministic non-AI fallback and a user-visible human review step.

### Current blocker

The repository's draft Australian-hosting decision records that the AI service code has used the first-party Anthropic API endpoint in the United States and proposes moving production inference to AWS Bedrock in Sydney. That document is a design decision, not proof that the migration is implemented. Until code, AWS configuration, contractual terms and end-to-end telemetry prove the actual region, do not claim Australian-only AI processing. Keep external AI processing disabled for taxpayer/personal data pending verified remediation.

## 6. Privacy and data handling requirements

- Maintain a data inventory and classification covering identity, ABN, TFN, payroll, bank, accounting, tax account and authentication data.
- Apply the Tax File Number Rule where TFNs are handled; restrict collection, access, use, disclosure and retention.
- Determine Privacy Act/APP coverage and other statutory obligations for the actual entity and activities; do not assume a small-business exemption without legal review.
- Maintain privacy notices, collection notices, consent records, access/correction process, retention and secure destruction.
- Assess cross-border disclosures and all offshore support/telemetry/backup arrangements.
- Have a Notifiable Data Breaches assessment and response process.
- Keep customer data separate from development/test data; use synthetic test records.
- Prohibit use of customer data for model training unless specifically lawful, disclosed and authorised.
- Maintain customer export and deletion procedures that account for legal retention, audit records and backups.

## 7. Connector acceptance tests

A connector is not “production ready” until the following test pack passes:
- wrong-tenant OAuth callback rejected;
- expired, replayed and forged state rejected;
- wrong-tenant token write rejected;
- token refresh race handled without losing rotated refresh token;
- provider revocation and local disconnect work;
- webhook signature failure rejected;
- webhook replay and duplicate delivery safely ignored;
- idempotency prevents duplicate financial records;
- rate-limit and provider outage recovery tested;
- logs contain no access token, refresh token, TFN, bank account or full payroll payload;
- user permission removal immediately blocks sync;
- audit history can identify user, tenant, provider, scope, data operation and outcome;
- deletion/export and retention behaviour verified;
- subprocessor and data-region register updated.

## 8. Security review gate

The seven review lenses for each significant connector release are:
1. Security architecture
2. Privacy and data protection
3. Adversarial testing
4. QA and reliability
5. ATO/government administration
6. Service design and workflow
7. Product/compliance

The ATO/government lens is an analytical review against published requirements, not an actual ATO review or endorsement. Independent penetration testing, legal/privacy advice and DPO confirmation remain separate gates.
