# MVP Roadmap (APGMS)

## Phase 0: Repo baseline
- Docs pack present
- No CI until deterministic commands exist
- Plan file for bootstrap choices

## Phase 1: Core skeleton
- Shared Zod contracts
- API skeleton + webapp skeleton
- Tenant + auth primitives

## Phase 2: Ledger + periods
- Period creation + locking
- Ledger posting (idempotent)
- Recompute invariants + fixtures

## Phase 3: Evidence packs
- Canonical JSON + hashing
- Manifest + pack generator
- Verifier tool

## Phase 4: Regulator portal
- Evidence-only token model
- Read-only endpoints
- Audited access

## Phase 5: Connectors (mock)
- Normalized event ingestion
- Replay/idempotency demos

## Phase 6: Hardening (later)
- CI, branch rules, protected artifacts
- Key management improvements
- More tests + performance profiling