# Service Level Agreement (SLA)

> **Last verified:** 24 February 2026 | **Codebase:** v1.37.0 | **Status:** New document

**Document ID:** SLA-001
**Version:** 1.0
**Classification:** Confidential
**Owner:** Head of Operations / CTO
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Introduction

### 1.1 Purpose

This Service Level Agreement ("SLA") defines the service levels, performance targets, support commitments, and remedies applicable to the ClearCompliance Australian PAYGW and GST Management System ("APGMS" or "the Service") provided by ClearCompliance Pty Ltd ("ClearCompliance") to the Customer identified in the applicable Service Agreement.

### 1.2 Scope

This SLA applies to the ClearCompliance cloud-hosted SaaS platform, including:

- Web application (webapp)
- REST API (api-gateway, ~167 HTTP endpoints)
- Scheduled processes (BAS preparation, reconciliation, outbound payments)
- Connector integrations (accounting software, payroll systems, bank feeds)

This SLA does not apply to:

- Desktop application (Electron) — performance depends on local hardware
- Mobile application (Capacitor) — performance depends on device and network conditions
- Third-party services accessed via connectors (Xero, MYOB, KeyPay, bank feeds)

### 1.3 Relationship to Other Agreements

This SLA forms part of, and is subject to, the ClearCompliance Terms of Use (TOU-001) and any applicable Service Agreement. In the event of conflict, the Service Agreement takes precedence.

---

## 2. Service Description

ClearCompliance APGMS is a multi-tenant SaaS platform for Australian tax compliance management. The Service provides:

| Capability | Description |
|-----------|-------------|
| Tax calculations | PAYGW, GST, Superannuation, FBT, PAYG Instalments, Fuel Tax Credits, WET, LCT across 5 tax year plugins (2021-2025) |
| BAS preparation | Automated BAS field population with manual override capability |
| Evidence generation | Cryptographically signed compliance evidence packs |
| Period management | Quarterly and monthly compliance period lifecycle (OPEN, LOCKED, ARCHIVED) |
| Data ingestion | Connectors for accounting, payroll, banking, and ATO portal systems |
| AI compliance | Anomaly detection, BAS forecasting, natural language search, compliance chatbot |
| Payment facilitation | Outbound payment processing to ATO via PayTo, BPAY, NPP, EFT |
| Education | ClearLearn compliance training module with 5 built-in courses |

---

## 3. Availability

### 3.1 Availability Target

ClearCompliance commits to a monthly service availability of **99.9%** ("three nines"), measured as:

```
Availability % = ((Total Minutes in Month - Downtime Minutes) / Total Minutes in Month) x 100
```

For a 30-day month, 99.9% availability permits a maximum of **43.2 minutes** of unscheduled downtime.

### 3.2 Availability Measurement

Availability is measured using synthetic health check monitoring against the `/health` and `/health/ready` endpoints at 1-minute intervals from an independent monitoring service.

A **downtime minute** is defined as a minute in which 3 or more consecutive health checks fail from at least 2 independent monitoring locations.

### 3.3 Scheduled Maintenance

| Parameter | Value |
|-----------|-------|
| **Maintenance window** | Sundays 02:00-06:00 AEST/AEDT |
| **Advance notice** | Minimum 72 hours for planned maintenance |
| **Emergency maintenance** | Minimum 4 hours' notice where practicable |
| **Monthly maintenance budget** | Maximum 4 hours per calendar month |
| **Notification method** | Email to account administrators + in-app banner |

Scheduled maintenance within the designated window is **excluded** from availability calculations.

### 3.4 Exclusions

The following events are excluded from availability calculations:

1. **Scheduled maintenance** performed within the designated maintenance window with appropriate notice
2. **Force majeure** — natural disasters, war, government actions, pandemic, widespread internet outages
3. **Customer-caused issues** — misconfiguration, excessive API usage beyond rate limits, Customer network issues
4. **Third-party dependencies** — outages of AWS infrastructure, banking APIs, ATO portal, Xero, MYOB, or other connector services not within ClearCompliance's control
5. **Beta features** — any feature explicitly designated as beta or preview
6. **Desktop and mobile applications** — local application availability depends on the user's device

