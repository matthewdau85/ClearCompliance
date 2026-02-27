# Cryptographic Controls Policy

## ClearCompliance (APGMS) Cryptographic Controls Policy

| Field              | Value                                   |
|--------------------|-----------------------------------------|
| **Document ID**    | CCP-001                                 |
| **Version**        | 1.0                                     |
| **Classification** | Internal                                |
| **Owner**          | CISO                                    |
| **Codebase**       | v1.41.0                                 |
| **Last Verified**  | 25 February 2026                        |
| **Review Cycle**   | Annual (or on material crypto change)   |

---

## 1. Purpose

This policy defines the approved cryptographic algorithms, key management lifecycle, and operational controls for the ClearCompliance platform (branded APGMS -- Australian Pay & GST Management System). It exists to satisfy:

- **ISO 27001:2022 Annex A.8.24** -- Use of cryptography
- **SOC 2 CC6.1** -- Logical access security (encryption of sensitive data)
- **SOC 2 CC6.7** -- Restriction and management of encryption keys
- **ATO Digital Service Provider (DSP) Operational Security Framework (OSF)** -- cryptographic requirements for lodgment and TFN protection

All developers, operators, and third-party integrators who handle cryptographic material within ClearCompliance MUST comply with this policy.

---

## 2. Scope

This policy applies to:

- All cryptographic operations in application code (`apps/`, `packages/`)
- Infrastructure-level encryption (AWS RDS, S3, KMS, TLS)
- Key material stored in environment variables, secrets managers, and databases
- Third-party connector authentication (Xero, ATO SBR, banking APIs)
- Evidence pack signing and integrity verification
- Authentication tokens (JWT, refresh tokens, regulator tokens, M2M tokens)
- MFA secret storage and recovery code management

---

## 3. Approved Algorithms

### 3.1 Approved Algorithm Table

| Purpose                        | Approved Algorithm           | Key/Hash Size   | Notes                                              |
|--------------------------------|------------------------------|------------------|----------------------------------------------------|
| Symmetric encryption           | AES-256-GCM                  | 256-bit key      | Authenticated encryption with random IV per operation |
| Password hashing               | bcrypt                       | Cost factor 12   | Adaptive work factor; cost 10 for MFA recovery codes |
| Integrity hashing              | SHA-256                      | 256-bit digest   | Used for hash chains, file checksums, token hashing |
| Digital signatures (evidence)  | Ed25519                      | 256-bit key      | Deterministic signatures; PKCS#8/SPKI DER encoding  |
| Digital signatures (ATO M2M)   | RSA-SHA256 (RS256)           | 2048-bit minimum | ATO myGovID M2M JWT assertion signing               |
| Message authentication         | HMAC-SHA256                  | 256-bit key min  | Webhook signature verification (Xero, ATO)          |
| Access token signing           | HS256 (HMAC-SHA256)          | 256-bit key min  | JWT access tokens via jsonwebtoken library           |
| Key exchange / transit         | TLS 1.2+                     | ECDHE preferred  | All client-server and server-server communication   |
| Data at rest (database)        | AES-256                      | 256-bit key      | AWS RDS encryption, managed by AWS KMS              |
| Data at rest (object storage)  | AES-256 (SSE-S3 / SSE-KMS)  | 256-bit key      | S3 server-side encryption for evidence packs        |
| Random number generation       | Node.js `crypto.randomBytes` | N/A              | CSPRNG; used for tokens, IVs, recovery codes        |

### 3.2 Prohibited Algorithms

The following algorithms and practices are PROHIBITED in ClearCompliance:

| Prohibited                     | Reason                                                   | Alternative               |
|--------------------------------|----------------------------------------------------------|---------------------------|
| MD5                            | Collision attacks demonstrated; not collision-resistant   | SHA-256                   |
| SHA-1                          | Collision attacks practical since 2017                   | SHA-256                   |
| DES / 3DES                     | Insufficient key length; NIST deprecated                 | AES-256-GCM               |
| AES-ECB                        | No diffusion; identical plaintext blocks produce identical ciphertext | AES-256-GCM     |
| AES-CBC without HMAC           | Vulnerable to padding oracle attacks                     | AES-256-GCM               |
| RSA PKCS#1 v1.5 encryption     | Bleichenbacher attack vulnerability                      | RSA-OAEP or Ed25519       |
| RSA keys < 2048 bits           | Insufficient security margin                             | RSA-2048+ or Ed25519      |
| Static / hardcoded IVs         | Destroys GCM security guarantees                         | Random IV per encryption  |
| TLS 1.0 / 1.1                  | POODLE, BEAST, and other protocol-level attacks          | TLS 1.2+                  |
| SSLv3                          | POODLE vulnerability                                     | TLS 1.2+                  |
| Custom/proprietary ciphers     | Unvetted designs lack assurance                          | NIST/IETF approved only   |
| bcrypt cost < 10               | Insufficient computational cost for modern hardware      | bcrypt cost >= 10         |
| Plain text password storage    | Trivially compromised                                    | bcrypt                    |

