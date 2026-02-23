# Vertical Slice Spec: Monthly BAS with PAYGW + GST Credit (Likely Retained)

**Document ID:** VS-001
**Version:** 1.0
**Date:** 24 February 2026
**Classification:** Internal — Product Specification
**Source:** SavvyWise specialist feedback + BASAAG 30 Aug 2012 / 26 Mar 2015

---

## 1. Persona and Goal

**Brisbane BAS agent** preparing a monthly BAS with PAYGW withholding and a GST refund likely subject to ATO retention for verification.

**End-to-end flow:**
Ingest payroll (KeyPay) + sales/purchases (Xero) → compute PAYGW/GST/Super → create BAS → lodge via SBR sandbox → handle possible refund retention (status + docs) → produce Ed25519-signed evidence pack → payment initiation (test rails) → immutable ledger entries.

---

## 2. Scope (MVP)

| Component | In Scope | Out of Scope |
|-----------|----------|-------------|
| **Ingest** | Xero (sales/purchases), KeyPay (payroll) via existing connectors | Employment Hero, bank feeds |
| **Compute** | PAYGW, GST, Super (SG) | FBT (placeholder off), WET, LCT |
| **BAS** | Prepare + lodge + payment + refund retention | Annual BAS, GST instalment method |
| **SBR** | Sandbox integration with queue/retry | Production SBR credentials |
| **Payments** | Test PayTo/BPAY/NPP rails with trust hold | Production payment gateway |
| **Evidence** | Ed25519-signed pack per period | External timestamping |

---

## 3. Key Flows

### 3.1 Reconciliation and Lock

1. Require zero-variance reconciliations:
   - Bank feed vs payroll journals (PAYGW)
   - GST sub-ledger vs GL (input tax credits vs output tax)
   - Super calculated vs remitted
2. On lock:
   - Write hash-chained `LedgerEntry` records (append-only)
   - Create `PeriodSnapshot` with SHA-256 root hash
   - Generate Ed25519-signed `EvidencePack`
   - Transition period: `OPEN → LOCKED`

### 3.2 BAS Preparation and Validation

1. Populate BAS labels from ledger aggregates:
   - **W1** (gross wages), **W2** (PAYGW withheld), **W4** (total PAYGW)
   - **G1** (total sales), **1A** (GST on sales), **1B** (GST on purchases)
   - **Label 9** (total payable/refundable)
2. Variance checks:
   - Compare W2/W1 effective rate vs prior period (flag >5% variance)
   - Compare GST collected vs prior period (flag >20% variance)
   - Surface AI anomaly alerts if Z-score > 2
3. Manual override fields: G2-G4, G7, G9-G10, G13-G15, G18

### 3.3 SBR Lodgment (Sandbox)

1. **Queue submission** with idempotency key (`sha256(org_id + bas_id)`)
2. **Retry** with exponential backoff (5s, 30s, 2min, 10min)
3. **Dead-letter** after 4 attempts with user notification
4. **Capture ATO receipt ID** → store on `BasReturn.atoReferenceNumber`
5. **Outage handling** (per BASAAG 26 Mar 2015 — GovReports outage):
   - "Accepted but delayed" status in UI
   - Scheduled catch-up job when SBR recovers
   - Transparent messaging to agent/client

### 3.4 Refund Verification Handling (if GST Credit)

**State machine:** (per BASAAG 30 Aug 2012 — retention for verification)

```
BAS_LODGED (GST credit)
    → REFUND_EXPECTED (Label 9 < 0; day 0)
    → REFUND_NOTIFIED (ATO notifies retention; by day 14)
    → INFO_REQUESTED (ATO requests further information)
    → UNDER_REVIEW (ATO reviewing evidence)
    → RELEASED (refund issued)
    → OFFSET (ATO offset against other obligations)
```

**SLA timers:**
- Day 0: BAS lodged with GST credit position
- Day 14: If no ATO notification → auto-flag as "expected release"
- Day 30: If retained → prompt for evidence preparation
- Day 60: Objection window opens if refund withheld

**Evidence checklist** (surfaced in UI when refund retained):
- [ ] Tax invoices > $82.50 (GST-inclusive) for all ITC claims
- [ ] Contracts supporting capital acquisitions
- [ ] Funding documentation (if asset purchases)
- [ ] Stock movement records (if inventory-based)
- [ ] Bank statements confirming payments
- [ ] Supplier ABN verification

**Secure messaging templates:**
- "ATO has notified retention of your GST refund for verification"
- "Please provide the following evidence to support your ITC claims"
- "Your refund has been released — [amount] credited to your nominated account"

### 3.5 Payment Initiation

For BAS payable (Label 9 > 0):
1. Create payment order via test PayTo/BPAY/NPP/EFT rails
2. Enforce "one-way" tax accounts — only `BAS_PAYMENT` withdrawals permitted
3. Place 72-hour trust hold before execution
4. Verify hold → route → submit → settle (or retry)
5. Record payment entries as `BAS_PAYMENT` ledger entries on designated tax accounts

