# Australian Privacy Principles (APP) Compliance Assessment

**Platform:** ClearCompliance APGMS v1.43.0
**Assessment Date:** 25 February 2026
**Assessor:** Australian Privacy Principles & Data Privacy Specialist
**Classification:** Internal -- Requires Legal Review
**Document ID:** APP-ASS-001

---

## Executive Summary

ClearCompliance APGMS is an Australian tax compliance platform for BAS agents managing SME client data. This assessment evaluates the platform against all 13 Australian Privacy Principles under the Privacy Act 1988 (Cth), the Notifiable Data Breaches (NDB) scheme, Tax Agent Services Act 2009 confidentiality obligations, and TFN Rule compliance.

### Overall Assessment: PARTIALLY COMPLIANT

The platform demonstrates strong technical privacy controls -- multi-tenant isolation, encryption, immutable audit trails, and RBAC. Substantial policy documentation exists. However, several operational gaps remain, primarily in areas requiring human sign-off, in-app privacy notices, and a fully codified cross-border disclosure consent mechanism for AI features.

### Compliance Summary

| Rating | Count | APPs |
|--------|-------|------|
| **Compliant** | 8 | APP 3, APP 4, APP 6, APP 7, APP 9, APP 10, APP 11, APP 13 |
| **Partially Compliant** | 4 | APP 1, APP 2, APP 5, APP 8 |
| **Non-Compliant** | 0 | -- |
| **Not Applicable** | 1 | APP 12 (see detail) |

---

## 1. Personal Information Inventory

Before assessing each APP, the following personal information is held within the platform, as verified from the Prisma schema (`infra/prisma/schema.prisma`) and codebase:

### 1.1 Data Held in Database

| Data Category | Schema Model(s) | Fields | Sensitivity |
|---|---|---|---|
| User identity | `User` | `email`, `name`, `role`, `isActive`, `lastActivityAt`, `lastLoginAt`, `preferences` | Medium |
| Authentication credentials | `User`, `MfaSecret`, `MfaRecoveryCode`, `WebAuthnCredential` | `passwordHash` (bcrypt), TOTP secrets (AES-256-GCM encrypted), recovery codes (hashed), WebAuthn public keys | High |
| Refresh tokens | `RefreshToken` (implied) | SHA-256 hashed refresh tokens, expiry timestamps | High |
| Organisation identity | `Organisation` | `name`, `abn`, `acn`, `entityName`, `entityType`, `state`, `postcode`, `taxAgentNumber` | Medium |
| Financial data | `LedgerEntry`, `BasReturn`, `Allocation`, `Reconciliation` | Transaction amounts, tax calculations, BAS field values | High |
| Banking data | `Organisation` | `trustAccountBSB`, `trustAccountNumber`, `trustAccountName` | High |
| Payment data | `PayToAgreement`, `PayToPayment`, `OutboundPayment`, `TrustHold` | Payment amounts, agreement status, BSB/account details | High |
| Connector credentials | `ConnectorCredential`, `ConnectorIntegration` | OAuth tokens, API keys (AES-256-GCM encrypted) | Critical |
| Audit trail | `AuditLog`, `SecurityAuditLog` | User actions, timestamps, IP addresses, entity changes, actor IDs | Medium |
| AI interaction data | `AiChatMessage`, `AiAnomalyAlert` | Compliance queries, anomaly detection results | Medium |
| Agent-client relationships | `AgentClientAccess` | Agent org ID, client org ID, access level, grant/revoke timestamps | Medium |
| Consent records | `Organisation` | `termsAcceptedAt`, `termsVersion`, `payToConsentAt`, `aiDataConsentAt` | Low |

### 1.2 Data Processed Transiently (Not Stored)

| Data Category | Processing Context | Retention |
|---|---|---|
| Tax File Numbers (TFN) | PAYGW coefficient lookup | Zero -- in-memory only, discarded after request |
| Individual payroll records | Ingested from connectors, normalised to aggregate ledger entries | Source records not retained; only ledger entries stored |

### 1.3 Data Shared with Third Parties

| Recipient | Data Shared | Mechanism | APP 8 Relevance |
|---|---|---|---|
| Anthropic (Claude API) | Compliance queries, aggregated tax data (anonymised) | Opt-in AI features | **Cross-border (US)** |
| ATO | BAS return data, STP payroll data | SBR lodgment (planned) | Domestic (AU) |
| Xero/MYOB/QuickBooks | Journal entries, financial data | OAuth2 API integration | Varies (mostly AU) |
| AWS | All data (encrypted at rest) | Cloud infrastructure | Domestic (AU -- ap-southeast-2) |

---

## 2. APP-by-APP Assessment

### APP 1: Open and Transparent Management of Personal Information

**Rating: PARTIALLY COMPLIANT**

**Requirement:** An APP entity must take reasonable steps to implement practices, procedures, and systems that ensure compliance with the APPs, and must have a clearly expressed and up-to-date APP privacy policy.

**Evidence of Compliance:**

- Privacy Policy (PP-001, `docs/governance/privacy-policy.md`) exists and covers all required elements: types of information collected (s3), purposes of collection (s4), disclosure recipients (s5), storage and security (s6), retention (s7), individual rights (s8), breach notification (s9), and contact details (s12).
- Privacy Impact Assessment (PIA-001, `docs/compliance/privacy-impact-assessment.md`) has been conducted, covering data inventory, flow analysis, risk assessment, and APP mapping.
- Data Handling Policy (DHP-001, `docs/compliance/DATA_HANDLING_POLICY.md`) provides detailed transparency on data classification, ingestion, processing, retention, and third-party sharing.
- Data Processing Agreement (DPA-001, `docs/legal/DATA_PROCESSING_AGREEMENT.md`) formalises processor obligations.
- Sub-processor List (SPL-001, `docs/compliance/sub-processor-list.md`) publicly registers all sub-processors.
- DSAR Procedure (DSAR-001, `docs/governance/dsar-procedure.md`) documents the process for handling data subject requests.

**Gaps Identified:**