---

## 4. Cryptographic Inventory

The following table enumerates every cryptographic operation in the v1.41.0 codebase with exact file references.

### 4.1 Symmetric Encryption (AES-256-GCM)

| Use Case                    | File                                                                       | Details                                                                                   |
|-----------------------------|----------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|
| Connector credential encryption | `packages/shared/src/utils/encryption.ts`                              | `encryptSecret()` / `decryptSecret()`: Random 16-byte IV, 16-byte auth tag, base64 output |
| Connector credential service    | `apps/api-gateway/src/services/connectorCredentialService.ts`          | Uses `encryptSecret()` from shared; key from `CONNECTOR_SECRET_KEY` env var               |
| MFA TOTP secret encryption      | `apps/api-gateway/src/services/mfaService.ts` (lines 374-394)         | `encrypt()` / `decrypt()`: Random 12-byte IV, separate auth tag, hex encoding; key from `MFA_ENCRYPTION_KEY` |
| TFN encryption at rest          | `apps/api-gateway/src/services/tfnService.ts`                          | Delegates to `encryptSecret()` from shared; key from `TFN_ENCRYPTION_KEY` or `CONNECTOR_SECRET_KEY` |

### 4.2 Hashing (SHA-256)

| Use Case                         | File                                                                    | Details                                                            |
|----------------------------------|-------------------------------------------------------------------------|--------------------------------------------------------------------|
| Core SHA-256 utility             | `packages/shared/src/utils/hash.ts`                                     | `sha256()`: hex digest; `sha256CanonicalJson()`: canonical JSON then hash |
| Audit log hash chain             | `packages/shared/src/utils/hash.ts`                                     | `computeEventHash()`: chains events via `sha256(canonicalJson({...eventFields, prevHash}))` |
| Refresh token hashing            | `apps/api-gateway/src/services/authService.ts` (line 486)              | `hashToken()`: SHA-256 hex of opaque refresh token before DB storage |
| Regulator token hashing          | `apps/api-gateway/src/services/regulatorTokenService.ts`               | SHA-256 hex of issued token; only hash stored in DB                |
| Evidence pack file checksums     | `apps/api-gateway/src/services/evidenceService.ts` (lines 326-346)     | SHA-256 of each file in manifest for tamper detection              |
| Evidence pack root hash          | `apps/api-gateway/src/services/evidenceService.ts` (line 128)          | `sha256(canonicalJson({periodId, entries, balances}))`             |
| Evidence storage integrity       | `apps/api-gateway/src/services/evidenceStorageService.ts`              | SHA-256 checksum of stored ZIP archive                             |
| M2M credential fingerprint       | `apps/api-gateway/src/services/m2mCredentialService.ts` (line 69)      | `sha256(privateKeyPem).slice(0, 16)` for audit-safe key ID        |
| Hash chain verification CLI      | `scripts/verify-hash-chain.ts`                                          | Independent re-computation of entire audit log hash chain per org  |
| Snapshot verification CLI        | `scripts/verify-snapshots.ts`                                           | Verifies period snapshot root hashes against ledger data           |

### 4.3 Canonical JSON Serialization

| Use Case                | File                                                           | Details                                                                         |
|-------------------------|----------------------------------------------------------------|---------------------------------------------------------------------------------|
| Deterministic hashing   | `packages/shared/src/utils/canonicalJson.ts`                   | Lexicographic key sort, no whitespace, UTC ISO-8601 dates, no NaN/Infinity      |

### 4.4 Digital Signatures (Ed25519)

