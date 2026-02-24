# Access Policy

## ClearCompliance Role-Based Access Control Policy

**Document ID:** GOV-AP-001
**Version:** 1.37.0
**Effective Date:** 2026-02-13
**Review Cycle:** Quarterly

---

## 1. Purpose

This document defines the access control policy for the ClearCompliance platform. It specifies the roles, capabilities, and enforcement mechanisms that govern who may access what data and perform which operations.

## 2. Access Control Model

ClearCompliance implements Role-Based Access Control (RBAC) with a static capability matrix. Each user is assigned exactly one role within their organisation. The capability matrix maps each role to a set of permitted actions. All access decisions are evaluated centrally through the `authorizeOrThrow()` function.

## 3. Role Definitions

### 3.1 OWNER

The organisation owner. Has full access to all platform capabilities including destructive operations (period deletion, archival), user management, organisation settings, and regulator token issuance. The OWNER role is **locked** — it is assigned only at account signup and cannot be invited, assigned, or transferred through the platform. This ensures the original account holder always retains exclusive control.

**Intended for:** Business owners, sole practitioners, primary account holders.

### 3.2 ADMIN

Administrative role with broad operational access. Can create periods, lock periods, manage connectors, execute allocations, perform tax calculations, and manage team members (hierarchy-restricted: can invite ADMIN/MEMBER/AGENT/REGULATOR, can change/remove MEMBER/AGENT/REGULATOR only). Cannot reopen periods, delete periods, manage organisation settings, or issue regulator tokens. Cannot invite or modify OWNER accounts.

**Intended for:** Senior bookkeepers, office managers, compliance officers.

### 3.3 MEMBER

Standard operational role with read access to all data types and write access to ledger entries, accounts, allocations, reconciliation, and tax calculations. Cannot create or manage periods, connectors, or organisation settings.

**Intended for:** Bookkeepers, data entry staff, junior accountants.

### 3.4 REGULATOR_READONLY

Read-only role restricted to evidence, audit log, and period data. Cannot create, modify, or delete any records. Designed for ATO or regulatory inspector access through time-limited regulator tokens.

**Intended for:** ATO auditors, regulatory inspectors, external compliance reviewers.

### 3.5 AGENT

Multi-organisation agent role for accounting firms managing client organisations. Has scoped capabilities including: client management (grant, revoke, update, read), read access to all client data types, BAS preparation and lodgment, tax calculations, and allocation execution. Explicitly excluded from: period lifecycle management (create, lock, reopen, delete, archive), organisation administration, connector management, regulator token operations, PayTo management, and incident resolution.

**Intended for:** External accounting firms, BAS agents, tax agent practices.

### 3.6 SYSTEM

Internal system role with full access to all capabilities. Used exclusively for automated processes, background jobs, and system-initiated operations. Never assigned to human users.

**Intended for:** Background job processors, migration scripts, system integrations.

## 4. Capability Matrix

### 4.1 Period Operations

#### Internal Roles

| Action | OWNER | ADMIN | MEMBER |
|--------|-------|-------|--------|
| period:create | Yes | Yes | No |
| period:read | Yes | Yes | Yes |
| period:lock | Yes | Yes | No |
| period:reopen | Yes | No | No |
| period:delete | Yes | No | No |
| period:archive | Yes | Yes | No |

#### External Roles

| Action | REGULATOR | AGENT | SYSTEM |
|--------|-----------|-------|--------|
| period:create | No | No | Yes |
| period:read | Yes | Yes | Yes |
| period:lock | No | No | Yes |
| period:reopen | No | No | Yes |
| period:delete | No | No | Yes |
| period:archive | No | No | Yes |

### 4.2 Account and Ledger Operations

#### Internal Roles

| Action | OWNER | ADMIN | MEMBER |
|--------|-------|-------|--------|
| account:create | Yes | Yes | Yes |
| account:read | Yes | Yes | Yes |
| account:update | Yes | Yes | No |
| account:delete | Yes | Yes | No |
| ledger:create | Yes | Yes | Yes |
| ledger:read | Yes | Yes | Yes |
| ledger:recompute | Yes | Yes | No |

#### External Roles

| Action | REGULATOR | AGENT | SYSTEM |
|--------|-----------|-------|--------|
| account:create | No | Yes | Yes |
| account:read | No | Yes | Yes |
| account:update | No | Yes | Yes |
| account:delete | No | No | Yes |
| ledger:create | No | Yes | Yes |
| ledger:read | No | Yes | Yes |
| ledger:recompute | No | No | Yes |

### 4.3 BAS Operations

#### Internal Roles

| Action | OWNER | ADMIN | MEMBER |
|--------|-------|-------|--------|
| bas:prepare | Yes | Yes | No |
| bas:lodge | Yes | Yes | No |
| bas:read | Yes | Yes | Yes |