1. **PIA sign-off pending.** The PIA (PIA-001) has no completed signatures from the Privacy Officer, Security Lead, Legal Counsel, or Executive Sponsor. The sign-off checklist (`docs/compliance/pia-signoff-checklist.md`) shows all sign-off fields as `[INPUT REQUIRED]`. Without formal sign-off, the PIA lacks legal authority.
2. **Privacy Policy uses placeholder email.** The Privacy Policy references `privacy@clearcompliance.example.com` (a placeholder domain) rather than a real contact address. This fails the APP 1.4(g) requirement for a functioning contact mechanism.
3. **Privacy Policy not yet publicly accessible.** The policy exists in the documentation repository but is not confirmed to be accessible via the web application or a public website. APP 1.3 requires the policy to be "available free of charge and in an appropriate form."
4. **In-app privacy information limited.** The Startup Wizard (`apps/webapp/src/pages/wizard/StartupWizard.tsx`) includes checkboxes for Terms of Use and Privacy Policy acceptance, but there is no evidence of in-app access to the full privacy policy text or a link to a hosted version.

**Recommendation:** Complete PIA sign-off with qualified privacy practitioner. Replace placeholder email addresses with production contact details. Ensure the Privacy Policy is accessible via the web application (e.g., footer link).

---

### APP 2: Anonymity and Pseudonymity

**Rating: PARTIALLY COMPLIANT**

**Requirement:** Individuals must have the option of not identifying themselves, or of using a pseudonym, when dealing with an APP entity in relation to a particular matter, unless it is impracticable or the entity is required by law to deal with identified individuals.

**Evidence of Compliance:**

- The platform legitimately requires identity verification for its core function (tax compliance). Users must provide an email address and name to create an account, and organisations must provide an ABN. This is justified under APP 2.1(a) (impracticable to provide anonymity) because:
  - Tax compliance calculations require association with specific entities.
  - ATO reporting requirements mandate identification of the reporting entity.
  - RBAC and audit trail requirements necessitate identified users.
  - The Tax Agent Services Act 2009 and Taxation Administration Act 1953 require record-keeping associated with identified entities.

**Gaps Identified:**

1. **No documented APP 2 exception justification.** While the requirement for identification is clearly justified by the nature of the service, there is no formal documented rationale explaining why anonymity/pseudonymity is impracticable. The PIA signoff checklist marks APP 2 as compliant with the note "N/A -- tax compliance requires identity verification," but a more rigorous justification referencing the specific legal obligations (TAA 1953 s262A, TASA 2009) would strengthen the position.
2. **No pseudonymous browsing of public information.** If ClearCompliance offers any publicly accessible pages (marketing site, documentation, help articles), these should be accessible without identification. The current CSP and security headers configuration does not suggest any public-facing marketing pages are part of the application.

**Recommendation:** Document the APP 2 exception rationale formally in the PIA, citing specific statutory provisions that require identification.

---

### APP 3: Collection of Solicited Personal Information

**Rating: COMPLIANT**

**Requirement:** An APP entity must not collect personal information unless it is reasonably necessary for one or more of the entity's functions or activities. Sensitive information must not be collected unless the individual consents and it is reasonably necessary.

**Evidence of Compliance:**

- **Data minimisation is enforced.** The Data Handling Policy (DHP-001, Section 3.2) explicitly states: "Source-specific fields that are not relevant to tax compliance are not stored. Only data necessary for PAYGW, GST, Superannuation, FBT, and BAS calculations is retained." This is confirmed in the codebase -- the connector normalisation layer (`packages/connectors/src/types.ts`) defines a minimal `Transaction` interface with only compliance-relevant fields.
- **Collection is purpose-limited.** The Privacy Policy (PP-001, Section 3) documents three categories of collected information (provider data, platform-generated data, automatic data), each linked to a specific purpose.
- **No collection of sensitive information beyond what is reasonably necessary.** The platform collects:
  - Financial information (reasonably necessary for tax compliance)
  - Government identifiers: ABN (stored, necessary for entity identification), TFN (never stored, transient processing only for PAYGW coefficient lookup)
  - No health, racial, ethnic, political, religious, sexual orientation, biometric, or criminal record information
- **TFN handling is exemplary.** The TFN Handling Policy (TFN-001) documents a "zero retention" approach: TFNs are processed in-memory only, never persisted to any storage medium, never logged, and never included in API responses. This exceeds the requirements of APP 3.
- **Connector data ingestion is user-initiated.** All data ingestion from external systems (Xero, MYOB, bank feeds) occurs via OAuth2-authorised connections that the user explicitly establishes.

**Assessment:** The platform demonstrates strong adherence to the data minimisation principle. Collection is limited to what is reasonably necessary for tax compliance functions.

---

### APP 4: Dealing with Unsolicited Personal Information

**Rating: COMPLIANT**

**Requirement:** If an APP entity receives personal information it did not solicit, it must determine whether it could have collected the information under APP 3. If not, it must destroy the information as soon as practicable.

**Evidence of Compliance:**

- The platform does not have mechanisms for receiving unsolicited personal information. All data enters the system through:
  1. User-initiated account creation (signup)
  2. User-initiated connector integrations (OAuth2 authorisation flows)
  3. User-initiated data entry (ledger entries, account creation)
  4. User-initiated AI queries (chatbot)
- There are no public-facing forms, email ingestion endpoints, or file upload endpoints that could receive unsolicited data.
- The API gateway enforces strict schema validation (Zod) on all incoming requests, rejecting data that does not conform to expected formats.
- The PIA signoff checklist confirms: "No unsolicited data collection mechanisms; all data via user-initiated connectors."

**Assessment:** The architecture inherently prevents unsolicited data collection. No further action required.

---

### APP 5: Notification of the Collection of Personal Information

**Rating: PARTIALLY COMPLIANT**

**Requirement:** An APP entity must notify an individual of certain matters when collecting personal information, including: the entity's identity, the purposes of collection, whether collection is required by law, the consequences of non-collection, and the entity's usual disclosures.