---

## 4. Performance Targets

### 4.1 API Response Times

| Metric | Target | Measurement |
|--------|--------|-------------|
| API response time (p50) | < 200ms | Median response time across all API endpoints |
| API response time (p95) | < 500ms | 95th percentile response time |
| API response time (p99) | < 2,000ms | 99th percentile response time |
| BAS calculation | < 2,000ms | End-to-end BAS field calculation for a single period |
| Evidence pack generation | < 10,000ms | Generation and signing of a compliance evidence pack |
| Tax withholding calculation | < 100ms | Single PAYGW coefficient lookup and calculation |

### 4.2 Web Application Performance

| Metric | Target | Measurement |
|--------|--------|-------------|
| Initial page load | < 3,000ms | Time to first meaningful paint on a standard broadband connection (25 Mbps) |
| Client-side navigation | < 500ms | Time to render after in-app navigation (SPA route change) |
| Dashboard load | < 2,000ms | Time to render the main compliance dashboard with data |

### 4.3 Data Processing

| Metric | Target | Measurement |
|--------|--------|-------------|
| Connector data sync | < 60 seconds | Time to complete a standard data ingestion from a connected service |
| Period lock | < 5 seconds | Time to execute period lock including all validations |
| Outbound payment initiation | < 10 seconds | Time from payment trigger to gateway submission |

### 4.4 Capacity

| Metric | Target |
|--------|--------|
| Concurrent users per tenant | 50 |
| API rate limit (per tenant) | 1,000 requests per minute |
| Maximum payload size | 10 MB per request |
| Data retention | 7 years for statutory records |

---

## 5. Support Tiers

### 5.1 Tier Definitions

| Tier | Name | Included With | Channels | Hours |
|------|------|---------------|----------|-------|
| **Tier 1** | Starter | Free plan / trial | Community forum, knowledge base | Self-service |
| **Tier 2** | Professional | Professional plan | Email support | Business hours (Mon-Fri, 09:00-17:00 AEST) |
| **Tier 3** | Business | Business plan | Email + phone support | Extended hours (Mon-Fri, 07:00-21:00 AEST) |
| **Tier 4** | Enterprise | Enterprise plan | Dedicated support channel + named account manager | 24/7 for P1/P2 |

### 5.2 Support Contact

| Channel | Details |
|---------|---------|
| Email | [INPUT REQUIRED: support email address, e.g., support@clearcompliance.com.au] |
| Phone | [INPUT REQUIRED: support phone number] |
| Community forum | [INPUT REQUIRED: forum URL, if applicable] |

---

## 6. Incident Severity Levels

### 6.1 Definitions

| Severity | Name | Definition | Examples |
|----------|------|-----------|----------|
| **P1** | Critical | Service is completely unavailable or a critical business function is inoperable, affecting all or most users | Platform-wide outage; data corruption; security breach; inability to access any data |
| **P2** | Major | Significant degradation of a core function, affecting multiple users; no viable workaround | BAS calculation returning incorrect results; connector sync failing for all users; authentication failures |
| **P3** | Minor | A non-critical function is impaired; a workaround exists | Single connector failing; report generation slow; UI rendering issue on specific browser |
| **P4** | Cosmetic | Minor issue with no functional impact | Typographical error; minor UI alignment; feature enhancement request |

### 6.2 Severity Classification

ClearCompliance reserves the right to reclassify incident severity based on its assessment of impact and urgency. The Customer may request reclassification by contacting support with justification.

---

## 7. Response and Resolution Targets

### 7.1 Response Time SLAs

Response time is measured from the time ClearCompliance receives the incident report to the time the Customer receives an initial substantive response (not an automated acknowledgement).

