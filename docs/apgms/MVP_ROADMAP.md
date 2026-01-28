# MVP Roadmap (APGMS)

This roadmap shows the high-level phases for the APGMS MVP. For detailed implementation phases (A-P), see `_prompts/apgms_v1/01_claude-super-prompt-apgms_v1.txt`.

## Phase 0: Repo baseline ✅ COMPLETE
- ✅ Docs pack present (DECISIONS.md, CRYPTO_CANONICALIZATION.md, THREAT_MODEL.md, APGMS docs)
- ✅ No CI until deterministic commands exist
- ✅ Plan file for bootstrap choices (`.repo-bootstrap/plan.json`)
- ✅ Git repo initialized on `dev` branch

## Phase 1: Core skeleton 🔄 IN PROGRESS
- ✅ Shared utils (canonical JSON, SHA-256 hashing) - **Phase A complete**
- ✅ API skeleton (Fastify + Prisma plugin) - **Phase A complete**
- 🔄 Shared Zod contracts - **Phase D pending**
- ⏳ Webapp skeleton - **Not started**
- ✅ Tenant primitives (organisationId scoping) - **Phase A complete**
- 🔄 Auth primitives (mock auth only) - **Phase L for real JWT/RBAC**

## Phase 2: Ledger + periods 🔄 IN PROGRESS
- ✅ Period creation + locking - **Phase A complete**
- ✅ Period snapshots with deterministic rootHash - **Phase A complete**
- ✅ Period reopening with version increment - **Phase A complete**
- ✅ Canonical JSON implementation - **Phase A complete**
- ⏳ Ledger posting (idempotent) - **Phase B + C pending**
- ⏳ Recompute invariants + golden fixtures - **Phase B pending**

**Detailed phases:**
- Phase A (Periods + Snapshots) ✅ COMPLETE
- Phase B (Ledger invariants + entry types + recompute) - NEXT
- Phase C (Global idempotency + dedup)

## Phase 3: Evidence packs ⏳ NOT STARTED
- ✅ Canonical JSON + hashing (foundational utils) - **Phase A complete**
- ⏳ Manifest + pack generator - **Phase G pending**
- ⏳ Evidence storage - **Phase N pending**
- ⏳ Verifier CLI tool - **Phase G pending**

**Detailed phases:**
- Phase G (Evidence verify CLI)
- Phase N (Evidence storage + deletion)

## Phase 4: Regulator portal ⏳ NOT STARTED
- ⏳ Evidence-only token model - **Phase H pending**
- ⏳ Read-only endpoints - **Phase H pending**
- ⏳ Audited access - **Phase F + H pending**
- ⏳ Separate /regulator route tree - **Phase L pending**

**Detailed phases:**
- Phase F (Audit logs + hash chain)
- Phase H (Regulator tokens + evidence middleware)
- Phase L (RBAC + regulator UX)

## Phase 5: Connectors (mock) ⏳ NOT STARTED
- ⏳ Encrypted connector credentials - **Phase E pending**
- ⏳ Normalized event ingestion - **Phase O pending**
- ⏳ Production-parity mock connectors - **Phase O pending**
- ⏳ Replay/idempotency demos - **Phase O pending**
- ⏳ Scheduler - **Phase O pending**

**Detailed phases:**
- Phase E (Encrypted connector credentials)
- Phase O (Mock connectors + demo parity + scheduler)

## Phase 6: Hardening ⏳ NOT STARTED
- ⏳ Test floor (Vitest + Playwright) - **Phase J pending**
- ⏳ Config schema validation - **Phase K pending**
- ⏳ Migrations documentation - **Phase M pending**
- ⏳ Observability basics - **Phase M pending**
- ⏳ Demo stress testing - **Phase P pending**
- ⏳ CI + branch rules - **Post-Phase P**
- ⏳ Key management improvements (KMS) - **Post-MVP**
- ⏳ Performance profiling - **Post-Phase P**

**Detailed phases:**
- Phase I (Demo seed - core identities)
- Phase J (Test floor - Vitest + Playwright smoke)
- Phase K (Config schema validation fail-fast)
- Phase M (Docs + observability + versioning + migrations)
- Phase P (Demo docs + stress + edge-case harness + video mode)

---

## Current Status (2026-01-29)

**Completed:** Phase 0, Phase A (Periods + Snapshots + Canonical JSON/Hashing)

**Next:** Phase B (Ledger Invariants + Entry Types + Recompute + Golden Fixtures)

**See also:**
- `_prompts/apgms_v1/01_claude-super-prompt-apgms_v1.txt` - Full 16-phase execution plan (A-P)
- `PHASE_A_COMPLETE.md` - Phase A implementation summary
- `docs/DECISIONS.md` - MVP locked decisions