| Use Case                    | File                                                          | Details                                                                      |
|-----------------------------|---------------------------------------------------------------|------------------------------------------------------------------------------|
| Key pair generation         | `packages/shared/src/utils/signing.ts`                        | `generateSigningKeyPair()`: PKCS#8 (private) / SPKI (public) DER, base64    |
| Evidence pack signing       | `packages/shared/src/utils/signing.ts`                        | `signData()`: Signs SHA-256 of manifest with Ed25519 private key             |
| Signature verification      | `packages/shared/src/utils/signing.ts`                        | `verifySignature()`: Accepts ED25519 or NONE (unsigned); rejects unknown     |
| Evidence verifier           | `packages/shared/src/evidence/verifier.ts`                    | End-to-end pack verification: file checksums + root hash + signature         |

### 4.5 Digital Signatures (RSA-SHA256)

| Use Case                    | File                                                                  | Details                                                                 |
|-----------------------------|-----------------------------------------------------------------------|-------------------------------------------------------------------------|
| ATO M2M JWT assertion       | `apps/api-gateway/src/services/m2mCredentialService.ts` (lines 320-348) | `buildJwtAssertion()`: RS256 JWT for ATO SBR token exchange           |
| M2M assertion verification  | `apps/api-gateway/src/services/m2mCredentialService.ts` (lines 353-362) | `verifyJwtAssertion()`: RSA-SHA256 verify for testing                 |

### 4.6 Password Hashing (bcrypt)

| Use Case                    | File                                                                  | Details                                          |
|-----------------------------|-----------------------------------------------------------------------|--------------------------------------------------|
| User password hashing       | `apps/api-gateway/src/services/authService.ts` (line 90)             | bcrypt with cost factor 12 (BCRYPT_SALT_ROUNDS)  |
| Password verification       | `apps/api-gateway/src/services/authService.ts` (line 257)            | `bcrypt.compare()` for constant-time comparison  |
| MFA recovery code hashing   | `apps/api-gateway/src/services/mfaService.ts` (line 99)             | bcrypt with cost factor 10 (BCRYPT_ROUNDS)       |
| Recovery code verification  | `apps/api-gateway/src/services/mfaService.ts` (line 325)            | `bcrypt.compare()` for each stored hash          |

### 4.7 HMAC-SHA256 (Message Authentication)

| Use Case                         | File                                                                       | Details                                                                   |
|----------------------------------|----------------------------------------------------------------------------|---------------------------------------------------------------------------|
| ATO webhook signature verification | `apps/api-gateway/src/services/atoCallbackService.ts` (lines 73-81)     | HMAC-SHA256 with `ATO_WEBHOOK_SECRET`; constant-time `timingSafeEqual`    |
| ATO test signature generation      | `apps/api-gateway/src/services/atoCallbackService.ts` (lines 223-227)   | HMAC-SHA256 for development webhook simulation                            |
| Xero webhook verification          | `packages/connectors/src/accounting/xero.ts` (lines 772-781)            | HMAC-SHA256 with Xero webhook key; base64-encoded signature comparison    |

### 4.8 JWT (JSON Web Tokens)

| Use Case                    | File                                                                  | Details                                                                      |
|-----------------------------|-----------------------------------------------------------------------|------------------------------------------------------------------------------|
| Access token signing        | `apps/api-gateway/src/services/authService.ts` (line 460)            | `jwt.sign()` with `JWT_SECRET` (HS256); 15-minute expiry                     |
| Access token verification   | `apps/api-gateway/src/services/authService.ts` (lines 433-448)       | `jwt.verify()` with current + previous secret for rotation                   |
| Standalone verification     | `apps/api-gateway/src/services/authService.ts` (lines 514-531)       | `verifyAccessTokenStandalone()`: dual-secret verify for auth middleware       |
| Auth middleware              | `apps/api-gateway/src/middleware/auth.ts` (line 85)                   | Calls `verifyAccessTokenStandalone()` on Bearer token                        |
| MFA session token           | `apps/api-gateway/src/services/authService.ts` (lines 331-337)       | Short-lived JWT (5 min) with `purpose: 'mfa'` claim                          |

### 4.9 Random Value Generation

