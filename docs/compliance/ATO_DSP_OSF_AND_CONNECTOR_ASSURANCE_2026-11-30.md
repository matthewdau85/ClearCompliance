# ATO DSP Operational Security Framework and Connector Assurance

**Assessment date:** 30 November 2026  
**Repository baseline:** `main` at `d7e5d698255ddeb343d94dc96e2365832071d433`  
**Status:** Gap assessment and delivery requirements; not an ATO assessment, approval, certification or representation of compliance.

## 1. Executive determination

ClearCompliance is in the scope of the ATO Digital Service Provider (DSP) Operational Security Framework (OSF) if it reads, stores, modifies or routes taxation, accounting, payroll, business registry or superannuation data that forms part of the supply chain to ATO digital services. This includes indirect transmission through a sending service provider or gateway and can include products that produce CSV files. The product's current accounting, payroll, BAS/STP and connector design therefore needs to be treated as potentially in scope; the precise scope and category must be confirmed with the ATO Digital Partnership Office (DPO).

**No DSP category is assigned by this assessment.** For a commercial cloud/SaaS product controlled by the DSP, the ATO's current categories A/B/C depend on the API risk rating, unique client-record volume and whether the service is a sending service provider. Client-controlled products use different categories. ClearCompliance must map each actual ATO service/API, the service's published risk rating, the control boundary and unique client-record count before selecting a category. Do not assume Category C or D.

The repository is not ready to claim ATO DSP OSF compliance or production ATO access. Existing source and previous internal audit material identify unresolved security and evidence gaps, including tenant isolation/RLS concerns, non-production header authentication, sensitive-data handling, encryption key lifecycle, logging and proof of security monitoring. ATO readiness requires both implementation and documentary evidence.

## 2. ATO onboarding and production access gates

The ATO's published process requires DSP registration, product development against ATO specifications, testing in the External Vendor Testing Environment (EVTE), completion and submission of the DSP OSF questionnaire with evidence, production verification testing (PVT), and production whitelisting/approval before production transactions.

| Gate | Required evidence / exit condition | ClearCompliance disposition |
|---|---|---|
| Scope and service selection | Intended ATO digital services, message types, API risk ratings, product control model, data flows and user types documented | **Open** — confirm intended services and obtain DPO guidance |
| DSP registration | Entity registered through the ATO's DSP/SBR channels; myID credential and Relationship Authorisation Manager (RAM) linkage established | **Not evidenced** |
| Technical implementation | Current ATO specifications, authentication/authorisation model, message schemas, error handling, idempotency and response/status semantics implemented | **Not evidenced for production**; existing ATO connector classes are not proof of live ATO connectivity |
| EVTE | Relevant ATO test scenarios completed with retained evidence | **Not evidenced** |
| OSF questionnaire | Applicable category determined; questionnaire submitted with supporting policies, diagrams, logs, test results and independent assessment where required | **Not evidenced** |
| Production verification testing | ATO PVT completed and accepted | **Not evidenced** |
| Production whitelisting | Explicit ATO production access/whitelisting confirmed for the relevant product/service | **Not evidenced** |
| Ongoing assurance | Annual review, change notification, incident reporting and evidence retention operating | **Not evidenced** |

Do not enable production ATO endpoints, submit live taxpayer data, or display an ATO-accepted/lodged state until the relevant onboarding, testing and production authorisation gates have been completed.

## 3. DSP OSF control matrix

The ATO's published requirements for DSP-controlled commercial products identify the following control domains. Applicability and assurance depth depend on the confirmed category and product control model.