---

## 4. Non-Functionals

| Category | Requirement |
|----------|-------------|
| **Security** | MFA/WebAuthn enforced for agents; APPs/NDB-ready incident playbook |
| **Encryption** | AES-256-GCM for credentials; keys in AWS KMS with rotation schedule |
| **Multi-tenancy** | Prisma tenant middleware (49 models) + PostgreSQL RLS (new) |
| **Isolation tests** | Per-route tenant isolation assertions; red-team cross-tenant access |
| **Auditability** | Append-only ledger; immutable AuditLog; hash-chained; full user/action trails |
| **Performance** | BAS preparation < 5s; evidence pack generation < 10s; lodgment queue < 30s |

---

## 5. Acceptance Tests (Tied to ATO Guidance)

### 5.1 Refund Retention (BASAAG 30 Aug 2012)

- [ ] BAS with GST credit correctly calculates negative Label 9
- [ ] Refund retention state machine transitions correctly
- [ ] SLA timer fires notification at day 14
- [ ] Evidence checklist surfaces when retention notified
- [ ] Secure messaging templates render correctly
- [ ] Refund release updates BAS status and creates ledger entry

### 5.2 SBR Integration (BASAAG 26 Mar 2015)

- [ ] SBR submission queued with idempotency key
- [ ] Retry with exponential backoff (4 attempts)
- [ ] Dead-letter after max retries with user notification
- [ ] ATO receipt ID captured on successful submission
- [ ] Outage scenario: "accepted but delayed" status displayed
- [ ] Catch-up job processes queued submissions on recovery

### 5.3 PAYG Rules (AU Plugins)

- [ ] PAYGW calculated using NAT 1004 coefficient formula (y = ax - b)
- [ ] Due dates reflect ATO lodgment program (28th for quarterly, 21st for monthly)
- [ ] Agent electronic lodgment concession dates calculated
- [ ] PAYG instalment (T9) included in BAS when applicable

### 5.4 Evidence Pack Integrity

- [ ] Ed25519 signature verifies on generated evidence pack
- [ ] SHA-256 root hash matches ledger entries + account balances
- [ ] Hash chain continuity maintained across audit log entries
- [ ] Evidence pack includes: manifest, ledger snapshot, account balances, audit chain

---

## 6. Execution Plan (30/60/90 Days)

### Days 0-30: Foundation

- [ ] Build refund-retention state machine (`RefundVerification` model + service)
- [ ] Build evidence checklists UI (React components)
- [ ] SBR sandbox wiring: myGovID M2M credentials, payload builder, queue with idempotency
- [ ] Receipt ID capture → `BasReturn.atoReferenceNumber`
- [ ] Define policy-change pipeline repo path and CI gates
- [ ] Assign policy stewards per tax type
- [ ] First tabletop drill: emergency rate change scenario

### Days 31-60: Integration

- [ ] Vertical slice E2E with 2 pilot BAS agents (Brisbane)
- [ ] Parallel lodge: submit via ClearCompliance AND manual ATO portal; compare results
- [ ] Add PostgreSQL RLS policies (defence-in-depth)
- [ ] Run isolation and red-team tests
- [ ] Connector contract tests + canary health checks for Xero/KeyPay
- [ ] Stale-data banners when connector sync > 24h old

### Days 61-90: Hardening

- [ ] Period-lock → evidence pack hardening (external timestamping evaluation)
- [ ] Regulator_readonly dashboard improvements
- [ ] Payment test rails with one trust-hold scenario end-to-end
- [ ] Legal memo on AFSL/AML-CTF boundaries (external counsel)
- [ ] Telemetry dashboards: TTD, refund-cycle times, SBR success rates
- [ ] SLA reporting automation

---

## 7. ATO Alignment

| ATO Source | Requirement | How This Spec Addresses It |
|-----------|-------------|---------------------------|
| BASAAG 30 Aug 2012 | Retention-for-verification process | RefundVerification state machine with SLA timers |
| BASAAG 30 Aug 2012 | Push to electronic portals | SBR sandbox integration |
| BASAAG 30 Aug 2012 | GST governance self-assessment | Evidence checklist + anomaly flags |
| BASAAG 26 Mar 2015 | SBR transition | Full SBR M2M pipeline with queue/retry |
| BASAAG 26 Mar 2015 | Activity Statements Online | BAS workflow digitised end-to-end |
| BASAAG 26 Mar 2015 | DSP reliability expectations | Outage handling, dead-letter, catch-up |
| BASAAG 26 Mar 2015 | Open forums / feedback | Pilot with BAS agents; join ATO forums |

---

**Approved by:** [Pending]
**Next Review:** After Days 0-30 milestone
