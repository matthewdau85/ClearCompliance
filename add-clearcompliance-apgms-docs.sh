#!/usr/bin/env bash
set -euo pipefail

# add-clearcompliance-apgms-docs.sh
# Adds a ClearCompliance/APGMS-specific docs pack to the current git repo.
# Safe: only writes docs + README addendum file; does not modify git config/remotes/branches.

say() { printf "%s\n" "$*"; }
die() { printf "ERROR: %s\n" "$*" >&2; exit 1; }

need() { command -v "$1" >/dev/null 2>&1 || die "Missing required command: $1"; }

repo_root() {
  git rev-parse --show-toplevel 2>/dev/null || die "Not inside a git repo."
}

ensure_dir() { mkdir -p "$1"; }

write() {
  local path="$1"
  local content="$2"
  ensure_dir "$(dirname "$path")"
  printf "%s" "$content" > "$path"
}

main() {
  need git

  local root
  root="$(repo_root)"
  cd "$root"

  ensure_dir "docs/apgms"

  write "docs/apgms/README.md" "$(cat <<'MD'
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
MD
)"

  write "docs/apgms/DOMAIN_OVERVIEW.md" "$(cat <<'MD'
# Domain Overview (APGMS)

APGMS = Automated PAYGW and GST Management System.

## What it does (target)
- Computes PAYGW and GST liabilities from normalized business events.
- Maintains a deterministic ledger of postings.
- Locks periods and produces evidence packs for audit/regulator review.
- Supports multi-tenant organizations with strict isolation.
- Exposes a regulator read-only view constrained to evidence artifacts.

## Core objects (suggested)
- Tenant (organisation)
- Users (roles/capabilities)
- Periods (quarterly default, monthly optional)
- Ledger entries (idempotent postings)
- Obligations (computed)
- Evidence pack (manifest + files + hashes)
- Audit log (hash chained)
- Regulator token (scope=EVIDENCE_READ_TENANT)

## Non-negotiables
- Deterministic calculation pipeline
- Stable canonicalization and hashing rules
- Tenant isolation enforced server-side
- Lock semantics for "as-at" evidence
MD
)"

  write "docs/apgms/PERIODS_AND_LOCKING.md" "$(cat <<'MD'
# Periods and Locking

## Period model
- Default: quarterly
- Optional: monthly
- Period boundaries must be explicit (start/end timestamps).

## Lock semantics
- When a period is locked:
  - No mutation to inputs that would affect obligations
  - No mutation to ledger entries in that period (except via explicit reopen/version bump)
  - Evidence packs are tied to the locked period state

## Reopen/version bump (recommended)
If you must change data after lock:
- Create a new period version (or explicit reopen action)
- Record audit event with reason and author
- Evidence pack must record:
  - prior pack reference
  - diff summary (what changed)
  - new hashes

## Demo requirement
- Seed fixtures with fixed dates
- Seed a known period that contains those dates
- Always show:
  - compute -> lock -> pack -> verify
MD
)"

  write "docs/apgms/LEDGER_INVARIANTS.md" "$(cat <<'MD'
# Ledger Invariants

A compliance-grade ledger is not just "transactions in a table".

## Invariants (MVP floor)
- Idempotent posting using idempotency keys.
- Deterministic ordering rules for postings where needed.
- Recompute produces the same totals as incremental posting.
- Entries validated against schema and business rules.

## Recommended fields
- tenantId
- periodId
- entryId (uuid)
- idempotencyKey
- postedAt (timestamp)
- accountCode
- direction (debit/credit)
- amount (integer cents preferred)
- sourceType/sourceId (connector provenance)
- metadata (redacted of secrets)

## Recompute strategy
- Define "golden fixture" test cases
- Recompute from event stream -> expected balances
- Compare to stored balances
- Raise incident if mismatch and lock cannot proceed
MD
)"

  write "docs/apgms/EVIDENCE_PACKS.md" "$(cat <<'MD'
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
MD
)"

  write "docs/apgms/REGULATOR_PORTAL.md" "$(cat <<'MD'
# Regulator Portal (Read-Only)

## Goals
- Provide evidence access without granting operational control.
- Allow independent verification of evidence pack integrity.

## Access model (MVP)
- RegulatorToken:
  - scope: EVIDENCE_READ_TENANT
  - tenantId bound
  - expiry
  - revocation support
- All access is audit logged (hash chained).

## UI/UX semantics
- Read-only banner and scope display
- Only evidence endpoints accessible
- Download endpoints provide:
  - evidence pack zip
  - manifest
  - verify report
MD
)"

  write "docs/apgms/TENANCY_AND_RBAC.md" "$(cat <<'MD'
# Tenancy and RBAC

## Tenancy rules (MVP)
- Tenant identity is derived from session/token, not client input.
- Every query is server-scoped by tenantId.
- Cross-tenant access must be denied and tested.

## RBAC (capabilities)
Suggested capabilities:
- PERIOD_LOCK
- EVIDENCE_GENERATE
- REGULATOR_TOKEN_CREATE
- CONNECTOR_SECRET_MANAGE
- AUDIT_VIEW
- TENANT_ADMIN

## Test requirements
- Create two tenants with distinct data
- Assert tenant A cannot read tenant B evidence or ledger
- Assert regulator token for A cannot access B
MD
)"

  write "docs/apgms/CONNECTORS_AND_NORMALIZATION.md" "$(cat <<'MD'
# Connectors and Normalization

## Why normalization matters
Tax and ledger computation must be driven by a stable internal event contract.
Connectors (bank/payroll/POS/invoicing) are adapters producing normalized events.

## Normalized event contract (suggested)
- eventId (uuid)
- occurredAt (timestamp)
- source (bank/payroll/pos/invoice)
- sourceId (provider event id)
- tenantId (server-added)
- amount (integer cents)
- currency (AUD)
- category (income/expense/wages/gst)
- metadata (no secrets)

## Idempotency
- eventId or idempotencyKey used to deduplicate ingestion.

## Demo requirements
- Provide a deterministic seed pack of events
- Show replay produces no duplicates
- Show same obligations/hashes on repeated runs
MD
)"

  write "docs/apgms/THREAT_MODEL_APGMS.md" "$(cat <<'MD'
# Threat Model (APGMS)

## Primary risks
- Token theft (user/regulator)
- Connector credential leakage
- Tenant isolation failures
- Evidence/audit tampering
- Duplicate injection to alter liabilities

## MVP mitigations
- Scoped regulator tokens (evidence-only) + expiry + revocation + audit
- Secrets never committed; encryption-at-rest later
- Server-side tenancy scoping; tests for tenant breakout
- Canonical JSON + sha256 manifests + verifier tool
- Idempotency keys + dedup store

## What you should not claim in MVP
- Full SOC2/ISO control coverage
- Production key management
- Pen test completion
MD
)"

  write "docs/apgms/MVP_ROADMAP.md" "$(cat <<'MD'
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
MD
)"

  write "docs/apgms/README_ADDENDUM_FOR_ROOT.md" "$(cat <<'MD'
# README Addendum - ClearCompliance APGMS

If you want your root README to include a stronger APGMS overview, copy/paste:

- docs/apgms/README.md index
- docs/apgms/DOMAIN_OVERVIEW.md summary
- docs/apgms/EVIDENCE_PACKS.md summary

This addendum exists so you can choose how marketing-heavy the root README should be.
MD
)"

  say "[OK] Wrote APGMS docs pack under: docs/apgms/"
  say ""
  say "Next commands:"
  say "  git add -A"
  say "  git commit -m \"docs: add APGMS docs pack\""
  say "  git push"
}

main "$@"
