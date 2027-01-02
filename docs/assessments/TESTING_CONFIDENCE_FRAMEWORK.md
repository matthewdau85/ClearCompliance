# When Can You Trust It Works? — Engineering Testing Confidence Framework

**Date:** 2026-02-21
**Context:** Internal engineering assessment, pre-revenue prototype; not independent assurance

> **Note:** ClearCompliance is currently a functional prototype. This document provides a framework for building confidence that the system works correctly, both through automated testing and real-world validation.

---

## The Confidence Pyramid

```
                    ┌─────────────────┐
                    │   PRODUCTION    │  Real clients, real ATO
                    │   CERTAINTY     │  lodgments, real money
                    │   (99.9%+)      │
                    ├─────────────────┤
                    │  PILOT CLIENTS  │  3-5 BAS agents,
                    │  CONFIDENCE     │  real data, manual
                    │  (95-99%)       │  cross-check
                ┌───┼─────────────────┼───┐
                │   │  TEST + MANUAL    │   │
                │   │  VALIDATION     │   │  ← You are here
                │   │  (85-95%)       │   │
                ├───┼─────────────────┼───┤
                │   │  AUTOMATED      │   │
                │   │  TESTS ONLY     │   │
                │   │  (70-85%)       │   │
                └───┴─────────────────┴───┘
```

---

## Level 1: Internal validation reported at the assessment date

### Claims reported from 2,853+ historical automated tests (not current release evidence)

- **Tax calculations are deterministic** — same inputs always produce same outputs (100-iteration tests)
- **Golden values match ATO examples** — PAYGW coefficient calculations verified against ATO-published worked examples
- **Immutability is enforced** — middleware correctly blocks update/delete on ledger entries and audit logs
- **Tenant isolation works** — cross-tenant reads/writes are detected and rejected
- **Auth middleware is correct** — JWT verification, header fallback disabled in production, agent switching
- **RBAC is correct** — 49 actions mapped to 6 roles with explicit capability sets
- **State machines enforce transitions** — invalid period transitions are rejected
- **BAS field mapping is correct** — ledger entry types map to correct BAS fields
- **Idempotency keys prevent duplicates** — deterministic keys for financial operations

### What internal tests CANNOT prove

- **Real-world data behaves like test data** — edge cases from actual payroll systems, bank feeds, and accounting software are not represented in tests
- **ATO actually accepts the BAS output** — no integration with ATO production or testing environments exists
- **Users understand the workflow** — no usability testing with real BAS agents
- **Performance at scale** — soak test covered 69 requests; real load patterns are unknown
- **Third-party integrations work** — all connectors are mock implementations
- **Compliance claims are legally defensible** — no external audit or legal review has validated the claims

---

## Level 2: What You Need Before Pilot Clients (95%+ Confidence)

### Mandatory before giving access to a BAS agent

| Validation | Method | Why internal tests are insufficient |
|------------|--------|---------------------------|
| **Cross-check against manual BAS** | BAS agent manually calculates BAS for a test period, then compares to ClearCompliance output field-by-field | Real-world data has quirks (rounding, GST-free items, salary sacrifice) that synthetic data doesn't capture |
| **Real Xero data sync** | Connect to real Xero account with 12+ months of actual data | Mock connectors return static data; real APIs have pagination, rate limits, malformed fields, timezone issues |
| **ATO test environment lodgment** | Use ATO's conformance testing to submit a test BAS | Your BAS output format may not match what ATO expects even if the numbers are correct |
| **External penetration test** | Hire a security firm to attempt to breach the deployed application | Internal tests cover selected patterns; independent assessors can identify additional attack paths |
| **Independent tax review** | Qualified BAS agent or tax accountant reviews calculation methodology | Internal formula checks are not independent verification of regulatory interpretation |
| **Data migration validation** | Import real client data and verify it round-trips correctly | Data cleaning, encoding, and edge cases in real CSV/Xero exports |

### What "95% confidence" means in practice

At this level, you can reasonably trust that:
- Tax calculations match the ATO's published methods to the cent
- Data entered into the system cannot be silently lost or corrupted
- Users cannot accidentally access each other's data
- The BAS output is a faithful representation of the underlying ledger

You CANNOT yet trust that:
- The system handles every real-world payroll scenario correctly
- ATO will accept the BAS submission without issues
- The system performs under production load

---

## Level 3: What You Need From Real Clients (99%+ Confidence)

### First 3-5 pilot clients (BAS agents)

| Validation | When | Acceptance Criteria |
|------------|------|-------------------|
| **Parallel run (3 quarters)** | Months 1-9 | BAS agent prepares BAS manually AND using ClearCompliance for the same periods. All fields match within $1. |
| **Reconciliation accuracy** | Each quarter | ClearCompliance's reconciliation flags the same variances the agent finds manually. No false negatives (missed variances). |
| **Evidence pack acceptance** | First audit | An auditor reviews the evidence pack and confirms it provides the information they need. |
| **Edge case discovery** | Ongoing | Log every case where ClearCompliance produces a different result from manual calculation. Root cause each discrepancy. |
| **User workflow friction** | Months 1-3 | Observe BAS agents using the system. Record every point where they're confused, make a mistake, or need to leave the workflow. |

