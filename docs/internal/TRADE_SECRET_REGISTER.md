# Trade Secret Register — ClearCompliance

> **CLASSIFICATION: RESTRICTED**
> This document is itself confidential. Do not disclose outside of NDA-bound parties.

---

## Date Established: 2026-02-21

---

## Secrecy Measures in Effect

| # | Measure | Date Implemented |
|---|---------|-----------------|
| 1 | Source code in private GitHub repository | Repository creation date |
| 2 | `CONFIDENTIALITY.md` notice in repository root | 2026-02-21 |
| 3 | No source code published or disclosed publicly | Ongoing |
| 4 | API documentation publishes interface only, not implementation details | Ongoing |
| 5 | Desktop app distributed as ASAR-packaged, obfuscated JS (no source maps) | 2026-02-21 (source map exclusion fix) |
| 6 | Desktop build script filters out `.js.map`, `.d.ts`, `.d.ts.map` from all directories | 2026-02-21 |
| 7 | Vite production build excludes source maps (default `sourcemap: false`) | Since initial build configuration |
| 8 | JavaScript obfuscation applied to all first-party code in desktop builds (main.js, preload.js, lib/, api-dist/, @clearcompliance packages) | Since desktop app creation |
| 9 | Production secrets managed via environment variables, not source control | Ongoing |
| 10 | Mobile app distributes compiled webapp bundle only (no source) | Since mobile app creation |
| 11 | Access review schedule: quarterly | Established 2026-02-21 |

---

## Trade Secrets Identified

### Tier 1 — Core Trade Secrets (Highest Value)

| ID | Secret | Files | Description |
|----|--------|-------|-------------|
| TS-001 | Debt lifecycle orchestration | Multiple services | End-to-end flow: obligation → allocation → reconciliation gate → period lock → BAS → lodgement → trust hold → ATO payment routing → settlement → evidence pack |
| TS-002 | Reconciliation tolerance algorithm | `reconciliationService.ts` | Dual-threshold (absolute $5 + relative 1%), over-allocation allowance, `canLock` advisory gate with `?force=true` bypass governance |
| TS-003 | ATO payment routing priority | `atoPaymentRoutingService.ts` | PayTo → BPAY → NPP → EFT cascade, per-org configuration, velocity checks, 72-hour trust holds, exponential retry |
| TS-004 | Middleware stack ordering | `prisma.ts` | Immutability → Soft Delete → Tenant Isolation; why that order matters |
| TS-005 | AI anomaly thresholds | `aiService.ts` | Z-score > 2 = WARNING, > 3 = CRITICAL on effective PAYGW rate; minimum periods; population std dev; evidence JSON schema |
| TS-006 | Plugin checksum architecture | `loader.ts` | Per-component SHA-256 verification, registration-time check, effective-date routing, expiry warnings |
| TS-007 | Evidence pack verification pipeline | `verifier.ts`, `evidenceService.ts` | 7-point verification order, canonical JSON spec, per-file manifest checksums, Ed25519 signing method |

### Tier 2 — Business Process Secrets

| ID | Secret | Description |
|----|--------|-------------|
| TS-008 | BAS field mapping logic | 8 ledger entry types → BAS fields (W1, W2, 1A, 1B, etc.) with 14-field override governance |
| TS-009 | Allocation idempotency scheme | `allocation:${orgId}:${periodId}:${taxType}:${runId}` key structure |
| TS-010 | Outbound payment idempotency | `sha256("outbound_payment_${organisationId}_${basReturnId}")` |
| TS-011 | Ingest sweep two-phase pipeline | Sync-then-allocate with partial-success semantics |
| TS-012 | Evidence pack manifest schema | 5-file structure, per-file checksums, verification pipeline order |

### Tier 3 — Operational Secrets

| ID | Secret | Description |
|----|--------|-------------|
| TS-013 | Pricing model and unit economics | Tier thresholds, volume discounts, add-on pricing, target margins |
| TS-014 | Pilot conversion playbook | Recruitment channels, onboarding sequence, conversion offer structure |
| TS-015 | Customer segmentation insights | Which BAS agent profiles convert, which features drive retention |
| TS-016 | Product roadmap | Planned features, partnership targets, expansion jurisdictions |

---

## Disclosure Log

Record every NDA-covered disclosure here.

| Date | Recipient | Scope of Disclosure | NDA Reference | Notes |
|------|-----------|-------------------|---------------|-------|
| — | — | — | — | No disclosures to date |

---

## Access Log

| Date | Person | Access Granted/Revoked | Scope |
|------|--------|----------------------|-------|
| 2026-02-21 | Repository owner | Full access | All tiers |

---

## Review Schedule

| Review | Frequency | Next Due |
|--------|-----------|----------|
| GitHub collaborator audit | Quarterly | 2026-05-21 |
| Trade secret register update | When new secrets identified or disclosed | Ongoing |
| Source map verification | Every release | Next release |
| Production build artefact audit | Quarterly | 2026-05-21 |
