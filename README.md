# ClearCompliance

[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-116%20passing-brightgreen.svg)](apps/api-gateway/src)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Phase Progress](https://img.shields.io/badge/MVP%20Progress-Phase%20D%20Complete-success.svg)](docs/apgms/MVP_ROADMAP.md)

Prototype compliance-grade platform for Australian PAYGW/GST obligations with deterministic ledgering, locked periods, and evidence packs.

## Start here

- **APGMS product/system docs:** docs/apgms/README.md
- **Demo runbook:** docs/DEMO_RUNBOOK.md
- **Repository docs map:** docs/README.md

## What lives where

- **docs/**: repo-level governance and how we work (authoritative specs, threat model, runbooks)
- **docs/apgms/**: APGMS/ClearCompliance product documentation (domain model, invariants, regulator access, demo semantics)

## Authoritative specs (MVP)

- **Canonical JSON + hashing:** docs/CRYPTO_CANONICALIZATION.md
- **Threat model (repo baseline):** docs/THREAT_MODEL.md

## Status

**Current Phase:** Phase D Complete ✅ (4th of 16 phases, A-P)

**Latest Features:**
- ✅ Period management with locking and snapshots
- ✅ Ledger posting with 8 entry types and business rules
- ✅ Deterministic balance recompute with golden fixtures
- ✅ Global idempotency with SHA-256 fingerprinting
- ✅ Transaction-based duplicate detection
- ✅ Response caching with redaction
- ✅ Shared Zod contracts with request/response validation
- ✅ Type-safe API boundaries with runtime validation
- ✅ Enum consolidation (single source of truth)

**Test Coverage:** 116 tests passing (43 in api-gateway, 73 in shared)

**Next:** Phase E - Encrypted Connector Credentials + Audit Events

**Notes:**
- This repository is intentionally **MVP-first**.
- CI/workflows are optional and can be introduced after deterministic commands exist.
- See [MVP_ROADMAP.md](docs/apgms/MVP_ROADMAP.md) for full 16-phase plan

