# Phase G: Evidence Pack + Verify CLI - COMPLETE

**Completion Date:** 2026-01-30
**Phase:** G (7th of 16 phases, A-P)

---

## Overview

Phase G implements evidence pack generation and verification. Locked periods can now be exported as verifiable evidence packs, and a CLI tool validates pack integrity by checking file checksums, rootHash computation, and audit chain continuity.

---

## What Was Built

### 1. Evidence Pack Types

**File:** `packages/shared/src/evidence/types.ts`

**Key types:**

```typescript
interface EvidenceManifest {
  version: '1.0';
  generatedAt: string;
  organisationId: string;
  periodId: string;
  files: EvidenceFileEntry[];
  signature: EvidenceSignature;
}

interface EvidenceLedgerSnapshot {
  periodId: string;
  snapshotAt: string;
  rootHash: string;
  entries: EvidenceLedgerEntry[];
  balances: EvidenceAccountBalance[];
}

interface EvidenceAuditChain {
  organisationId: string;
  exportedAt: string;
  totalEvents: number;
  firstHash: string | null;
  lastHash: string | null;
  events: EvidenceAuditEntry[];
}

interface VerificationResult {
  valid: boolean;
  packPath: string;
  verifiedAt: string;
  checks: VerificationCheck[];
  summary: { totalChecks, passedChecks, failedChecks };
}
```

---

### 2. Evidence Pack Verifier

**File:** `packages/shared/src/evidence/verifier.ts`

**Verification checks:**

| Check | Description |
|-------|-------------|
| `required_files` | All required files present (manifest, period, ledger, audit, metadata) |
| `manifest_schema` | Manifest has valid version, org, period, files array, signature |
| `checksum_*` | Each file's SHA-256 matches manifest entry |
| `period_locked` | Period status is LOCKED with valid lockedAt |
| `ledger_root_hash` | Computed rootHash matches stored rootHash |
| `audit_chain` | Chain continuity (previousHash links) verified |

**Algorithm for rootHash:**

```typescript
const hashInput = {
  periodId,
  entries: entries.map(e => ({
    id, accountId, entryType, amountCents, description, postedAt
  })),
  balances: balances.map(b => ({
    accountId, accountCode, accountName, balanceCents
  })),
};
const rootHash = sha256(canonicalJson(hashInput));
```

---

### 3. Evidence Pack Generator Service

**File:** `apps/api-gateway/src/services/evidenceService.ts`

**Method:** `generateEvidencePack(organisationId, periodId, generatedBy)`

**Process:**
1. Fetch locked period (throws if not found or not locked)
2. Fetch all ledger entries for period
3. Compute balances per account
4. Compute rootHash from entries + balances
5. Export audit chain
6. Generate manifest with file checksums
7. Return manifest + files map

**Output files:**
- `manifest.json` - Pack metadata and file checksums
- `period.json` - Period data (locked state)
- `ledger_snapshot.json` - Entries, balances, rootHash
- `audit_chain.json` - All audit events with hash chain
- `run_metadata.json` - Generator version, timestamp, environment

---

### 4. Evidence API Endpoint

**File:** `apps/api-gateway/src/routes/evidence.ts`

**Endpoint:**

```
GET /periods/:periodId/evidence
```

**Query parameters:**
- `format`: `json` (default) or `zip` (not yet implemented)

**Response (JSON format):**

```json
{
  "manifest": { ... },
  "files": {
    "period.json": { ... },
    "ledger_snapshot.json": { ... },
    "audit_chain.json": { ... },
    "run_metadata.json": { ... }
  }
}
```

---

### 5. Evidence Verification CLI

**File:** `packages/shared/src/evidence/cli.ts`

**Usage:**

```bash
pnpm evidence:verify <zipPath>
```

**Output:**
- **stdout:** JSON verification result (machine-readable)
- **stderr:** Human-readable summary

**Exit codes:**
- `0` - Pack is valid
- `1` - Pack is invalid
- `2` - Error (file not found, extraction failed)

**Human summary format:**

```
════════════════════════════════════════════════════════════
EVIDENCE PACK VERIFICATION REPORT
════════════════════════════════════════════════════════════

Pack: /path/to/evidence.zip
Verified: 2026-01-30T12:00:00.000Z

────────────────────────────────────────────────────────────
CHECKS
────────────────────────────────────────────────────────────
[PASS] required_files: All 5 required files present
[PASS] manifest_schema: Manifest schema valid
[PASS] checksum_period.json: Checksum valid for period.json
...

────────────────────────────────────────────────────────────
SUMMARY
────────────────────────────────────────────────────────────
Total: 10
Passed: 10
Failed: 0

════════════════════════════════════════════════════════════
RESULT: VALID
════════════════════════════════════════════════════════════
```

---

## Test Coverage

### Before Phase G
- **Shared package:** 84 tests
- **API gateway:** 62 tests
- **Total:** 146 tests

### After Phase G
- **Shared package:** 95 tests (+11 verifier tests)
- **API gateway:** 67 tests (+5 evidence service tests)
- **Total:** 162 tests (+16)

### New Tests

**Evidence verifier tests (`verifier.test.ts` - 11 tests):**
- `should pass verification for valid pack`
- `should fail if required files are missing`
- `should fail if manifest version is invalid`
- `should fail if file checksum does not match`
- `should fail if period is not locked`
- `should fail if ledger rootHash does not match`
- `should pass audit chain check for empty chain`
- `should verify audit chain with events`
- `should fail if audit chain is broken`
- `should format valid result`
- `should format invalid result`

**Evidence service tests (`evidenceService.test.ts` - 5 tests):**
- `should throw if period not found`
- `should throw if period is not locked`
- `should generate evidence pack for locked period`
- `should compute correct rootHash`
- `should include file checksums in manifest`

