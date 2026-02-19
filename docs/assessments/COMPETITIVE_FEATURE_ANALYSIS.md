# Competitive Feature Analysis

> Version 1.33.0 | 2026-02-19

---

## Executive Summary

ClearCompliance occupies a unique position in the Australian compliance software market. The platform's core differentiator — **cryptographic provability** — is not offered by any competitor at any price point. Meanwhile, competitors lead on established features like STP Phase 2 lodgement and real-time bank feeds.

---

## 1. Competitor Landscape

### Category A: Accounting Platforms (Xero, MYOB, QuickBooks)

Mass-market accounting software with BAS/tax as a feature within a broader product. Serve millions of Australian businesses. BAS lodgement is built-in. Tax calculations happen internally but are opaque — users cannot inspect or verify the methodology.

### Category B: Payroll Platforms (KeyPay, Tanda, Employment Hero)

Specialist payroll systems focused on rostering, timesheets, and pay runs. PAYGW calculations are embedded in the pay run flow. STP Phase 2 reporting is a core feature. No BAS preparation or GST handling.

### Category C: Compliance Audit (Yellow Canary)

Retrospective compliance auditing — analyses historical payroll data to find underpayment. No forward-looking tax preparation, no BAS, no fund management. Primarily B2B sold to enterprises.

### Category D: Enterprise Tax (PwC ONESOURCE, Thomson Reuters)

Large-firm tax management platforms. Full GST/BAS/income tax capability but enterprise-only pricing ($50K-$500K+/year), no self-serve, long implementation cycles. Not accessible to SMEs.

---

## 2. Feature Comparison

### 2.1 Tax Calculation & Lodgement

| Feature | ClearCompliance | Xero/MYOB/QB | KeyPay/Tanda | Yellow Canary | PwC/ONESOURCE |
|---------|:-:|:-:|:-:|:-:|:-:|
| PAYGW calculation | **Transparent** | Hidden | Hidden | No | Hidden |
| GST calculation | Yes | Yes | No | No | Yes |
| BAS preparation | Yes | Yes | No | No | Yes |
| BAS lodgement (SBR) | Planned | Yes | No | No | Yes |
| STP Phase 2 | Planned | Yes | Yes | No | Enterprise |
| FBT calculation | Yes | Partial | No | No | Yes |
| Super guarantee calc | Yes | Yes | Yes | No | Yes |
| PAYG instalments | Yes | Partial | No | No | Yes |
| Multi-tax-year support | **5 years** | Current only | Current only | Historical | Yes |

**What ClearCompliance does that others don't:** Transparent PAYGW methodology. Every calculation traces back to ATO-published NAT 1004 Schedule 1 coefficients. Users can see exactly which tax bracket, which coefficient, and which formula produced every dollar. Every other platform treats this as a black box.

**What others do that ClearCompliance doesn't yet:** STP Phase 2 lodgement and direct SBR (Standard Business Reporting) connectivity to the ATO. These are on the roadmap and require DSP (Digital Service Provider) registration.

### 2.2 Compliance Provability

| Feature | ClearCompliance | Xero/MYOB/QB | KeyPay/Tanda | Yellow Canary | PwC/ONESOURCE |
|---------|:-:|:-:|:-:|:-:|:-:|
| Immutable ledger | **Yes** | No | No | No | No |
| Hash-chained audit trail | **SHA-256** | No | No | No | No |
| Signed evidence packs | **Ed25519** | No | No | No | No |
| Independent verification | **CLI verifier** | No | No | No | No |
| Deterministic proofs | **Yes** | No | No | No | No |
| Reconciliation gating | **Yes** | No | No | No | No |
| Regulator portal | **Yes** | No | No | No | No |

**This entire category is unique to ClearCompliance.** No Australian accounting, payroll, or compliance platform provides cryptographic proof of compliance. The closest analogy is blockchain-based audit trails, but ClearCompliance achieves this without blockchain overhead — just SHA-256 hash chains and Ed25519 signatures stored in PostgreSQL.

