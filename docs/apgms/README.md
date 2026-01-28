# ClearCompliance / APGMS Docs Pack

This folder is the APGMS-specific documentation set for ClearCompliance.
It is written for an "ATO-ready" compliance-grade posture even at prototype stage.

## Key themes
- Determinism: same inputs -> same obligations -> same evidence hashes
- Period locking: immutable snapshots and "as-at" evidence
- Ledger invariants: recompute is provable and stable
- Tenant isolation: enforced server-side, testable
- Regulator portal: read-only, scoped tokens, audited access

## Recommended reading order
1. DOMAIN_OVERVIEW.md
2. PERIODS_AND_LOCKING.md
3. LEDGER_INVARIANTS.md
4. EVIDENCE_PACKS.md
5. REGULATOR_PORTAL.md
6. TENANCY_AND_RBAC.md
7. CONNECTORS_AND_NORMALIZATION.md
8. THREAT_MODEL_APGMS.md
9. MVP_ROADMAP.md
## Authoritative references (MVP)

- **Canonical JSON + hashing (AUTHORITATIVE):** ../CRYPTO_CANONICALIZATION.md
- **Demo runbook:** ../DEMO_RUNBOOK.md
- **Repo docs map:** ../README.md

Notes:
- APGMS evidence/audit hashing must follow the canonicalization spec above to stay stable across time, runtimes, and field ordering.

