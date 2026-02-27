# Permissions Reference

| Field             | Value                                      |
|-------------------|--------------------------------------------|
| **Document ID**   | SEC-PM-001                                 |
| **Version**       | 1.33.0                                     |
| **Date**          | 2026-02-13                                 |
| **Classification**| CONFIDENTIAL                               |
| **Scope**         | ClearCompliance Platform RBAC              |
| **Source of Truth**| `packages/shared/src/rbac/capabilities.ts` |
| **Status**        | Active                                     |

---

## Table of Contents

1. [Role Definitions](#1-role-definitions)
2. [Action Catalogue](#2-action-catalogue)
3. [Full Capability Matrix](#3-full-capability-matrix)
4. [Privilege-Sensitive Operations](#4-privilege-sensitive-operations)
5. [Enforcement Points](#5-enforcement-points)
6. [Agent Access Levels](#6-agent-access-levels)
7. [Role Assignment Rules](#7-role-assignment-rules)

---

## 1. Role Definitions

The system defines six roles. Roles are static and assigned at the user level. There are no dynamic permission grants, custom roles, or runtime capability modifications.

| Role | Code | Description | Assignable by |
|------|------|-------------|---------------|
| **OWNER** | `OWNER` | Full access incl. destructive/admin. One per org. Locked — set at signup only, cannot be invited or assigned. | System (signup) |
| **ADMIN** | `ADMIN` | Near-full; excl. reopen/delete, tokens, settings. Can manage team (hierarchy-restricted). | OWNER |
| **MEMBER** | `MEMBER` | Read most, create ledger/accounts, calc. No admin. | OWNER, ADMIN |
| **REGULATOR_READONLY** | `REGULATOR_READONLY` | Read-only: evidence, audit, compliance. No writes. | OWNER, ADMIN |
| **AGENT** | `AGENT` | Multi-org client mgmt with scoped access levels. | OWNER, ADMIN |
| **SYSTEM** | `SYSTEM` | All capabilities. Never human-assigned. Auto only. | Never (code only) |

---

## 2. Action Catalogue

48 actions organised into 17 categories.

### 2.1 Period Actions (6)

| Action             | Code              | Description                              |
|--------------------|-------------------|------------------------------------------|
| Create Period      | `period:create`   | Create a new compliance period            |
| Read Period        | `period:read`     | View period details and listings          |
| Lock Period        | `period:lock`     | Lock a period (prevents further entries)  |
| Reopen Period      | `period:reopen`   | Reopen a locked period                    |
| Delete Period      | `period:delete`   | Permanently delete a period               |
| Archive Period     | `period:archive`  | Archive a closed period                   |

### 2.2 Account Actions (4)

| Action             | Code              | Description                              |
|--------------------|-------------------|------------------------------------------|
| Create Account     | `account:create`  | Create a new chart of accounts entry      |
| Read Account       | `account:read`    | View account details and listings         |
| Update Account     | `account:update`  | Modify account metadata                   |
| Delete Account     | `account:delete`  | Soft-delete an account                    |

### 2.3 Ledger Actions (3)

| Action             | Code              | Description                              |
|--------------------|-------------------|------------------------------------------|
| Create Entry       | `ledger:create`   | Create a new immutable ledger entry       |
| Read Entry         | `ledger:read`     | View ledger entries and balances          |
| Recompute Balances | `ledger:recompute`| Recompute running balances from entries   |

### 2.4 Connector Actions (3)

| Action             | Code              | Description                              |
|--------------------|-------------------|------------------------------------------|
| Create Connector   | `connector:create`| Register a new external system connector  |
| Read Connector     | `connector:read`  | View connector configuration and status   |
| Delete Connector   | `connector:delete`| Remove a connector integration            |

### 2.5 Audit Actions (2)

| Action             | Code              | Description                              |
|--------------------|-------------------|------------------------------------------|
| Read Audit Log     | `audit:read`      | View audit log entries                    |
| Verify Audit Chain | `audit:verify`    | Execute hash chain verification           |

### 2.6 Evidence Actions (3)

| Action             | Code               | Description                              |
|--------------------|---------------------|------------------------------------------|
| Generate Pack      | `evidence:generate` | Generate a new evidence pack             |
| Read Evidence      | `evidence:read`     | View evidence packs                      |
| Verify Evidence    | `evidence:verify`   | Verify evidence pack signatures          |

### 2.7 Allocation Actions (3)

| Action             | Code                   | Description                              |
|--------------------|------------------------|------------------------------------------|
| Calculate          | `allocation:calculate` | Run allocation calculations              |
| Execute            | `allocation:execute`   | Execute and persist allocation results   |
| Read Allocations   | `allocation:read`      | View allocation results                  |

### 2.8 Reconciliation Actions (2)

| Action             | Code                        | Description                              |
|--------------------|-----------------------------|------------------------------------------|
| Reconcile          | `reconciliation:reconcile`  | Execute reconciliation process           |
| Read Reconciliation| `reconciliation:read`       | View reconciliation results              |

### 2.9 Tax Actions (2)

| Action             | Code              | Description                              |
|--------------------|-------------------|------------------------------------------|
| Calculate Tax      | `tax:calculate`   | Run PAYGW, FBT, or GST calculations     |
| Read Tax           | `tax:read`        | View tax calculation results             |

### 2.10 Regulator Token Actions (3)

| Action             | Code                    | Description                              |
|--------------------|-------------------------|------------------------------------------|
| Issue Token        | `regulator-token:issue` | Issue a regulator access token           |
| List Tokens        | `regulator-token:list`  | View issued regulator tokens             |
| Revoke Token       | `regulator-token:revoke`| Revoke a regulator access token          |

### 2.11 Organisation Actions (2)

| Action             | Code                  | Description                              |
|--------------------|-----------------------|------------------------------------------|
| Manage Users       | `org:users:manage`    | Add, remove, or modify user roles        |
| Manage Settings    | `org:settings:manage` | Modify organisation settings             |

### 2.12 Obligation Actions (2)

| Action             | Code                | Description                              |
|--------------------|---------------------|------------------------------------------|
| Read Obligations   | `obligation:read`   | View compliance obligations              |
| Update Obligation  | `obligation:update` | Update obligation status or metadata     |

### 2.13 Alert Actions (2)

| Action             | Code                  | Description                              |
|--------------------|-----------------------|------------------------------------------|
| Read Alerts        | `alert:read`          | View compliance alerts                   |
| Acknowledge Alert  | `alert:acknowledge`   | Mark an alert as acknowledged            |

### 2.14 Incident Actions (2)

| Action             | Code                | Description                              |
|--------------------|---------------------|------------------------------------------|
| Read Incidents     | `incident:read`     | View compliance incidents                |
| Resolve Incident   | `incident:resolve`  | Mark an incident as resolved             |

### 2.15 BAS Actions (3)

| Action             | Code              | Description                              |
|--------------------|-------------------|------------------------------------------|
| Prepare BAS        | `bas:prepare`     | Prepare a Business Activity Statement    |
| Lodge BAS          | `bas:lodge`       | Lodge a BAS with the ATO                 |
| Read BAS           | `bas:read`        | View BAS returns and history             |

### 2.16 PayTo Actions (2)

| Action             | Code              | Description                              |
|--------------------|-------------------|------------------------------------------|
| Manage PayTo       | `payto:manage`    | Create/modify/cancel PayTo agreements and initiate payments |
| Read PayTo         | `payto:read`      | View PayTo agreements and payment history|

### 2.17 Agent Client Actions (4)

| Action             | Code                  | Description                              |
|--------------------|-----------------------|------------------------------------------|
| Grant Access       | `agent:client:grant`  | Grant agent access to a client organisation |
| Revoke Access      | `agent:client:revoke` | Revoke agent access to a client organisation |
| Update Access      | `agent:client:update` | Modify agent access level or expiry      |
| Read Access        | `agent:client:read`   | View agent-client access records         |

---

## 3. Full Capability Matrix

Legend: Y = Permitted, -- = Denied

#### Internal Roles

| #  | Action                      | OWNER | ADMIN | MEMBER |
|----|-----------------------------|-------|-------|--------|
| 1  | `period:create`             | Y     | Y     | --     |
| 2  | `period:read`               | Y     | Y     | Y      |
| 3  | `period:lock`               | Y     | Y     | --     |
| 4  | `period:reopen`             | Y     | --    | --     |
| 5  | `period:delete`             | Y     | --    | --     |
| 6  | `period:archive`            | Y     | Y     | --     |
| 7  | `account:create`            | Y     | Y     | Y      |
| 8  | `account:read`              | Y     | Y     | Y      |
| 9  | `account:update`            | Y     | Y     | --     |
| 10 | `account:delete`            | Y     | Y     | --     |
| 11 | `ledger:create`             | Y     | Y     | Y      |
| 12 | `ledger:read`               | Y     | Y     | Y      |
| 13 | `ledger:recompute`          | Y     | Y     | --     |
| 14 | `connector:create`          | Y     | Y     | --     |
| 15 | `connector:read`            | Y     | Y     | Y      |
| 16 | `connector:delete`          | Y     | Y     | --     |
| 17 | `audit:read`                | Y     | Y     | Y      |
| 18 | `audit:verify`              | Y     | Y     | --     |
| 19 | `evidence:generate`         | Y     | Y     | --     |
| 20 | `evidence:read`             | Y     | Y     | Y      |
| 21 | `evidence:verify`           | Y     | Y     | Y      |
| 22 | `allocation:calculate`      | Y     | Y     | Y      |
| 23 | `allocation:execute`        | Y     | Y     | Y      |
| 24 | `allocation:read`           | Y     | Y     | Y      |
| 25 | `reconciliation:reconcile`  | Y     | Y     | Y      |
| 26 | `reconciliation:read`       | Y     | Y     | Y      |
| 27 | `tax:calculate`             | Y     | Y     | Y      |
| 28 | `tax:read`                  | Y     | Y     | Y      |
| 29 | `regulator-token:issue`     | Y     | --    | --     |
| 30 | `regulator-token:list`      | Y     | Y     | --     |
| 31 | `regulator-token:revoke`    | Y     | --    | --     |
| 32 | `org:users:manage`          | Y     | Y     | --     |
| 33 | `org:settings:manage`       | Y     | --    | --     |
| 34 | `obligation:read`           | Y     | Y     | Y      |
| 35 | `obligation:update`         | Y     | Y     | --     |
| 36 | `alert:read`                | Y     | Y     | Y      |
| 37 | `alert:acknowledge`         | Y     | Y     | --     |
| 38 | `incident:read`             | Y     | Y     | Y      |
| 39 | `incident:resolve`          | Y     | Y     | --     |
| 40 | `bas:prepare`               | Y     | Y     | --     |
| 41 | `bas:lodge`                 | Y     | Y     | --     |
| 42 | `bas:read`                  | Y     | Y     | Y      |
| 43 | `payto:manage`              | Y     | Y     | --     |
| 44 | `payto:read`                | Y     | Y     | Y      |
| 45 | `agent:client:grant`        | --    | --    | --     |
| 46 | `agent:client:revoke`       | --    | --    | --     |
| 47 | `agent:client:update`       | --    | --    | --     |
| 48 | `agent:client:read`         | --    | --    | --     |

#### External Roles

| #  | Action                      | REGULATOR | AGENT | SYSTEM |
|----|-----------------------------|-----------|-------|--------|
| 1  | `period:create`             | --        | --    | Y      |
| 2  | `period:read`               | Y         | Y     | Y      |
| 3  | `period:lock`               | --        | --    | Y      |
| 4  | `period:reopen`             | --        | --    | Y      |
| 5  | `period:delete`             | --        | --    | Y      |
| 6  | `period:archive`            | --        | --    | Y      |
| 7  | `account:create`            | --        | Y     | Y      |
| 8  | `account:read`              | --        | Y     | Y      |
| 9  | `account:update`            | --        | Y     | Y      |
| 10 | `account:delete`            | --        | --    | Y      |
| 11 | `ledger:create`             | --        | Y     | Y      |
| 12 | `ledger:read`               | --        | Y     | Y      |
| 13 | `ledger:recompute`          | --        | --    | Y      |
| 14 | `connector:create`          | --        | --    | Y      |
| 15 | `connector:read`            | --        | Y     | Y      |
| 16 | `connector:delete`          | --        | --    | Y      |
| 17 | `audit:read`                | Y         | Y     | Y      |
| 18 | `audit:verify`              | Y         | Y     | Y      |
| 19 | `evidence:generate`         | --        | Y     | Y      |
| 20 | `evidence:read`             | Y         | Y     | Y      |
| 21 | `evidence:verify`           | Y         | Y     | Y      |
| 22 | `allocation:calculate`      | --        | Y     | Y      |
| 23 | `allocation:execute`        | --        | Y     | Y      |
| 24 | `allocation:read`           | Y         | Y     | Y      |
| 25 | `reconciliation:reconcile`  | --        | Y     | Y      |
| 26 | `reconciliation:read`       | Y         | Y     | Y      |
| 27 | `tax:calculate`             | --        | Y     | Y      |
| 28 | `tax:read`                  | --        | Y     | Y      |
| 29 | `regulator-token:issue`     | --        | --    | Y      |
| 30 | `regulator-token:list`      | --        | Y     | Y      |
| 31 | `regulator-token:revoke`    | --        | --    | Y      |
| 32 | `org:users:manage`          | --        | --    | Y      |
| 33 | `org:settings:manage`       | --        | --    | Y      |
| 34 | `obligation:read`           | Y         | Y     | Y      |
| 35 | `obligation:update`         | --        | Y     | Y      |
| 36 | `alert:read`                | Y         | Y     | Y      |
| 37 | `alert:acknowledge`         | --        | Y     | Y      |
| 38 | `incident:read`             | Y         | Y     | Y      |
| 39 | `incident:resolve`          | --        | --    | Y      |
| 40 | `bas:prepare`               | --        | Y     | Y      |
| 41 | `bas:lodge`                 | --        | Y     | Y      |
| 42 | `bas:read`                  | Y         | Y     | Y      |
| 43 | `payto:manage`              | --        | --    | Y      |
| 44 | `payto:read`                | Y         | Y     | Y      |
| 45 | `agent:client:grant`        | --        | Y     | Y      |
| 46 | `agent:client:revoke`       | --        | Y     | Y      |
| 47 | `agent:client:update`       | --        | Y     | Y      |
| 48 | `agent:client:read`         | --        | Y     | Y      |

**Total capabilities per role:**

| Role               | Permitted Actions | Denied Actions |
|--------------------|-------------------|----------------|
| OWNER              | 44                | 4              |
| ADMIN              | 37                | 11             |
| MEMBER             | 24                | 24             |
| REGULATOR_READONLY | 14                | 34             |
| AGENT              | 34                | 14             |
| SYSTEM             | 48                | 0              |

**Note:** The 48 distinct actions shown above map to the 48 entries in the `Action` constant. The system contains these 48 action identifiers which are referenced across the 94 route-level authorization checks (multiple routes may check the same action). The SYSTEM role has access to all 48 actions.

---

## 4. Privilege-Sensitive Operations

The following 19 actions are classified as privilege-sensitive. When executed, they generate structured audit log entries at INFO level in addition to standard AuditLog records.

| #  | Action                      | Category        | Risk Level | Rationale                                    |
|----|-----------------------------|-----------------|------------|----------------------------------------------|
| 1  | `period:lock`               | Period          | High       | Prevents further ledger entries; financial cutoff |
| 2  | `period:reopen`             | Period          | Critical   | Reverses a financial cutoff; OWNER only      |
| 3  | `period:delete`             | Period          | Critical   | Destroys compliance period; OWNER only       |
| 4  | `period:archive`            | Period          | High       | Moves period to long-term storage            |
| 5  | `account:delete`            | Account         | High       | Soft-deletes a chart of accounts entry       |
| 6  | `ledger:create`             | Ledger          | High       | Creates an immutable financial record        |
| 7  | `ledger:recompute`          | Ledger          | High       | Recalculates all running balances            |
| 8  | `evidence:generate`         | Evidence        | High       | Creates a signed compliance evidence pack    |
| 9  | `allocation:execute`        | Allocation      | High       | Executes and persists financial allocations   |
| 10 | `reconciliation:reconcile`  | Reconciliation  | High       | Executes bank reconciliation                 |
| 11 | `bas:prepare`               | BAS             | High       | Prepares a Business Activity Statement       |
| 12 | `bas:lodge`                 | BAS             | Critical   | Lodges a BAS with the Australian Tax Office  |
| 13 | `regulator-token:issue`     | Regulator       | Critical   | Grants external access to compliance data    |
| 14 | `regulator-token:revoke`    | Regulator       | High       | Revokes external access                      |
| 15 | `org:users:manage`          | Organisation    | Critical   | Modifies user roles and access               |
| 16 | `org:settings:manage`       | Organisation    | High       | Changes organisation configuration           |
| 17 | `payto:manage`              | PayTo           | High       | Manages payment agreements and initiates payments |
| 18 | `agent:client:grant`        | Agent           | Critical   | Grants cross-organisation data access        |
| 19 | `agent:client:revoke`       | Agent           | High       | Revokes cross-organisation data access       |

### Audit Log Entry Format for Privilege-Sensitive Operations

```json
{
  "event": "privilege_check",
  "action": "bas:lodge",
  "userId": "clxyz123...",
  "organisationId": "clxyz456...",
  "role": "ADMIN",
  "homeOrgId": null,
  "requestId": "req-abc-123"
}
```

Log message: `"Privilege-sensitive action: bas:lodge by ADMIN user clxyz123..."`

---

## 5. Enforcement Points

Authorization is enforced at five distinct layers, providing defence-in-depth:

### 5.1 Layer 1: HTTP Authentication Middleware (`authMiddleware`)

- **Location:** `apps/api-gateway/src/middleware/auth.ts`
- **Trigger:** Every non-public HTTP request (onRequest hook)
- **Function:** Verifies JWT or header-based credentials, populates `request.auth` with `AuthContext`
- **Failure mode:** Returns `401 Unauthorized` before any business logic executes

### 5.2 Layer 2: Application Authorization (`requireRole`)

- **Location:** `apps/api-gateway/src/middleware/auth.ts` (calls `authorizeOrThrow` from `packages/shared`)
- **Trigger:** Called explicitly in each route handler before business logic
- **Function:** Checks `CAPABILITY_MAP[role].has(action)` against the static matrix
- **Failure mode:** Throws `AuthorizationError` (caught by error handler, returns `403 Forbidden`)
- **Audit:** Logs privilege-sensitive actions at INFO level with structured fields

### 5.3 Layer 3: Database Tenant Isolation Middleware

- **Location:** `apps/api-gateway/src/middleware/tenantIsolation.ts`
- **Trigger:** Every Prisma query on 34 tenant-scoped models (registered as Prisma middleware)
- **Function:** Injects `organisationId` filter on reads, validates `organisationId` on writes, rejects cross-tenant queries
- **Failure mode:** Throws `Error` (caught by error handler, returns `403 Access denied`)
- **Design:** Default-deny. Queries without a tenant context on tenant-scoped models are rejected.

### 5.4 Layer 4: Database Immutability Middleware

- **Location:** `apps/api-gateway/src/middleware/` (Prisma middleware stack)
- **Trigger:** Any update/delete operation on `LedgerEntry` or `AuditLog` models
- **Function:** Blocks modification of immutable records
- **Failure mode:** Throws `Error` (caught by error handler, returns `403 IMMUTABILITY_VIOLATION`)

### 5.5 Layer 5: Agent Access Level Middleware

- **Location:** `apps/api-gateway/src/middleware/tenantIsolation.ts` (integrated into tenant isolation)
- **Trigger:** Any Prisma query when an access level is set in `AsyncLocalStorage`
- **Function:** Enforces agent access level restrictions at the database query level

| Access Level | Read (all models) | Read (sensitive models) | Write (all models) |
|--------------|-------------------|-------------------------|---------------------|
| FULL         | Permitted         | Permitted               | Permitted           |
| READ_ONLY    | Permitted         | Permitted               | **Blocked**         |
| LIMITED      | Permitted         | **Blocked**             | **Blocked**         |

**Sensitive models** (blocked for LIMITED access):
- `ConnectorCredential`
- `RegulatorToken`
- `SecurityAuditLog`

---

## 6. Agent Access Levels

When an AGENT user switches to a client organisation via `POST /v1/organisations/switch/:targetOrgId`, the `AgentClientAccess` record determines the access level.

### 6.1 FULL Access

| Capability    | Permitted |
|---------------|-----------|
| Read all models | Yes     |
| Read sensitive models | Yes |
| Write all models (per RBAC) | Yes |
| Modify client settings | No (org:settings:manage not in AGENT role) |
| Manage client users | No (org:users:manage not in AGENT role) |

### 6.2 READ_ONLY Access

| Capability    | Permitted |
|---------------|-----------|
| Read all models | Yes     |
| Read sensitive models | Yes |
| Write any model | **No** (error: "Read-only access: write operations not permitted") |

### 6.3 LIMITED Access

| Capability    | Permitted |
|---------------|-----------|
| Read non-sensitive models | Yes |
| Read sensitive models | **No** (error: "Limited access: operation not permitted on sensitive data") |
| Write any model | **No** (error: "Limited access: write operations not permitted") |

---

## 7. Role Assignment Rules

| Rule                                                           | Enforced By        |
|----------------------------------------------------------------|--------------------|
| First user in an organisation is always OWNER                  | AuthService.signup |
| OWNER role is locked — cannot be invited or assigned through the platform | INVITABLE_ROLES / ASSIGNABLE_ROLES |
| OWNER and ADMIN can manage team members (`org:users:manage`)   | RBAC capability matrix |
| ADMIN team management is hierarchy-restricted (cannot invite/change/remove OWNER or other ADMIN roles) | Route-level hierarchy enforcement |
| Only OWNER can manage org settings (`org:settings:manage`)     | RBAC capability matrix |
| SYSTEM role is never assigned to human users                   | Code convention (no API endpoint assigns SYSTEM) |
| AGENT role is exclusive to agent users (no client-org capabilities like period:create) | RBAC capability matrix |
| Agent client actions are exclusive to AGENT role               | RBAC capability matrix |
| Role changes take effect within 15 minutes (access token expiry) | JWT architecture |
| Role is re-read from database on token refresh                 | AuthService.refreshAccessToken |
| User accounts can be disabled (`isActive=false`) by OWNER/ADMIN | Team management route |
| MFA can be required (`mfaRequired=true`) for individual users  | Team management route |

---

## Document Control

| Version | Date       | Author         | Changes                      |
|---------|------------|----------------|------------------------------|
| 1.10.0  | 2026-02-13 | Security Team  | Initial permissions reference |
