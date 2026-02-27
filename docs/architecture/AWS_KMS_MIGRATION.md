# AWS KMS Envelope Encryption Migration

| Field | Value |
|---|---|
| **Document ID** | KMS-001 |
| **Version** | 1.0 |
| **Date** | 28 February 2026 |
| **Classification** | Confidential |
| **Owner** | Security Engineering |
| **Status** | Planned (B2) |
| **Review Cycle** | Quarterly or on architecture change |

---

## 1. Purpose

This document defines the migration architecture from application-managed AES-256-GCM encryption to AWS Key Management Service (KMS) envelope encryption. The migration improves key management security, enables automatic rotation, and provides CloudTrail audit logging of all cryptographic operations.

This migration supports:
- SOC 2 CC6 (Logical Access Controls) -- centralised key management
- ISO 27001 A.8.24 (Use of Cryptography) -- hardware-backed key storage
- ATO DSP OSF SEC-02 (Data Protection) -- encryption key governance
- Privacy Act 1988, APP 11 (Security of Personal Information) -- encryption at rest

---

## 2. Current State

### 2.1 Encryption Implementation

The platform uses application-level AES-256-GCM encryption implemented in `packages/shared/src/utils/encryption.ts`:

```
Algorithm:  AES-256-GCM
Key size:   256 bits (32 bytes, provided as 64-character hex string)
IV:         16 bytes, randomly generated per encryption operation
Auth tag:   16 bytes (GCM authentication tag)
Output:     Base64(IV + AuthTag + Ciphertext)
```

### 2.2 Encryption Key Sources

| Environment Variable | Purpose | Used By |
|---|---|---|
| `CONNECTOR_SECRET_KEY` | Connector OAuth credentials, M2M credentials | `ConnectorCredentialService`, `M2MCredentialService` |
| `TFN_ENCRYPTION_KEY` | Tax File Number encryption (falls back to `CONNECTOR_SECRET_KEY`) | `TfnService` |

### 2.3 Encrypted Data Inventory

| Data Type | Model / Field | Service | Sensitivity |
|---|---|---|---|
| Connector OAuth secrets | `ConnectorCredential.encryptedSecret` | `ConnectorCredentialService` | RESTRICTED |
| ATO SBR M2M private keys | `ConnectorCredential.encryptedSecret` (name: `ato-sbr-m2m`) | `M2MCredentialService` | RESTRICTED |
| Employee Tax File Numbers | `Employee.tfnEncrypted` | `TfnService` | RESTRICTED |
| MFA TOTP secrets | `MfaSecret.encryptedSecret` | `MfaService` | RESTRICTED |

### 2.4 Current Limitations

| Limitation | Risk |
|---|---|
| Key material exists in plaintext in environment variables | Container memory dump or env leak exposes all encrypted data |
| No automatic key rotation | Manual rotation requires application redeployment and re-encryption |
| No hardware security module | Key material in software memory, not protected by HSM |
| No audit trail of key usage | Cannot track which keys were used when, or by whom |
| Single key for all tenants | Compromise of one key exposes all tenants' data |

---

## 3. Target Architecture

### 3.1 AWS KMS Envelope Encryption

Envelope encryption separates the Customer Master Key (CMK) from the Data Encryption Keys (DEKs) used to encrypt actual data. The CMK never leaves the KMS HSM boundary; it is used only to encrypt and decrypt DEKs.

**Key hierarchy:**

```
AWS KMS HSM (ap-southeast-2)
  |
  +-- CMK: clearcompliance/data-encryption (symmetric, AES-256)
        |
        +-- DEK (per-tenant, per-purpose)
        |     Plaintext DEK encrypts data locally
        |     Encrypted DEK stored alongside ciphertext
        |
        +-- DEK (per-tenant, per-purpose)
              ...
```

### 3.2 Architecture Diagram