**Evidence of Compliance:**

- **Signup notification.** The Startup Wizard (`apps/webapp/src/pages/wizard/StartupWizard.tsx`) includes:
  - A "Terms & Consent" step (Step 5) with two explicit checkboxes:
    - "I accept the Terms of Use"
    - "I agree to the Privacy Policy"
  - Both must be checked before proceeding (enforced in UI: `disabled={!termsAccepted || !privacyAccepted}`)
  - The signup API (`/auth/signup`) accepts an `acceptTerms` boolean field
  - The Organisation model records `termsAcceptedAt` and `termsVersion`
- **AI features consent.** The Organisation model includes `aiDataConsentAt` (DateTime field), indicating a consent mechanism exists for cross-border AI data processing.
- **PayTo consent.** The Organisation model includes `payToConsentAt` for payment authorisation consent.
- **Privacy Policy disclosure.** PP-001 Section 3 lists all categories of collected information and their purposes.

**Gaps Identified:**

1. **No collection notice at data ingestion points.** When a user connects a new integration (e.g., Xero connector), there is no evidence of a specific privacy notice explaining what data will be collected from the external system, how it will be used, and who it may be disclosed to. The connector connect flow (`apps/webapp/src/pages/integrations/ConnectorConnectModal.tsx`) focuses on technical configuration rather than privacy notification.
2. **No notice for employees whose data is processed.** When a Customer organisation's payroll data is ingested, the employees whose salary and tax data is being processed are not directly notified by ClearCompliance. While APP 5.3 provides an exception where notification is impracticable, this should be documented. The Customer (employer) bears the primary obligation to notify their employees, but ClearCompliance should assist the Customer in meeting this obligation (e.g., template notice for employers to provide to employees).
3. **No just-in-time privacy notices.** There are no contextual privacy notices at the point of data collection beyond the initial signup flow. For example, when a user enters financial data or enables AI features, there is no pop-up or inline notice reminding them of how the data will be used.
4. **Signup schema does not require `acceptTerms`.** The `SignupSchema` in `apps/api-gateway/src/routes/auth.ts` defines `acceptTerms` as `z.boolean().optional()`, meaning the API does not enforce terms acceptance. The enforcement is UI-only, which could be bypassed by direct API calls.

**Recommendation:** Add privacy notices at connector integration points. Make `acceptTerms: true` mandatory in the signup API schema. Consider providing a template employee notification for Customer organisations to use.

---

### APP 6: Use or Disclosure of Personal Information

**Rating: COMPLIANT**

**Requirement:** Personal information must only be used or disclosed for the purpose for which it was collected (primary purpose), or for a directly related secondary purpose that the individual would reasonably expect.

**Evidence of Compliance:**

- **Purpose limitation is well-documented and enforced.** The Privacy Policy (PP-001, Section 4) lists seven permitted uses, all directly related to tax compliance. It explicitly states that information is NOT used for marketing, profiling, sale to third parties, or purposes unrelated to tax compliance.
- **DPA contractual commitment.** The Data Processing Agreement (DPA-001, Section 7.1) legally commits ClearCompliance to: "(a) Process Personal Data only on the documented instructions of the Customer... (b) Not process Personal Data for its own purposes, including marketing, profiling, or sale to third parties."
- **Technical enforcement.** The RBAC capability map (`packages/shared/src/rbac/capabilities.ts`) restricts each role to specific actions. There are no marketing, analytics, or advertising capabilities defined. No third-party analytics or tracking services are integrated (PP-001, Section 10 confirms no third-party tracking).
- **AI disclosure is controlled.** AI features are opt-in (require `ANTHROPIC_API_KEY` configuration). The Data Handling Policy (DHP-001, Section 5.3) documents safeguards: no PII, no TFNs, no ABNs sent to AI API; only aggregated, anonymised data.
- **Regulator disclosure is controlled.** Regulator access is via time-limited, read-only tokens with full audit logging. The REGULATOR_READONLY role has the most restrictive capability set.
- **No analytics or advertising.** The security headers middleware (`apps/api-gateway/src/middleware/securityHeaders.ts`) implements a restrictive Content Security Policy that blocks external script and connection sources. The Privacy Policy confirms no Google Analytics, Mixpanel, Segment, or similar services.

**Assessment:** The platform demonstrates strong purpose limitation. Data use is tightly aligned with the stated tax compliance purpose.

---

### APP 7: Direct Marketing

**Rating: COMPLIANT**

**Requirement:** An organisation must not use or disclose personal information for the purpose of direct marketing unless an exception applies.

**Evidence of Compliance:**

- **No direct marketing capability exists in the platform.** There are no marketing email features, no advertising integrations, no newsletter subscriptions, and no tracking pixels.
- **Privacy Policy explicit exclusion.** PP-001, Section 4 states: "We do not use personal information for: Marketing or advertising."
- **DPA prohibition.** DPA-001, Section 7.1(b) prohibits processing for marketing purposes.
- **Data Handling Policy exclusion.** DHP-001, Section 8.3 states ClearCompliance does not share data with: "Advertising or programmatic ad platforms; Analytics or tracking services; Social media platforms; Data brokers."
- **No marketing routes or services.** A review of the server.ts route registrations shows no marketing-related routes. The email service (`EmailService`) is used only for team invitations.

**Assessment:** Direct marketing is comprehensively excluded at the policy, contractual, and technical levels.

---

### APP 8: Cross-border Disclosure of Personal Information

**Rating: PARTIALLY COMPLIANT**

**Requirement:** Before disclosing personal information to an overseas recipient, an APP entity must take reasonable steps to ensure the recipient does not breach the APPs, or obtain the individual's informed consent.

**Evidence of Compliance:**

