# Authentication Model

| Field             | Value                                      |
|-------------------|--------------------------------------------|
| **Document ID**   | SEC-AM-001                                 |
| **Version**       | 1.10.0                                     |
| **Date**          | 2026-02-13                                 |
| **Classification**| CONFIDENTIAL                               |
| **Scope**         | ClearCompliance Platform Authentication     |
| **Status**        | Active                                     |

---

## Table of Contents

1. [JWT Architecture](#1-jwt-architecture)
2. [Password Security](#2-password-security)
3. [Production vs Development Modes](#3-production-vs-development-modes)
4. [Public Endpoints](#4-public-endpoints)
5. [Token Lifecycle](#5-token-lifecycle)
6. [Authentication Flows](#6-authentication-flows)
   - 6.1 [Signup Flow](#61-signup-flow)
   - 6.2 [Login Flow](#62-login-flow)
   - 6.3 [Token Refresh Flow](#63-token-refresh-flow)
   - 6.4 [Logout Flow](#64-logout-flow)
   - 6.5 [Agent Multi-Org Switch Flow](#65-agent-multi-org-switch-flow)
7. [Auth Middleware Processing Order](#7-auth-middleware-processing-order)
8. [Security Configuration](#8-security-configuration)

---

## 1. JWT Architecture

### 1.1 Access Tokens

| Property         | Value                                                |
|------------------|------------------------------------------------------|
| Algorithm        | HS256 (HMAC-SHA256)                                  |
| Signing Secret   | `JWT_SECRET` environment variable (mandatory in production, 32+ characters) |
| Default Expiry   | 15 minutes                                           |
| Configurable Via | `JWT_EXPIRES_IN` environment variable (format: `Ns`, `Nm`, `Nh`, `Nd`) |
| Encoding         | Standard JWT (header.payload.signature, base64url)   |

#### Payload Schema

```typescript
interface JwtPayload {
  sub: string;          // userId (CUID)
  org: string;          // organisationId (CUID)
  role: Role;           // User's role at token generation time
  homeOrg?: string;     // Agent's home organisationId (present when switched to client org)
  accessLevel?: string; // Agent's access level on client org (FULL | READ_ONLY | LIMITED)
  iat: number;          // Issued at (Unix timestamp, added by jsonwebtoken library)
  exp: number;          // Expiry (Unix timestamp, added by jsonwebtoken library)
}
```

**Design decisions:**
- Role is included in the payload for fast middleware decisions but is re-validated against the database on every request via user lookup.
- No sensitive data (email, name, financial data) is included in the payload.
- The `homeOrg` claim is present only when an AGENT user has switched to a client organisation context. Its presence triggers the agent authentication path in the middleware.

### 1.2 Refresh Tokens

| Property         | Value                                                |
|------------------|------------------------------------------------------|
| Generation       | `crypto.randomBytes(48)` (384 bits of entropy)       |
| Encoding         | base64url (64 characters)                            |
| Storage          | SHA-256 hash stored in PostgreSQL `refresh_tokens` table |
| Default Expiry   | 7 days                                               |
| Configurable Via | `JWT_REFRESH_EXPIRES_IN` (integer, days)             |
| Rotation Policy  | **Not rotated** on refresh; same token valid for full expiry window |

#### Database Schema (RefreshToken)

```
refresh_tokens
  id              String    @id @default(cuid())
  userId          String
  organisationId  String
  tokenHash       String    @unique       -- SHA-256 hex digest
  expiresAt       DateTime  @db.Timestamptz
  revokedAt       DateTime? @db.Timestamptz
  createdAt       DateTime  @default(now()) @db.Timestamptz

  @@index([userId])
  @@index([expiresAt])
```

**Token hashing**: The raw refresh token is never stored in the database. On creation, `crypto.createHash('sha256').update(token).digest('hex')` produces the stored hash. On refresh/logout, the same hash operation is performed on the submitted token to locate the database record.

---

## 2. Password Security

| Property         | Value                                                |
|------------------|------------------------------------------------------|
| Hash Algorithm   | bcrypt (via `bcryptjs`)                              |
| Salt Rounds      | 12 (`BCRYPT_SALT_ROUNDS = 12`)                       |
| Minimum Length    | Enforced by Zod schema validation at API layer       |
| Storage Column   | `users.passwordHash` (nullable, null for system users)|

### 2.1 Email Uniqueness

Email uniqueness is enforced **globally** across all organisations using raw SQL that bypasses tenant isolation:

```sql
SELECT COUNT(*) as count FROM users WHERE email = $1
```

This is necessary because:
1. The tenant isolation middleware would filter by `organisationId`, but during signup no tenant context exists yet.
2. A user's email must be unique across the entire platform, not just within a single organisation.

### 2.2 Login Credential Verification

Login uses a raw SQL query to bypass tenant isolation (no tenant context during login):

```sql
SELECT id, email, "passwordHash", role, "organisationId"
FROM users WHERE email = $1 LIMIT 1
```

The retrieved `passwordHash` is compared using `bcrypt.compare(submittedPassword, storedHash)`. On mismatch, a generic "Invalid email or password" error is returned (preventing user enumeration).

---

## 3. Production vs Development Modes

### 3.1 Production Mode (`NODE_ENV=production`)

| Aspect                    | Behaviour                                                    |
|---------------------------|--------------------------------------------------------------|
| JWT authentication        | **Mandatory**. Bearer token required on all non-public endpoints. |
| Header-based auth         | **Programmatically disabled**. Returns 401 with message: "Header-based authentication is disabled in production." |
| `JWT_SECRET` requirement  | **Server refuses to start** if `JWT_SECRET` is not configured. |
| Sentry error tracking     | Enabled with 10% sampling rate (`tracesSampleRate: 0.1`)     |

### 3.2 Development/Test Mode (`NODE_ENV !== production`)

| Aspect                    | Behaviour                                                    |
|---------------------------|--------------------------------------------------------------|
| JWT authentication        | Preferred. Attempted first when `Authorization: Bearer` header is present. |
| Header-based auth         | **Fallback allowed**. `X-Organisation-Id` + `X-User-Id` (or `X-Test-Org-Id` + `X-Test-User-Id`) headers accepted when no Bearer token is present. |
| `JWT_SECRET` requirement  | Optional. Warning logged if not configured. Falls through to header-based auth. |
| Sentry error tracking     | Enabled with 100% sampling rate (`tracesSampleRate: 1.0`)    |

---

## 4. Public Endpoints

The following endpoints skip authentication entirely:

| Endpoint                | Method  | Purpose                        |
|-------------------------|---------|--------------------------------|
| `/health`               | GET     | Liveness probe                 |
| `/health/ready`         | GET     | Readiness probe                |
| `/v1/auth/signup`       | POST    | User registration              |
| `/v1/auth/login`        | POST    | User authentication            |
| `/v1/auth/refresh`      | POST    | Token refresh                  |
| `/v1/auth/logout`       | POST    | Token revocation               |
| Any endpoint            | OPTIONS | CORS preflight                 |

---

## 5. Token Lifecycle

```
  [User Action]           [Tokens Issued]              [Token State]
  ============           ================             ===============

  Signup        ---->    Access Token (15m)            Active
                         Refresh Token (7d)            Active, hash stored

  Login         ---->    Access Token (15m)            Active
                         Refresh Token (7d)            Active, hash stored

  API Request   ---->    (none issued)                 Access token verified,
                                                       user lookup confirms validity

  Refresh       ---->    New Access Token (15m)        Old access token may still
                                                       be valid until expiry;
                                                       Refresh token NOT rotated

  Logout        ---->    (none issued)                 Refresh token marked
                                                       revokedAt = now()
```

---

## 6. Authentication Flows

### 6.1 Signup Flow

```
  Client                    API Gateway                    PostgreSQL
    |                           |                              |
    | POST /v1/auth/signup      |                              |
    | {orgName, email, password}|                              |
    |-------------------------->|                              |
    |                           | Raw SQL: check email unique  |
    |                           |----------------------------->|
    |                           |       count result           |
    |                           |<-----------------------------|
    |                           |                              |
    |                           | [if count > 0: 409 Conflict] |
    |                           |                              |
    |                           | bcrypt.hash(password, 12)    |
    |                           |  (CPU-bound, ~250ms)         |
    |                           |                              |
    |                           | BEGIN TRANSACTION            |
    |                           |----------------------------->|
    |                           | INSERT organisation          |
    |                           |----------------------------->|
    |                           | INSERT user (OWNER role)     |
    |                           |----------------------------->|
    |                           | COMMIT                       |
    |                           |<-----------------------------|
    |                           |                              |
    |                           | jwt.sign(payload, secret)    |
    |                           | crypto.randomBytes(48)       |
    |                           | sha256(refreshToken)         |
    |                           |                              |
    |                           | INSERT refresh_token (hash)  |
    |                           |----------------------------->|
    |                           |                              |
    | 200 {user, org, tokens}   |                              |
    |<--------------------------|                              |
```

**Notes:**
- The first user in an organisation always receives the OWNER role.
- Organisation and user creation are transactional (both succeed or both fail).
- The refresh token hash is stored separately (not in the transaction) because the token pair generation happens after the transaction commits.

### 6.2 Login Flow

```
  Client                    API Gateway                    PostgreSQL
    |                           |                              |
    | POST /v1/auth/login       |                              |
    | {email, password}         |                              |
    |-------------------------->|                              |
    |                           | Raw SQL: lookup user by email|
    |                           |----------------------------->|
    |                           |  {id, email, passwordHash,   |
    |                           |   role, organisationId}      |
    |                           |<-----------------------------|
    |                           |                              |
    |                           | [if no user: 401]            |
    |                           | [if no passwordHash: 401]    |
    |                           |                              |
    |                           | bcrypt.compare(password,     |
    |                           |   storedHash)                |
    |                           |                              |
    |                           | [if mismatch: 401            |
    |                           |  "Invalid email or password"]|
    |                           |                              |
    |                           | SELECT organisation          |
    |                           |  WHERE id = user.orgId       |
    |                           |----------------------------->|
    |                           |<-----------------------------|
    |                           |                              |
    |                           | jwt.sign(payload, secret)    |
    |                           | crypto.randomBytes(48)       |
    |                           | sha256(refreshToken)         |
    |                           |                              |
    |                           | INSERT refresh_token (hash)  |
    |                           |----------------------------->|
    |                           |                              |
    | 200 {user, org, tokens}   |                              |
    |<--------------------------|                              |
```

**Notes:**
- Login uses raw SQL to bypass tenant isolation (no tenant context exists pre-authentication).
- The error message is intentionally generic ("Invalid email or password") to prevent user enumeration.
- Each login creates a new refresh token (old tokens remain valid until expiry or explicit revocation).

### 6.3 Token Refresh Flow

```
  Client                    API Gateway                    PostgreSQL
    |                           |                              |
    | POST /v1/auth/refresh     |                              |
    | {refreshToken}            |                              |
    |-------------------------->|                              |
    |                           | sha256(refreshToken)         |
    |                           |                              |
    |                           | SELECT refresh_token         |
    |                           |  WHERE tokenHash = hash      |
    |                           |----------------------------->|
    |                           |<-----------------------------|
    |                           |                              |
    |                           | [if not found: 401]          |
    |                           | [if revokedAt set: 401]      |
    |                           | [if expiresAt < now: 401]    |
    |                           |                              |
    |                           | SELECT user WHERE id = stored|
    |                           |  .userId                     |
    |                           |----------------------------->|
    |                           |  {id, role, organisationId}  |
    |                           |<-----------------------------|
    |                           |                              |
    |                           | jwt.sign(newPayload, secret) |
    |                           |  (fresh role from DB)        |
    |                           |                              |
    | 200 {accessToken}         |                              |
    |<--------------------------|                              |
```

**Notes:**
- The refresh token is NOT rotated. The same refresh token remains valid for its full 7-day window.
- The user's current role is fetched from the database on refresh, ensuring role changes take effect within 15 minutes (the access token expiry window).
- Only a new access token is returned (the existing refresh token continues to be used).

### 6.4 Logout Flow

```
  Client                    API Gateway                    PostgreSQL
    |                           |                              |
    | POST /v1/auth/logout      |                              |
    | {refreshToken}            |                              |
    |-------------------------->|                              |
    |                           | sha256(refreshToken)         |
    |                           |                              |
    |                           | UPDATE refresh_tokens        |
    |                           |  SET revokedAt = NOW()       |
    |                           |  WHERE tokenHash = hash      |
    |                           |   AND revokedAt IS NULL      |
    |                           |----------------------------->|
    |                           |<-----------------------------|
    |                           |                              |
    | 200 {message: "ok"}       |                              |
    |<--------------------------|                              |
```

**Notes:**
- Logout revokes the refresh token by setting `revokedAt`. The access token remains valid until its 15-minute expiry (stateless JWT, no server-side revocation list).
- The `updateMany` pattern is used to handle the case where the token is already revoked (idempotent).

### 6.5 Agent Multi-Org Switch Flow

```
  Agent Client              API Gateway                    PostgreSQL
    |                           |                              |
    | POST /v1/organisations/   |                              |
    |   switch/:targetOrgId     |                              |
    | Authorization: Bearer JWT |                              |
    |-------------------------->|                              |
    |                           | Verify JWT (standard auth)   |
    |                           |                              |
    |                           | [if role != AGENT: 403]      |
    |                           |                              |
    |                           | [if targetOrgId == homeOrg:  |
    |                           |  issue normal JWT, return]   |
    |                           |                              |
    |                           | SELECT agent_client_access   |
    |                           |  WHERE agentOrgId = homeOrg  |
    |                           |   AND clientOrgId = target   |
    |                           |   AND revokedAt IS NULL      |
    |                           |   AND (expiresAt IS NULL     |
    |                           |    OR expiresAt > NOW())     |
    |                           |----------------------------->|
    |                           |<-----------------------------|
    |                           |                              |
    |                           | [if no access record: 403    |
    |                           |  "No active access"]         |
    |                           |                              |
    |                           | generateAccessToken(         |
    |                           |   userId, targetOrgId, role, |
    |                           |   {homeOrg, accessLevel})    |
    |                           |                              |
    |                           | Emit AuditLog: ORG_SWITCH   |
    |                           |  in client org context       |
    |                           |----------------------------->|
    |                           |                              |
    | 200 {accessToken,         |                              |
    |  organisation: {...}}     |                              |
    |<--------------------------|                              |
```

**Auth middleware handling of switched JWT:**

When the auth middleware encounters a JWT with `homeOrg` claim:

1. Detects `homeOrg` is present and differs from `org` (agent is on client org).
2. Uses **raw SQL** to look up the user in their home org (bypasses tenant isolation that would filter by client org).
3. Validates that the user exists and belongs to `homeOrg`.
4. Sets tenant context to `org` (the client org) for all subsequent Prisma queries.
5. Sets access level from `accessLevel` JWT claim via `setAccessLevel()`.
6. Populates `request.auth` with `homeOrgId` and `accessLevel` properties.

This ensures the agent operates within the client org's data scope while their identity is verified against their home organisation.

---

## 7. Auth Middleware Processing Order

The authentication middleware (`authMiddleware`) processes requests in the following order:

```
  Request Arrives
       |
       v
  [1] Is public path?  (/health, /health/ready)
       |-- Yes --> Skip auth, proceed
       |-- No  --> continue
       v
  [2] Is CORS preflight?  (OPTIONS method)
       |-- Yes --> Skip auth, proceed
       |-- No  --> continue
       v
  [3] Is public auth route?  (/v1/auth/signup, /login, /refresh, /logout)
       |-- Yes --> Skip auth, proceed
       |-- No  --> continue
       v
  [4] Has "Authorization: Bearer" header?
       |-- Yes --> [5] Is JWT_SECRET configured?
       |              |-- Yes --> [6] Verify JWT
       |              |              |-- Valid --> [7] Check homeOrg claim
       |              |              |              |-- Agent switched --> Raw SQL user lookup
       |              |              |              |                     Set tenant to client org
       |              |              |              |                     Set access level
       |              |              |              |-- Normal user --> Set tenant context
       |              |              |              |                   Prisma user lookup
       |              |              |              v
       |              |              |           Populate request.auth, proceed
       |              |              |
       |              |              |-- Invalid --> 401 "Invalid or expired token"
       |              |
       |              |-- No --> Fall through to header auth
       |
       |-- No --> continue
       v
  [8] Is production mode?
       |-- Yes --> 401 "Bearer token required"
       |-- No  --> continue
       v
  [9] Has X-Organisation-Id + X-User-Id headers?
       |-- Yes --> Set tenant context
       |           Lookup user + org in database
       |           Populate request.auth, proceed
       |
       |-- No --> 401 "Missing authentication"
```

---

## 8. Security Configuration

### 8.1 Environment Variables

| Variable                  | Required (Prod) | Default     | Description                              |
|---------------------------|-----------------|-------------|------------------------------------------|
| `JWT_SECRET`              | Yes             | (none)      | HMAC-SHA256 signing key (32+ chars)      |
| `JWT_EXPIRES_IN`          | No              | `15m`       | Access token lifetime (e.g., `15m`, `1h`)|
| `JWT_REFRESH_EXPIRES_IN`  | No              | `7` (days)  | Refresh token lifetime in days           |
| `BCRYPT_SALT_ROUNDS`      | No              | `12`        | bcrypt cost factor (compile-time)        |
| `NODE_ENV`                | Yes             | (none)      | `production` disables header auth        |
| `EVIDENCE_SIGNING_KEY`    | No              | (generated) | Ed25519 private key for evidence signing |
| `CONNECTOR_ENCRYPTION_KEY`| No              | (generated) | AES-256-GCM key for credential encryption|

### 8.2 Token Security Properties

| Property                        | Access Token | Refresh Token |
|---------------------------------|-------------|---------------|
| Type                            | JWT (signed)| Opaque (random bytes) |
| Size                            | ~300 bytes  | 64 characters (base64url) |
| Entropy                         | N/A (signed)| 384 bits      |
| Server-side storage             | None        | SHA-256 hash  |
| Revocation mechanism            | Expiry only | Explicit (`revokedAt`) |
| Survives server restart         | Yes (stateless) | Yes (database) |
| Contains user identity          | Yes (sub, org, role) | No (opaque) |
| Rotated on refresh              | Yes (new token) | No (same token) |

---

## Document Control

| Version | Date       | Author         | Changes                       |
|---------|------------|----------------|-------------------------------|
| 1.10.0  | 2026-02-13 | Security Team  | Initial authentication model  |