```
                         ENCRYPT FLOW
                         ============

  +-------------------+          +------------------+
  |   API Gateway     |  (1)     |   AWS KMS        |
  |   (ECS Fargate)   +--------->|   (ap-southeast-2)|
  |                   |  Generate|                  |
  |                   |  DataKey |   CMK: alias/     |
  |                   |<---------+   clearcompliance |
  |                   |  (2)     |   /data-encryption|
  |  Returns:         |          +------------------+
  |  - Plaintext DEK  |
  |  - Encrypted DEK  |
  |                   |
  |  (3) Encrypt data |
  |  with plaintext   |
  |  DEK (AES-256-GCM)|
  |                   |
  |  (4) Discard      |
  |  plaintext DEK    |
  |  from memory      |
  |                   |
  |  (5) Store:       |          +------------------+
  |  [encrypted DEK]  +--------->|   PostgreSQL      |
  |  [IV + AuthTag +  |          |   (RDS)           |
  |   ciphertext]     |          |                  |
  +-------------------+          +------------------+


                         DECRYPT FLOW
                         ============

  +-------------------+          +------------------+
  |   API Gateway     |  (1)     |   PostgreSQL      |
  |   (ECS Fargate)   |<---------+   (RDS)           |
  |                   | Retrieve |                  |
  |  encrypted DEK +  | record   +------------------+
  |  ciphertext       |
  |                   |
  |  (2) Send         |          +------------------+
  |  encrypted DEK    +--------->|   AWS KMS        |
  |  to KMS Decrypt   |          |   (ap-southeast-2)|
  |                   |<---------+                  |
  |  (3) Receive      |  Returns |   CMK decrypts   |
  |  plaintext DEK    |  plain   |   the DEK        |
  |                   |  DEK     +------------------+
  |  (4) Decrypt data |
  |  with plaintext   |
  |  DEK (AES-256-GCM)|
  |                   |
  |  (5) Discard      |
  |  plaintext DEK    |
  |  from memory      |
  +-------------------+
```

### 3.3 Per-Tenant Key Isolation

Each organisation receives its own DEK, generated via `GenerateDataKey`. The encrypted DEK is stored in a new `EncryptionKey` table:

```
model EncryptionKey {
  id               String   @id @default(cuid())
  organisationId   String
  purpose          String   // "CONNECTOR_CRED" | "TFN" | "MFA"
  encryptedDek     String   // Base64-encoded KMS-encrypted DEK
  keyVersion       Int      @default(1)
  kmsKeyArn        String   // ARN of the CMK used
  algorithm        String   @default("AES-256-GCM")
  createdAt        DateTime @default(now())
  rotatedAt        DateTime?

  organisation     Organisation @relation(fields: [organisationId], references: [id])

  @@unique([organisationId, purpose, keyVersion])
  @@index([organisationId])
}
```

### 3.4 Automatic Key Rotation

- **CMK rotation**: AWS KMS automatic annual rotation (enabled via `enable_key_rotation = true`)
- **DEK rotation**: Application-triggered, re-encrypt DEK with current CMK version
- **Data re-encryption**: Batch process to re-encrypt data with new DEK (optional, as KMS handles CMK rotation transparently)

---

## 4. KMS Infrastructure (Terraform)

### 4.1 KMS Key

```hcl
resource "aws_kms_key" "data_encryption" {
  description             = "ClearCompliance data encryption CMK"
  key_usage               = "ENCRYPT_DECRYPT"
  key_spec                = "SYMMETRIC_DEFAULT"
  deletion_window_in_days = 30
  enable_key_rotation     = true
  multi_region            = false

  policy = data.aws_iam_policy_document.kms_key_policy.json

  tags = {
    Environment = var.environment
    Service     = "clearcompliance"
    ManagedBy   = "terraform"
  }
}

resource "aws_kms_alias" "data_encryption" {
  name          = "alias/clearcompliance/data-encryption"
  target_key_id = aws_kms_key.data_encryption.key_id
}
```

### 4.2 KMS Key Policy