- **Primary data residency is Australian.** All database storage, compute, and backups reside in AWS ap-southeast-2 (Sydney). This is documented in DHP-001, Section 9 and confirmed in the Data Sovereignty Assessment (DSA-001).
- **Desktop app data is local.** The Electron desktop application stores data in an embedded PostgreSQL instance on the user's local machine.
- **AI cross-border consent mechanism exists.** The Organisation model includes `aiDataConsentAt DateTime?` for recording consent to cross-border AI data processing. The Data Sovereignty Assessment (DSA-001, Section 4.1) documents PII stripping before sending data to the Claude API.
- **AI features degrade gracefully.** All AI features fall back to rule-based alternatives when the API key is not configured, eliminating cross-border data flow entirely.
- **Connector integrations are primarily domestic.** Xero (AU/NZ), MYOB (AU), KeyPay (AU), Employment Hero (AU), and banks (AU) are all domestic. QuickBooks (US) is noted but data originates with Intuit under the user's existing relationship.

**Gaps Identified:**

1. **Anthropic DPA review incomplete.** The Data Sovereignty Assessment (DSA-001, Section 4.1) lists as "INPUT REQUIRED": review of Anthropic's Data Processing Agreement for APP 8 compliance. Without this review, ClearCompliance cannot confirm that Anthropic's data handling meets APP 8.1 requirements (ensuring the recipient does not breach the APPs).
2. **Privacy Policy does not disclose AI cross-border processing.** The Privacy Policy (PP-001, Section 5) states: "We do not disclose personal information to overseas recipients." However, the Anthropic API processes data in the United States. While AI data is described as anonymised, the possibility that compliance queries contain personal information means this disclosure should be made. DSA-001 flags this as a "High" priority action item.
3. **Consent notice wording not verified in UI.** While `aiDataConsentAt` exists in the schema, the exact wording of the consent notice presented to users has not been verified against the APP 8.2(b) requirement (individual must be "expressly informed that APP 8.1 will not apply to the disclosure").
4. **Sentry and SendGrid planned but not assessed.** The Data Sovereignty Assessment notes these as planned US-based services. If implemented, they would create additional cross-border data flows requiring APP 8 assessment.

**Recommendation:** Complete the Anthropic DPA review. Update the Privacy Policy to disclose AI cross-border processing. Verify the in-app consent notice wording meets APP 8.2(b) requirements. Prefer Australian-hosted alternatives for planned services (e.g., AWS SES instead of SendGrid).

---

### APP 9: Adoption, Use or Disclosure of Government Related Identifiers

**Rating: COMPLIANT**

**Requirement:** An organisation must not adopt, use, or disclose a government related identifier unless it is reasonably necessary for the organisation's functions or required by law. Government identifiers must not be used as the organisation's own identifier for the individual.

**Evidence of Compliance:**

- **ABN handling is compliant.**
  - ABNs are stored in the `Organisation.abn` field for the purpose of entity identification, which is reasonably necessary for tax compliance (BAS preparation, STP reporting).
  - ABNs are not used as ClearCompliance's internal identifier. Internal identifiers are CUIDs (e.g., `Organisation.id`).
  - ABN lookup is via the ABR (Australian Business Register), which is a legitimate use.
  - ABN is disclosed only to the ATO for statutory reporting purposes.

- **TFN handling is exemplary.**
  - The TFN Handling Policy (TFN-001) documents the most stringent approach possible: zero storage, zero logging, zero disclosure, in-memory-only processing, immediate discard.
  - The policy explicitly prohibits TFN appearance in: application logs, audit logs, error messages, evidence packs, database query logs, APM traces, health check endpoints.
  - Transmission is restricted to HTTPS POST request bodies only (never in URL parameters).
  - Access is restricted to authenticated users with `TAX_READ` capability within their tenant context.
  - The TFN policy aligns with the Privacy (Tax File Number) Rule 2015.
  - Automated tests verify that TFNs do not appear in audit logs, evidence packs, or API responses.

- **Tax Agent Number (TAN) handling.**
  - `Organisation.taxAgentNumber` stores the Tax Agent or BAS Agent registration number.
  - This is a professional registration number (not a personal government identifier) and its storage is necessary for STP and SBR lodgment operations.

- **No government identifiers used as internal keys.**
  - All internal record identifiers are CUIDs generated by Prisma (`@default(cuid())`).
  - ABN, ACN, and TAN are stored as data fields, not as primary keys or foreign keys.

**Assessment:** Government identifier handling is strong, with the TFN zero-storage approach being particularly noteworthy. ABN use is proportionate and necessary.

---

### APP 10: Quality of Personal Information

**Rating: COMPLIANT**

**Requirement:** An APP entity must take reasonable steps to ensure that the personal information it collects, uses, or discloses is accurate, up-to-date, complete, and relevant.

**Evidence of Compliance:**

- **Input validation.** The API gateway enforces strict schema validation on all incoming data using Zod schemas. For example:
  - Signup: `email: z.string().email()`, `password: z.string().min(8).max(128)`, `orgName: z.string().min(2).max(100)` (in `apps/api-gateway/src/routes/auth.ts`)
  - Team invite: `email: z.string().email()`, `name: z.string().min(1).max(200)` (in `apps/api-gateway/src/routes/team.ts`)
  - Fastify JSON schema validation provides an additional layer for request body, params, and querystring validation.

- **Data source verification.** Financial data is ingested from authoritative sources (Xero, MYOB, bank feeds) via their official APIs. This ensures the data is as accurate as the source system. Deduplication via idempotency keys (`connector:{integrationId}:{externalId}`) prevents double-counting.

- **Deterministic calculations.** Tax calculations are deterministic and reproducible (documented in `docs/integrity/determinism-proof.md`). Given identical inputs, the system produces identical outputs, ensuring calculation accuracy.

- **ABR verification.** Organisation details (entity type, entity name, ABN status, GST registration date) can be populated from the Australian Business Register, providing an authoritative source for business entity data (as evidenced by `Organisation` fields: `entityType`, `entityName`, `abnStatus`, `gstRegisteredFrom`).

- **User self-service correction.** Users can update their profile information (name, email) and change their password through the platform. Organisation administrators can update organisation details.

- **Audit trail for data changes.** All modifications are recorded in the immutable audit log, providing a complete history of data changes and enabling verification of data quality over time.

