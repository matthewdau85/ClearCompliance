# Phase H: Regulator Tokens + Evidence-Only Access - COMPLETE

**Completion Date:** 2026-01-30
**Phase:** H (8th of 16 phases, A-P)

---

## Overview

Phase H implements regulator tokens for read-only evidence access. Organisations can issue time-limited tokens to regulators (e.g., ATO auditors) that grant access to locked period evidence without requiring user credentials. All regulator access is audited with `actorType=REGULATOR`.

---

## What Was Built

### 1. RegulatorToken Model

**File:** `infra/prisma/schema.prisma`

```prisma
model RegulatorToken {
  id             String    @id @default(cuid())
  organisationId String
  tokenHash      String    // SHA-256 hash of token (never store plaintext)
  name           String    // Human-readable label
  issuedByUserId String
  issuedAt       DateTime  @default(now())
  expiresAt      DateTime
  revokedAt      DateTime?
  revokedByUserId String?
  lastUsedAt     DateTime?
  useCount       Int       @default(0)

  @@unique([tokenHash])
  @@index([organisationId, expiresAt])
  @@index([organisationId, revokedAt])
}
```

**Security features:**
- Token stored as SHA-256 hash (plaintext never persisted)
- Expiry enforced (default 7 days, max 30 days)
- Revocable at any time
- Usage tracking (lastUsedAt, useCount)

---

### 2. Regulator Token Service

**File:** `apps/api-gateway/src/services/regulatorTokenService.ts`

**Methods:**

| Method | Description |
|--------|-------------|
| `issueToken()` | Generate new token, return plaintext ONCE |
| `validateToken()` | Check token validity (hash lookup, expiry, revocation) |
| `revokeToken()` | Mark token as revoked |
| `listTokens()` | List all tokens with validity status |
| `recordAccess()` | Audit regulator access events |

**Token format:** `rgtr_<base64url-random-32-bytes>`

**Issuance flow:**
```typescript
const result = await service.issueToken(orgId, userId, 'ATO Audit Q1', 7);
// Returns: { id, organisationId, name, plaintext, expiresAt, issuedAt }
// WARNING: plaintext is only returned once!
```

---

### 3. Regulator Auth Middleware

**File:** `apps/api-gateway/src/middleware/regulatorAuth.ts`

**Authentication flow:**
1. Extract `Authorization: Bearer rgtr_<token>` header
2. Hash the token and look up in database
3. Check expiry and revocation status
4. Update usage stats (lastUsedAt, useCount)
5. Set `request.regulatorAuth` context
6. Record access audit event

**Rejection reasons:**
- Missing Authorization header → 401
- Invalid header format → 401
- Invalid token format (no `rgtr_` prefix) → 401
- Token not found → 401
- Token revoked → 401
- Token expired → 401

---

### 4. Token Management Endpoints

