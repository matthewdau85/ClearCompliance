# ClearCompliance — Pricing & Product Offering

---

## Product Tiers

### Starter — Free

**For:** Solo operators and micro-businesses getting started with compliance automation.

**Includes:**
- 1 organisation
- 2 users (Owner + 1 Member)
- Monthly periods only
- PAYGW + GST calculations
- Manual ledger entry
- Basic reconciliation
- PDF evidence export
- Community support

**Limits:**
- 100 ledger entries per period
- 1 financial year of history
- No API access
- No integrations

**Price:** **$0/month**

---

### Professional — Core Plan

**For:** Small businesses, sole practitioners, and bookkeepers managing 1-5 clients.

**Includes:**
Everything in Starter, plus:
- Up to 5 organisations (tenants)
- 5 users per organisation
- Monthly and quarterly periods
- Full tax engine: PAYGW, GST, Super, FBT, PAYG Instalments
- Automated BAS preparation and field mapping
- Reconciliation-gated period locking
- Cryptographically signed evidence packs (SHA-256 + Ed25519)
- Immutable hash-chained ledger
- Compliance alerts (variance, due date, overdue)
- Obligation tracking
- 1 bank feed integration
- Email support (48hr response)

**Limits:**
- 1,000 ledger entries per period per org
- 3 years of history
- API access (read-only)

**Price:** **$49/month per organisation** (billed monthly)
**Annual:** **$470/year per organisation** (save 20%)

---

### Business — Growth Plan

**For:** Accounting firms, bookkeeping practices, and growing businesses managing 5-50 clients.

**Includes:**
Everything in Professional, plus:
- Up to 50 organisations
- 20 users per organisation
- All RBAC roles (Owner, Admin, Member, Regulator Read-Only)
- Full API access (read + write)
- Unlimited integrations (bank feeds, accounting software, payroll)
- Account mapping for connected integrations
- Automated alert generation with severity escalation
- Multi-period correction framework
- Worker classification tracking (employee/contractor)
- Business status tracking (active/administration/ceased)
- Manual override governance with audit trail
- Bulk tax calculations (batch endpoint)
- Priority email support (24hr response)
- Onboarding session (1 hour)

**Limits:**
- 10,000 ledger entries per period per org
- 7 years of history
- 100 API calls per minute

**Price:** **$29/month per organisation** (volume discount)
**Minimum:** 5 organisations ($145/month)
**Annual:** **$279/year per organisation** (save 20%)

---

### Enterprise — Scale Plan

**For:** Large accounting firms, enterprise compliance teams, and RegTech integrators.

**Includes:**
Everything in Business, plus:
- Unlimited organisations
- Unlimited users
- Regulator portal access (read-only tokens with expiry)
- ClearLearn education module (embedded compliance training)
- Learning progress tracking and completion certificates
- Custom tax plugin support (bespoke jurisdiction/year configurations)
- Dedicated tenant isolation (separate database schema option)
- SSO integration (SAML 2.0 / OIDC)
- Webhook notifications for compliance events
- SLA: 99.9% uptime guarantee
- Dedicated support channel (Slack/Teams)
- Dedicated onboarding (5 hours)
- Quarterly compliance review sessions

**Limits:**
- Unlimited ledger entries
- Unlimited history
- 1,000 API calls per minute
- Custom rate limits available

**Price:** **Custom pricing** — contact sales
**Starting from:** **$999/month** (indicative, based on volume)

---

## Feature Comparison Matrix

| Feature | Starter | Professional | Business | Enterprise |
|---------|:-------:|:------------:|:--------:|:----------:|
| **Organisations** | 1 | 5 | 50 | Unlimited |
| **Users per org** | 2 | 5 | 20 | Unlimited |
| **Period types** | Monthly | Monthly + Quarterly | Monthly + Quarterly | All |
| | | | | |
| **Tax Calculations** | | | | |
| PAYGW (Scale 1 + 2) | Yes | Yes | Yes | Yes |
| GST (standard + exempt) | Yes | Yes | Yes | Yes |
| Superannuation | — | Yes | Yes | Yes |
| FBT | — | Yes | Yes | Yes |
| PAYG Instalments | — | Yes | Yes | Yes |
| Medicare Levy | — | — | Yes | Yes |
| TFN status routing | — | — | Yes | Yes |
| ETP/Termination handling | — | — | Yes | Yes |
| SG Charge calculator | — | — | Yes | Yes |
| | | | | |
| **Compliance Features** | | | | |
| Immutable ledger | — | Yes | Yes | Yes |
| Hash-chained audit trail | — | Yes | Yes | Yes |
| Signed evidence packs | — | Yes | Yes | Yes |
| Reconciliation gating | — | Yes | Yes | Yes |
| BAS preparation | — | Yes | Yes | Yes |
| BAS field mapping | — | Yes | Yes | Yes |
| Compliance alerts | — | Yes | Yes | Yes |
| Obligation tracking | — | Yes | Yes | Yes |
| Late-posting guard | — | — | Yes | Yes |
| Multi-period corrections | — | — | Yes | Yes |
| Worker classification | — | — | Yes | Yes |
| Manual override governance | — | — | Yes | Yes |
| Business status tracking | — | — | Yes | Yes |
| | | | | |
| **Integrations** | | | | |
| Bank feeds | — | 1 | Unlimited | Unlimited |
| Accounting software | — | — | Yes | Yes |
| Payroll systems | — | — | Yes | Yes |
| ATO portal | — | — | Yes | Yes |
| API access | — | Read-only | Full | Full + webhooks |
| | | | | |
| **Administration** | | | | |
| RBAC (Owner/Admin/Member) | Owner only | Yes | Yes | Yes |
| Regulator read-only access | — | — | — | Yes |
| SSO (SAML/OIDC) | — | — | — | Yes |
| ClearLearn education | — | — | — | Yes |
| | | | | |
| **Support** | | | | |
| Community | Yes | — | — | — |
| Email (48hr) | — | Yes | — | — |
| Priority email (24hr) | — | — | Yes | — |
| Dedicated channel | — | — | — | Yes |
| Onboarding | — | — | 1 hour | 5 hours |
| Compliance reviews | — | — | — | Quarterly |