```hcl
data "aws_iam_policy_document" "kms_key_policy" {
  # Allow root account full access (required by KMS)
  statement {
    sid    = "EnableRootAccountAccess"
    effect = "Allow"
    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${data.aws_caller_identity.current.account_id}:root"]
    }
    actions   = ["kms:*"]
    resources = ["*"]
  }

  # Allow ECS task role to use the key
  statement {
    sid    = "AllowECSTaskEncryption"
    effect = "Allow"
    principals {
      type        = "AWS"
      identifiers = [aws_iam_role.ecs_task_role.arn]
    }
    actions = [
      "kms:GenerateDataKey",
      "kms:Decrypt",
      "kms:DescribeKey",
      "kms:CreateGrant",
    ]
    resources = ["*"]
  }

  # Allow key administrators (Terraform, CI/CD)
  statement {
    sid    = "AllowKeyAdministration"
    effect = "Allow"
    principals {
      type        = "AWS"
      identifiers = [aws_iam_role.terraform_role.arn]
    }
    actions = [
      "kms:Create*",
      "kms:Describe*",
      "kms:Enable*",
      "kms:List*",
      "kms:Put*",
      "kms:Update*",
      "kms:Revoke*",
      "kms:Disable*",
      "kms:Get*",
      "kms:Delete*",
      "kms:TagResource",
      "kms:UntagResource",
      "kms:ScheduleKeyDeletion",
      "kms:CancelKeyDeletion",
    ]
    resources = ["*"]
  }
}
```

### 4.3 ECS Task Role IAM Policy

```hcl
resource "aws_iam_role_policy" "ecs_kms_access" {
  name = "clearcompliance-kms-access"
  role = aws_iam_role.ecs_task_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "AllowKMSOperations"
        Effect = "Allow"
        Action = [
          "kms:GenerateDataKey",
          "kms:Decrypt",
          "kms:DescribeKey",
          "kms:CreateGrant"
        ]
        Resource = [aws_kms_key.data_encryption.arn]
      }
    ]
  })
}
```

### 4.4 Required IAM Permissions Summary

| Permission | Purpose | Used During |
|---|---|---|
| `kms:GenerateDataKey` | Generate new DEK for encrypting data | Encrypt (new key) |
| `kms:Decrypt` | Decrypt an encrypted DEK | Decrypt (every read) |
| `kms:DescribeKey` | Validate key exists and is enabled | Startup health check |
| `kms:CreateGrant` | Allow delegation for batch operations | Re-encryption jobs |

---

## 5. Application Implementation

### 5.1 KmsEncryptionService

New service at `apps/api-gateway/src/services/kmsEncryptionService.ts`:

```typescript
import { KMSClient, GenerateDataKeyCommand, DecryptCommand } from '@aws-sdk/client-kms';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

export class KmsEncryptionService {
  private readonly kmsClient: KMSClient;
  private readonly cmkArn: string;

  constructor(cmkArn: string, region: string = 'ap-southeast-2') {
    this.cmkArn = cmkArn;
    this.kmsClient = new KMSClient({ region });
  }

  /**
   * Generate a new DEK via KMS and encrypt data with it.
   * Returns: { encryptedDek, encryptedData } (both Base64)
   */
  async encrypt(plaintext: string): Promise<{
    encryptedDek: string;
    encryptedData: string;
  }> {
    // 1. Generate DEK via KMS
    const { Plaintext, CiphertextBlob } = await this.kmsClient.send(
      new GenerateDataKeyCommand({
        KeyId: this.cmkArn,
        KeySpec: 'AES_256',
      })
    );

    if (!Plaintext || !CiphertextBlob) {
      throw new Error('KMS GenerateDataKey returned empty result');
    }

    // 2. Encrypt data with plaintext DEK
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHM, Buffer.from(Plaintext), iv);
    const encrypted = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    // 3. Combine IV + AuthTag + Ciphertext
    const encryptedData = Buffer.concat([iv, authTag, encrypted]).toString('base64');

    // 4. Securely discard plaintext DEK (overwrite buffer)
    Buffer.from(Plaintext).fill(0);

    return {
      encryptedDek: Buffer.from(CiphertextBlob).toString('base64'),
      encryptedData,
    };
  }

  /**
   * Decrypt data using KMS to recover the DEK first.
   */
  async decrypt(encryptedDek: string, encryptedData: string): Promise<string> {
    // 1. Decrypt the DEK via KMS
    const { Plaintext } = await this.kmsClient.send(
      new DecryptCommand({
        CiphertextBlob: Buffer.from(encryptedDek, 'base64'),
      })
    );

    if (!Plaintext) {
      throw new Error('KMS Decrypt returned empty result');
    }

    // 2. Decrypt data with plaintext DEK
    const combined = Buffer.from(encryptedData, 'base64');
    const iv = combined.subarray(0, IV_LENGTH);
    const authTag = combined.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
    const ciphertext = combined.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

    const decipher = createDecipheriv(ALGORITHM, Buffer.from(Plaintext), iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    // 3. Securely discard plaintext DEK
    Buffer.from(Plaintext).fill(0);

    return decrypted.toString('utf8');
  }
}
```