| Control domain | Required product / operating evidence | Current engineering acceptance criteria |
|---|---|---|
| Audit logging | Traceable access and actions; privileged activity; evidence available to ATO on request; minimum 12-month retention | Append-only or tamper-evident logs; actor, tenant, role, event, object, timestamp, outcome, source/session and correlation ID; privileged changes; export and retention tests |
| Authentication | Unique user identity; no shared logins; permanent MFA for all in-scope users in DSP-controlled products; staff privileged access MFA | MFA cannot be disabled by tenant admins; no shared credentials; session inactivity timeout no more than 30 minutes (15 preferred); remember-me under 24 hours; brute-force lockout after no more than five failed attempts |
| Certification / assessment | Category-dependent independent certification or self-assessment against an ATO-accepted framework | Confirm applicable category first; maintain scoped certification/assessment, statement of applicability, findings and remediation evidence |
| Data hosting | Onshore by default for DSP-controlled services; offshore arrangements including redundancy handled by exception and DPO engagement | Document primary, backup, DR, support, telemetry, subprocessors and data-access regions; prohibit unapproved offshore processing |
| Encryption key management | Lifecycle policy for asymmetric/public-key, hashing and symmetric algorithms | Document generation, distribution, storage, rotation, revocation, recovery, archival and destruction; separate keys by purpose/environment/tenant where appropriate; KMS/HSM-backed production storage; rotation and recovery tests |
| Encryption at rest | Encryption at disk, container, application or database level using approved cryptography | Demonstrate coverage for databases, object storage, backups, logs, queues, exports and secrets; test key access restrictions |
| Encryption in transit | Approved cryptography; TLS 1.3 minimum for ATO interactions from 31 January 2026 | Enforce TLS 1.3 on ATO-facing connections; validate certificates and prevent downgrade; capture external verification evidence |
| Entity validation | Validate that a business/user is legitimate and has a genuine need to access ATO APIs | ABN/entity checks, entity status and contact verification, role/authority evidence, revalidation triggers and exception handling; retain decision evidence |
| Personnel security | Hiring, management and termination procedures including contractors | Screening proportionate to access; confidentiality; training; privileged-access approvals; rapid offboarding and access review |
| Security monitoring | Network/infrastructure, application and transaction monitoring; detect anomalies and act | Centralised alerting, threat/vulnerability scanning, transaction anomaly detection, escalation, incident runbooks and tested response |
| Supply chain | Overview of entities and functional roles in the data transmission chain | Current system/data-flow map, provider register, regions, responsibilities, subprocessors, API scopes and dependency/SBOM records |
| Third-party add-ons | Reasonable care to ensure API-integrated add-ons have appropriate controls | Security due diligence, data minimisation, contractual controls, breach notification, scope restrictions, periodic review and kill switch |

**Evidence standard:** a policy or a code comment alone is insufficient. Each control must link to an implemented mechanism, a test or operational record, an owner, a review date and retained evidence. Any not-applicable decision must state the reason and who accepted it.

## 4. Repository findings requiring closure before DSP submission

These findings are based on read-only source review of the stated repository baseline and earlier security audit. They must be revalidated against the current branch before remediation is accepted.

