# Architecture Decision Records

This directory contains Architecture Decision Records (ADRs) for ClearCompliance.

## Process

1. Copy `0000-template.md` and rename with the next number and a slug: `NNNN-short-title.md`
2. Fill in Context, Decision, and Consequences
3. Set Status to **Proposed**
4. After team review, update Status to **Accepted** (or **Rejected**)
5. If superseded later, update Status to **Superseded by [ADR-NNNN](NNNN-slug.md)**

## Naming Convention

- `NNNN` — zero-padded sequential number
- Slug — lowercase, hyphen-separated summary

## Lifecycle

`Proposed` → `Accepted` → (optionally) `Deprecated` or `Superseded`

## Index

| ADR | Title | Status |
|-----|-------|--------|
| [0001](0001-period-model.md) | Period Model | Accepted |
| [0002](0002-ledger-invariants.md) | Ledger Invariants | Accepted |
| [0003](0003-idempotency.md) | Idempotency Across Mutations | Accepted |
| [0004](0004-contract-validation.md) | Contract / Schema Validation | Accepted |
| [0005](0005-connector-credential-storage.md) | Connector Credential Storage | Accepted |
| [0006](0006-audit-log-integrity.md) | Audit Log Tamper Protection | Accepted |
| [0007](0007-evidence-verification.md) | Evidence Verification | Accepted |
| [0008](0008-regulator-access.md) | Regulator Access | Accepted |
| [0009](0009-demo-seed.md) | Demo Seed Strategy | Accepted |
| [0010](0010-testing-strategy.md) | Testing Strategy | Accepted |
| [0011](0011-config-validation.md) | Config Validation | Accepted |
| [0012](0012-api-versioning-strategy.md) | API Versioning Strategy | Proposed |
| [0013](0013-single-deploy-path.md) | One Deploy Path — Terraform Staging | Proposed |
