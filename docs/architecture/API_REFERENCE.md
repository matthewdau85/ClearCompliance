# API Reference

**Document Version:** 1.4
**Last Updated:** 2026-02-18
**Base URL:** `http://localhost:3000/v1` (web) or `http://localhost:3210/v1` (desktop)

---

## Overview

The ClearCompliance API provides programmatic access to all system functionality. All business endpoints are under the `/v1/` prefix. A live OpenAPI spec is available at `/docs` when the server is running.

### Authentication

**JWT Bearer Token (Production):**

Include the access token in the Authorization header:

```
Authorization: Bearer <access_token>
```

Access tokens expire after 15 minutes. Use the refresh endpoint to obtain new tokens.

**Header Fallback (Development/Testing):**

When no JWT is provided, the API falls back to header-based auth:

```
X-Organisation-Id: <organisation_id>
X-User-Id: <user_id>
```

**Public Endpoints (No auth required):**
- `GET /health`, `GET /health/ready`
- `POST /v1/auth/signup`
- `POST /v1/auth/login`
- `POST /v1/auth/refresh`
- `POST /v1/auth/logout`
- `OPTIONS *`

### Response Format

All responses are JSON with consistent structure:

**Success:**
```json
{
  "data": { ... }
}
```

**Error:**
```json
{
  "error": "Error Type",
  "message": "Detailed error message",
  "statusCode": 400
}
```

### Common Status Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 422 | Unprocessable Entity |
| 429 | Rate Limited |
| 500 | Internal Server Error |

---

## Health

### Get Health Status

```
GET /health
```

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-02-03T12:00:00.000Z"
}
```

---

## Authentication

### Sign Up

```
POST /v1/auth/signup
```

**Request:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!",
  "name": "Jane Smith",
  "organisationName": "Acme Pty Ltd"
}
```

**Response:** `201 Created`
```json
{
  "user": {
    "id": "user_123",
    "email": "user@example.com",
    "name": "Jane Smith",
    "role": "OWNER"
  },
  "organisation": {
    "id": "org_456",
    "name": "Acme Pty Ltd"
  },
  "tokens": {
    "accessToken": "eyJhbGciOiJS...",
    "refreshToken": "dGhpcyBpcyBh..."
  }
}
```

### Login

```
POST /v1/auth/login
```

