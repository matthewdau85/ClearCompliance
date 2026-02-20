# Evidence Pack Verifier — How It Works

> **Date:** 2026-02-21
> **Purpose:** Plain-English explanation of the evidence pack verification system
> **Audience:** Anyone who needs to understand what the verifier does and why it matters

---

## What Is an Evidence Pack?

An evidence pack is a self-contained, cryptographically signed archive that proves a tax period's financial data has not been tampered with. Think of it as a notarised snapshot of everything that happened in a tax period — every transaction, every balance, every action taken by every user — frozen in time and sealed.

When the ATO asks "can you prove your BAS was calculated correctly?", you hand them the evidence pack. They can independently verify it without access to your system.

---

## What's Inside an Evidence Pack?

| File | What It Contains |
|------|-----------------|
| `manifest.json` | Table of contents with SHA-256 checksums for every file, plus the cryptographic signature |
| `period.json` | Period metadata: type, dates, status, who locked it, when |
| `ledger_snapshot.json` | Every ledger entry + per-account balances + a root hash of all data |
| `audit_chain.json` | Hash-chained log of every action taken during the period (who did what, when) |
| `run_metadata.json` | Generator version, timestamp, environment, who requested it |
| `README.txt` | Human-readable explanation for auditors |
| `ledger_entries.csv` | Spreadsheet-importable copy of all ledger entries |

---

## The 7-Point Verification Pipeline

The verifier (`packages/shared/src/evidence/verifier.ts`) runs exactly 7 checks in sequence. Each check returns PASS, FAIL, WARN, or SKIP. The pack is valid only if zero checks fail.

### Check 1 — Required Files Present

Verifies all 5 core files exist: `manifest.json`, `period.json`, `ledger_snapshot.json`, `audit_chain.json`, `run_metadata.json`. Any missing file = FAIL.

### Check 2 — Manifest Schema

Validates the manifest has the correct structure: version must be `'1.0'`, and `generatedAt`, `organisationId`, `periodId`, `files[]`, and `signature` must all be present.

### Check 3 — Per-File Checksums

For each file listed in the manifest, the verifier recomputes `SHA-256(file contents)` and compares it against the checksum stored in the manifest. If any file has been modified since the pack was generated, this check catches it. Each file gets its own named check (e.g., `checksum_period.json`) so failures are precisely attributed.

### Check 4 — Period Was Locked

Confirms that `period.status === 'LOCKED'` and `period.lockedAt` is non-null. An evidence pack for an unlocked (still-editable) period is meaningless — this enforces the invariant that only finalised, immutable periods can produce valid evidence.

### Check 5 — Ledger Root Hash

This is the core integrity check. The verifier reconstructs the root hash from scratch:

1. Takes every ledger entry (id, accountId, entryType, amountCents, description, postedAt)
2. Takes every account balance (accountId, code, name, balanceCents)
3. Serialises them using **canonical JSON** (deterministic key ordering, no whitespace)
4. Computes `SHA-256` of the result
5. Compares against the `rootHash` stored in the snapshot

If the computed hash differs from the stored hash, it means ledger data was altered after the snapshot was taken. This is the strongest proof that the financial data is intact.

### Check 6 — Audit Chain Integrity

The audit log is a linked list of events where each event contains:
- `currentHash`: SHA-256 of this event's data
- `previousHash`: the `currentHash` of the prior event

The verifier walks the chain and confirms:
- First event's `previousHash` is `null`
- Each subsequent event's `previousHash` matches the prior event's `currentHash`
- The chain's `lastHash` matches the final event's `currentHash`

Any break in the chain means an event was inserted, deleted, or modified. If the chain is empty, the check returns WARN (valid but incomplete).

### Check 7 — Cryptographic Signature

The manifest (excluding the signature field itself) is hashed using canonical JSON, then that hash is verified against an **Ed25519** digital signature.

- If algorithm is `NONE`: returns SKIP (unsigned pack — valid but unverified)
- If algorithm is `ED25519`: verifies the signature using the public key embedded in the manifest
- If algorithm is unsupported: FAIL

The public key is derived from the private key at signing time and embedded in the manifest, making verification self-contained. The private key lives only in the `EVIDENCE_SIGNING_KEY` environment variable — never in the pack.

---

## How Ed25519 Signing Works

**Signing (at generation time):**
1. The manifest is built with all file checksums
2. The signature field is temporarily excluded
3. The remaining manifest is serialised to canonical JSON
4. SHA-256 of that JSON produces a 64-character hex digest
5. That digest is signed with the Ed25519 private key
6. The signature + public key are embedded back into the manifest

**Verification (at any later time):**
1. Extract the signature from the manifest
2. Rebuild the manifest without the signature field
3. Canonical JSON + SHA-256 to get the same digest
4. Verify the digest against the signature using the embedded public key

Ed25519 was chosen because:
- Signatures are 64 bytes (compact)
- Signing and verification are fast
- No configuration needed (unlike RSA key sizes)
- Resistant to timing attacks

---

## What Is Canonical JSON?

Normal JSON is non-deterministic — `{"b":1,"a":2}` and `{"a":2,"b":1}` are semantically identical but produce different SHA-256 hashes. Canonical JSON eliminates this ambiguity.

**Rules (locked specification, never changes):**
- Object keys sorted lexicographically (Unicode code point order)
- No insignificant whitespace (no spaces, no newlines)
- Numbers written without unnecessary decimal points
- Dates serialised as ISO-8601 UTC (`2026-01-01T00:00:00.000Z`)
- `undefined` normalised to `null`
- UTF-8 encoding, no BOM

This guarantees that the same data always produces the identical string, which always produces the identical hash, regardless of when or where the canonicalisation runs.

---

## How Generation Works (API Side)

1. User requests `GET /periods/:periodId/evidence`
2. `EvidenceService` queries the database for the period, all ledger entries, accounts, and audit logs
3. Computes the `rootHash` from canonical JSON of entries + balances
4. Builds all 5 data files
5. Signs the manifest with Ed25519 using `EVIDENCE_SIGNING_KEY`
6. Returns as JSON or ZIP archive
7. Persists an `EvidencePack` record to the database

---

## How Verification Works (API or CLI)

**API:** `POST /v1/evidence/verify` — upload a pack, receive verification results

**CLI:** `pnpm evidence:verify <zipPath>` — verify a pack from the command line
- Exit code 0 = valid
- Exit code 1 = invalid
- Exit code 2 = error

Both use the same `verifyEvidencePack()` function from `packages/shared/src/evidence/verifier.ts`.

---

## Why This Matters

### For ATO Compliance
The Tax Administration Act 1953 requires records to be retained for 5 years. An evidence pack is a self-contained proof that can be verified years later without access to the original system.

### For BAS Agents
When the ATO questions a BAS lodgement, the agent can provide a signed evidence pack proving:
- The ledger data was complete and balanced at the time of lodgement
- The audit trail of who-did-what is unbroken
- The period was properly locked before the BAS was prepared
- The pack was signed by the generating system's private key

### For Legal Defence
In the event of a penalty dispute, the evidence pack provides cryptographic proof that the calculations were based on the recorded data at the time — not reconstructed after the fact.

### What No Incumbent Offers
No current accounting software (Xero, MYOB, QuickBooks, Reckon) produces cryptographically signed evidence packs. Their audit trails are editable lists. ClearCompliance's packs are tamper-evident by construction — any modification to any file is detectable by the verifier.