1. **Tenant isolation / database RLS:** existing migration policies were previously identified as fail-open when tenant context is absent, and the API middleware itself documents that database RLS should not be relied on. Close only after every in-scope tenant table has restrictive policies, missing tenant context fails closed, application roles cannot bypass RLS, and real PostgreSQL cross-tenant negative tests pass.
2. **Header-based authentication:** authentication code permits header-based fallback outside production and a `TRUST_AUTH_HEADERS` mode. Staging, preview and any shared environment must not accept caller-controlled identity/role headers. Restrict test auth to isolated test harnesses, not a deployable server mode; test production, staging and preview configurations.
3. **Connector token writes:** `ConnectorIntegrationService.updateTokens` and `updateExternalIds` accept an organisation identifier but update by integration ID alone. Change to tenant-qualified writes and prove cross-tenant attempts fail without modifying the target record. Review other connector write paths for the same pattern.
4. **OAuth callback state:** callback state must be high-entropy, single-use, short-lived, bound to the initiating integration and organisation, and consumed atomically. Do not store state in a field used for a real external tenant ID. Validate provider, redirect URI, expiry, replay and PKCE. Avoid leaking provider errors or tokens through redirects/logs.
5. **Encryption keys:** connector, TFN and application keys must be separate, stored outside source control, environment-specific and managed through a documented lifecycle. Remove insecure fallback to unrelated secrets; retain controlled decrypt-only fallback during a planned rotation where required.
6. **Sensitive data and external AI:** classify personal, tax, payroll, bank and TFN data; block unapproved cross-border disclosure; document every external processor, purpose, region, retention and onward disclosure. Pattern-based TFN scrubbing is not an adequate general privacy control.
7. **Audit logs and incident response:** implement 12-month retention and tamper-evidence; redact secrets and sensitive payloads; ensure logs are searchable/exportable for incident investigation. Test breach response and evidence preservation.
8. **Hosting and supply chain:** establish actual cloud-region evidence for production, backups, observability, support and subprocessors. The repository's infrastructure configuration alone does not prove the deployed region.
9. **Entity and authority validation:** distinguish a business's existence from a person's authority to act for it, and from a tax agent's registration/authority. Retain evidence and expiry/revocation state.
10. **Security assurance:** independent penetration testing and category-appropriate certification/self-assessment are outstanding until evidence is supplied. CI green status is necessary but does not substitute for these activities.

## 5. Connector architecture and prioritisation

The goal is broad interoperability without treating every integration as equally trusted or allowing a connector to become a tenant-isolation bypass.

### 5.1 Integration tiers
The current connector registration code contains 17 registry entries, including the mock-data adapter. This is a code inventory only: it does not establish that provider credentials, contracts, sandbox tests, production approvals, monitoring or support arrangements exist. The older integration documents also contain inconsistent counts and maturity claims; reconcile them against the registry and live evidence before publishing a customer-facing compatibility list.


| Priority | Connector domain | Candidate providers already represented in repository | Safe delivery rule |
|---|---|---|---|
| 1 | Accounting / ledger | Xero, MYOB, QuickBooks, Reckon | Read-only import first; write-back disabled until reconciliation, idempotency and dual-control tests pass |
| 1 | Bank feeds / CDR | Basiq and supported AU institutions | Use an appropriately accredited CDR data recipient; explicit consent, purpose limitation, consent expiry/revocation and data minimisation; do not imply ClearCompliance itself is an accredited data recipient |
| 1 | ATO / SBR | BAS, STP connector frameworks | Keep sandbox/test adapters separate from production; no live lodgement until DSP OSF, EVTE, PVT and whitelist gates are evidenced |
| 2 | Payroll | KeyPay / Employment Hero and other supported AU payroll platforms | Minimise employee data; tenant-scoped access; explicit employer authority; reconcile totals and preserve source provenance |
| 2 | POS / commerce | Square, Lightspeed | Read-only ingestion by default; verify webhook signatures, replay protection and event ordering |
| 2 | Payments | PayTo and payment providers | No payment initiation or account changes without explicit authority, strong confirmation, idempotency and fraud controls |
| 3 | Identity / document / workflow | Government identity and business-register services; document storage and e-sign providers | Integrate only through documented APIs and approved scopes; avoid scraping or collecting identity documents unnecessarily |

The existing inventory and provider status in older connector documents must be treated as claims to verify, not proof that all listed APIs are currently live, supported, production-approved or contractually available.

### 5.2 Expansion candidates beyond the current repository inventory

The following are **roadmap candidates, not implemented connectors**. Validate commercial access, current API availability, scopes, Australian data handling and partner requirements before committing to delivery.

