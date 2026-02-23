# Tax File Number (TFN) Handling Policy

**Document ID:** TFN-001
**Version:** 1.0
**Date:** 24 February 2026
**Classification:** Internal — Compliance Policy
**Legal Basis:** Privacy (Tax File Number) Rule 2015; Privacy Act 1988 APP 9

---

## 1. Purpose

This document defines the handling requirements for Tax File Numbers (TFNs) within the ClearCompliance APGMS platform, in accordance with the Privacy (Tax File Number) Rule 2015 and Australian Privacy Principle 9 (Government Identifiers).

## 2. TFN Handling Principles

### 2.1 No Storage

ClearCompliance **does not store TFNs** in any database table, file, cache, or persistent storage mechanism. TFNs are:

- Accepted as transient input parameters in API requests (PAYGW coefficient lookup)
- Processed in-memory only for the duration of the tax calculation
- Discarded immediately after the calculation response is returned
- Never written to disk, database, or any persistent store

### 2.2 No Logging

TFNs **must not appear** in:

- Application log files (stdout, stderr, structured logs)
- Audit log entries (`AuditLog` or `SecurityAuditLog` models)
- Error messages returned to clients
- Evidence packs or period snapshots
- Database query logs or slow query logs
- APM traces, spans, or distributed tracing payloads
- Health check or metrics endpoints

### 2.3 Transmission Security

TFNs **must only be transmitted** over:

- HTTPS (TLS 1.2 or higher) connections
- Never via HTTP, email, SMS, or any unencrypted channel
- Never included in URL query parameters (only in POST request bodies)

### 2.4 Access Restriction

TFN-related API endpoints are restricted to:

- Authenticated users with valid JWT tokens
- Users with `TAX_READ` or `TAX_MANAGE` capability
- Requests within the user's tenant context (organisationId)

### 2.5 No Disclosure

TFNs are **never disclosed** to:

- Third-party services (including Anthropic/Claude API, connectors, payment gateways)
- Other tenants or organisations
- Regulator portal or read-only access tokens
- Evidence packs or exported data

## 3. Technical Controls

### 3.1 Request Body Sanitisation

The API gateway sanitises request bodies before logging by stripping any field named `tfn`, `taxFileNumber`, `tax_file_number`, or similar variants. This is enforced in the request logging middleware.

### 3.2 Response Exclusion

API responses from tax calculation endpoints return only the calculated result (withholding amount, tax payable) and never echo back the TFN input.

### 3.3 Memory Management

TFN values are processed within the scope of a single request handler function. The Node.js garbage collector reclaims the memory after the request completes. No global state, cache, or singleton retains TFN data.

## 4. Verification

### 4.1 Automated Tests

The test suite includes assertions that:

- TFN values do not appear in any `AuditLog` record after a tax calculation
- TFN values do not appear in any `SecurityAuditLog` record
- TFN values are not included in evidence pack manifests
- API responses do not echo TFN input values

### 4.2 Code Review

All changes to tax calculation endpoints must be reviewed to confirm TFN handling compliance. The `packages/shared/src/tax/paygwCalculator.ts` file is the primary TFN-consuming code path.

## 5. Breach Notification

If a TFN is inadvertently stored, logged, or disclosed:

1. The incident must be classified as a **Priority 1 security incident**
2. The data must be purged immediately (cryptographic erasure if encrypted)
3. OAIC notification must be assessed under the Notifiable Data Breaches scheme (Part IIIC Privacy Act)
4. Affected individuals must be notified if the breach is assessed as eligible

## 6. Retention

TFNs have a retention period of **zero** — they are not retained in any form. This exceeds the minimum requirements of the Privacy (TFN) Rule 2015.

## 7. Review

This policy is reviewed annually, or immediately upon:

- Changes to the Privacy (Tax File Number) Rule 2015
- Changes to the PAYGW calculation input requirements
- Any incident involving TFN data

---

**Approved by:** [Pending — requires Privacy Officer and CTO signature]
**Next Review:** February 2027