| Use Case                    | File                                                                  | Details                                                              |
|-----------------------------|-----------------------------------------------------------------------|----------------------------------------------------------------------|
| Refresh token generation    | `apps/api-gateway/src/services/authService.ts` (line 467)            | `crypto.randomBytes(48).toString('base64url')` -- 384 bits entropy   |
| Refresh token rotation      | `apps/api-gateway/src/services/authService.ts` (line 362)            | `crypto.randomBytes(32).toString('hex')` -- 256 bits entropy         |
| Regulator token generation  | `apps/api-gateway/src/services/regulatorTokenService.ts`             | `randomBytes(32)` with `rgtr_` prefix -- 256 bits entropy            |
| MFA recovery codes          | `apps/api-gateway/src/services/mfaService.ts` (lines 396-404)       | `crypto.randomBytes(10)` per code, 8 codes, hex, uppercase           |
| AES-GCM IV generation       | `packages/shared/src/utils/encryption.ts` (line 29)                  | `randomBytes(16)` -- fresh IV per encryption                         |
| MFA AES-GCM IV generation   | `apps/api-gateway/src/services/mfaService.ts` (line 376)            | `crypto.randomBytes(12)` -- 96-bit IV for GCM                        |
| M2M JWT JTI                  | `apps/api-gateway/src/services/m2mCredentialService.ts` (line 333)  | `crypto.randomUUID()` for JWT unique identifier                      |

### 4.10 Infrastructure-Level Encryption

| Use Case                          | Technology             | Details                                                    |
|-----------------------------------|------------------------|------------------------------------------------------------|
| Database encryption at rest       | AWS RDS (AES-256)      | Transparent data encryption via AWS-managed KMS keys       |
| Object storage encryption         | AWS S3 SSE (AES-256)   | Server-side encryption for evidence pack archives          |
| Key management                    | AWS KMS                | Envelope encryption; automatic key rotation available      |
| Transit encryption                | TLS 1.2+               | All API endpoints, database connections (Prisma SSL), S3   |
| Prisma database connection        | SSL/TLS                | `?sslmode=require` on PostgreSQL connection string         |

---

## 5. Key Management Lifecycle

### 5.1 Key Generation

| Key                            | Generation Method                                                | Minimum Entropy   |
|--------------------------------|------------------------------------------------------------------|--------------------|
| `CONNECTOR_SECRET_KEY`         | `openssl rand -hex 32` (256-bit)                                 | 256 bits           |
| `MFA_ENCRYPTION_KEY`           | `openssl rand -hex 32` (256-bit)                                 | 256 bits           |
| `TFN_ENCRYPTION_KEY`           | `openssl rand -hex 32` (256-bit)                                 | 256 bits           |
| `JWT_SECRET`                   | `openssl rand -base64 48` (384-bit)                              | 384 bits           |
| `JWT_SECRET_PREVIOUS`          | Same as `JWT_SECRET` (used during rotation)                      | 384 bits           |
| `EVIDENCE_SIGNING_KEY`         | `generateSigningKeyPair()` from `@clearcompliance/shared`        | 256 bits (Ed25519) |
| `ATO_WEBHOOK_SECRET`           | Provided by ATO during DSP registration                          | 256 bits minimum   |
| `XERO_WEBHOOK_KEY`             | Provided by Xero Developer Portal                                | Per Xero spec      |
| M2M DSP private key            | RSA 2048+ keypair generated per ATO myGovID M2M specification    | 2048 bits minimum  |
| AWS KMS keys                   | AWS-managed key generation                                       | 256 bits (AES)     |

All keys MUST be generated using cryptographically secure random number generators (CSPRNG). The use of `Math.random()` or any non-cryptographic PRNG for key material is strictly prohibited.

### 5.2 Key Storage