| Severity | Tier 1 (Starter) | Tier 2 (Professional) | Tier 3 (Business) | Tier 4 (Enterprise) |
|----------|-------------------|-----------------------|--------------------|---------------------|
| **P1** | Best effort | 4 business hours | 2 hours | 30 minutes |
| **P2** | Best effort | 8 business hours | 4 business hours | 1 hour |
| **P3** | Best effort | 48 business hours | 24 business hours | 8 business hours |
| **P4** | Best effort | 5 business days | 3 business days | 2 business days |

### 7.2 Resolution Targets

Resolution targets are best-effort goals, not guaranteed commitments:

| Severity | Target Resolution Time | Update Frequency |
|----------|----------------------|------------------|
| **P1** | 4 hours | Every 30 minutes until mitigated |
| **P2** | 8 business hours | Every 2 hours |
| **P3** | 5 business days | Daily |
| **P4** | Next scheduled release | Upon resolution |

### 7.3 Escalation Matrix

| Level | Triggered By | Escalated To | Timeframe |
|-------|-------------|-------------|-----------|
| **Level 1** | Initial report | Support Engineer | Immediate |
| **Level 2** | P1 not mitigated in 1 hour, or P2 not responded in 4 hours | Engineering Lead | Automatic |
| **Level 3** | P1 not mitigated in 2 hours, or P2 not mitigated in 8 hours | CTO | Automatic |
| **Level 4** | P1 not resolved in 4 hours, or regulatory impact identified | CEO / Executive Leadership | Automatic |
| **Customer-initiated** | Customer requests escalation | Next escalation level | On request |

---

## 8. Service Credits

### 8.1 Eligibility

Service credits are available to Customers on Tier 2 (Professional) plans and above when the monthly availability falls below the 99.9% target.

### 8.2 Credit Calculation

Service credits are calculated as follows:

| Monthly Availability | Credit |
|---------------------|--------|
| 99.0% - 99.89% | 10% of monthly subscription fee |
| 95.0% - 98.99% | 25% of monthly subscription fee |
| 90.0% - 94.99% | 50% of monthly subscription fee |
| Below 90.0% | 100% of monthly subscription fee |

Additionally, for each minute of unscheduled downtime below the 99.9% threshold, the Customer shall receive a credit equal to **10 times** the per-minute value of their monthly subscription:

```
Per-minute credit = (Monthly Fee / Total Minutes in Month) x 10
```

### 8.3 Credit Cap

Total service credits in any calendar month shall not exceed 100% of the monthly subscription fee for that month.

### 8.4 Claiming Credits

To claim service credits, the Customer must:

1. Submit a written request within 30 days of the end of the affected month.
2. Include the dates and times of experienced downtime.
3. ClearCompliance will verify the claim against its monitoring data within 10 business days.
4. Approved credits are applied to the next invoice.

### 8.5 Credits as Sole Remedy

Service credits represent the Customer's sole and exclusive remedy for failure to meet the availability SLA, except where such limitation is prohibited by law.

---

## 9. Data and Security

### 9.1 Data Protection

ClearCompliance's data protection obligations are governed by the Data Processing Agreement (DPA-001). Key commitments include:

- All data stored in AWS ap-southeast-2 (Sydney, Australia)
- AES-256-GCM encryption for sensitive data at rest
- TLS 1.2+ encryption for all data in transit
- Multi-tenant isolation across 32 database models
- Daily database backups with point-in-time recovery

### 9.2 Security Incident Response

Security incidents are handled in accordance with the Data Breach Response Plan (DBRP-001) and the Incident Response Procedure. ClearCompliance commits to:

- Notifying affected Customers within 72 hours of confirming a data breach
- Providing regular updates during active security incidents
- Conducting post-incident reviews and sharing findings with affected Customers

---

## 10. Reporting

### 10.1 Monthly Uptime Report

ClearCompliance shall provide Tier 3 and Tier 4 Customers with a monthly service report containing:

- Actual availability percentage for the month
- Number and duration of downtime incidents
- Scheduled maintenance windows utilised
- Performance metrics against targets (API response times, page load times)

