# Evidence Packs

## Definition
An evidence pack is a verifiable artifact bundle proving:
- what inputs were used
- what computations were performed
- what obligations were produced
- what state was locked
- what audit trail exists

## Minimum contents (MVP)
- manifest.json (files + sha256)
- period.json (boundaries, lock time, version)
- obligations.json (computed outputs)
- ledger_snapshot.json (or summary + hash)
- audit_chain.json (or export with hashes)
- verification_report.json (output of verifier tool)

## Hashing rules
- Canonical JSON (sorted keys, stable timestamps format)
- sha256 for file checksums
- Audit hash chaining prevHash + eventHash

## Verification (must exist)
- Recompute file hashes and compare to manifest
- Validate manifest schema
- Validate audit chain continuity
- Output PASS/FAIL with details