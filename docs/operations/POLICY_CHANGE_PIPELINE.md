# Policy Change Pipeline — Blueprint with SLAs

**Document ID:** PCP-001
**Version:** 1.0
**Date:** 24 February 2026
**Classification:** Internal — Operations
**Source:** SavvyWise feedback + BASAAG 26 Mar 2015 alignment

---

## 1. Purpose

Define the process for ingesting, triaging, encoding, testing, and deploying Australian tax law and ATO policy changes into the ClearCompliance APGMS platform. Establish measurable SLAs and governance to ensure timely conformance.

---

## 2. Inputs — Monitored Sources

| Source | URL / Feed | Check Frequency | Owner |
|--------|-----------|-----------------|-------|
| **ATO Legal Database** | ato.gov.au/law | Daily (automated) | PAYGW Steward |
| **ATO Newsroom** | ato.gov.au/newsroom | Daily (automated) | GST Steward |
| **Tax Table Bulletins** | NAT 1004, NAT 3539 | Weekly (manual verify) | PAYGW Steward |
| **BASAAG/ATPF Minutes** | ATO Legal Database | Quarterly | Compliance Lead |
| **SG Rate Gazette** | legislation.gov.au | Annually + on amendment | Super Steward |
| **FBT Determinations** | ATO Legal Database | Annually (Mar) | FBT Steward |
| **ABR/TPB Notices** | abr.gov.au, tpb.gov.au | Monthly | Compliance Lead |
| **Treasury Bills** | aph.gov.au | As announced | Compliance Lead |

**Automated monitoring:** `AtoMonitorService` checks 5 default URLs daily with SHA-256 change detection. Alert on content hash change → creates `AtoMonitorEvent` record.

---

## 3. Triage and Ownership

### 3.1 Policy Stewards

| Tax Type | Steward | Backup |
|----------|---------|--------|
| PAYGW (Div 12, 16) | [TBD] | [TBD] |
| GST (BAS, refunds) | [TBD] | [TBD] |
| Super Guarantee | [TBD] | [TBD] |
| FBT | [TBD] | [TBD] |
| PAYG Instalments | [TBD] | [TBD] |
| WET / LCT | [TBD] | [TBD] |

### 3.2 Severity Classification

| Severity | Criteria | Examples | Deploy SLA |
|----------|----------|---------|------------|
| **BLOCKING** | Incorrect calculations if not updated before effective date | Annual coefficient table update, SG rate change | ≤ 10 biz days before effective date |
| **MATERIAL** | Affects BAS accuracy or user workflows | Threshold changes, BAS field mapping changes | ≤ 5 biz days |
| **URGENT** | Mid-year emergency legislative change | COVID measures, disaster relief provisions | ≤ 48 hours |
| **MINOR** | Rounding corrections, edge cases, documentation | Display text, tooltip updates | Next scheduled release |

### 3.3 Triage Process

1. **Detection:** ATO monitor alert OR manual steward review
2. **Triage ticket** created within **2 business days** of detection
3. **Severity assigned** by steward based on classification above
4. **Impact assessment:** Which plugins, calculators, BAS fields affected?
5. **Encoding spec:** What code changes are needed? Which tests must be added?
6. **Approval:** Compliance Lead signs off on triage before encoding begins

---

## 4. Encoding and Testing

### 4.1 Code Changes

All tax rule changes land as PRs to `packages/plugins/au-20XX/`:

```
packages/plugins/src/au-2026/    ← new plugin for 2026-27 year
packages/plugins/src/au-2025/    ← patch for mid-year change
packages/shared/src/tax/         ← calculator logic changes
packages/shared/src/utils/       ← due date / threshold changes
```

### 4.2 Required Test Coverage

Each change PR must include:

| Test Type | Description | Minimum |
|-----------|-------------|---------|
| **Unit vectors** | Specific input/output test cases from ATO examples | 5 per affected calculator |
| **Golden BAS cases** | Full BAS preparation from known ledger data | 1 per affected BAS field |
| **Cross-plugin regression** | Verify other tax years unaffected | Full plugin test suite (439 tests) |
| **Edge cases** | Boundary values (thresholds, max caps, zero amounts) | 3 per change |
| **Evidence pack regeneration** | Verify evidence pack integrity after recalculation | 1 per affected period type |

### 4.3 Checksum Verification

Plugin data integrity verified via SHA-256 checksums in manifest:
- `paygwTables`, `gstConfig`, `superConfig`, `fbtConfig`, `stslTables`, `medicareLevyConfig`
- Any data change must update corresponding checksum
- Loader rejects plugins with mismatched checksums