**File:** `apps/api-gateway/src/routes/regulatorTokens.ts`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/regulator-tokens` | Issue new token (returns plaintext once) |
| GET | `/regulator-tokens` | List all tokens |
| DELETE | `/regulator-tokens/:tokenId` | Revoke a token |

**Issue response:**
```json
{
  "token": {
    "id": "clx...",
    "organisationId": "clx...",
    "name": "ATO Audit Q1 2026",
    "plaintext": "rgtr_abc123...",
    "expiresAt": "2026-02-06T12:00:00.000Z",
    "issuedAt": "2026-01-30T12:00:00.000Z"
  },
  "warning": "Save this token now. It cannot be retrieved again."
}
```

---

### 5. Regulator Portal Endpoints

**File:** `apps/api-gateway/src/routes/regulator.ts`

**All endpoints require `Authorization: Bearer rgtr_<token>`**

| Method | Path | Description |
|--------|------|-------------|
| GET | `/regulator/periods` | List locked periods |
| GET | `/regulator/periods/:periodId` | Get period details |
| GET | `/regulator/periods/:periodId/evidence` | Get evidence pack |
| GET | `/regulator/audit/verify` | Verify audit chain |
| GET | `/regulator/whoami` | Get token info |

**Access restrictions:**
- Only locked periods visible
- Evidence-only (no write operations)
- Organisation scoped by token
- All access audited

---

## Test Coverage

### Before Phase H
- **Shared package:** 95 tests
- **API gateway:** 67 tests
- **Total:** 162 tests

### After Phase H
- **Shared package:** 95 tests (unchanged)
- **API gateway:** 79 tests (+12)
- **Total:** 174 tests (+12)

### New Tests (regulatorTokenService.test.ts - 12 tests)

**issueToken:**
- `should issue a token with correct format`
- `should reject invalid expiry days`
- `should hash the token before storage`

**validateToken:**
- `should reject tokens without rgtr_ prefix`
- `should reject tokens not found in database`
- `should reject revoked tokens`
- `should reject expired tokens`
- `should validate and update usage for valid tokens`

**revokeToken:**
- `should throw if token not found`
- `should throw if token already revoked`
- `should revoke a valid token`

**listTokens:**
- `should list tokens with validity status`

---

## Files Added/Modified

### New Files (6)
1. `apps/api-gateway/src/services/regulatorTokenService.ts`
2. `apps/api-gateway/src/services/regulatorTokenService.test.ts`
3. `apps/api-gateway/src/middleware/regulatorAuth.ts`
4. `apps/api-gateway/src/routes/regulatorTokens.ts`
5. `apps/api-gateway/src/routes/regulator.ts`
6. `infra/prisma/migrations/20260130200000_add_regulator_tokens/migration.sql`
7. `PHASE_H_COMPLETE.md`

### Modified Files (2)
1. `infra/prisma/schema.prisma` - Add RegulatorToken model
2. `apps/api-gateway/src/server.ts` - Register regulator routes

**Total:** 9 files (7 new, 2 modified)

---

## Verification

### Type Check
```bash
pnpm typecheck
   - packages/shared: Clean
   - apps/api-gateway: Clean
```

### Tests
```bash
pnpm test
   - 95 tests passed (shared package)
   - 79 tests passed (api-gateway)
   - 174 total tests passing
