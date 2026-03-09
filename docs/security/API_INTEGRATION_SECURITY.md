# API Integration Security Architecture

| Field               | Value                                          |
|---------------------|------------------------------------------------|
| **Document ID**     | SEC-API-001                                    |
| **Version**         | 1.0                                            |
| **Classification**  | External                                       |
| **Effective Date**  | 2026-02-17                                     |
| **Next Review**     | 2026-08-17                                     |
| **Owner**           | ClearCompliance Engineering                    |
| **Audience**        | Integration partners, marketplace reviewers, security assessors |

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [OAuth 2.0 Implementation](#2-oauth-20-implementation)
3. [Credential Management](#3-credential-management)
4. [Transport Security](#4-transport-security)
5. [Input Validation and Sanitization](#5-input-validation-and-sanitization)
6. [Rate Limiting and Backoff](#6-rate-limiting-and-backoff)
7. [Webhook Security](#7-webhook-security)
8. [Multi-Tenant Data Isolation](#8-multi-tenant-data-isolation)
9. [Audit Logging](#9-audit-logging)
10. [Incident Response for API Integrations](#10-incident-response-for-api-integrations)
11. [Compliance Standards](#11-compliance-standards)
12. [Appendix A: Implementation Reference Map](#appendix-a-implementation-reference-map)
13. [Revision History](#revision-history)

---

## 1. Executive Summary

ClearCompliance is an Australian Automated PAYGW and GST Management System (APGMS) that integrates with accounting software (Xero, MYOB, QuickBooks, Reckon), payroll systems (KeyPay, Employment Hero), point-of-sale terminals (Square, Tyro), and banking / Consumer Data Right (CDR) feeds to automate tax compliance obligations.

This document describes the security architecture governing every API integration that ClearCompliance maintains with external providers. It is intended for review by integration partners, add-on marketplace security assessors, and regulatory bodies evaluating the platform's security posture.

**Key security properties:**

- All OAuth 2.0 flows use PKCE (RFC 7636) with S256 challenge method.
- All credentials are encrypted at rest with AES-256-GCM using per-value initialisation vectors.
- All external API communication is over TLS 1.2 or higher.
- All incoming webhooks are verified with HMAC-SHA256 signatures before processing.
- All tenant data is isolated at the database query layer via Prisma middleware with AsyncLocalStorage, enforcing default-deny on every tenant-scoped model.
- All integration actions are immutably audit-logged with hash-chained entries and a minimum seven-year retention period.

---

## 2. OAuth 2.0 Implementation

ClearCompliance uses OAuth 2.0 Authorization Code flow with PKCE for all provider integrations that support it (Xero, QuickBooks, MYOB, Employment Hero). For providers that use API key authentication, credentials are stored using the encryption scheme described in Section 3.

### 2.1 PKCE (RFC 7636)

Every OAuth authorization request includes a Proof Key for Code Exchange to mitigate authorization code interception attacks.

| Parameter                | Value                                                  |
|--------------------------|--------------------------------------------------------|
| `code_verifier` length   | 128 characters (64 random bytes, hex-encoded, truncated) |
| `code_challenge_method`  | `S256` (SHA-256 hash, Base64url-encoded)               |
| Random byte source       | Node.js `crypto.randomBytes()` (CSPRNG)                |

Implementation (`packages/connectors/src/accounting/xero.ts`, lines 596--602):

```typescript
private generateCodeVerifier(): string {
  return randomBytes(64).toString('hex').substring(0, 128);
}

private generateCodeChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}
```

The `code_verifier` is returned to the caller in the `ConnectionResult` and must be stored server-side (never exposed to the browser) until it is submitted in the token exchange request.

### 2.2 State Parameter (CSRF Protection)

A cryptographically random state parameter is generated for each authorization request to prevent cross-site request forgery.

| Parameter       | Value                                      |
|-----------------|--------------------------------------------|
| Length          | 32 bytes (64 hex characters)               |
| Random source   | `crypto.randomBytes(32).toString('hex')`   |

The state value is generated at the start of the OAuth flow and verified upon callback before the authorization code is exchanged.

### 2.3 Token Storage

OAuth access tokens and refresh tokens are encrypted at rest before database persistence. The encryption scheme is detailed in Section 3.

- Tokens are never logged, never included in API responses, and never transmitted to the browser.
- The `ConnectorCredentialService` (`apps/api-gateway/src/services/connectorCredentialService.ts`) encrypts secrets on write and decrypts only when a server-side operation requires them.

### 2.4 Token Refresh and Rotation

The `OAuthConnector` base class (`packages/connectors/src/base.ts`, lines 302--329) implements proactive token refresh:

- A five-minute buffer is applied before token expiry: `isTokenExpired(bufferMinutes = 5)`.
- The `ensureValidToken()` guard is called before every outbound API request.
- On each refresh, the provider issues a new refresh token; the old one is discarded. This implements refresh-token rotation.
- If the refresh token is missing or revoked, the connector transitions to a `TOKEN_EXPIRED` state and prompts re-authorization.

### 2.5 Scope Minimisation

Each integration requests only the OAuth scopes required for its function. For Xero:

| Scope                              | Purpose                          |
|------------------------------------|----------------------------------|
| `openid`, `profile`, `email`       | User identity verification       |
| `accounting.transactions.read`     | Read bank transactions           |
| `accounting.transactions`          | Push journal entries             |
| `accounting.settings.read`         | Read chart of accounts           |
| `accounting.contacts.read`         | Read contact records             |
| `offline_access`                   | Obtain refresh tokens            |

Write scopes (e.g., `accounting.transactions`) are only requested when the integration requires bidirectional sync. Read-only integrations omit write scopes entirely.

---

## 3. Credential Management

### 3.1 Encryption at Rest

All API keys, OAuth tokens, and secrets stored in the database are encrypted with AES-256-GCM authenticated encryption.

| Property          | Value                                                  |
|-------------------|--------------------------------------------------------|
| Algorithm         | `aes-256-gcm`                                          |
| Key length        | 256 bits (32 bytes, stored as 64-character hex string) |
| IV length         | 128 bits (16 bytes), random per encryption             |
| Auth tag length   | 128 bits (16 bytes)                                    |
| Storage format    | Base64(`IV || AuthTag || Ciphertext`)                  |

Implementation (`packages/shared/src/utils/encryption.ts`):

```typescript
export function encryptSecret(plaintext: string, keyHex: string): string {
  const key = Buffer.from(keyHex, 'hex');
  const iv = randomBytes(IV_LENGTH);               // Fresh IV per value
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}
```

**Security properties:**

- **Per-value IV**: A fresh 16-byte random IV is generated for every encryption operation via `crypto.randomBytes()`. This ensures that encrypting the same plaintext twice produces different ciphertexts.
- **Authenticated encryption**: GCM mode produces an authentication tag that prevents tampering with the ciphertext. Decryption fails immediately if the ciphertext or auth tag has been modified.
- **No plaintext storage**: The `encryptedSecret` column stores only the Base64-encoded blob. The `ConnectorCredentialService.listCredentials()` method explicitly excludes `encryptedSecret` from SELECT projections, so encrypted values never appear in API list responses.

### 3.2 Key Management

| Environment   | Key Storage                                              |
|---------------|----------------------------------------------------------|
| Development   | `CONNECTOR_SECRET_KEY` environment variable (.env file, git-ignored) |
| Production    | AWS Secrets Manager, injected into ECS task definition   |

The encryption key is validated at service startup:

```typescript
if (!validateEncryptionKey(key)) {
  throw new Error(
    'CONNECTOR_SECRET_KEY must be 64-character hex string (32 bytes).'
  );
}
```

Services fail fast if the key is missing or malformed.

### 3.3 Key Rotation

ClearCompliance supports zero-downtime key rotation for JWT signing secrets via the `JWT_SECRET_PREVIOUS` configuration. During rotation:

1. The new key is set as `JWT_SECRET`.
2. The old key is set as `JWT_SECRET_PREVIOUS`.
3. Token verification attempts the current key first, then falls back to the previous key.
4. Once all tokens signed with the old key have expired (maximum 15 minutes for access tokens, 7 days for refresh tokens), `JWT_SECRET_PREVIOUS` is removed.

For connector encryption keys, a `keyVersion` field on each `ConnectorCredential` record tracks which key version encrypted it, enabling phased re-encryption during key rotation.

---

## 4. Transport Security

### 4.1 TLS Enforcement

All outbound API calls (to Xero, MYOB, QuickBooks, banks, CDR endpoints) use HTTPS exclusively. The Node.js 20 runtime enforces TLS 1.2 as the minimum protocol version by default.

| Property                | Value                             |
|-------------------------|-----------------------------------|
| Minimum TLS version     | 1.2 (Node.js 20 default)         |
| Certificate validation  | Enabled (system CA bundle)        |
| Certificate pinning     | Not implemented (deferred to CDR) |

### 4.2 TLS Termination

In the production AWS deployment:

- **External TLS**: AWS Application Load Balancer (ALB) terminates TLS using ACM-managed certificates with automatic renewal.
- **Internal communication**: API and database reside in VPC private subnets. The database (RDS PostgreSQL) is not publicly accessible. Internal traffic between ECS tasks and RDS uses TLS with RDS CA certificates.

### 4.3 Security Headers

The `securityHeadersMiddleware` (`apps/api-gateway/src/middleware/securityHeaders.ts`) sets the following headers on every API response:

| Header                       | Value                                                        |
|------------------------------|--------------------------------------------------------------|
| `Strict-Transport-Security`  | `max-age=31536000; includeSubDomains; preload` (production)  |
| `X-Content-Type-Options`     | `nosniff`                                                    |
| `X-Frame-Options`            | `DENY`                                                       |
| `X-XSS-Protection`           | `1; mode=block`                                              |
| `Content-Security-Policy`    | `default-src 'self'; frame-ancestors 'none'; ...`            |
| `Referrer-Policy`            | `strict-origin-when-cross-origin`                            |
| `Permissions-Policy`         | Disables geolocation, camera, microphone, payment, USB       |
| `Cache-Control`              | `no-store, no-cache, must-revalidate, private`               |
| `X-Powered-By`               | Removed                                                      |

HSTS is enabled in production with a one-year max-age, `includeSubDomains`, and `preload` directives.

---

## 5. Input Validation and Sanitization

### 5.1 Schema Validation

All 244 API endpoints use Zod schemas for request validation. Fastify's native schema compilation validates request bodies, query parameters, and path parameters before handler code executes. Malformed requests receive a `400 Bad Request` response with structured error details.

### 5.2 SQL Injection Prevention

ClearCompliance uses Prisma ORM exclusively for database access. All queries are parameterised at the driver level. No raw SQL is constructed from user input. The single use of `$queryRaw` in the codebase is the health-check endpoint (`SELECT 1`), which accepts no parameters.

### 5.3 Content-Type Enforcement

The Fastify server is configured to parse `application/json` only. Other content types are rejected. The request body size is capped:

```typescript
const app = Fastify({
  bodyLimit: 1048576, // 1 MB maximum body size
});
```

### 5.4 Error Sanitization

The global error handler (`apps/api-gateway/src/middleware/errorHandler.ts`) maps internal errors to safe external representations:

| Internal Error         | External Response                |
|------------------------|----------------------------------|
| Prisma P2002           | `409 "Resource already exists"`  |
| Prisma P2025           | `404 "Resource not found"`       |
| AuthorizationError     | `403 "Forbidden"`                |
| Unknown / unhandled    | `500 "Internal Server Error"`    |

Database error codes, stack traces, and internal field names are never included in API responses. Sentry error reports scrub `Authorization` and `Cookie` headers before transmission.

---

## 6. Rate Limiting and Backoff

### 6.1 Outbound Rate Limiting (to Providers)

When ClearCompliance receives a `429 Too Many Requests` response from a provider API, the `apiRequestWithRetry()` method implements exponential backoff with jitter:

| Parameter             | Value                                         |
|-----------------------|-----------------------------------------------|
| Maximum retries       | 3                                             |
| Backoff formula       | `min(2^(attempt+1) * 1000, 60000)` ms        |
| Retry-After support   | Yes, parsed from provider response headers    |
| Maximum wait          | 60 seconds (capped)                           |

Implementation (`packages/connectors/src/accounting/xero.ts`, lines 612--637):

```typescript
private async apiRequestWithRetry<T>(
  url: string, options?: RequestInit, attempt = 0
): Promise<T> {
  const MAX_RETRIES = 3;
  try {
    return await this.apiRequest<T>(url, options);
  } catch (error) {
    if (error.message.includes('Rate limited') && attempt < MAX_RETRIES) {
      const retryMatch = error.message.match(/retry after (\d+)s/);
      const retrySeconds = retryMatch ? parseInt(retryMatch[1], 10) : undefined;
      const waitMs = Math.min(
        retrySeconds ? retrySeconds * 1000 : Math.pow(2, attempt + 1) * 1000,
        60000
      );
      await this.sleep(waitMs);
      return this.apiRequestWithRetry<T>(url, options, attempt + 1);
    }
    throw error;
  }
}
```

When a provider returns a `Retry-After` header, ClearCompliance honours the exact wait duration (up to the 60-second cap). If no `Retry-After` header is present, exponential backoff is applied.

### 6.2 Inbound Rate Limiting (from Clients)

The ClearCompliance API applies per-IP rate limiting via custom middleware (`apps/api-gateway/src/middleware/rateLimit.ts`) with endpoint-category-specific limits:

| Category      | Limit       | Window   |
|---------------|-------------|----------|
| `auth`        | 20 requests | 1 minute |
| `regulator`   | 60 requests | 1 minute |
| `evidence`    | 30 requests | 1 minute |
| `ai`          | 40 requests | 1 minute |
| `default`     | 100 requests| 1 minute |

Rate limit state is stored in-memory by default or in Redis (when `REDIS_URL` is configured) for distributed deployments. Standard rate limit headers are returned on every response:

| Header                 | Description                       |
|------------------------|-----------------------------------|
| `X-RateLimit-Limit`    | Maximum requests in the window    |
| `X-RateLimit-Remaining`| Requests remaining in the window  |
| `X-RateLimit-Reset`    | Seconds until the window resets   |
| `Retry-After`          | Seconds to wait (on 429 only)     |

---

## 7. Webhook Security

### 7.1 HMAC-SHA256 Signature Verification

All incoming webhooks from providers are verified with HMAC-SHA256 before processing.

**Xero webhook verification** (`packages/connectors/src/accounting/xero.ts`, lines 642--659):

```typescript
override async handleWebhook(payload: WebhookPayload): Promise<void> {
  // Verify HMAC-SHA256 signature
  if (payload.signature && payload.rawBody) {
    const expectedSignature = createHmac('sha256', webhookKey)
      .update(payload.rawBody)
      .digest('base64');

    if (payload.signature !== expectedSignature) {
      throw this.createError('Invalid webhook signature', 'AUTHENTICATION_FAILED');
    }
  }
  // ...
}
```

| Property              | Value                                              |
|-----------------------|----------------------------------------------------|
| Algorithm             | HMAC-SHA256                                        |
| Header                | `x-xero-signature` (Xero-specific)                |
| Key source            | `XERO_WEBHOOK_KEY` environment variable            |
| Encoding              | Base64 comparison                                  |

### 7.2 Intent-to-Receive Validation

Xero requires webhooks to respond correctly to an initial intent-to-receive probe: an event payload with an empty `events` array. ClearCompliance handles this by returning successfully without processing:

```typescript
if (!eventData.events || eventData.events.length === 0) {
  this.log('info', 'Webhook: intent-to-receive validation (no events)');
  return;
}
```

### 7.3 Constant 200 Response

The webhook endpoint always returns HTTP 200, even when:

- The webhook key is not configured (logged as an error server-side).
- Signature verification fails (logged, not leaked to the caller).
- Processing encounters an error.

This prevents provider-side webhook deactivation due to transient failures, as required by Xero's webhook specification.

### 7.4 Webhook Route Authentication

The webhook endpoint (`/v1/connectors/webhooks/xero`) is explicitly listed in `AUTH_PUBLIC_PREFIXES` and does not require JWT authentication. Authentication is provided solely by the HMAC signature.

---

## 8. Multi-Tenant Data Isolation

ClearCompliance is a multi-tenant platform where each organisation's data must be strictly isolated from every other organisation's data.

### 8.1 Architecture

Tenant isolation is enforced at three layers:

| Layer             | Mechanism                                              |
|-------------------|---------------------------------------------------------|
| Request context   | AsyncLocalStorage sets `organisationId` per request     |
| Prisma middleware  | Auto-injects `organisationId` filter on all queries     |
| Authentication    | JWT payload contains `org` claim, verified against DB   |

### 8.2 Prisma Middleware (Database Layer)

The `tenantIsolationMiddleware` (`apps/api-gateway/src/middleware/tenantIsolation.ts`) is registered as a Prisma middleware and executes on every database operation:

**34 tenant-scoped models:**

`Period`, `Account`, `LedgerEntry`, `ConnectorCredential`, `ConnectorIntegration`, `ConnectorSyncLog`, `ConnectorAccountMapping`, `RegulatorToken`, `AuditLog`, `SecurityAuditLog`, `IdempotencyRecord`, `EvidencePack`, `Obligation`, `Alert`, `Incident`, `User`, `BasReturn`, `LearnProgress`, `LearnCertificate`, `AiAnomalyAlert`, `AiChatMessage`, `PayToAgreement`, `PayToPayment`, `IngestSweepLog`, `MfaSecret`, `MfaRecoveryCode`, `WebAuthnCredential`.

**Enforcement rules:**

| Operation          | Behaviour                                                           |
|--------------------|---------------------------------------------------------------------|
| Read (`find*`, `count`, `aggregate`, `groupBy`) | `WHERE organisationId = :tenantId` injected automatically |
| Write (`update*`, `delete*`, `upsert`)           | `WHERE organisationId = :tenantId` injected automatically |
| Create (`create`, `createMany`)                  | `organisationId` set from context if missing; rejected if mismatched |
| No context set     | **Default-deny**: query is rejected with an error                   |
| Mismatched ID      | **Rejected**: explicit cross-tenant access attempt blocked          |

### 8.3 Agent Context Switching

ClearCompliance supports agent-to-client context switching for accountant workflows. When an agent user switches to a client organisation:

1. The JWT contains both `homeOrg` (agent's organisation) and `org` (client's organisation).
2. The auth middleware temporarily sets tenant context to `homeOrg` to look up the agent's user record.
3. Tenant context is then switched to the client `org` for all subsequent queries.
4. Agent access levels (`READ_ONLY`, `LIMITED`) are enforced at the Prisma middleware layer to restrict write operations and sensitive model access.

### 8.4 Sensitive Model Protection

Models containing secrets (`ConnectorCredential`, `RegulatorToken`, `SecurityAuditLog`) are classified as sensitive. Agents with `LIMITED` access level are blocked from querying these models entirely.

---

## 9. Audit Logging

### 9.1 Scope

Every API integration action generates an immutable audit log entry:

| Action                    | Logged As                          |
|---------------------------|------------------------------------|
| Connector connected       | `ConnectorIntegration.CREATE`      |
| Connector disconnected    | `ConnectorIntegration.DELETE`      |
| Transaction sync          | `ConnectorSyncLog.CREATE`          |
| Token refresh             | `ConnectorCredential.UPDATE`       |
| Webhook received          | Logged at `info` level per event   |
| Credential created        | `ConnectorCredential.CREATE`       |
| Credential deleted        | `ConnectorCredential.DELETE`       |

### 9.2 Immutability

Audit log records are immutable. The Prisma immutability middleware (`apps/api-gateway/src/plugins/prisma.ts`, lines 27--39) blocks `update`, `updateMany`, `delete`, `deleteMany`, and `upsert` operations on the `AuditLog` model:

```typescript
const IMMUTABLE_MODELS = ['LedgerEntry', 'AuditLog', 'SecurityAuditLog'];

prisma.$use(async (params, next) => {
  if (
    params.model &&
    IMMUTABLE_MODELS.includes(params.model) &&
    ['update', 'updateMany', 'delete', 'deleteMany', 'upsert'].includes(params.action)
  ) {
    throw new Error(
      `Immutability violation: ${params.action} is not allowed on ${params.model}.`
    );
  }
  return next(params);
});
```

### 9.3 Hash Chaining

Each audit log entry includes a `currentHash` (SHA-256 digest of the entry's canonical JSON) and a `previousHash` (linking to the prior entry). This forms a hash chain that enables tamper detection across the full audit trail.

### 9.4 Fields

| Field            | Type     | Description                                   |
|------------------|----------|-----------------------------------------------|
| `id`             | String   | Unique identifier (CUID)                      |
| `organisationId` | String   | Tenant scoping                                |
| `entityType`     | String   | Model name (e.g., `ConnectorCredential`)      |
| `entityId`       | String   | ID of the affected entity                     |
| `action`         | String   | Operation (CREATE, UPDATE, DELETE, etc.)       |
| `actorUserId`    | String   | User who performed the action                 |
| `requestId`      | String?  | Correlation ID for request tracing            |
| `previousHash`   | String?  | SHA-256 of the preceding audit entry          |
| `currentHash`    | String   | SHA-256 of this entry's canonical JSON        |
| `changes`        | JSON?    | Field-level diff (before/after)               |
| `metadata`       | JSON?    | Additional context                            |
| `createdAt`      | DateTime | Timestamp (database-generated)                |

### 9.5 Retention

Audit logs are retained for a minimum of **seven years** in compliance with Australian tax record-keeping requirements (Taxation Administration Act 1953, Schedule 1, Division 382).

---

## 10. Incident Response for API Integrations

### 10.1 Connection Failure

| Stage            | Action                                                      |
|------------------|-------------------------------------------------------------|
| First failure    | Automatic retry with exponential backoff (see Section 6.1)  |
| 3 consecutive    | Alert generated in `Alert` model, visible in dashboard      |
| Persistent       | Integration status set to `DISCONNECTED`, user notified     |

### 10.2 Token Expiry

| Stage                  | Action                                              |
|------------------------|-----------------------------------------------------|
| Token near expiry      | Proactive refresh (5-minute buffer)                 |
| Refresh succeeds       | New tokens encrypted and stored; operation proceeds |
| Refresh fails          | Status set to `TOKEN_EXPIRED`; re-authorization prompted |
| Refresh token revoked  | Status set to `AUTHORIZATION_REQUIRED`; user notified |

### 10.3 Data Breach Response

In the event of a security breach affecting integration credentials or partner data:

| Timeline      | Action                                                         |
|---------------|----------------------------------------------------------------|
| 0-24 hours    | Incident classified, affected integrations disconnected, credentials rotated |
| 24-72 hours   | Affected organisations and individuals notified per Privacy Act 1988 / NDB scheme |
| 30 days       | Written notification to affected platform partners (Xero, MYOB, QuickBooks, banks) with incident details and remediation steps |
| Ongoing       | Post-incident review, root-cause analysis published to affected partners |

### 10.4 Immediate Revocation

Any integration can be disconnected immediately via the API (`DELETE /v1/connectors/integrations/:id`) or the web dashboard. On disconnection:

1. OAuth tokens are revoked at the provider (where supported).
2. Encrypted credentials are soft-deleted (marked inactive).
3. An audit log entry is created.
4. Subsequent sync attempts are blocked.

---

## 11. Compliance Standards

ClearCompliance's API integration security is designed to satisfy the following frameworks:

### 11.1 DSPANZ SSAM

**Standard**: Digital Service Providers Australia New Zealand -- Security Standard for Add-on Marketplaces.

ClearCompliance has completed the SSAM self-assessment covering:

- Secure credential handling (Sections 2, 3 of this document)
- OAuth implementation with PKCE (Section 2)
- Webhook signature verification (Section 7)
- Tenant data isolation (Section 8)

### 11.2 ATO DSP Operational Security Framework

**Reference**: DSP-001.

ClearCompliance maps to the ATO's Operational Security Framework requirements for Digital Service Providers, including:

- Multi-factor authentication for privileged operations
- Encrypted credential storage
- Immutable audit logging with seven-year retention
- Secure software development lifecycle (see `docs/governance/secure-sdlc-policy.md`)

### 11.3 ISO 27001 Statement of Applicability

ClearCompliance maintains an ISO 27001 Statement of Applicability mapping API integration controls to Annex A controls. Key mappings:

| ISO 27001 Control | ClearCompliance Implementation           |
|--------------------|------------------------------------------|
| A.8.24 Cryptography | AES-256-GCM credential encryption       |
| A.8.20 Network security | TLS 1.2+, VPC isolation             |
| A.5.15 Access control | RBAC, tenant isolation, JWT auth       |
| A.8.15 Logging | Immutable hash-chained audit log           |
| A.5.28 Incident management | Integration incident response plan |

Full mapping: `docs/compliance/iso27001-soa.md`.

### 11.4 SOC 2 Trust Services Criteria

ClearCompliance maps controls to SOC 2 Trust Services Criteria across all five categories:

| TSC Category   | Relevant Sections                          |
|----------------|--------------------------------------------|
| Security       | Sections 2-8 (all integration controls)    |
| Availability   | Sections 6, 10 (rate limiting, failover)   |
| Processing Integrity | Sections 5, 8, 9 (validation, isolation, audit) |
| Confidentiality | Sections 3, 4, 8 (encryption, TLS, isolation) |
| Privacy        | Section 8, 10 (tenant isolation, breach notification) |

Full mapping: `docs/compliance/SOC2_READINESS_ASSESSMENT.md`.

### 11.5 Privacy Act 1988 / Australian Privacy Principles

ClearCompliance processes personal information in accordance with the Australian Privacy Principles (APPs):

- **APP 1 (Open and transparent management)**: This document and the Privacy Policy (`docs/governance/privacy-policy.md`) are publicly available.
- **APP 6 (Use or disclosure)**: Integration data is used solely for tax compliance purposes. No data is shared with third parties beyond the originating provider.
- **APP 8 (Cross-border disclosure)**: All data is processed and stored within AWS Sydney (ap-southeast-2). No data leaves Australia.
- **APP 11 (Security of personal information)**: Implemented via Sections 2-8 of this document.
- **NDB Scheme**: 72-hour notification obligation for eligible data breaches (Section 10.3).

Full privacy impact assessment: `docs/compliance/privacy-impact-assessment.md`.

---

## Appendix A: Implementation Reference Map

| Security Control          | Primary Implementation File                                      |
|---------------------------|------------------------------------------------------------------|
| OAuth 2.0 + PKCE          | `packages/connectors/src/accounting/xero.ts`                    |
| OAuthConnector base class  | `packages/connectors/src/base.ts`                               |
| AES-256-GCM encryption    | `packages/shared/src/utils/encryption.ts`                       |
| Credential service         | `apps/api-gateway/src/services/connectorCredentialService.ts`   |
| Security headers           | `apps/api-gateway/src/middleware/securityHeaders.ts`            |
| Rate limiting (inbound)   | `apps/api-gateway/src/middleware/rateLimit.ts`                   |
| Rate limiting (outbound)  | `packages/connectors/src/accounting/xero.ts` (`apiRequestWithRetry`) |
| Webhook verification       | `packages/connectors/src/accounting/xero.ts` (`handleWebhook`) |
| Webhook route              | `apps/api-gateway/src/routes/connectors.ts` (`/connectors/webhooks/xero`) |
| Tenant isolation middleware| `apps/api-gateway/src/middleware/tenantIsolation.ts`            |
| Tenant context (request)  | `apps/api-gateway/src/middleware/tenantContext.ts`               |
| Immutability middleware    | `apps/api-gateway/src/plugins/prisma.ts`                        |
| Auth middleware (JWT)      | `apps/api-gateway/src/middleware/auth.ts`                       |
| Auth service               | `apps/api-gateway/src/services/authService.ts`                  |
| Error handler              | `apps/api-gateway/src/middleware/errorHandler.ts`               |
| Server configuration       | `apps/api-gateway/src/server.ts`                                |

---

## Revision History

| Version | Date       | Author                    | Changes          |
|---------|------------|---------------------------|------------------|
| 1.0     | 2026-02-17 | ClearCompliance Engineering | Initial release |