### How to know when to stop parallel-running

**The rule: 3 consecutive quarters with zero discrepancies for a given client.**

If ClearCompliance matches the manual BAS to the cent for Q1, Q2, and Q3, that client can move to ClearCompliance-only for Q4. The agent still reviews the output but doesn't need to do the manual calculation.

If any quarter has a discrepancy:
1. Root cause it immediately
2. Fix the code
3. Restart the 3-quarter count for that client
4. Check if the same issue affects other clients

---

## Level 4: Production Certainty (99.9%+)

### What "production certainty" requires

| Requirement | Status | Timeline |
|-------------|--------|----------|
| SOC 2 Type II audit | Not started | 6-12 months |
| ATO DSP registration | Not started | 3-6 months |
| PI insurance ($2M+) | Not started | 1 month |
| 12 months of zero-discrepancy BAS lodgments | Not started | 12+ months |
| External penetration test (zero critical/high) | Not started | 1-2 months |
| 99.9% uptime over 6 months | Not started | 6 months |

---

## Failsafes That Protect Clients and You

### Currently implemented

| Failsafe | Protection | How it works |
|----------|------------|-------------|
| **Reconciliation-gated locking** | Prevents filing incorrect BAS | System blocks period lock when expected vs actual variance exceeds threshold |
| **Immutable ledger** | Prevents retroactive changes | Cannot edit or delete ledger entries after creation; corrections via new entries |
| **Hash-chained audit trail** | Proves what happened when | Every action recorded with hash chain — tamper-evident record |
| **Evidence pack signing** | Proves data integrity | Ed25519 digital signatures on period snapshots |
| **Two-step BAS lodgment** | Prevents accidental filing | "Record BAS" → separate "Confirm ATO Lodgment" with manual reference entry |
| **Role-based access** | Prevents unauthorized actions | 6 roles, 49 actions, privilege-sensitive action logging |
| **Tenant isolation** | Prevents data leakage | 3-layer isolation with default-deny semantics |

### Must add before real clients

| Failsafe | Protection | Effort |
|----------|------------|--------|
| **Reconciliation enforcement on lock** | Server-side block, not just advisory | 4-6 hours |
| **Evidence badge truthfulness** | Don't show fake "verified" badges | 1-2 hours |
| **Stale data warnings** | Alert when displayed data may be outdated | 2-3 hours |
| **ATO reference format validation** | Prevent fake ATO references | 1 hour |
| **Rate limiting** | Prevent abuse | Configurable per-endpoint (designed, not deployed) |
| **Error notification** | Alert you when client encounters errors | 4-8 hours |

### Must add before scale

| Failsafe | Protection | Effort |
|----------|------------|--------|
| **Automated monitoring** | Know before clients tell you | OpenTelemetry + alerting |
| **Database backup verification** | Know backups actually work | Automated restore testing |
| **Disaster recovery testing** | Know you can recover | DR test plan execution |
| **Compliance monitoring dashboard** | Track system health metrics | Custom dashboard |

---

## The Honest Assessment

### What you CAN be confident about today

The tax calculation engine is mathematically correct. 2,853+ tests with zero failures, determinism verified, golden values matching ATO publications. The architectural decisions (immutable ledger, hash chains, tenant isolation) are sound and correctly implemented.

### What you CANNOT be confident about without real clients

- Whether the calculations handle every real-world payroll scenario (salary sacrifice, multiple employers, partial periods, mid-year starts, foreign income, etc.)
- Whether BAS agents can use the interface efficiently without training
- Whether the Xero/MYOB data imports capture all the fields needed for accurate BAS
- Whether the system performs under production load with real database sizes

### The path from "probably works" to "definitely works"

1. **Today → 3 months:** Fix P0 items from the certification audit. Get Xero App Partner certification. Find 2-3 BAS agents willing to pilot.
2. **3-6 months:** Parallel-run BAS preparation alongside manual for 1-2 quarters. Root cause every discrepancy. Fix and re-verify.
3. **6-12 months:** Expand to 5-10 agents. Track zero-discrepancy streaks. Engage SOC 2 auditor.
4. **12-18 months:** With 3+ quarters of zero-discrepancy data across 5+ clients, you have production certainty for the validated scenarios.

**Internal testing cannot substitute for the parallel-run phase.** Tests provide bounded evidence for the exercised scenarios. Real-client validation and independent review are required before making production claims.

---

*Document prepared for ClearCompliance v1.43.0 — pre-revenue prototype phase.*