---

## Files Added/Modified

### New Files (7)
1. `packages/shared/src/evidence/types.ts`
2. `packages/shared/src/evidence/verifier.ts`
3. `packages/shared/src/evidence/verifier.test.ts`
4. `packages/shared/src/evidence/cli.ts`
5. `packages/shared/src/evidence/index.ts`
6. `apps/api-gateway/src/services/evidenceService.ts`
7. `apps/api-gateway/src/services/evidenceService.test.ts`
8. `apps/api-gateway/src/routes/evidence.ts`
9. `PHASE_G_COMPLETE.md`

### Modified Files (3)
1. `packages/shared/src/index.ts` - Export evidence module
2. `apps/api-gateway/src/server.ts` - Register evidence routes
3. `package.json` - Add `evidence:verify` script and tsx dependency

**Total:** 12 files (9 new, 3 modified)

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
   - 67 tests passed (api-gateway)
   - 162 total tests passing
```

---

## Key Design Decisions

### 1. Evidence Pack Structure

**Chosen:** JSON files in ZIP archive

**Rationale:**
- Human-readable for debugging
- Standard format (no special tools needed)
- Canonical JSON ensures deterministic hashing
- ZIP for portability and compression

**Pack contents:**
```
evidence-pack.zip
├── manifest.json
├── period.json
├── ledger_snapshot.json
├── audit_chain.json
└── run_metadata.json
```

### 2. Signature Placeholder

**Chosen:** `algorithm: "NONE"` with empty signature

**Rationale:**
- MVP scope doesn't include cryptographic signing
- Structure ready for future ED25519/RSA signatures
- Verification still valuable (checksums, rootHash, chain)

**Future:** Implement signing in Phase N or post-MVP

### 3. rootHash Computation

**Chosen:** Hash of entries + balances (not manifest)

**Rationale:**
- rootHash represents ledger state at lock time
- Independent of pack metadata (timestamps, etc.)
- Deterministic: same entries → same rootHash
- Verifiable: anyone can recompute from entries

### 4. Audit Chain Export

**Chosen:** Export ALL audit events (not just period-related)

**Rationale:**
- Complete audit trail for organisation
- Chain can be independently verified
- Supports forensic investigation

**Trade-off:**
- Larger pack size for orgs with many events
- Could filter to period-related events in future

### 5. CLI Output Format

**Chosen:** JSON to stdout, human summary to stderr

**Rationale:**
- Machine-readable output for automation (parse JSON)
- Human-readable summary for operators
- Standard Unix convention (data to stdout, logs to stderr)

---

## Security Considerations

### Pack Integrity
- All files checksummed (SHA-256)
- Tampering detected by checksum mismatch
- rootHash verifies ledger state

### Audit Chain
- Chain continuity verified
- Hash tampering detected
- Complete event history included

### Generation Authorization
- Only locked periods can generate evidence
- User ID recorded in run_metadata
- Organisation scoping enforced

---

## API Reference

### GET /periods/:periodId/evidence

**Prerequisites:**
- Period must be LOCKED
- User must have access to organisation

**Query parameters:**
- `format`: `json` (default) or `zip` (returns 501)

**Response (200):**
```json
{
  "manifest": {
    "version": "1.0",
    "generatedAt": "2026-01-30T12:00:00.000Z",
    "organisationId": "clx...",
    "periodId": "clx...",
    "files": [
      { "path": "period.json", "sha256": "abc...", "sizeBytes": 256 }
    ],
    "signature": { "algorithm": "NONE", "publicKey": null, "signature": "" }
  },
  "files": {
    "period.json": { ... },
    "ledger_snapshot.json": { ... },
    "audit_chain.json": { ... },
    "run_metadata.json": { ... }
  }
}
```

**Errors:**
- `404` - Period not found
- `400` - Period not locked
- `501` - ZIP format not implemented

---

## CLI Reference

### pnpm evidence:verify

**Usage:**
```bash
pnpm evidence:verify <zipPath>
```

**Arguments:**
- `zipPath`: Path to evidence pack ZIP file

**Output:**
- stdout: JSON verification result
- stderr: Human-readable summary

**Exit codes:**
- `0`: Pack valid
- `1`: Pack invalid (verification failed)
- `2`: Error (file not found, extraction failed)

**Requirements:**
- `unzip` or `7z` command available on system

---

## Known Limitations (By Design)

### 1. ZIP Format Not Implemented

**Current:** Returns 501 for `format=zip`

**Why:** MVP focuses on JSON API; ZIP generation deferred

**Future:** Add ZIP streaming in Phase N

### 2. No Cryptographic Signatures

**Current:** `algorithm: "NONE"`

**Why:** Key management not in MVP scope

**Future:** ED25519 signing with HSM/KMS

### 3. System unzip Dependency

**Current:** CLI requires `unzip` or `7z` command

**Why:** Avoid adding ZIP library dependency

**Future:** Bundle `adm-zip` or similar

### 4. Full Audit Chain Export

**Current:** Exports all org audit events

**Why:** Complete chain required for verification

**Future:** Consider event filtering options

---

## Next Phase

**Phase H: Regulator Tokens + Evidence Middleware**

Will add:
- Evidence-only access tokens
- Read-only regulator endpoints
- Token-based evidence access
- Rate limiting for evidence endpoints

---

## References

- **ZIP Format:** https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT
- **SHA-256:** https://en.wikipedia.org/wiki/SHA-2
- **Canonical JSON:** See `docs/CRYPTO_CANONICALIZATION.md`

---

**Phase G Status:** COMPLETE
**Build Status:** All tests passing (162 tests), type check clean
**Ready for:** Phase H implementation