```

---

## Key Design Decisions

### 1. Token Hashing (SHA-256 at Rest)

**Chosen:** Store SHA-256 hash, never plaintext

**Rationale:**
- Compromised database doesn't expose valid tokens
- Lookup by hash is O(1) with unique index
- Standard practice for bearer tokens

**Trade-off:**
- Token cannot be retrieved after issuance
- User must save token immediately

### 2. Token Prefix (`rgtr_`)

**Chosen:** Prefix all regulator tokens with `rgtr_`

**Rationale:**
- Easy to identify token type
- Prevents confusion with other credentials
- Enables quick format validation before DB lookup

### 3. Expiry Policy (Max 30 Days)

**Chosen:** Default 7 days, maximum 30 days

**Rationale:**
- Limits exposure window if token compromised
- Audit periods typically require shorter access
- Organisation can issue new token if needed

**Configuration:**
```typescript
await service.issueToken(orgId, userId, name, 14); // 14 days
```

### 4. Usage Tracking

**Chosen:** Track lastUsedAt and useCount

**Rationale:**
- Detect inactive/suspicious tokens
- Support audit reporting
- No performance impact (async update)

### 5. Separate Route Tree

**Chosen:** `/regulator/*` routes with dedicated middleware

**Rationale:**
- Clear separation from user endpoints
- Different auth mechanism (Bearer token vs session)
- Easy to audit and monitor

---

## Security Considerations

### Token Security
- **Hash storage:** Plaintext never persisted
- **Single reveal:** Token shown once at issuance
- **Prefix validation:** Fast rejection of invalid formats
- **Expiry enforcement:** Automatic invalidation

### Access Control
- **Read-only:** No write operations in regulator routes
- **Evidence-only:** Only locked periods accessible
- **Org-scoped:** Token bound to single organisation
- **Revocable:** Immediate invalidation capability

### Audit Trail
- **Issuance audited:** CREATE event with issuer details
- **Revocation audited:** DELETE event with revoker details
- **Access audited:** Every endpoint access logged
- **Actor type:** `actorType=REGULATOR` in audit metadata

---

## API Reference

### POST /regulator-tokens

**Request:**
```json
{
  "name": "ATO Audit Q1 2026",
  "expiryDays": 7
}
```

**Response (201):**
```json
{
  "token": {
    "id": "clx...",
    "organisationId": "clx...",
    "name": "ATO Audit Q1 2026",
    "plaintext": "rgtr_...",
    "expiresAt": "2026-02-06T12:00:00.000Z",
    "issuedAt": "2026-01-30T12:00:00.000Z"
  },
  "warning": "Save this token now. It cannot be retrieved again."
}
```

### GET /regulator-tokens

**Response:**
```json
{
  "tokens": [
    {
      "id": "clx...",
      "name": "ATO Audit Q1 2026",
      "issuedByUserId": "clx...",
      "issuedAt": "2026-01-30T12:00:00.000Z",
      "expiresAt": "2026-02-06T12:00:00.000Z",
      "revokedAt": null,
      "lastUsedAt": "2026-01-31T09:00:00.000Z",
      "useCount": 15,
      "isValid": true
    }
  ]
}
```

### DELETE /regulator-tokens/:tokenId

**Response:** 204 No Content

### GET /regulator/whoami

**Headers:** `Authorization: Bearer rgtr_...`

**Response:**
```json
{
  "type": "regulator",
  "tokenId": "clx...",
  "tokenName": "ATO Audit Q1 2026",
  "organisationId": "clx..."
}
```

---

## Usage Example

### Issuing a Token (Organisation Admin)

```bash
# Issue a 14-day token for an ATO audit
curl -X POST http://localhost:3000/regulator-tokens \
  -H "Authorization: Bearer <user-token>" \
  -H "Content-Type: application/json" \
  -d '{"name": "ATO Audit Q1 2026", "expiryDays": 14}'

# Response includes plaintext token (save immediately!)
# {
#   "token": { "plaintext": "rgtr_abc123..." },
#   "warning": "Save this token now..."
# }
```

### Accessing Evidence (Regulator)

```bash
# List available periods
curl http://localhost:3000/regulator/periods \
  -H "Authorization: Bearer rgtr_abc123..."

# Get evidence pack for a period
curl http://localhost:3000/regulator/periods/clx.../evidence \
  -H "Authorization: Bearer rgtr_abc123..."
```

### Revoking a Token (Organisation Admin)

```bash
curl -X DELETE http://localhost:3000/regulator-tokens/clx... \
  -H "Authorization: Bearer <user-token>"
```

---

## Known Limitations (By Design)

### 1. No Token Recovery

**Current:** Lost tokens cannot be retrieved

**Why:** Security (no plaintext storage)

**Workaround:** Issue a new token, revoke the old one

### 2. No Fine-Grained Permissions

**Current:** All-or-nothing evidence access

**Why:** MVP simplicity

**Future:** Scope tokens to specific periods (Phase L)

### 3. No Rate Limiting

**Current:** No request rate limits

**Why:** Deferred to Phase N

**Future:** Add rate limiting middleware

---

## Next Phase

**Phase I: Demo Seed - Core Identities**

Will add:
- Seed data for demo environment
- Sample organisations and users
- Pre-locked periods with ledger entries
- Test regulator tokens

---

## References

- **Bearer Token Auth:** RFC 6750
- **Token Security:** OWASP Token Best Practices
- **SHA-256:** https://en.wikipedia.org/wiki/SHA-2

---

**Phase H Status:** COMPLETE
**Build Status:** All tests passing (174 tests), type check clean
**Ready for:** Phase I implementation