### 5.2 Dual-Mode Encryption (Migration Period)

During migration, a `DualEncryptionService` wraps both KMS and legacy:

```typescript
export class DualEncryptionService {
  constructor(
    private readonly kms: KmsEncryptionService,
    private readonly legacyKeyHex: string | null,
  ) {}

  /** New writes always use KMS */
  async encrypt(plaintext: string) {
    return this.kms.encrypt(plaintext);
  }

  /** Decrypt: try KMS first (has encryptedDek), fall back to legacy */
  async decrypt(encryptedDek: string | null, encryptedData: string): Promise<string> {
    if (encryptedDek) {
      return this.kms.decrypt(encryptedDek, encryptedData);
    }
    // Legacy: no encryptedDek means data was encrypted with CONNECTOR_SECRET_KEY
    if (!this.legacyKeyHex) {
      throw new Error('Legacy encryption key not available for migration-period decrypt');
    }
    return decryptSecret(encryptedData, this.legacyKeyHex);
  }
}
```

### 5.3 Affected Code

| File | Change Required |
|---|---|
| `packages/shared/src/utils/encryption.ts` | Retain as legacy fallback; add `isKmsEncrypted()` detection |
| `apps/api-gateway/src/services/connectorCredentialService.ts` | Use `DualEncryptionService` instead of direct `encryptSecret`/`decryptSecret` |
| `apps/api-gateway/src/services/tfnService.ts` | Use `DualEncryptionService`; update `TFN_ENCRYPTION_KEY` fallback |
| `apps/api-gateway/src/services/m2mCredentialService.ts` | Use `DualEncryptionService` for M2M credential storage |
| `apps/api-gateway/src/services/mfaService.ts` | Use `DualEncryptionService` for TOTP secret storage |
| `apps/api-gateway/src/routes/connectors.ts` | No change (uses service layer) |
| `apps/api-gateway/src/routes/mfa.ts` | No change (uses service layer) |
| `apps/api-gateway/src/routes/stp.ts` | No change (uses service layer) |
| `infra/prisma/schema.prisma` | Add `EncryptionKey` model; add `encryptedDek` field to relevant models |

---

## 6. Migration Plan

### Phase 1: KMS Infrastructure (Week 1)

| Task | Detail |
|---|---|
| Create KMS CMK via Terraform | `aws_kms_key` + `aws_kms_alias` in `ap-southeast-2` |
| Configure IAM policies | ECS task role gets `GenerateDataKey`, `Decrypt`, `DescribeKey`, `CreateGrant` |
| Enable automatic rotation | `enable_key_rotation = true` (annual) |
| Add `EncryptionKey` Prisma model | New migration for key storage table |
| Add `encryptedDek` column | Nullable column on `ConnectorCredential`, `Employee` (for TFN), `MfaSecret` |
| Verify via health check | API startup validates `kms:DescribeKey` access |

### Phase 2: Build KmsEncryptionService (Week 2)

| Task | Detail |
|---|---|
| Implement `KmsEncryptionService` | `encrypt()`, `decrypt()` using `@aws-sdk/client-kms` |
| Implement `DualEncryptionService` | Wraps KMS + legacy with automatic detection |
| Unit tests | Mock KMS client; verify encrypt/decrypt round-trip |
| Integration tests | Against KMS in `ap-southeast-2` (staging) |
| Add `KMS_KEY_ARN` environment variable | New required secret in ECS task definition |

### Phase 3: Dual-Write Deployment (Week 3)