#### External Roles

| Action | REGULATOR | AGENT | SYSTEM |
|--------|-----------|-------|--------|
| bas:prepare | No | Yes | Yes |
| bas:lodge | No | Yes | Yes |
| bas:read | Yes | Yes | Yes |

### 4.4 Organisation Administration

#### Internal Roles

| Action | OWNER | ADMIN | MEMBER |
|--------|-------|-------|--------|
| org:users:manage | Yes | Yes (hierarchy-restricted) | No |
| org:settings:manage | Yes | No | No |

#### External Roles

| Action | REGULATOR | AGENT | SYSTEM |
|--------|-----------|-------|--------|
| org:users:manage | No | No | Yes |
| org:settings:manage | No | No | Yes |

### 4.5 Agent Client Management

#### Internal Roles

| Action | OWNER | ADMIN | MEMBER |
|--------|-------|-------|--------|
| agent:client:grant | No | No | No |
| agent:client:revoke | No | No | No |
| agent:client:update | No | No | No |
| agent:client:read | No | No | No |

#### External Roles

| Action | REGULATOR | AGENT | SYSTEM |
|--------|-----------|-------|--------|
| agent:client:grant | No | Yes | Yes |
| agent:client:revoke | No | Yes | Yes |
| agent:client:update | No | Yes | Yes |
| agent:client:read | No | Yes | Yes |

## 5. Agent Access Levels

When an agent organisation is granted access to a client organisation, the access is scoped to one of three levels:

| Level | Read | Write | Sensitive Data |
|-------|------|-------|----------------|
| FULL | All models | All permitted models | Allowed |
| READ_ONLY | All models | Blocked | Allowed |
| LIMITED | Non-sensitive models | Blocked | Blocked (ConnectorCredential, RegulatorToken, SecurityAuditLog) |

Access level enforcement occurs at the Prisma middleware layer. Write operations (create, update, delete, upsert) on tenant-scoped models are rejected for READ_ONLY and LIMITED access. Reads on sensitive models are additionally rejected for LIMITED access.

## 6. Privilege-Sensitive Operations

The following operations are classified as privilege-sensitive and generate structured audit log entries when executed:

- `period:lock`, `period:reopen`, `period:delete`, `period:archive`
- `account:delete`
- `ledger:create`, `ledger:recompute`
- `evidence:generate`
- `allocation:execute`
- `reconciliation:reconcile`
- `bas:prepare`, `bas:lodge`
- `regulator-token:issue`, `regulator-token:revoke`
- `org:users:manage`, `org:settings:manage`
- `payto:manage`
- `agent:client:grant`, `agent:client:revoke`

Each privilege-sensitive operation emits a structured log event containing: action, userId, organisationId, role, homeOrgId (if agent), and requestId.

## 7. Authentication Requirements

### 7.1 Production Environment

- JWT Bearer token authentication is mandatory
- Header-based authentication is programmatically disabled
- JWT access tokens expire after 15 minutes
- Refresh tokens expire after 7 days and are stored as SHA-256 hashes
- The server will not start without a configured JWT_SECRET

### 7.2 Development/Test Environment

- JWT Bearer token authentication is preferred
- Header-based authentication (X-Organisation-Id, X-User-Id) is permitted as fallback
- A warning is logged at startup when JWT_SECRET is not configured

## 8. Public Endpoints

The following endpoints do not require authentication:

| Path | Method | Purpose |
|------|--------|---------|
| /health | GET | Liveness probe |
| /health/ready | GET | Readiness probe |
| /v1/auth/signup | POST | User registration |
| /v1/auth/login | POST | User login |
| /v1/auth/refresh | POST | Token refresh |
| /v1/auth/logout | POST | Token revocation |
| * | OPTIONS | CORS preflight |

## 9. Enforcement Points

| Layer | Mechanism | Scope |
|-------|-----------|-------|
| HTTP | Auth middleware (`authMiddleware`) | All non-public endpoints |
| Application | `requireRole(request, action)` | Per-route capability check |
| Database | Prisma tenant isolation middleware | All tenant-scoped models (32) |
| Database | Prisma immutability middleware | LedgerEntry, AuditLog |
| Database | Prisma access level middleware | Agent READ_ONLY/LIMITED enforcement |

## 10. Policy Violations

Access policy violations result in:

| Violation | HTTP Status | Error Code |
|-----------|-------------|------------|
| Missing authentication | 401 | AUTHENTICATION_ERROR |
| Invalid role | 403 | AUTHORIZATION_ERROR |
| Insufficient capability | 403 | AUTHORIZATION_ERROR |
| Cross-tenant access attempt | 403 | AUTHORIZATION_ERROR |
| Access level violation | 403 | AUTHORIZATION_ERROR |
| Immutability violation | 403 | IMMUTABILITY_VIOLATION |