**Why it matters:** When the ATO audits a business, the standard response is "here are our records." ClearCompliance's response is "here is a mathematically verifiable proof that these records haven't been altered since creation, signed with a key you can verify independently." This is a fundamentally different proposition.

### 2.3 AI & Intelligence

| Feature | ClearCompliance | Xero/MYOB/QB | KeyPay/Tanda | Yellow Canary | PwC/ONESOURCE |
|---------|:-:|:-:|:-:|:-:|:-:|
| Anomaly detection | **Z-score** | No | No | **Yes (retro)** | Partial |
| BAS forecasting | **Linear reg.** | No | No | No | Enterprise |
| NL search | **Claude API** | Basic search | No | No | Enterprise |
| Smart categorisation | **Claude + rules** | Rule-based | No | No | Rule-based |
| Compliance chatbot | **Claude API** | No | No | No | No |
| Retrospective audit | Planned | No | No | **Core product** | Partial |

**ClearCompliance leads on forward-looking AI.** Anomaly detection, forecasting, and NL search are production features today. Yellow Canary leads on retrospective compliance auditing (finding past underpayments), which ClearCompliance hasn't built yet.

### 2.4 Fund Management & Payments

| Feature | ClearCompliance | Xero/MYOB/QB | KeyPay/Tanda | Yellow Canary | PwC/ONESOURCE |
|---------|:-:|:-:|:-:|:-:|:-:|
| Trust account management | **Yes** | No | No | No | No |
| Tax holding sub-ledger | **Yes** | No | No | No | No |
| PayTo agreements | **Yes** | No | No | No | No |
| Automated ATO payment | **Yes** | Partial | No | No | Enterprise |
| Payment routing (PayTo/BPAY/NPP) | **4 methods** | BPAY only | No | No | Enterprise |
| Pre-funded trust holds | **72h holds** | No | No | No | No |
| Payment reconciliation | **Daily** | No | No | No | Enterprise |

**Fund management is a clear ClearCompliance advantage.** No SME-accessible platform offers trust account sub-ledger management, automated ATO routing with multiple payment methods, or pre-funded trust holds. This is enterprise-grade payment infrastructure at SME pricing.

### 2.5 Platform & Architecture

| Feature | ClearCompliance | Xero/MYOB/QB | KeyPay/Tanda | Yellow Canary | PwC/ONESOURCE |
|---------|:-:|:-:|:-:|:-:|:-:|
| Self-serve SaaS | Yes | Yes | Yes | Yes | No |
| Desktop app (offline) | **Electron** | No | No | No | Desktop |
| Mobile app | **Capacitor** | Yes | Yes | No | No |
| Multi-tenant isolation | **30 models** | Yes | Yes | Yes | Yes |
| RBAC (6 roles) | **Yes** | Yes | Yes | No | Yes |
| MFA (TOTP + WebAuthn) | **Yes** | Yes | TOTP | No | Yes |
| API-first | **158 endpoints** | Yes | Yes | Limited | Yes |
| Connector ecosystem | **15 connectors** | Native | Native | API | Enterprise |
| Open audit trail | **Yes** | Locked | Locked | N/A | Locked |

### 2.6 Education & Guidance

| Feature | ClearCompliance | Xero/MYOB/QB | KeyPay/Tanda | Yellow Canary | PwC/ONESOURCE |
|---------|:-:|:-:|:-:|:-:|:-:|
| Built-in learning module | **5 courses** | Help centre | Help centre | No | Training portal |
| Compliance certificates | **Ed25519 signed** | No | No | No | No |
| Guided BAS workflow | **Step-by-step** | Wizard | N/A | N/A | Consultant-led |
| ATO reference links | **Per page** | Scattered | No | No | Yes |
| Contextual help panels | **Every page** | Tooltips | No | No | Yes |

---

## 3. Moat Analysis

### What Only ClearCompliance Has (Exclusive Features)

