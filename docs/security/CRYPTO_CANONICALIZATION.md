# Canonicalization & Hashing (AUTHORITATIVE)

This document is the **authoritative specification** for all canonicalization and hashing in ClearCompliance. All other documentation should reference this document rather than restate rules.

---

## Canonical JSON Specification

All JSON that participates in hashing MUST be canonicalized using these exact rules:

### Rules

1. **Encoding:** UTF-8, no BOM
2. **Key Ordering:** Object keys sorted lexicographically (Unicode code point order)
3. **Whitespace:** No insignificant whitespace (no spaces after colons/commas, no newlines)
4. **Numbers:**
   - No leading zeros
   - No trailing zeros after decimal
   - No NaN or Infinity (these throw errors)
   - Integers rendered without decimal point
5. **Strings:**
   - Minimal escaping (only required escapes)
   - Unicode characters preserved
6. **Dates/Times:** ISO-8601 UTC format with `Z` suffix
7. **Arrays:** Preserve insertion order
8. **Null:** Literal `null` (not omitted)

### Implementation

**File:** `packages/shared/src/utils/canonicalJson.ts`

```typescript
import { canonicalJsonStringify } from '@clearcompliance/shared';

const canonical = canonicalJsonStringify({
  name: "Test",
  date: "2026-01-01T00:00:00.000Z",
  amount: 1000
});
// Output: {"amount":1000,"date":"2026-01-01T00:00:00.000Z","name":"Test"}
```

### Stability Guarantees

- Canonicalization is **deterministic**: same input always produces same output
- Re-canonicalizing canonical JSON produces identical output
- This is critical for hash verification across time and systems

---

## SHA-256 Hashing

All cryptographic hashing uses SHA-256 with hex encoding.

### Implementation

**File:** `packages/shared/src/utils/hash.ts`

```typescript
import { sha256 } from '@clearcompliance/shared';

const hash = sha256('input string');
// Returns: 64-character lowercase hex string
```

### Hash Inputs

| Use Case | Input Format |
|----------|--------------|
| Audit log chain | `canonicalJson(eventFields + previousHash)` |
| Evidence manifest | `canonicalJson(manifest)` |
| Period snapshot | `canonicalJson(snapshotData)` |
| Idempotency key | `sha256(organisationId + endpoint + canonicalJson(body))` |

---

## Audit Log Hash Chaining

Each audit event contains:

| Field | Description |
|-------|-------------|
| `previousHash` | Hash of previous event in org chain (null for first) |
| `currentHash` | `sha256(canonicalJson(eventFields + previousHash))` |

### Verification

Chain verification walks all events in sequence and recomputes hashes:

```typescript
for (const event of events) {
  const computed = sha256(canonicalJsonStringify({
    organisationId: event.organisationId,
    entityType: event.entityType,
    entityId: event.entityId,
    action: event.action,
    actorUserId: event.actorUserId,
    requestId: event.requestId,
    changes: event.changes,
    metadata: event.metadata,
    previousHash: event.previousHash,
    createdAt: event.createdAt.toISOString(),
  }));

  if (computed !== event.currentHash) {
    // Chain is broken - tampering detected
  }
}
```

---

## Evidence Pack Hashing

Evidence packs contain a manifest with checksums for all included data:

### Manifest Structure

```typescript
{
  version: "1.0.0",
  generatedAt: "2026-01-30T12:00:00.000Z",
  organisationId: "org_xxx",
  periodId: "period_xxx",
  checksums: {
    ledgerSnapshot: "sha256_of_ledger_data",
    auditChain: "sha256_of_audit_events",
    periodSnapshot: "sha256_of_period_snapshot"
  }
}
```

### Root Hash

```typescript
const rootHash = sha256(canonicalJsonStringify(manifest));
```

### Verification

The CLI verifier (`pnpm evidence:verify`) recomputes all checksums and compares against manifest.

---

## Key Rotation Considerations

### Current State (MVP)

- Connector credentials encrypted with `CONNECTOR_SECRET_KEY` env var
- Key version tracked in `ConnectorCredential.keyVersion` field
- No automatic rotation

### Future (Post-MVP)

- KMS integration for key management
- Automatic key rotation with re-encryption
- Key version increment on rotation
- Audit trail for key operations

---

## References

- **Canonical JSON Implementation:** `packages/shared/src/utils/canonicalJson.ts`
- **Hash Implementation:** `packages/shared/src/utils/hash.ts`
- **Audit Service:** `apps/api-gateway/src/services/auditLogService.ts`
- **Evidence Verifier:** `packages/shared/src/evidence/verifier.ts`
