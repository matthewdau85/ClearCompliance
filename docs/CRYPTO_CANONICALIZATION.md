# Canonicalization & Hashing (MVP)

## Canonical JSON
Define and use one canonicalization algorithm everywhere evidence/audit hashing is used.

MVP rules (example; adjust if needed):
- UTF-8
- Stable key ordering (lexicographic)
- No insignificant whitespace
- Numbers normalized (no NaN/Infinity)
- Dates/times normalized to ISO-8601 UTC (Z)

## Hash chaining
Each audit event stores:
- prevHash
- eventHash = sha256(canonicalJson(eventFields + prevHash))

## Evidence packs
- Manifest contains checksums for all pack files.
- Verification recomputes and compares.
- Signature placeholder for future.