**Request:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!"
}
```

**Response:**
```json
{
  "user": { "id": "user_123", "email": "user@example.com", "role": "OWNER" },
  "organisation": { "id": "org_456", "name": "Acme Pty Ltd" },
  "tokens": {
    "accessToken": "eyJhbGciOiJS...",
    "refreshToken": "dGhpcyBpcyBh..."
  }
}
```

### Refresh Token

```
POST /v1/auth/refresh
```

**Request:**
```json
{
  "refreshToken": "dGhpcyBpcyBh..."
}
```

**Response:**
```json
{
  "tokens": {
    "accessToken": "eyJhbGciOiJS...",
    "refreshToken": "bmV3IHJlZnJl..."
  }
}
```

### Logout

```
POST /v1/auth/logout
```

**Request:**
```json
{
  "refreshToken": "dGhpcyBpcyBh..."
}
```

**Response:** `204 No Content`

---

## Periods

### List Periods

```
GET /v1/periods
```

**Response:**
```json
{
  "periods": [
    {
      "id": "period_123",
      "organisationId": "org_456",
      "periodType": "QUARTERLY",
      "startDate": "2024-07-01",
      "endDate": "2024-09-30",
      "status": "OPEN",
      "version": 1,
      "createdAt": "2024-07-01T00:00:00.000Z",
      "lockedAt": null
    }
  ]
}
```

### Get Period

```
GET /v1/periods/:periodId
```

**Response:**
```json
{
  "period": {
    "id": "period_123",
    "organisationId": "org_456",
    "periodType": "QUARTERLY",
    "startDate": "2024-07-01",
    "endDate": "2024-09-30",
    "status": "OPEN",
    "version": 1,
    "rootHash": null,
    "createdAt": "2024-07-01T00:00:00.000Z",
    "lockedAt": null
  }
}
```

### Create Period

```
POST /v1/periods
```

**Request:**
```json
{
  "periodType": "QUARTERLY",
  "startDate": "2024-10-01",
  "endDate": "2024-12-31"
}
```

**Response:** `201 Created`
```json
{
  "period": {
    "id": "period_789",
    "periodType": "QUARTERLY",
    "startDate": "2024-10-01",
    "endDate": "2024-12-31",
    "status": "OPEN",
    "version": 1
  }
}
```

### Lock Period

```
POST /v1/periods/:periodId/lock
```

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `force` | boolean | Force lock despite reconciliation issues |

**Response:**
```json
{
  "period": {
    "id": "period_123",
    "status": "LOCKED",
    "lockedAt": "2026-02-03T12:00:00.000Z",
    "rootHash": "sha256:abc123..."
  }
}
```

**Error (422 - Reconciliation Failed):**
```json
{
  "error": "Unprocessable Entity",
  "message": "Period has under-allocated tax accounts: PAYGW: $200.00 under",
  "hint": "Add ?force=true to lock anyway (not recommended)"
}
```

### Reopen Period

```
POST /v1/periods/:periodId/reopen
```

**Request:**
```json
{
  "reason": "Need to add missing entry"
}
```

**Response:**
```json
{
  "period": {
    "id": "period_123",
    "status": "OPEN",
    "version": 2,
    "lockedAt": null
  }
}
```

---

## Ledger

### List Entries

```
GET /v1/periods/:periodId/ledger/entries
```

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `accountId` | string | Filter by account |
| `entryType` | string | Filter by entry type |

**Response:**
```json
{
  "entries": [
    {
      "id": "entry_123",
      "periodId": "period_456",
      "accountId": "account_789",
      "entryType": "PAYROLL_GROSS",
      "amountCents": 500000,
      "description": "Weekly payroll",
      "postedAt": "2024-07-15T00:00:00.000Z",
      "account": {
        "id": "account_789",
        "code": "EXP-PAYROLL",
        "name": "Payroll Expense"
      }
    }
  ]
}
```

### Post Entry

```
POST /v1/periods/:periodId/ledger/entries
```

**Request:**
```json
{
  "accountId": "account_789",
  "entryType": "PAYROLL_GROSS",
  "amountCents": 500000,
  "description": "Weekly payroll",
  "idempotencyKey": "payroll_2024w28"
}
```

**Response:** `201 Created`
```json
{
  "entry": {
    "id": "entry_456",
    "periodId": "period_123",
    "accountId": "account_789",
    "entryType": "PAYROLL_GROSS",
    "amountCents": 500000,
    "postedAt": "2024-07-15T00:00:00.000Z"
  }
}
```

### Entry Types

| Type | Description |
|------|-------------|
| `FUNDING_ALLOCATED` | Funds allocated to account |
| `PAYROLL_GROSS` | Gross payroll expense |
| `PAYGW_WITHHELD` | PAYG tax withholding |
| `GST_COLLECTED` | GST collected on sales |
| `GST_PAID` | GST paid on purchases |
| `SUPER_EXPENSE` | Superannuation expense |
| `BAS_PAYMENT` | Payment to ATO |
| `ADJUSTMENT` | Manual adjustment |
| `REVERSAL` | Entry reversal |

---

## Accounts

### List Accounts

```
GET /v1/accounts
```

**Response:**
```json
{
  "accounts": [
    {
      "id": "account_123",
      "code": "TAX-PAYGW",
      "name": "PAYGW Holding",
      "accountType": "LIABILITY",
      "isDesignatedTaxAccount": true
    }
  ]
}
```

---

## Allocations

### Calculate Allocations

```
POST /v1/allocations/calculate
```

**Request:**
```json
{
  "periodId": "period_123"
}
```

**Response:**
```json
{
  "allocation": {
    "periodId": "period_123",
    "calculatedAt": "2026-02-03T12:00:00.000Z",
    "recommendations": [
      {
        "taxType": "PAYGW",
        "sourceEntryIds": ["entry_1", "entry_2"],
        "expectedAmountCents": 50000,
        "currentAllocatedCents": 45000,
        "recommendedAllocationCents": 5000,
        "targetAccountId": "account_tax_paygw",
        "targetAccountCode": "TAX-PAYGW"
      }
    ],
    "totalExpectedCents": 70000,
    "totalAllocatedCents": 65000,
    "totalGapCents": 5000,
    "pluginId": "au-2024"
  }
}
```

### Execute Allocations

```
POST /v1/allocations/execute
```

**Request:**
```json
{
  "periodId": "period_123",
  "allocations": [
    {
      "taxType": "PAYGW",
      "amountCents": 5000,
      "targetAccountId": "account_tax_paygw"
    }
  ]
}
```

**Response:**
```json
{
  "entriesCreated": 1,
  "entryIds": ["entry_789"]
}
```

### Get Tax Account Balances

```
GET /v1/allocations/balances
```

**Response:**
```json
{
  "balances": [
    {
      "accountId": "account_tax_paygw",
      "accountCode": "TAX-PAYGW",
      "balanceCents": 45000
    },
    {
      "accountId": "account_tax_gst",
      "accountCode": "TAX-GST",
      "balanceCents": 20000
    }
  ]
}
```

---

## Reconciliation

### Reconcile Period

```
POST /v1/reconciliation/reconcile
```

**Request:**
```json
{
  "periodId": "period_123"
}
```

**Response:**
```json
{
  "reconciliation": {
    "periodId": "period_123",
    "reconciledAt": "2026-02-03T12:00:00.000Z",
    "status": "BALANCED",
    "canLock": true,
    "variances": [
      {
        "taxType": "PAYGW",
        "accountId": "account_tax_paygw",
        "accountCode": "TAX-PAYGW",
        "expectedCents": 50000,
        "actualCents": 50000,
        "varianceCents": 0,
        "variancePercent": 0,
        "status": "MATCHED"
      }
    ],
    "totalExpectedCents": 70000,
    "totalActualCents": 70000,
    "totalVarianceCents": 0,
    "thresholdPercent": 0.01
  }
}
```

### Get Reconciliation Status

```
GET /v1/reconciliation/:periodId
```

**Response:** Same as reconcile response

### Check Lock Eligibility

```
GET /v1/reconciliation/:periodId/can-lock
```

**Response:**
```json
{
  "canLock": true
}
```

Or if not eligible:
```json
{
  "canLock": false,
  "reason": "Period has under-allocated tax accounts: PAYGW: $200.00 under"
}
```

---

## Tax Calculation

### Calculate Tax

```
POST /v1/tax/calculate
```

**Request:**
```json
{
  "taxType": "PAYGW",
  "amountCents": 100000,
  "effectiveDate": "2024-07-15T00:00:00.000Z",
  "options": {
    "payPeriod": "WEEKLY",
    "claimsTaxFreeThreshold": true
  }
}
```

**Response:**
```json
{
  "calculation": {
    "taxType": "PAYGW",
    "inputAmountCents": 100000,
    "taxAmountCents": 19000,
    "resultAmountCents": 81000,
    "effectiveRate": 0.19,
    "pluginId": "au-2024",
    "calculatedAt": "2026-02-03T12:00:00.000Z",
    "details": {
      "tableId": "PAYGW_WEEKLY_SCALE2_2024",
      "bracketIndex": 3
    }
  }
}
```

### Tax Types

| Type | Description | Options |
|------|-------------|---------|
| `PAYGW` | Pay As You Go Withholding | `payPeriod`, `claimsTaxFreeThreshold` |
| `GST` | Goods and Services Tax | `isGstInclusive`, `gstCategory` |
| `SUPER` | Superannuation Guarantee | None |

### Pay Periods

- `WEEKLY`
- `FORTNIGHTLY`
- `MONTHLY`
- `QUARTERLY`

---

## Evidence

### Generate Evidence Pack

```
POST /v1/evidence/generate
```

**Request:**
```json
{
  "periodId": "period_123"
}
```

**Response:**
```json
{
  "evidence": {
    "manifest": {
      "periodId": "period_123",
      "organisationId": "org_456",
      "generatedAt": "2026-02-03T12:00:00.000Z",
      "periodType": "QUARTERLY",
      "startDate": "2024-07-01",
      "endDate": "2024-09-30",
      "entryCount": 45,
      "snapshotHash": "sha256:abc123...",
      "chainHash": "sha256:def456..."
    },
    "entries": [...],
    "verification": {
      "hashChainValid": true,
      "snapshotValid": true
    }
  }
}
```

---

## Audit Logs

### Query Audit Logs

```
GET /v1/audit/logs
```

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `entityType` | string | Filter by entity type |
| `entityId` | string | Filter by entity ID |
| `action` | string | Filter by action |
| `startDate` | string | Filter from date |
| `endDate` | string | Filter to date |
| `limit` | number | Max results (default 100) |

**Response:**
```json
{
  "logs": [
    {
      "id": "log_123",
      "organisationId": "org_456",
      "entityType": "Period",
      "entityId": "period_789",
      "action": "LOCK",
      "actorUserId": "user_abc",
      "timestamp": "2026-02-03T12:00:00.000Z",
      "previousHash": "sha256:...",
      "hash": "sha256:...",
      "metadata": {
        "reason": "End of quarter"
      }
    }
  ]
}
```

### Verify Audit Chain

```
GET /v1/audit/verify
```

**Response:**
```json
{
  "valid": true,
  "entriesVerified": 1234,
  "verifiedAt": "2026-02-03T12:00:00.000Z"
}
```

---

## Team Management

### List Team Members

```
GET /v1/team/members
```

Returns all users in the authenticated user's organisation.

**Response:**
```json
{
  "members": [
    {
      "id": "clxyz123",
      "email": "sarah@company.com",
      "name": "Sarah Chen",
      "role": "OWNER",
      "createdAt": "2024-06-01T00:00:00.000Z",
      "updatedAt": "2024-06-01T00:00:00.000Z"
    }
  ]
}
```

### Invite Team Member

```
POST /v1/team/invite
```

Creates a new user in the organisation. RBAC: OWNER or ADMIN (ORG_USERS_MANAGE). Role hierarchy enforced — callers can only invite roles they have authority over. OWNER is locked and cannot be invited.

**Request Body:**
```json
{
  "email": "jane@company.com",
  "name": "Jane Smith",
  "role": "MEMBER"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| email | string | Yes | Email address (must be unique) |
| name | string | Yes | Display name (1-200 chars) |
| role | string | Yes | `ADMIN`, `MEMBER`, `AGENT`, or `REGULATOR_READONLY` |

**Response (201):**
```json
{
  "member": {
    "id": "clxyz456",
    "email": "jane@company.com",
    "name": "Jane Smith",
    "role": "MEMBER",
    "isActive": true,
    "mfaEnabled": false,
    "mfaRequired": false,
    "createdAt": "2026-02-18T00:00:00.000Z",
    "updatedAt": "2026-02-18T00:00:00.000Z"
  }
}
```

### Update Team Member

```
PATCH /v1/team/members/:userId
```

Update a member's name, role, active status, or MFA requirement. RBAC: OWNER or ADMIN (ORG_USERS_MANAGE). Role changes enforced by hierarchy — ADMIN can only change MEMBER/AGENT/REGULATOR roles.

**Request Body:**
```json
{
  "name": "Jane S. Smith",
  "role": "ADMIN",
  "isActive": true,
  "mfaRequired": false
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| name | string | No | Updated display name (1-200 chars) |
| role | string | No | `ADMIN`, `MEMBER`, `AGENT`, or `REGULATOR_READONLY` (hierarchy-restricted) |
| isActive | boolean | No | Whether account can log in (default: true) |
| mfaRequired | boolean | No | Whether user must set up MFA (default: false) |

**Response:**
```json
{
  "member": {
    "id": "clxyz456",
    "email": "jane@company.com",
    "name": "Jane S. Smith",
    "role": "ADMIN",
    "isActive": true,
    "mfaEnabled": false,
    "mfaRequired": false,
    "createdAt": "2026-02-18T00:00:00.000Z",
    "updatedAt": "2026-02-18T12:00:00.000Z"
  }
}
```

### Remove Team Member

```
DELETE /v1/team/members/:userId
```

Remove a member from the organisation. RBAC: OWNER or ADMIN (ORG_USERS_MANAGE), hierarchy-restricted. ADMIN can only remove MEMBER/AGENT/REGULATOR. Cannot remove self.

**Response:**
```json
{
  "success": true,
  "message": "Member removed from organisation"
}
```

---

## Rate Limiting

The API enforces rate limiting to ensure fair usage:

| Endpoint Type | Limit | Window |
|--------------|-------|--------|
| Read operations | 100 | 1 minute |
| Write operations | 20 | 1 minute |
| Tax calculations | 50 | 1 minute |

Rate limit headers are included in responses:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1706961600
```

When rate limited, you'll receive:

```json
{
  "error": "Too Many Requests",
  "message": "Rate limit exceeded. Try again in 45 seconds.",
  "statusCode": 429
}
```

---

## Webhooks (Future)

Webhook support is planned for future releases to notify external systems of:

- Period locked/reopened
- Evidence pack generated
- Reconciliation status changed

---

## SDK Examples

### cURL

```bash
# Login (get tokens)
curl -X POST http://localhost:3000/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "user@example.com", "password": "password"}'

# List periods (with JWT)
curl -X GET http://localhost:3000/v1/periods \
  -H "Authorization: Bearer <access_token>"

# Lock period
curl -X POST http://localhost:3000/v1/periods/period_123/lock \
  -H "Authorization: Bearer <access_token>"

# Calculate tax
curl -X POST http://localhost:3000/v1/tax/calculate \
  -H "Authorization: Bearer <access_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "taxType": "PAYGW",
    "amountCents": 100000,
    "effectiveDate": "2024-07-15T00:00:00.000Z"
  }'

# Dev/test fallback (header-based)
curl -X GET http://localhost:3000/v1/periods \
  -H "X-Organisation-Id: org_123" \
  -H "X-User-Id: user_456"
```

---

## Changelog

### v1.4.0 (2026-02-18)
- Team management endpoints documented (list, invite, update, remove)
- User model `name` field added (optional)
- PATCH `/team/members/:userId` now accepts both `name` and `role`
- GET `/team/members` now returns `name` field

### v1.3.0 (2026-02-08)
- JWT authentication (signup, login, refresh, logout)
- Auth endpoints documented
- Header-based auth retained as dev/test fallback
- ClearLearn education module (20 courses, 62 lessons)
- AI compliance features (anomaly detection, forecasting, chatbot)
- Expanded connectors (QuickBooks, Reckon, KeyPay, Employment Hero)
- Collapsible sidebar navigation
- WCAG accessibility improvements
- 1,003 tests passing

### v1.0.0 (2026-02-07)
- All routes under /v1/ prefix
- Optimistic concurrency control on period reopen/archive (409 Conflict on stale version)
- Tenant isolation create/createMany enforcement
- CORS default closed (same-origin)
- FBT calculator added
- ATO NAT 1004 coefficient calculator

### v0.2.5 (2026-02-03)
- Added reconciliation endpoints
- Added allocation endpoints
- Added tax calculation endpoints

### v0.2.0 (2026-01-31)
- Initial API release
- Period management
- Ledger operations
- Evidence generation
