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