| Key                            | Storage Location                                        | Access Control                          |
|--------------------------------|---------------------------------------------------------|-----------------------------------------|
| `CONNECTOR_SECRET_KEY`         | Environment variable / AWS Secrets Manager              | Application runtime only                |
| `MFA_ENCRYPTION_KEY`           | Environment variable / AWS Secrets Manager              | Application runtime only                |
| `TFN_ENCRYPTION_KEY`           | Environment variable / AWS Secrets Manager              | Application runtime only                |
| `JWT_SECRET`                   | Environment variable / AWS Secrets Manager              | Application runtime only                |
| `EVIDENCE_SIGNING_KEY`         | Environment variable / AWS Secrets Manager              | Application runtime only                |
| `ATO_WEBHOOK_SECRET`           | Environment variable / AWS Secrets Manager              | Application runtime only                |
| Encrypted connector credentials | Database (`ConnectorCredential.encryptedSecret`)       | Decrypted only on authorised API calls  |
| Encrypted MFA TOTP secrets     | Database (`MfaSecret.encryptedSecret`, `.iv`, `.authTag`) | Decrypted only during TOTP verification |
| Encrypted TFNs                 | Database (encrypted blob)                               | Decrypted only on authorised, audited access |
| Refresh token hashes           | Database (`RefreshToken.tokenHash`)                     | SHA-256 hash only; plaintext never stored |
| Regulator token hashes         | Database (`RegulatorToken.tokenHash`)                   | SHA-256 hash only; plaintext returned once at issuance |
| bcrypt password hashes         | Database (`User.passwordHash`)                          | One-way hash; plaintext never stored     |
| AWS KMS master keys            | AWS KMS (HSM-backed)                                    | IAM policies; never exported             |

**Storage prohibitions:**
- Keys MUST NOT be committed to source control
- Keys MUST NOT appear in log output
- Keys MUST NOT be included in error messages or API responses
- Keys MUST NOT be stored in plaintext configuration files in production

### 5.3 Key Rotation

#### 5.3.1 JWT Secret Rotation

The `authService.ts` supports zero-downtime JWT secret rotation:

1. Set the new secret as `JWT_SECRET` and copy the old value to `JWT_SECRET_PREVIOUS`
2. Deploy the change -- the auth middleware (`verifyAccessTokenStandalone`) accepts tokens signed with either secret
3. Wait for one full access token TTL (default 15 minutes)
4. Remove `JWT_SECRET_PREVIOUS` to complete rotation

#### 5.3.2 Symmetric Key Rotation (AES-256-GCM)

Rotation of `CONNECTOR_SECRET_KEY`, `MFA_ENCRYPTION_KEY`, or `TFN_ENCRYPTION_KEY` requires re-encryption of all affected records:

1. Generate a new 32-byte hex key
2. Execute a migration script that decrypts each record with the old key and re-encrypts with the new key
3. Update the environment variable to the new key
4. Deploy and verify
5. Securely destroy the old key material after confirming no records use it

[INPUT REQUIRED]: Define whether re-encryption migration runs as a background job or maintenance window procedure.

#### 5.3.3 Ed25519 Evidence Signing Key Rotation

1. Generate a new key pair via `generateSigningKeyPair()`
2. Update `EVIDENCE_SIGNING_KEY` in the environment
3. Record the new public key in the key registry for verifiers
4. Old evidence packs remain verifiable using the old public key stored in each pack's `manifest.json` signature block

### 5.4 Key Destruction

When a key reaches end-of-life:

1. Confirm all data encrypted under the key has been re-encrypted with the successor key (or is no longer needed)
2. Remove the key from all environment variables and secrets managers
3. For AWS KMS keys: schedule key deletion with mandatory waiting period (minimum 7 days)
4. Log the key destruction event in the audit trail
5. Verify no application errors result from key absence

[INPUT REQUIRED]: Define the secure key destruction procedure for local development keys (e.g., credential store wipe, secure delete).

---

## 6. Key Rotation Schedule