1. **Cryptographic compliance proofs** — hash-chained audit logs + Ed25519 signed evidence packs
2. **Independent CLI verifier** — regulator can verify offline without platform access
3. **Transparent NAT 1004 calculations** — visible coefficients, not a black box
4. **Trust account sub-ledger with automated ATO routing** — PayTo, BPAY, NPP, EFT
5. **Pre-funded trust holds** — 72-hour holds before ATO payment
6. **AI compliance chatbot with org context** — conversational interface to compliance data
7. **Signed learning certificates** — verifiable education credentials
8. **Regulator portal with token-based access** — read-only regulator view
9. **Multi-tax-year plugin architecture** — 5 years of ATO rate tables with integrity checksums
10. **Desktop app with embedded database** — offline-capable compliance

### What Competitors Have That ClearCompliance Doesn't

1. **STP Phase 2 lodgement** — KeyPay, Xero, MYOB (requires DSP registration)
2. **Direct SBR BAS lodgement** — Xero, MYOB (requires DSP registration)
3. **Real-time bank feeds** — Xero, MYOB (requires bank partnerships)
4. **Retrospective underpayment audit** — Yellow Canary (planned for ClearCompliance)
5. **Invoicing and accounts receivable** — Xero, MYOB, QuickBooks (out of scope)
6. **Payroll processing and pay runs** — KeyPay, Xero, MYOB (out of scope)
7. **Massive user base and ecosystem** — Xero (3M+ AU businesses)

### Defensibility Assessment

| Moat Type | Strength | Notes |
|-----------|----------|-------|
| Cryptographic provability | **Very Strong** | 18+ months to replicate; requires deep compliance + crypto expertise |
| Tax transparency | **Strong** | Competitors could expose formulas but choose not to (liability risk) |
| Trust account automation | **Strong** | Requires payment infrastructure investment |
| AI/ML pipeline | **Moderate** | Claude API is accessible to anyone; custom models take time |
| Desktop/offline | **Moderate** | Electron is commodity; embedded PG + tenant isolation isn't |
| Education module | **Weak** | Easy to replicate; value is in content, not tech |
| Connector ecosystem | **Weak** | 15 connectors, but all mock/OAuth — real integrations are the moat |

---

## 4. Competitive Positioning Matrix

```
                          CALCULATION FOCUS
                    Low ◄─────────────────► High
                    │                         │
         Low       │  Yellow Canary           │  Xero / MYOB / QB
                    │  (retrospective only)    │  (calc + lodge + pay runs)
   P                │                         │
   R                │                         │  KeyPay / Tanda
   O                │                         │  (payroll-only calc)
   V   ────────────┼─────────────────────────┤
   A                │                         │
   B                │                         │  PwC / ONESOURCE
   I                │                         │  (enterprise calc + audit)
   L                │                         │
   I       High    │                         │  ★ ClearCompliance
   T                │                         │  (calc + proof + payment)
   Y                │                         │
                    │                         │
                    └─────────────────────────┘
```

ClearCompliance is the only platform that combines high calculation capability with high provability. Every other player optimises for one axis.

---

## 5. Strategic Implications

### Near-Term Priorities (Close Competitive Gaps)

1. **DSP registration + SBR lodgement** — removes the biggest "but can it lodge?" objection
2. **Real bank feed connectors** — Basiq or Yodlee integration for live transaction data
3. **STP Phase 2** — table stakes for any platform touching payroll

### Long-Term Advantages (Widen the Moat)

1. **AI-predicted BAS with auto-payment** — nobody else is building this
2. **Cross-org compliance benchmarking** — anonymised industry comparisons
3. **Regulator-certified evidence** — work with ATO to accept evidence packs as formal proof
4. **Agent/practice management** — multi-client dashboard for BAS agents and accountants

### What NOT to Build

- **Invoicing / AR / AP** — compete with Xero's core; not our fight
- **Full payroll processing** — compete with KeyPay's core; integrate instead
- **General accounting** — compete with everyone; stay in compliance lane