| Task | Detail |
|---|---|
| Update `ConnectorCredentialService` | New encryptions use KMS; decryptions try KMS first, fall back to legacy |
| Update `TfnService` | New TFN encryptions use KMS; decryptions support both |
| Update `MfaService` | New MFA secret encryptions use KMS |
| Deploy to staging | Validate new credentials are KMS-encrypted |
| Deploy to production | Both `KMS_KEY_ARN` and `CONNECTOR_SECRET_KEY` configured |
| Monitor | CloudTrail logs confirm KMS API calls succeeding |

### Phase 4: Batch Re-Encryption (Week 4)

| Task | Detail |
|---|---|
| Build re-encryption script | Iterates all legacy-encrypted records, decrypts with legacy key, re-encrypts with KMS |
| Run on `ConnectorCredential` | Re-encrypt all `encryptedSecret` values where `encryptedDek IS NULL` |
| Run on `Employee` (TFN) | Re-encrypt all `tfnEncrypted` values where `encryptedDek IS NULL` |
| Run on `MfaSecret` | Re-encrypt all MFA TOTP secrets where `encryptedDek IS NULL` |
| Verify | Count of records with `encryptedDek IS NULL` should be 0 |
| Audit log | Emit bulk `RE_ENCRYPT` audit events |

### Phase 5: Remove Legacy Keys (Week 5-6)

| Task | Detail |
|---|---|
| Verify zero legacy records | `SELECT COUNT(*) FROM ... WHERE encryptedDek IS NULL` returns 0 for all tables |
| Remove `CONNECTOR_SECRET_KEY` from ECS task definition | Environment variable cleanup |
| Remove `TFN_ENCRYPTION_KEY` from ECS task definition | Environment variable cleanup |
| Remove legacy code paths | `DualEncryptionService` simplified to KMS-only |
| Update `packages/shared/src/utils/encryption.ts` | Mark `encryptSecret`/`decryptSecret` as `@deprecated` (keep for desktop) |
| Security review | Confirm no residual references to legacy keys |

---

## 7. Electron Desktop Consideration

The Electron desktop app runs locally without AWS connectivity. KMS is not available in this mode.

**Strategy: Retain AES-256-GCM with locally stored key.**

| Aspect | Cloud (ECS Fargate) | Desktop (Electron) |
|---|---|---|
| Encryption | AWS KMS envelope encryption | AES-256-GCM with local `CONNECTOR_SECRET_KEY` |
| Key storage | KMS HSM (key never leaves hardware) | OS keychain via `safeStorage` (Electron API) |
| Key rotation | Automatic annual (KMS) | Manual (user-triggered) |
| Audit trail | CloudTrail | Local audit log table |

The `packages/shared/src/utils/encryption.ts` module remains the canonical local encryption implementation. The desktop app continues to use `encryptSecret()`/`decryptSecret()` directly.

---

## 8. Cost Estimate

| Component | Unit Cost | Estimated Monthly |
|---|---|---|
| KMS CMK (symmetric) | $1.00/month per key | $1.00 |
| KMS API calls (`GenerateDataKey`, `Decrypt`) | $0.03 per 10,000 requests | $0.03 - $0.30 |
| **Total** | | **~$1.03 - $1.30/month** |

Cost is negligible. Even at 100,000 KMS API calls per month (high volume), the total would be approximately $1.30/month.

---

## 9. Rollback Plan

The dual-mode architecture enables safe rollback at any point during the migration:

| Phase | Rollback Procedure |
|---|---|
| Phase 1 (Infrastructure) | Delete KMS key, revert Prisma migration |
| Phase 2 (Service build) | Do not deploy; revert code changes |
| Phase 3 (Dual-write) | Set `KMS_ENABLED=false` flag; all operations fall back to legacy |
| Phase 4 (Re-encryption) | Records retain both `encryptedDek` and legacy `encryptedSecret`; legacy key still configured |
| Phase 5 (Legacy removal) | Re-add `CONNECTOR_SECRET_KEY` to environment; re-enable legacy code paths |