Reports are delivered by the 10th business day of the following month.

### 10.2 Incident Summaries

For any P1 or P2 incident, ClearCompliance shall provide an incident summary within 5 business days of resolution, containing:

- Timeline of events
- Root cause analysis
- Impact assessment (users affected, data impact)
- Remediation actions taken
- Preventive measures implemented

### 10.3 Quarterly Business Reviews

Tier 4 (Enterprise) Customers are entitled to quarterly business reviews with their named account manager, covering:

- Service performance trends
- Upcoming changes or maintenance
- Feature roadmap preview
- Support ticket analysis
- Compliance and security updates

---

## 11. Change Management

### 11.1 Service Changes

ClearCompliance may modify the Service from time to time. Changes are categorised as:

| Change Type | Notice Period | Customer Approval |
|-------------|--------------|-------------------|
| **Feature additions** | Release notes at deployment | Not required |
| **Bug fixes and patches** | Release notes at deployment | Not required |
| **Minor changes** (UI, non-breaking API) | 7 days | Not required |
| **Material changes** (breaking API, data model) | 30 days | Tier 4: consultation required |
| **Deprecations** | 90 days | Migration path provided |

### 11.2 API Versioning

The ClearCompliance API is versioned (currently /v1/). Major version changes that introduce breaking changes will be supported in parallel for a minimum of 6 months after the new version is released.

---

## 12. Customer Obligations

The Customer shall:

1. **Maintain account security** — Protect login credentials, enable multi-factor authentication where available, and promptly report suspected unauthorised access.
2. **Provide accurate data** — Ensure data entered into or imported by the Service is accurate and complete (per TOU-001 s4.1).
3. **Comply with usage limits** — Operate within the API rate limits and capacity parameters defined in this SLA.
4. **Report incidents promptly** — Notify ClearCompliance of service issues as soon as practicable to enable timely resolution.
5. **Maintain connectivity** — Ensure adequate internet connectivity for accessing the cloud-hosted Service.
6. **Cooperate with support** — Provide reasonable information and access to assist in diagnosing and resolving incidents.

---

## 13. Review and Amendment

### 13.1 Annual Review

This SLA shall be reviewed at least annually by ClearCompliance. The review shall consider:

- Actual performance against SLA targets over the preceding 12 months
- Customer feedback and satisfaction
- Changes in technology, infrastructure, or service architecture
- Industry benchmarks and best practices
- Regulatory changes affecting service delivery

### 13.2 Amendment Process

ClearCompliance may amend this SLA with 30 days' written notice to the Customer. Material changes that reduce service levels shall not take effect until the next renewal period, unless agreed by the Customer.

---

## 14. Termination

### 14.1 SLA Termination

This SLA terminates automatically upon termination of the underlying Service Agreement.

### 14.2 Chronic Underperformance

If ClearCompliance fails to meet the 99.9% availability target for 3 consecutive months, the Customer may terminate the Service Agreement without penalty by providing 30 days' written notice, and shall be entitled to a pro-rata refund of prepaid fees.

---

## 15. Related Documents

| Document | ID | Relevance |
|----------|-----|-----------|
| Terms of Use | TOU-001 | Governing service terms and liability limitations |
| Data Processing Agreement | DPA-001 | Data protection commitments |
| Data Breach Response Plan | DBRP-001 | Security incident notification procedures |
| Information Security Policy | ISP-001 | Technical security measures |
| Privacy Policy | PP-001 | Privacy commitments |
| Disaster Recovery and BCP | — | Recovery time objectives and business continuity |

---

## 16. Signatures

**ClearCompliance Pty Ltd**

Name: [INPUT REQUIRED: authorised signatory name]
Title: [INPUT REQUIRED: authorised signatory title]
Date: _______________
Signature: _______________

**Customer**

Name: _______________
Title: _______________
Date: _______________
Signature: _______________

---

*End of Service Level Agreement SLA-001*