---

## 5. Release Management

### 5.1 Staged Rollout

```
Code merged → CI/CD tests pass → Canary orgs (2-3) → Feature flag rollout (10%)
    → General availability (100%) → Monitor anomaly rate for 48h → Confirm
```

### 5.2 Release Gates

| Gate | Criteria | Enforced By |
|------|----------|------------|
| **CI tests** | All 2,764+ tests pass | GitHub Actions (test.yml) |
| **Checksum integrity** | Plugin checksums match data | Plugin loader verification |
| **Canary validation** | No anomaly alerts on canary orgs for 24h | AiAnomalyAlert monitoring |
| **Steward sign-off** | Policy steward confirms encoding matches ATO source | Manual PR approval |
| **Compliance log entry** | Regulatory Changes Register updated | Pre-merge checklist |

### 5.3 Auto-Revert Criteria

If post-deployment:
- Anomaly rate > 5% across all orgs → auto-revert feature flag
- Any BAS calculation variance > $1 vs prior version on same data → alert + manual review
- Drift detector flags divergence from ATO calculator examples → pause rollout

---

## 6. Monitoring and Drift Detection

### 6.1 Drift Detectors

Periodic comparison of calculator outputs against ATO reference calculations:

| Calculator | Reference Source | Comparison Frequency |
|-----------|-----------------|---------------------|
| PAYGW | ATO online tax calculator | Weekly |
| GST | ATO GST calculator | Weekly |
| Super | ATO Super Guarantee calculator | Monthly |
| FBT | ATO FBT calculator | Quarterly |

**Implementation:** Scheduled test suite comparing APGMS outputs against known ATO example scenarios. Alert on any divergence > $1.

### 6.2 Anomaly Alerts

Existing `AiAnomalyAlert` system (Z-score analysis) monitors for:
- PAYGW effective rate variance across periods (z > 2)
- GST collected variance across periods (z > 2)

Extend to include:
- **Cross-version anomaly:** Same ledger data produces different BAS outputs after plugin update
- **Cross-org anomaly:** Unusual variance in BAS amounts across similar organisations

---

## 7. SLAs — Summary

| Metric | Target | Measurement |
|--------|--------|-------------|
| **Median time-to-deploy** (announcement → production) | ≤ 5 business days | Triage ticket created date → release date |
| **Annual table updates** | ≤ 10 biz days before effective date | Plugin publish date vs effective-from date |
| **Urgent/emergency changes** | ≤ 48 hours | Detection → production |
| **ATO process changes** (SBR, portal) | ≤ 15 business days | Detection → production |
| **Triage response** | ≤ 2 business days | Detection → triage ticket |
| **Test coverage per change** | ≥ 5 unit vectors + 1 golden BAS | PR review checklist |
| **Canary soak time** | ≥ 24 hours | Canary deploy → GA |
| **Drift detection interval** | Weekly (PAYGW/GST), Monthly (Super), Quarterly (FBT) | Automated comparison |

---

## 8. Drills and Continuous Improvement

### 8.1 Quarterly Tabletop Exercises

| Drill | Scenario | Participants |
|-------|----------|-------------|
| **Emergency rule change** | Mid-year PAYGW coefficient update effective in 7 days | All stewards + engineering |
| **SBR outage** | ATO SBR gateway down for 48 hours during BAS deadline week | Engineering + support |
| **Refund-hold surge** | 30% of GST credits retained for verification in one month | Compliance + support |
| **Connector failure** | Xero API schema change breaks sync for 50% of orgs | Engineering + support |

### 8.2 Post-Change Review

After every BLOCKING or MATERIAL change deployment:
1. Was the SLA met? If not, why?
2. Were the tests sufficient? Any missed edge cases?
3. Did the drift detector catch the change before manual detection?
4. Update this pipeline document with lessons learned

---

## 9. Regulatory Changes Register (Template)

| Date Detected | Source | Tax Type | Severity | Description | Effective Date | PR # | Tests Added | Deploy Date | SLA Met? |
|--------------|--------|----------|----------|-------------|---------------|------|-------------|-------------|----------|
| 2026-02-24 | ATO Legal DB | PAYGW | BLOCKING | NAT 1004 2026-27 coefficients | 2026-07-01 | — | — | — | — |

Maintained in: `docs/operations/REGULATORY_CHANGES_REGISTER.md` (create when first change is logged).

---

**Approved by:** [Pending — requires CTO and Compliance Lead signatures]
**Next Review:** May 2026 (quarterly)
