# Key Rotation Runbook

## Purpose
Procedure for rotating cryptographic keys used in ClearCompliance APGMS.

## Scope
- ED25519 evidence signing keys
- AES-256-GCM connector credential encryption keys
- HMAC keys for token generation

## Pre-Rotation Checklist
- [ ] Notify all stakeholders of upcoming rotation window
- [ ] Verify backup of current key material
- [ ] Confirm no in-flight evidence pack generation
- [ ] Ensure all pending connector syncs are complete

## ED25519 Signing Key Rotation

### Step 1: Generate New Key Pair
```bash
openssl genpkey -algorithm Ed25519 -out new-signing-key.pem
openssl pkey -in new-signing-key.pem -pubout -out new-signing-key-pub.pem
```

### Step 2: Update Environment
```bash
# Set new key in environment (base64-encoded)
export EVIDENCE_SIGNING_KEY=$(base64 -w0 new-signing-key.pem)
export EVIDENCE_SIGNING_KEY_VERSION=2
```

### Step 3: Deploy
- Deploy with new key version
- New evidence packs will use keyVersion=2
- Old packs remain verifiable with archived public key

### Step 4: Archive Old Public Key
- Store old public key in `docs/keys/` with version suffix
- Update verification documentation

## AES-256-GCM Connector Key Rotation

### Step 1: Generate New Key
```bash
openssl rand -hex 32 > new-connector-key.txt
```

### Step 2: Re-encrypt Active Credentials
```sql
-- Query active credentials needing re-encryption
SELECT id, key_version FROM connector_credentials WHERE is_active = true;
```

### Step 3: Update and Deploy
- Update `CONNECTOR_SECRET_KEY` environment variable
- Run re-encryption migration script
- Verify all credentials decrypt with new key

## Post-Rotation Verification
- [ ] New evidence packs sign and verify correctly
- [ ] Connector syncs operate with re-encrypted credentials
- [ ] Old evidence packs still verify with archived keys
- [ ] Audit log records key rotation event

## Rollback Procedure
1. Revert environment to previous key values
2. Restart services
3. Verify functionality with old keys

---
*Runbook version 1.0 — ClearCompliance APGMS*