**Assessment:** The platform takes reasonable steps to ensure data quality through validation, authoritative source integration, and deterministic processing.

---

### APP 11: Security of Personal Information

**Rating: COMPLIANT**

**Requirement:** An APP entity must take reasonable steps to protect personal information from misuse, interference, loss, and from unauthorised access, modification, or disclosure. It must also take reasonable steps to destroy or de-identify personal information that is no longer needed.

**Evidence of Compliance:**

#### 11.1 Protection Measures

**Encryption:**
- Encryption at rest: AES-256-GCM for connector credentials and sensitive fields (`ConnectorCredential.encryptedSecret`, `ConnectorIntegration.encryptedTokens`). TOTP MFA secrets encrypted with AES-256-GCM.
- Database-level encryption via AWS EBS volume encryption (AES-256).
- Encryption in transit: HSTS enforced in production (`Strict-Transport-Security: max-age=31536000; includeSubDomains; preload` in `apps/api-gateway/src/middleware/securityHeaders.ts`).
- Password storage: bcrypt with work factor 12 (`bcrypt.hash(body.newPassword, 12)` in auth routes).
- Token hashing: Refresh tokens stored as SHA-256 hashes.
- Key versioning for encryption key rotation (`ConnectorCredential.keyVersion`).

**Access Control:**
- JWT-based authentication with 15-minute access token expiry. Refresh tokens with 7-day expiry and single-use rotation.
- 30-minute session inactivity timeout (production only): `SESSION_INACTIVITY_MS = 30 * 60 * 1000` in `apps/api-gateway/src/middleware/auth.ts`.
- Header-based fallback auth disabled in production: `if (isProduction) { return reply.status(401).send({ ... 'Bearer token required...' }) }`.
- MFA support: TOTP and WebAuthn/FIDO2, with per-user and per-organisation enforcement.
- RBAC with 6 roles (OWNER, ADMIN, MEMBER, AGENT, REGULATOR_READONLY, SYSTEM) and 49 granular permissions defined in `packages/shared/src/rbac/capabilities.ts`.
- Role hierarchy enforcement: INVITABLE_ROLES and ASSIGNABLE_ROLES prevent privilege escalation.

**Multi-Tenant Isolation:**
- 31 database models are tenant-scoped via Prisma middleware (`apps/api-gateway/src/middleware/tenantIsolation.ts`).
- AsyncLocalStorage ensures concurrent request isolation.
- Default-deny: queries on tenant-scoped models without a tenant context are rejected.
- Cross-tenant reads/writes with mismatched organisationId throw explicit errors.
- Cross-tenant responses return 404 (not 403) to prevent resource enumeration.
- Agent access levels (FULL, READ_ONLY, LIMITED) with sensitive model blocking for LIMITED access.

**Data Integrity:**
- Immutable audit log and ledger entries: Prisma middleware blocks update/delete/upsert on `LedgerEntry` and `AuditLog` models (`apps/api-gateway/src/plugins/prisma.ts`).
- SHA-256 hash chaining on audit log entries.
- ED25519 digital signatures on evidence packs.
- Soft delete for Account, Obligation, Alert, Incident models (data preserved, not destroyed).