**Critical safety property:** During Phases 3-4, both encryption systems are operational simultaneously. Data encrypted with KMS can still be decrypted (KMS CMK is not deleted), and data encrypted with the legacy key can still be decrypted (legacy key is still in the environment).

---

## 10. Security Benefits

| Benefit | Detail |
|---|---|
| Key material never leaves HSM | KMS CMK is generated and used inside FIPS 140-2 Level 3 validated hardware |
| Automatic annual rotation | CMK rotates automatically; old key versions retained for decryption |
| CloudTrail audit logging | Every `GenerateDataKey`, `Decrypt`, `DescribeKey` call logged with caller identity, timestamp, source IP |
| Per-tenant key isolation | Each organisation gets its own DEK; compromise of one DEK does not expose other tenants |
| Reduced blast radius | Even if application memory is compromised, only the current DEK (single tenant, single operation) is exposed |
| Separation of duties | Key administrators (Terraform) cannot use keys for encryption; application role cannot manage keys |
| Deletion protection | 30-day deletion window prevents accidental key loss |
| Compliance alignment | Satisfies SOC 2 CC6, ISO 27001 A.8.24, and ATO DSP-OSF SEC-02 requirements |

---

## 11. Testing Strategy

| Test Type | Scope | Environment |
|---|---|---|
| Unit tests | `KmsEncryptionService` with mocked `KMSClient` | CI (no AWS access) |
| Integration tests | Round-trip encrypt/decrypt against real KMS | Staging (ap-southeast-2) |
| Dual-mode tests | Legacy decrypt, KMS decrypt, mixed-mode | CI + Staging |
| Re-encryption tests | Batch re-encrypt script against test dataset | Staging |
| Performance tests | Latency impact of KMS API calls (expect ~5-15ms per call) | Staging |
| Failure tests | KMS unavailable -- verify graceful error handling | CI (mock timeout) |
| Desktop fallback tests | Verify Electron app uses local encryption when KMS unavailable | Local |

---

## 12. Compliance Mapping

| Requirement | Framework | How KMS Addresses |
|---|---|---|
| CC6.1 -- Logical access security software | SOC 2 | IAM-controlled access to CMK; separation of key admin and key user roles |
| CC6.8 -- Prevents unauthorised access | SOC 2 | CloudTrail logging of all key usage; per-tenant DEKs |
| A.8.24 -- Use of cryptography | ISO 27001 | FIPS 140-2 Level 3 HSM; documented key management lifecycle |
| A.5.33 -- Protection of records | ISO 27001 | Encryption at rest with hardware-managed keys; 7-year retention support |
| SEC-02 -- Data protection | ATO DSP-OSF | AES-256 encryption; key rotation; audit trail |
| APP 11 -- Security of personal information | Privacy Act 1988 | TFN data encrypted with KMS-managed keys; key material inaccessible to operators |

---

## 13. Related Documents

- `packages/shared/src/utils/encryption.ts` -- Current AES-256-GCM implementation
- `apps/api-gateway/src/services/connectorCredentialService.ts` -- Connector credential encryption
- `apps/api-gateway/src/services/tfnService.ts` -- TFN encryption
- `apps/api-gateway/src/services/m2mCredentialService.ts` -- ATO SBR M2M credential storage
- `apps/api-gateway/src/services/mfaService.ts` -- MFA TOTP secret encryption
- `docs/architecture/trust-boundaries.md` -- Trust boundary TB-2 (data at rest)
- `docs/governance/cryptographic-controls-policy.md` -- Cryptographic controls policy
- `docs/operations/AWS_DEPLOYMENT_AND_ARCHITECTURE.md` -- AWS deployment & architecture
- `docs/compliance/SOC2_READINESS_ASSESSMENT.md` -- SOC 2 TSC mapping (CC6, C1)
- `docs/governance/disaster-recovery-bcp.md` -- DR/BCP (key material recovery)

---

## 14. Revision History

| Version | Date | Author | Changes |
|---|---|---|---|
| 1.0 | 2026-02-28 | Security Engineering | Initial release |

---

*AWS KMS Migration Architecture v1.0 -- ClearCompliance Pty Ltd*
*Document ID: KMS-001*
