# Documentation map

This repo uses a two-layer docs structure:

- **docs/**: repo-level governance and how we work (baseline)
- **docs/apgms/**: product/system documentation for ClearCompliance APGMS

## Quick links

- **APGMS product/system docs:** ../docs/apgms/README.md
- **Demo runbook:** ../docs/DEMO_RUNBOOK.md

## Docs map (MVP)

### Repo governance (docs/)

- **DECISIONS.md**: What we chose and why (MVP defaults + future options)
- **ARCHITECTURE.md**: Repo/system architecture notes at the baseline level
- **DEMO_RUNBOOK.md**: How to demo the system and validate behavior
- **CRYPTO_CANONICALIZATION.md** (AUTHORITATIVE): Canonical JSON rules, hashing inputs/outputs, and stability guarantees
- **THREAT_MODEL.md**: One-page baseline threat model (repo-level)
- **MIGRATIONS.md**: Database migration strategy and history
- **OBSERVABILITY.md**: Logging, tracing, and monitoring setup
- **GIT_WORKFLOW.md**: Git workflow and tagging strategy

### APGMS product docs (docs/apgms/)

- **README.md**: Product/system entrypoint (start here for stakeholders)
- **DOMAIN_OVERVIEW.md**: Domain model overview (periods, ledger, obligations, evidence)
- **PERIODS_AND_LOCKING.md**: Period model, time boundaries, locking, immutability
- **LEDGER_INVARIANTS.md**: Invariants, recomputation, idempotency keys, tests
- **EVIDENCE_PACKS.md**: Evidence pack contents, manifest rules, verification posture
- **TENANCY_AND_RBAC.md**: Tenant boundary enforcement + RBAC capability contract
- **REGULATOR_PORTAL.md**: Regulator token model, scope limits, auditing banners
- **CONNECTORS_AND_NORMALIZATION.md**: Normalization rules for (mock) connector events
- **MVP_ROADMAP.md**: MVP -> Enterprise roadmap increments
- **THREAT_MODEL_APGMS.md**: Product-specific threat model (tenant breakout, token theft, secrets exposure)

## Authority rules (MVP)

- If content overlaps:
  - **CRYPTO_CANONICALIZATION.md** is the authoritative canonicalization/hashing spec.
  - APGMS docs should **reference** it rather than restate it.