**Security Headers:**
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- Content Security Policy: `default-src 'self'; script-src 'self'; frame-ancestors 'none'`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy`: disables geolocation, camera, microphone, payment, USB, sensors
- `Cache-Control: no-store, no-cache, must-revalidate, private`
- Server identification removed (`X-Powered-By` stripped)

**Rate Limiting:**
- Per-endpoint category limits: auth 20/min, evidence 30/min, regulator 60/min, default 100/min.
- Per-user keying for authenticated requests; IP-based for unauthenticated.
- Redis-backed for distributed deployments; in-memory fallback for single-instance.

**Request Size Limiting:**
- `bodyLimit: 1048576` (1MB) configured in Fastify server options.

**Error Handling:**
- Structured error responses never expose internal details (Prisma error codes, stack traces).
- Generic 500 errors return `"Internal server error"` with no implementation details.
- Sentry integration scrubs `authorization` and `cookie` headers before sending error reports.

**Monitoring and Audit:**
- Complete request logging with method, URL, status, duration, user ID, org ID, IP address.
- Privilege-sensitive operations logged with additional context.
- Activity tracking for session inactivity detection.

#### 11.2 Data Destruction

- **Data Retention Policy (DRP-001)** defines retention schedules for all data classes with specific destruction methods (cryptographic erasure, DB purge, file deletion).
- **Soft delete** preserves data during a 90-day recovery grace period before permanent destruction.
- **Scheduled destruction** processes: daily (expired tokens), weekly (regulator tokens), monthly (access logs), quarterly (retention review), annually (full audit).
- **Regulatory holds** procedure suspends destruction when required for legal or regulatory proceedings.
- **Customer termination** procedure: immediate credential purge, 90-day grace for data recovery, retention of statutory records until expiry.

**Assessment:** Security controls are comprehensive and well-implemented. The combination of encryption, access control, tenant isolation, immutability, and monitoring provides defence in depth that meets and exceeds reasonable expectations for a tax compliance platform handling sensitive financial data.

---

### APP 12: Access to Personal Information

**Rating: PARTIALLY COMPLIANT (as implemented in software -- functionally compliant with documented DSAR procedure)**

**Requirement:** An APP entity must, on request, give an individual access to the personal information it holds about them.

**Evidence of Compliance:**

- **Self-service access.** Authenticated users can access their own data through the platform:
  - `/auth/me` returns the current user's profile and organisation details.
  - Team members list (`/team/members`) shows user profiles within the organisation.
  - Audit log endpoints allow users to view their organisation's audit trail.
  - Evidence pack generation and export provides compliance data access.
  - All organisation data is accessible via the platform's API endpoints.

- **DSAR procedure documented.** The DSAR Procedure (DSAR-001) provides a comprehensive process for handling access requests, including:
  - Multiple request channels (email, in-app, written correspondence)
  - Identity verification procedures
  - 30-day statutory response timeframe
  - Multi-tenant safeguards for data retrieval
  - Structured data export in JSON/CSV format
  - Exemption assessment framework

- **DPA commitment.** DPA-001, Section 7.4 commits to assisting Customers with data subject access requests, with a 5-business-day response SLA.

- **Data Retention Policy includes export.** DRP-001, Section 7.1 commits to providing data export in structured format within 30 business days.

**Gaps Identified:**

1. **No automated DSAR fulfilment tool.** The DSAR procedure is manual. There is no in-app "Download My Data" feature that would allow individuals to self-serve a comprehensive data export. The DSAR procedure (DSAR-001, Section 3) lists "Settings > Privacy > Request My Data" as a "future feature."
2. **No API endpoint for comprehensive personal data export.** While individual API endpoints exist for specific data types (audit logs, evidence packs, team members), there is no single endpoint that compiles all personal information held about a specific individual into a structured export package.
3. **Employee data access pathway unclear.** For employees whose payroll data is processed (but who are not platform users), the access pathway relies entirely on the DSAR procedure. There is no self-service mechanism for non-platform individuals.

**Recommendation:** Implement the "Request My Data" in-app feature. Create a comprehensive data export API endpoint. Document the employee access pathway clearly.

---

### APP 13: Correction of Personal Information

**Rating: COMPLIANT**

**Requirement:** An APP entity must take reasonable steps to correct personal information it holds to ensure it is accurate, up-to-date, complete, relevant, and not misleading.

**Evidence of Compliance:**

- **User profile correction.** Users can update their name via team management endpoints (`PATCH /team/members/:userId`). Email changes are possible through administrative action. Password changes are self-service (`/auth/change-password`).

- **Organisation data correction.** Organisation settings (name, ABN, tax registration details) can be updated by OWNER role users via `PATCH /org/settings`.

- **Financial data correction via reversal entries.** Due to the immutable ledger design, financial data corrections follow double-entry accounting principles:
  - Original erroneous entry remains in the ledger (preserving audit trail integrity).
  - A reversal entry (`LedgerEntryType.REVERSAL`) is created to negate the original.
  - A new correct entry is then posted.
  - This approach maintains audit integrity while enabling correction, which is the standard approach in accounting systems.

- **DSAR correction procedure.** DSAR-001, Section 8 provides a detailed correction process covering:
  - Verification of the correction claim
  - Correction methods by data type (direct update for user/org data, reversal for financial data)
  - Third-party notification when corrected data has been disclosed
  - Refusal procedures with written reasons and OAIC complaint information
  - Correction annotation for immutable records (audit logs, evidence packs)

- **Audit log entries for all corrections.** All data modifications are recorded in the immutable audit log with actor ID, timestamp, and change details, providing a complete correction history.

- **Privacy Policy commitment.** PP-001, Section 8.2 acknowledges the right to correction and explains the reversal-entry approach for ledger corrections.

**Assessment:** The correction mechanism is well-designed, balancing individual rights with audit integrity requirements. The reversal-entry approach for immutable records is appropriate and consistent with standard accounting practices.

---

## 3. Additional Compliance Assessments

### 3.1 Notifiable Data Breaches (NDB) Scheme Readiness

**Rating: COMPLIANT (procedurally ready -- pending operational validation)**

**Evidence:**

- **Breach Response Plan (DBRP-001).** A comprehensive 5-phase response plan exists covering: Contain (1 hour), Assess (24 hours), Notify (72 hours), Remediate (7 days), and Review (14 days).

- **Breach Notification Procedure (BNP-001).** A detailed notification procedure covers:
  - OAIC notification within 72 hours (per s26WK)
  - Individual notification as soon as practicable
  - Platform partner notification within 30 days (per DSPANZ SSAM Domain 9)
  - ATO DSP notification for tax data incidents
  - Platform-specific procedures for Xero, MYOB, Intuit, Square, Employment Hero, and CDR/banking
  - Notification content requirements (OAIC, individual, partner, ATO)
  - Containment actions (immediate, short-term, medium-term)
  - Post-incident RCA and plan updates

- **Incident severity classification.** P1-P4 severity levels with defined response SLAs and escalation paths.

- **Technical detection capabilities:**
  - Immutable audit logs with hash chaining (tamper evidence)
  - AI anomaly detection (z-score analysis)
  - Rate limiting and failed authentication tracking
  - Session inactivity timeout
  - Sentry error monitoring

- **Record-keeping.** s26WR compliance via breach register and 5-year assessment record retention.

- **Testing programme.** Annual tabletop exercises, semi-annual technical drills, and annual notification workflow tests are scheduled.

**Gaps:**

1. **No tabletop exercises conducted yet.** The first is scheduled for Q1 2027. The breach response plan has not been tested in practice.
2. **Sentry error reports may contain PII.** While the `beforeSend` hook strips `authorization` and `cookie` headers, request body data (which could contain personal information) may still be captured in error reports sent to US-based Sentry servers. This could constitute an inadvertent cross-border disclosure during an incident.

---

### 3.2 Tax Agent Services Act 2009 -- Confidentiality Requirements

**Rating: COMPLIANT**

**Evidence:**

- **TASA assessment conducted.** TASA-001 (`docs/legal/TASA_2009_APPLICABILITY_ASSESSMENT.md`) provides a thorough feature-by-feature analysis concluding that ClearCompliance is a "software tool" rather than a provider of tax agent services.

- **Agent-client data isolation.** The `AgentClientAccess` model with scoped access levels (FULL, READ_ONLY, LIMITED) ensures agents can only access client data they are explicitly authorised to view. Access is revocable and time-limitable.

- **Agent access controls:**
  - Agent role has a restricted capability set (no ORG_SETTINGS_MANAGE, no CONNECTOR_CREATE/DELETE, no PERIOD_CREATE/LOCK/DELETE).
  - Sensitive models (ConnectorCredential, RegulatorToken, SecurityAuditLog) are blocked for LIMITED access agents.
  - Agent context switching is audited: JWT payload includes `homeOrg` and `org` claims to distinguish the agent's home organisation from the client organisation.
  - Tenant isolation middleware enforces the client org context for all subsequent queries.

- **Confidentiality enforcement:**
  - DPA-001, Section 10 imposes confidentiality obligations.
  - RBAC prevents disclosure beyond authorised scope.
  - All agent access is audit-logged with the `homeOrgId` field distinguishing agent actions from client actions.

---

### 3.3 Privacy (Tax File Number) Rule 2015 Compliance

**Rating: COMPLIANT**

**Evidence:**

- **Zero-storage TFN approach.** TFN-001 documents and enforces a zero-retention policy. TFNs are:
  - Accepted only as transient input parameters in PAYGW coefficient lookup requests
  - Processed in-memory only for the duration of the request handler
  - Discarded immediately after the calculation response
  - Never written to database, logs, error messages, evidence packs, or any persistent store
  - Never sent to third-party services (including Anthropic AI)
  - Transmitted only over HTTPS in POST request bodies (never in URL parameters)

- **Technical controls:**
  - Request body sanitisation strips TFN-related field names before logging
  - API responses do not echo TFN input values
  - Node.js garbage collection reclaims in-memory TFN data after request completion
  - No global state, cache, or singleton retains TFN data

- **Automated verification:**
  - Test suite asserts TFN absence in audit logs, security audit logs, evidence packs, and API responses

- **Breach protocol:** TFN-001, Section 5 classifies inadvertent TFN storage as a Priority 1 security incident requiring immediate purge and OAIC NDB assessment.

---

### 3.4 Data Retention and Destruction

**Rating: COMPLIANT (policy documented -- automation partially implemented)**

**Evidence:**

- **Comprehensive retention policy.** DRP-001 defines retention schedules for 14 data classes, ranging from 15-minute session tokens to 7-year statutory tax records. Each schedule includes:
  - Classification level
  - Retention period
  - Retention start date
  - Destruction method (cryptographic erasure, DB purge, log rotation, automatic expiry)

- **Legal basis for retention.** Tax records (7-year retention) are justified under TAA 1953 s.262A. This is the primary statutory retention obligation.

- **Destruction procedures documented:**
  - Cryptographic erasure for encrypted data (connector credentials, sensitive fields)
  - Database purge with VACUUM for unencrypted records
  - Destruction log requirements (data class, method, date, actor, verification)
  - Regulatory hold procedure to suspend destruction when required

- **Technical mechanisms:**
  - Soft delete for Account, Obligation, Alert, Incident models
  - Period archival (ARCHIVED status) for read-only preservation
  - Token expiry (15-minute access, 7-day refresh)
  - Idempotency record TTL (24-hour expiry)

**Gaps:**

1. **Automated retention enforcement not fully implemented.** The PIA (PIA-001, Section 6) lists "Implement data retention automation -- Auto-archive periods older than 7 years" as a recommendation. There is no evidence of a scheduled job that automatically purges data past its retention period.
2. **No automated backup destruction.** DRP-001, Section 5.4 documents backup destruction procedures, but there is no evidence of automated cleanup of database backups past their 90-day/1-year retention window.
3. **Destruction logging not verified.** While the policy requires destruction events to be logged, there is no `DestructionLog` model in the Prisma schema or a dedicated destruction audit trail.

---

### 3.5 Cross-border Data Flows

**Rating: PARTIALLY COMPLIANT**

**Evidence:**

- **Primary data stays in Australia.** All database, compute, and backup infrastructure is in AWS ap-southeast-2. This is enforced via Terraform configuration.

- **Material cross-border flow:** Anthropic Claude API (United States).
  - Data sent: compliance queries, aggregated tax amounts, org context
  - PII stripping implemented: no TFNs, no individual employee data
  - Consent field exists: `Organisation.aiDataConsentAt`
  - Opt-in only: requires explicit API key configuration

- **Incomplete actions:**
  1. Anthropic DPA not reviewed for APP 8 compliance (DSA-001 flags as "INPUT REQUIRED")
  2. Privacy Policy does not disclose US-based AI processing (contradicts "no overseas recipients" statement)
  3. Full consent wording not verified against APP 8.2(b) requirements

- **QuickBooks (US-based) assessed as low risk** because data originates with Intuit under the user's existing relationship. ClearCompliance retrieves data the user has already authorised.

---

### 3.6 Third-party Data Sharing -- Consent Management for BAS Agent-to-Client Access

**Rating: COMPLIANT**

**Evidence:**

- **Explicit grant/revoke model.** The `AgentClientAccess` model requires explicit granting by a client organisation user (`grantedByUserId`). Access can be revoked at any time (`revokedAt`, `revokedByUserId`). Access can be time-limited (`expiresAt`).

- **Scoped access levels.** Three access levels (FULL, READ_ONLY, LIMITED) allow granular control over what agents can do with client data.

- **RBAC enforcement.** Agent capabilities are defined in the capability map and enforced at both the route level (via `requireRole`) and the database level (via tenant isolation middleware agent access level checks).

- **Audit trail.** All agent-client access grants, revocations, and data access are audit-logged, providing a complete record of who accessed what and when.

---

## 4. Risk Register

| # | Risk | Likelihood | Impact | Current Mitigation | Residual Risk | Recommended Action |
|---|------|-----------|--------|-------------------|---------------|-------------------|
| R1 | Privacy Policy has placeholder contact email | High | Medium | None | **High** | Replace `privacy@clearcompliance.example.com` with production email |
| R2 | PIA lacks formal sign-off | High | Medium | Technical controls are implemented | Medium | Engage privacy lawyer for PIA review and sign-off |
| R3 | Anthropic DPA not reviewed for APP 8 | Medium | High | PII stripping, opt-in only, aggregated data | Medium | Review Anthropic DPA; update Privacy Policy |
| R4 | No automated data retention enforcement | Medium | Medium | Retention policy documented; manual process | Medium | Implement scheduled destruction jobs |
| R5 | `acceptTerms` optional in signup API | Medium | Low | UI enforces terms acceptance | Low | Make `acceptTerms: true` required in API schema |
| R6 | No in-app "Download My Data" feature | Low | Medium | DSAR procedure covers manual fulfilment | Low | Implement self-service data export |
| R7 | Sentry may capture PII in error reports | Low | Medium | Authorization/cookie headers stripped | Low | Add request body scrubbing to Sentry beforeSend |
| R8 | Employee notification template missing | Low | Low | Customer bears primary obligation | Low | Provide template for employer-to-employee notification |

---

## 5. Summary of Findings

### Strengths

1. **Exceptional TFN handling.** The zero-storage, zero-logging approach with automated verification exceeds Privacy (TFN) Rule 2015 requirements. This is a standout control.

2. **Robust multi-tenant isolation.** 34 models with AsyncLocalStorage-backed Prisma middleware, default-deny enforcement, and cross-tenant violation detection provide strong data segregation. The use of 404 responses (rather than 403) for cross-tenant access prevents resource enumeration.

3. **Comprehensive security controls.** Defence-in-depth with AES-256-GCM encryption, bcrypt password hashing, JWT with short expiry, MFA support, rate limiting, OWASP security headers, and session inactivity timeout.

4. **Immutable audit trail.** Prisma middleware enforcement of append-only semantics on AuditLog and LedgerEntry models, combined with SHA-256 hash chaining and ED25519 digital signatures, provides strong non-repudiation.

5. **Extensive policy documentation.** The governance documentation suite (PP-001, PIA-001, DHP-001, DPA-001, DRP-001, TFN-001, DSAR-001, BNP-001, DBRP-001, DSA-001, CDS-001, SPL-001) is comprehensive and well-structured. Few platforms at this maturity stage have this level of documentation.

6. **No analytics or tracking.** The complete absence of third-party analytics, advertising, or tracking services is unusual and commendable for privacy.

7. **Data minimisation in practice.** Connector normalisation strips unnecessary fields before storage. Only compliance-relevant data is retained.

### Weaknesses

1. **Operational gaps in policy execution.** Many policies have "Pending Review" or "[INPUT REQUIRED]" sign-off fields. The PIA, DPA, sub-processor list, and DSAR procedure all lack completed signatures. This creates a gap between documented intention and operational readiness.

2. **Privacy Policy disclosure gap for AI features.** The Privacy Policy states "We do not disclose personal information to overseas recipients," which contradicts the Anthropic API cross-border data flow. This must be corrected.

3. **No automated DSAR or data export tooling.** The platform lacks self-service data export capability, relying entirely on manual DSAR fulfilment.

4. **Automated retention enforcement not implemented.** While retention schedules are documented, there is no evidence of automated purge jobs or destruction verification.

5. **Collection notices limited to signup flow.** No privacy notices at connector integration, AI feature enablement, or other data collection points within the application.

---

## 6. Priority Remediation Actions

| Priority | Action | APP(s) | Owner | Effort |
|----------|--------|--------|-------|--------|
| **P1 -- Critical** | Replace placeholder email in Privacy Policy with production contact | APP 1 | Privacy Officer | 1 hour |
| **P1 -- Critical** | Update Privacy Policy to disclose Anthropic cross-border processing | APP 8 | Privacy Officer + Legal | 1 day |
| **P1 -- Critical** | Make `acceptTerms: true` required in signup API schema (not just UI) | APP 5 | Engineering | 30 minutes |
| **P2 -- High** | Complete PIA sign-off with qualified privacy practitioner | APP 1 | Executive | External engagement |
| **P2 -- High** | Review Anthropic DPA for APP 8 compliance | APP 8 | Legal Counsel | External engagement |
| **P2 -- High** | Verify AI feature consent notice wording against APP 8.2(b) | APP 8 | Legal + Engineering | 1 day |
| **P3 -- Medium** | Add privacy notice at connector integration points | APP 5 | Engineering | 2 days |
| **P3 -- Medium** | Implement automated data retention enforcement (scheduled purge jobs) | APP 11 | Engineering | 3-5 days |
| **P3 -- Medium** | Add Sentry request body scrubbing for PII | APP 11 | Engineering | 2 hours |
| **P4 -- Low** | Implement in-app "Download My Data" self-service feature | APP 12 | Engineering | 3-5 days |
| **P4 -- Low** | Document APP 2 exception rationale in PIA | APP 2 | Privacy Officer | 2 hours |
| **P4 -- Low** | Provide employee notification template for employers | APP 5 | Privacy Officer | 1 day |

---

## 7. Conclusion

ClearCompliance APGMS demonstrates a mature and thoughtful approach to privacy that is unusual for a platform at this stage of development. The technical controls -- particularly multi-tenant isolation, TFN zero-storage, immutable audit trails, and encryption -- are well-implemented and provide a strong foundation for APP compliance.

The primary gaps are operational rather than technical: pending policy sign-offs, a Privacy Policy disclosure gap regarding AI cross-border processing, and the absence of automated DSAR and retention enforcement tooling. These are addressable with moderate effort.

The platform is well-positioned for formal compliance certification once the P1 and P2 remediation items are completed and the Privacy Impact Assessment receives qualified legal sign-off.

---

## 8. Assessor Disclaimer

This assessment is based on a review of the codebase (source code, database schema, middleware implementations) and governance documentation as at 25 February 2026. It does not constitute legal advice. The compliance ratings and recommendations herein should be reviewed and validated by a qualified Australian privacy practitioner (solicitor or consultant specialising in Privacy Act 1988 compliance) before being relied upon for regulatory or commercial purposes.

This assessment does not include:
- Penetration testing or vulnerability scanning
- Review of deployed infrastructure configuration (AWS, Terraform)
- Interview of personnel
- Review of operational procedures in practice (only documented procedures)
- Assessment of the desktop or mobile application privacy characteristics

---

*Privacy APP Assessment v1.0 -- ClearCompliance APGMS v1.43.0*
*Document ID: APP-ASS-001*
*Assessment Date: 25 February 2026*