| Candidate | Business value | Initial safe scope | Key constraints |
|---|---|---|---|
| Deputy | Workforce, timesheets, leave and payroll preparation | Read approved timesheets and leave; no employee write-back initially | OAuth/API token governance; employee data minimisation; advanced employee data access may require additional vendor security checks |
| Tanda | Rostering, attendance and labour-cost inputs | Read approved hours/timesheets and roster summaries | Confirm API access plan, token lifecycle, available scopes and partner terms before implementation |
| Shopify | Ecommerce sales, refunds, fees and settlement reconciliation | Read orders, refunds and transaction references | GraphQL Admin API; least-privilege scopes; versioned API; verify webhook HMAC and deduplicate delivery IDs; honour mandatory privacy/compliance webhooks for distributed apps |

These candidates complement the current codebase's accounting, bank-feed, payroll, POS and ATO connector families. A connector should be added only where it materially reduces duplicate entry or improves reconciliation; avoid collecting customer or employee data that is not required for the stated workflow.

Provider references:
- [Deputy Public API facts and overview](https://developer.deputy.com/docs/public-api-facts-and-overview)
- [Deputy payroll developer guidance](https://developer.deputy.com/docs/payrolldevelopers)
- [Tanda integration directory](https://www.tanda.com/browse-integrations)
- [Shopify GraphQL Admin API](https://shopify.dev/docs/api/admin-graphql/latest)
- [Shopify webhook delivery and verification](https://shopify.dev/docs/api/webhooks/latest)

### 5.3 Mandatory connector security contract

Every connector must declare and enforce:

- **Provider identity:** named provider, API base domains, environment, version, data controller/processor role and subprocessors.
- **Authentication:** OAuth 2.0 authorisation code with PKCE where supported; short-lived access tokens; refresh-token rotation/reuse detection where supported; scoped API keys only where unavoidable; no credentials in browser storage, URLs or logs.
- **Tenant binding:** credentials, integrations, webhook subscriptions, sync jobs, external IDs and imported records are bound to an organisation; all reads and writes are tenant-qualified; missing tenant context fails closed.
- **Consent and authority:** recorded actor, organisation, scope, purpose, grant timestamp, expiry, revocation and evidence of authority; consent withdrawal stops future collection and triggers the provider revocation flow where available.
- **Secrets:** KMS/HSM-backed encryption at rest, key separation, rotation, access auditing and redaction; secrets never returned in API responses.
- **Transport and endpoint control:** HTTPS/TLS 1.3 for ATO-facing connections; strict provider host allowlists; no user-controlled arbitrary callback or webhook destinations; DNS/IP egress restrictions where feasible.
- **OAuth state and callbacks:** cryptographically random, one-time, short-lived state bound to tenant and integration; PKCE; exact redirect URI allowlist; replay and CSRF tests.
- **Webhooks:** provider signature verification, timestamp tolerance, replay/idempotency protection, payload size limits, schema validation and secret rotation.
- **Data quality:** schema validation, source identifiers, timestamps/time zones, pagination completeness, duplicate detection, idempotency, reconciliation and provenance.
- **Failure handling:** bounded retries with backoff, rate-limit handling, circuit breakers, dead-letter/replay process and clear partial-sync states; never silently mark incomplete sync as successful.
- **Lifecycle:** connection health, last successful sync, permission changes, token expiry, disconnect, revocation and secure deletion/retention.
- **Auditability:** who connected, approved, synced, changed scope, exported, disconnected or initiated write-back; log outcomes without recording secrets or unnecessary personal data.
- **Provider assurance:** documented API terms, data location, security posture, incident notification, subcontractors and exit/deletion process.

### 5.4 Connector maturity labels

Use explicit labels in product UI and documentation:

- **Available:** connector is registered in code; no claim of operational connectivity.
- **Sandbox tested:** provider sandbox authentication and representative scenarios pass.
- **Integration tested:** contract tests and failure/security tests pass against provider test systems.
- **Production authorised:** provider production credentials and contractual approvals exist; relevant regulatory approvals are complete.
- **Production monitored:** operational monitoring, alerting, incident runbooks and service ownership are active.

Never display a connector as “connected” solely because credentials were stored. Never display “ATO lodged” or “accepted” without a verified authoritative response tied to the correct submission identifier.

## 6. Connector onboarding and release gates

For each new or changed connector, require a review packet:

1. Provider/API documentation and terms, data-flow diagram, purpose, data classification and region map.
2. Threat model covering credential theft, OAuth CSRF/replay, SSRF, webhook forgery, tenant crossover, over-privileged scopes and malicious/malformed payloads.
3. Credential and consent design, including least privilege, revocation and deletion.
4. Contract tests for happy path, pagination, rate limits, expiry, provider outage, schema drift and duplicate delivery.
5. Security tests for tenant isolation, authorisation, secrets redaction, webhook signatures, replay, callback validation and egress allowlists.
6. Reconciliation tests for financial totals, source references, rounding and incomplete imports.
7. Accessibility and service-design review for consent, reconnect, revoked access, partial sync, failure recovery and user confirmation.
8. Operational runbook, monitoring/alert rules, incident contact, provider escalation and data deletion/retention process.
9. Seven-perspective review: security, privacy, adversarial testing, QA, ATO/government administration lens, service design/workflow, product/compliance.
10. Explicit maturity label and release approval.

## 7. ATO-specific product semantics

Until production authorisation exists:

- Label ATO functions as **preparation**, **validation**, **export**, or **sandbox test** as applicable.
- Distinguish clearly between locally calculated, locally validated, transmitted, received, processing, accepted, rejected and amended.
- A successful HTTP/API response is not automatically an accepted tax return or activity statement.
- Preserve the exact request version, source data references, calculation/rate versions, user approval, message identifiers, timestamps, ATO response and subsequent amendments.
- Do not impersonate a registered tax/BAS agent or imply ClearCompliance itself provides a regulated tax-agent service. Where an action requires a registered agent or authorised representative, enforce the role and authority boundary.
- No live submission, refund redirection, bank-detail change, payroll payment, PayTo initiation or other irreversible action without explicit user authority and a separate controlled confirmation.

## 8. Governance, owners and evidence register

Maintain a living register with one row per control and connector:

| Field | Required value |
|---|---|
| Control / connector ID | Stable identifier |
| ATO requirement / provider obligation | Exact source and version |
| Applicability | Applicable / not applicable / pending DPO clarification |
| Owner | Named accountable role |
| Implementation | Code/configuration/policy location |
| Evidence | Test run, log sample, policy, certificate, diagram or provider attestation |
| Finding / risk | Severity and affected data/services |
| Remediation | Action, owner and target date |
| Validation | Reviewer, date and result |
| Reassessment trigger | Change in product, provider, region, API risk, volume or law |

Reassess annually and whenever the hosting model, data flows, provider, ATO service, API risk rating, unique client record volume, or product control model changes. Notify the DPO of relevant changes and report incidents in accordance with ATO requirements.

## 9. Primary ATO sources

- [DSP Operational Security Framework](https://softwaredevelopers.ato.gov.au/operational_framework)
- [Scope of the DSP Operational Security Framework](https://softwaredevelopers.ato.gov.au/operational_framework/scope-dsp-operational-security-framework)
- [Requirements for products and services](https://softwaredevelopers.ato.gov.au/RequirementsforDSPs)
- [Meeting the requirements](https://softwaredevelopers.ato.gov.au/operational_framework/meeting-requirements)
- [Further guidance on requirements](https://softwaredevelopers.ato.gov.au/operational_framework/further-guidance-requirements)
- [Maintaining compliance](https://softwaredevelopers.ato.gov.au/operational_framework/maintaining-compliance)
- [Getting started with ATO digital services](https://softwaredevelopers.ato.gov.au/getting_started)
- [ATO digital wholesale services](https://www.ato.gov.au/online-services/ato-digital-wholesale-services)

**Important:** ATO requirements and category thresholds can change. Re-check the live ATO material and confirm uncertain applicability with the DPO before completing the formal questionnaire or representing a product as ready for production access.