---

## Add-Ons (Available on Professional+)

| Add-On | Description | Price |
|--------|-------------|-------|
| **Additional organisations** | Beyond tier limit | $29/org/month |
| **Additional users** | Beyond tier limit | $9/user/month |
| **Extended history** | Beyond tier limit (per year) | $5/org/month |
| **ClearLearn** | Education module for Professional/Business | $15/org/month |
| **Priority support** | Upgrade to 24hr response for Professional | $20/month |
| **Custom plugin** | Bespoke tax jurisdiction configuration | From $2,000 one-time |
| **Dedicated onboarding** | Hands-on setup and training | $200/hour |
| **API rate limit increase** | 10x default rate limit | $50/month |

---

## Revenue Model

### SaaS Recurring Revenue

```
Monthly Recurring Revenue (MRR) per tier:

Starter:      $0     (freemium acquisition)
Professional: $49    per org (target: self-serve SMB)
Business:     $29    per org, min 5 ($145 floor)
Enterprise:   $999+  custom (target: accounting firms, RegTech)
```

### Unit Economics (Target)

| Metric | Target |
|--------|--------|
| Customer Acquisition Cost (CAC) | < $200 (Professional), < $2,000 (Enterprise) |
| Lifetime Value (LTV) | > $2,000 (Professional), > $50,000 (Enterprise) |
| LTV:CAC Ratio | > 10:1 |
| Monthly churn | < 3% (Professional), < 1% (Enterprise) |
| Gross margin | > 85% |
| Time to value | < 30 minutes (self-serve), < 1 week (Enterprise) |

### Growth Levers

1. **Freemium -> Professional:** Self-serve upgrade when they need Super/FBT or evidence packs
2. **Professional -> Business:** When bookkeepers take on more clients or need integrations
3. **Business -> Enterprise:** When firms need regulator access, SSO, or ClearLearn
4. **Expansion revenue:** Additional organisations and users within existing accounts
5. **Partner channel:** Accounting software vendors embed ClearCompliance via API

---

## Go-To-Market Positioning

### Primary Market: Australian Accounting Firms (5-50 staff)

- ~12,000 registered accounting firms in Australia
- Average firm manages 50-200 client entities
- Pain point: manual PAYGW reconciliation and BAS preparation
- Entry: Business tier at $145/month (5 orgs)
- Expansion: $29/org for each additional client

### Secondary Market: Small Business Direct (1-20 employees)

- ~2.4 million actively trading businesses in Australia
- Pain point: compliance anxiety, ATO penalty avoidance
- Entry: Professional tier at $49/month
- Self-serve onboarding via demo data

### Tertiary Market: RegTech Integrators

- Payroll software, banking platforms, practice management tools
- Entry: Enterprise tier with API-first integration
- Revenue: Platform licensing + per-transaction fees

---

## Compliance Certifications (Roadmap)

| Certification | Status | Target |
|--------------|--------|--------|
| SOC 2 Type I | In preparation (36 controls documented) | Q3 2026 |
| SOC 2 Type II | Planned | Q1 2027 |
| ISO 27001 | Planned | Q2 2027 |
| ATO Digital Service Provider | Application in progress | Q2 2026 |
| IRAP (Protected) | Roadmap | 2027 |

---

## Frequently Asked Questions

**Q: Is ClearCompliance approved by the ATO?**
A: ClearCompliance uses ATO-published coefficients from NAT 1004 for PAYGW calculations. We are applying for ATO Digital Service Provider status. The system produces BAS-ready data; lodgement occurs through existing ATO channels.

**Q: Can I import my existing data?**
A: Yes. The ledger accepts entries via the REST API. Bank feed and accounting software connectors can import historical transactions. Contact support for bulk migration assistance.

**Q: What happens when tax rates change?**
A: Tax rates are contained in versioned plugins (e.g., `au-2024` for 2024-25). When new rates are published, we ship a new plugin (e.g., `au-2025`). The effective-date routing ensures the correct rates apply automatically. No code changes required.

**Q: Is my data safe?**
A: Yes. Three-layer tenant isolation (application middleware + PostgreSQL Row-Level Security + request-scoped context), AES-256-GCM encryption for sensitive data, and SOC 2-ready controls. Your data cannot be accessed by other tenants.

**Q: Can I self-host?**
A: Enterprise tier includes Docker images for self-hosted deployment. Contact sales for details.

**Q: What if I need a tax type you don't support?**
A: The plugin architecture supports custom tax configurations. Enterprise customers can commission bespoke plugins for specific jurisdictions or edge cases.
