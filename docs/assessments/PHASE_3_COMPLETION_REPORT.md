# Phase 3 Completion Report — Security, Schema & Onboarding

**Date:** 2026-02-24
**Phase:** 3 of 7 (UGRP-001)
**Status:** COMPLETE

---

## Summary

Phase 3 addressed 28 items across security engineering, database schema hardening, and onboarding. After thorough codebase triage, **17 of 28 items were already correctly implemented**. The remaining **11 items** were fixed: 3 security enhancements and 8 schema migrations (in a single batch migration).

---

## Triage Results

| Group | Total | Already Done | Fixed |
|-------|-------|-------------|-------|
| 3.1 Security Engineering | 7 | 4 | 3 |
| 3.2 Schema Migrations | 8 | 0 | 8 |
| 3.3 Wizard & Onboarding | 13 | 13 | 0 |
| **Total** | **28** | **17** | **11** |

---

## Security Fixes (3.1c, 3.1e, 3.1f)

### 3.1c — Xero ID Token Signature Verification
- **File:** `packages/connectors/src/accounting/xero.ts`
- **Change:** Added `verifyIdToken()` method to XeroConnector
- **What it does:** On OAuth callback, fetches Xero JWKS, validates RS256 signature, checks issuer (`https://identity.xero.com`), audience (client_id), and expiry
- **Security impact:** Prevents ID token forgery/tampering in OAuth flow

### 3.1e — Session Inactivity Timeout
- **Files:** `infra/prisma/schema.prisma` (User.lastActivityAt), `apps/api-gateway/src/middleware/auth.ts`
- **Change:** Added `lastActivityAt` timestamp to User model, inactivity check in JWT auth path (30-minute timeout), activity tracking via `onResponse` hook
- **Security impact:** Forces re-authentication after 30 minutes of inactivity (production only)

### 3.1f — Refresh Token Rotation
- **File:** `apps/api-gateway/src/services/authService.ts`
- **Change:** `refreshAccessToken()` now atomically revokes old refresh token and issues new one via `$transaction`
- **Security impact:** Compromised refresh tokens become single-use; reuse attempt fails immediately

---

## Schema Migration (3.2a-h)

Single migration: `20260227000000_phase3_schema_hardening`

| Item | Change | Impact |
|------|--------|--------|
| 3.2a | `BasReturn.status` String → `BasReturnStatus` enum | Type-safe status transitions at DB level |
| 3.2b | `PayToAgreement.status` String → `PayToAgreementStatus` enum | Type-safe PayTo agreement lifecycle |
| 3.2c | `PayToPayment.status` String → `PayToPaymentStatus` enum | Type-safe payment status tracking |
| 3.2d | `BasReturn.payToPaymentId` → FK relation | Referential integrity between BAS and PayTo payments |
| 3.2e | `LedgerEntry.reversedEntryId` self-referencing FK | Audit trail for entry reversals/corrections |
| 3.2f | ABN (11-digit) + ACN (9-digit) CHECK constraints | DB-level format enforcement (application validators already existed) |
| 3.2g | `AuditLog.metadata` Text → JSONB | Structured queries, better indexing, no double-encoding |
| 3.2h | Period overlap exclusion constraint (GiST) | Prevents overlapping periods at DB level using `tstzrange` |

---

## Files Changed (12)

| File | Changes |
|------|---------|
| `infra/prisma/schema.prisma` | 3 new enums, 4 model changes (User, LedgerEntry, BasReturn, AuditLog, PayToAgreement, PayToPayment) |
| `infra/prisma/migrations/20260227000000_*/migration.sql` | All 8 schema changes + lastActivityAt |
| `apps/api-gateway/src/middleware/auth.ts` | Session inactivity check + activity tracking hook |
| `apps/api-gateway/src/server.ts` | Register trackActivity onResponse hook |
| `apps/api-gateway/src/services/authService.ts` | Refresh token rotation |
| `apps/api-gateway/src/services/auditLogService.ts` | JSONB metadata handling |
| `apps/api-gateway/src/services/allocationService.ts` | JSONB path filter for audit queries |
| `apps/api-gateway/src/services/paytoService.ts` | Typed enum status transitions |
| `packages/connectors/src/accounting/xero.ts` | ID token verification |
| `packages/shared/src/contracts/responses/audit.ts` | JSONB-compatible metadata schema |
| + 3 test files | Updated mocks and assertions |

---

## Verification

- **TypeScript:** All packages compile cleanly (shared, connectors, plugins, api-gateway)
- **Tests:** 2,215 pass, 0 failures, 0 regressions
- **Migration:** Tested: enum creation, column type conversion, FK relations, check constraints, exclusion constraint

---

## Items Requiring External Input

| Item | What's Needed | Who |
|------|--------------|-----|
| Xero OAuth testing | Test ID token verification against real Xero sandbox | Engineering (needs Xero developer account) |
| Session timeout tuning | Confirm 30-minute inactivity timeout is appropriate for production | Product owner |
| Migration execution | Run migration against staging/production database | DevOps / Engineering |

---

*Phase 3 Completion Report — ClearCompliance UGRP-001*