| Key / Certificate              | Rotation Frequency                        | Trigger                                    | Owner          |
|--------------------------------|-------------------------------------------|--------------------------------------------|----------------|
| `JWT_SECRET`                   | [INPUT REQUIRED: e.g., 90 days]           | Scheduled + on suspected compromise        | Platform team  |
| `CONNECTOR_SECRET_KEY`         | [INPUT REQUIRED: e.g., 180 days]          | Scheduled + on suspected compromise        | Platform team  |
| `MFA_ENCRYPTION_KEY`           | [INPUT REQUIRED: e.g., 180 days]          | Scheduled + on suspected compromise        | Platform team  |
| `TFN_ENCRYPTION_KEY`           | [INPUT REQUIRED: e.g., 180 days]          | Scheduled + on suspected compromise        | Platform team  |
| `EVIDENCE_SIGNING_KEY`         | [INPUT REQUIRED: e.g., Annually]          | Scheduled + on suspected compromise        | Platform team  |
| `ATO_WEBHOOK_SECRET`           | Per ATO DSP re-registration cycle         | ATO-initiated or on suspected compromise   | Platform team  |
| AWS KMS CMK                    | Annually (auto-rotation enabled)          | AWS-managed automatic rotation             | Cloud ops      |
| TLS certificates               | Before expiry (90-day Let's Encrypt default) | Automated via ACM or certbot            | Cloud ops      |
| M2M DSP private key            | Per ATO credential lifecycle              | ATO-initiated or on key compromise         | Platform team  |
| User passwords (bcrypt)        | Not force-rotated; user-initiated         | User request or compromised credential     | End user       |
| Refresh tokens                 | Rotated on each use (single-use)          | Automatic on `POST /v1/auth/refresh`       | Automatic      |
| Regulator tokens               | Maximum 30-day validity; default 7 days   | Automatic expiry; manual revocation        | Org OWNER      |

---

## 7. Certificate Management

### 7.1 TLS Certificates

| Item                  | Detail                                                           |
|-----------------------|------------------------------------------------------------------|
| Certificate Authority | [INPUT REQUIRED: e.g., AWS Certificate Manager (ACM), Let's Encrypt] |
| Key type              | ECDSA P-256 or RSA 2048+                                        |
| Validity period       | [INPUT REQUIRED: e.g., 90 days (Let's Encrypt) or 13 months (ACM)] |
| Auto-renewal          | Required; alerting on renewal failure                            |
| Revocation            | CRL or OCSP; immediate revocation on private key compromise      |
| Monitoring            | Certificate expiry monitored via [INPUT REQUIRED: monitoring tool, e.g., AWS Config, Datadog] with 30-day and 7-day alerts |

### 7.2 Certificate Pinning

Certificate pinning is NOT implemented at the application layer. TLS trust is delegated to the system certificate store. If certificate pinning becomes required (e.g., for ATO SBR mutual TLS), it will be implemented at the HTTP client level with pin rotation support.

### 7.3 Internal Service Communication

All internal service-to-service communication (API Gateway to PostgreSQL, API Gateway to S3) uses TLS. Prisma database connections enforce `sslmode=require` or `sslmode=verify-full` in production.

---

## 8. Prohibited Practices

The following practices are strictly prohibited. Violations MUST be reported as security incidents.

1. **Hardcoded secrets** -- No cryptographic keys, passwords, or tokens in source code, configuration files committed to version control, or client-side bundles.

2. **Key reuse across environments** -- Production keys MUST NOT be used in development, staging, or test environments. Each environment MUST have independently generated keys.

3. **IV/nonce reuse** -- AES-GCM relies on IV uniqueness. All encryption operations MUST generate a fresh random IV (see `randomBytes()` calls in `encryption.ts` and `mfaService.ts`).

4. **Logging sensitive material** -- Plaintext keys, passwords, tokens, TFNs, or decrypted secrets MUST NOT appear in application logs, error responses, or monitoring dashboards. Only key fingerprints (truncated SHA-256) are permissible for audit purposes.

5. **Disabling TLS verification** -- Setting `NODE_TLS_REJECT_UNAUTHORIZED=0` or `rejectUnauthorized: false` in production is prohibited.

6. **Weak random sources** -- `Math.random()` MUST NOT be used for any security-sensitive value. All random values MUST come from `crypto.randomBytes()`, `crypto.randomUUID()`, or equivalent CSPRNG.

7. **Custom cryptographic implementations** -- All cryptography MUST use Node.js `crypto` module (backed by OpenSSL) or vetted libraries (bcryptjs, jsonwebtoken, @simplewebauthn/server, otplib). Writing custom ciphers, hash functions, or signature schemes is prohibited.

8. **Timing-vulnerable comparisons** -- All secret comparison (HMAC signatures, tokens) MUST use constant-time comparison (`crypto.timingSafeEqual()` or bcrypt.compare). Direct string equality (`===`) on secrets is prohibited.

9. **Storing plaintext passwords or tokens** -- All passwords MUST be bcrypt-hashed. All long-lived tokens (refresh, regulator) MUST be SHA-256-hashed before database storage. The plaintext MUST be returned only once at issuance and never retrievable.

10. **Downgrade attacks** -- TLS 1.0, TLS 1.1, SSLv3, and null cipher suites MUST be disabled on all endpoints. Minimum protocol version is TLS 1.2.

---

## 9. Compliance Mapping

### 9.1 ISO 27001:2022 Annex A Controls

| Control   | Title                          | How Addressed                                                                                     |
|-----------|--------------------------------|---------------------------------------------------------------------------------------------------|
| A.8.24    | Use of cryptography            | This policy; approved algorithm list (Section 3); cryptographic inventory (Section 4)             |
| A.5.33    | Protection of records          | SHA-256 hash chain for audit logs; Ed25519-signed evidence packs; canonical JSON determinism      |
| A.8.3     | Information access restriction | AES-256-GCM encryption of TFNs, connector credentials, MFA secrets; bcrypt password hashing       |
| A.8.5     | Secure authentication          | JWT access tokens; bcrypt passwords; MFA (TOTP + WebAuthn); account lockout after 5 failures     |
| A.8.9     | Configuration management       | Zod-validated config schema; encryption keys validated at startup (`validateEncryptionKey()`)      |
| A.8.20    | Network security               | TLS 1.2+ for all transit; Prisma SSL; HTTPS-only API endpoints                                    |
| A.8.25    | Secure development lifecycle   | Prohibited algorithms list; code review; automated tests for crypto operations                    |

### 9.2 SOC 2 Trust Services Criteria

| Criteria  | Title                                   | How Addressed                                                                    |
|-----------|-----------------------------------------|----------------------------------------------------------------------------------|
| CC6.1     | Logical and physical access controls    | Encryption at rest (AES-256-GCM, RDS encryption); RBAC; JWT auth                |
| CC6.7     | Restriction of encryption keys          | Key storage in env vars / Secrets Manager; no source control; access logging     |

### 9.3 ATO DSP OSF

| Requirement                         | How Addressed                                                                 |
|-------------------------------------|-------------------------------------------------------------------------------|
| TFN protection (Taxation Admin Act) | AES-256-GCM encryption; audit-logged decryption; masked display              |
| SBR submission integrity            | HMAC-SHA256 webhook verification; RS256 M2M JWT assertions                   |
| Evidence retention (5 years)        | Ed25519-signed evidence packs; SHA-256 file checksums; hash chain integrity  |

---

## 10. Relationship to Other Documents

| Document                                         | Relationship                                                        |
|--------------------------------------------------|---------------------------------------------------------------------|
| `docs/governance/access-policy.md`               | Defines RBAC roles that control access to encrypted data            |
| `docs/governance/data-retention-policy.md`        | Defines retention periods for encrypted evidence packs and audit logs |
| `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` | Procedures for responding to key compromise or crypto failures |
| `docs/governance/cloud-security-policy.md`        | AWS KMS, RDS encryption, S3 SSE configuration requirements         |
| `docs/governance/secure-sdlc-policy.md`           | Code review requirements for crypto changes; prohibited patterns    |
| `docs/governance/change-management.md`            | Change approval process for key rotation and algorithm changes      |
| `docs/governance/security-architecture.md`        | Architecture-level view of encryption boundaries and trust zones    |
| `docs/governance/vendor-management-policy.md`     | Security requirements for third-party crypto libraries              |
| `docs/CRYPTO_CANONICALIZATION.md`                 | Authoritative spec for canonical JSON serialization rules           |
| `packages/shared/src/config/schema.ts`            | Zod schema enforcing key format validation at startup               |

---

## 11. Exceptions

Any deviation from this policy requires:

1. A written exception request documenting the business justification, risk assessment, and compensating controls
2. Approval by the CISO (or delegated security lead)
3. A defined expiry date for the exception (maximum 12 months)
4. Entry in the risk treatment plan (`docs/governance/risk-treatment-plan.md`)
5. Review at the next scheduled management review

---

## 12. Enforcement

Violations of this policy may result in:

- Immediate reversion of non-compliant code changes
- Security incident classification per `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md`
- For repeated or intentional violations: disciplinary action per `docs/governance/employee-handbook.md`

Automated enforcement mechanisms include:
- Zod config schema validation at application startup (rejects missing or malformed keys)
- CI pipeline checks for hardcoded secrets (e.g., git-secrets, gitleaks)
- Code review checklist items for cryptographic changes

---

## 13. Review History

| Version | Date             | Author              | Changes                                                  |
|---------|------------------|----------------------|----------------------------------------------------------|
| 1.0     | 25 February 2026 | [INPUT REQUIRED]     | Initial release aligned with codebase v1.41.0            |

---

*This document is classified as Internal. Distribution outside ClearCompliance requires CISO approval.*
