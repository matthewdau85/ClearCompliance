# Postmortem Template

> **Last verified:** 24 February 2026 | **Codebase:** v1.36.0 | **Status:** New document

**Document ID:** PMT-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Engineering Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Blameless Postmortem Philosophy

ClearCompliance practices **blameless postmortems**. The purpose of every postmortem is to understand what happened, why it happened, and how to prevent it from happening again -- not to assign blame to individuals.

**Core principles:**

- **Assume good intentions.** People made the best decisions they could with the information available at the time.
- **Focus on systems, not individuals.** If a human made an error, ask what systemic condition allowed that error to cause harm.
- **Encourage transparency.** People must feel safe to report incidents and contribute honestly to the analysis. Punishing individuals for honest mistakes discourages reporting and makes the organisation less safe.
- **Learn and improve.** Every incident is an opportunity to strengthen the platform, processes, and team knowledge.
- **Follow through.** Action items must be tracked to completion. A postmortem without follow-through is a missed opportunity.

---

## 2. Severity Definitions

| Severity | Definition | Examples | Response |
|----------|-----------|----------|----------|
| **SEV1** | Service unavailable, data breach, cross-tenant data exposure, or financial calculation error affecting lodged BAS returns. Regulatory or legal exposure. | Authentication bypass, database unavailability, incorrect PAYGW withholding on submitted BAS, evidence pack signature compromise | Immediate response. All hands until resolved. Executive notification within 1 hour. Postmortem mandatory. |
| **SEV2** | Major degradation of service, calculation errors affecting draft (not lodged) data, privilege escalation, or failed BAS lodgment. Significant user impact. | Partial API outage, incorrect GST calculation in draft BAS, connector sync failure affecting multiple organisations, payment processing failure | Response within 1 hour. Engineering Lead notified. Postmortem mandatory. |
| **SEV3** | Minor feature unavailable, performance degradation, or cosmetic errors. Limited user impact, no data integrity concern. | Dashboard chart not rendering, slow API response (>2s), non-critical background job failure, single connector type offline | Response within 4 hours. Tracked in backlog. Postmortem recommended for recurring SEV3 issues. |

---

## 3. Process

### 3.1 Timeline

| Step | Deadline | Responsibility |
|------|----------|---------------|
| Incident resolved or mitigated | ASAP per severity SLA | On-call / responding engineer |
| Draft postmortem created | Within 48 hours of resolution | Incident responder (author) |
| Postmortem review meeting | Within 1 week of resolution | All involved parties + Engineering Lead |
| Action items assigned and tracked | During review meeting | Engineering Lead |
| Final postmortem published | Within 2 business days of review meeting | Author |
| Action items completed | Per priority and due dates | Assigned owners |
| Follow-up review | 30 days after publication | Engineering Lead |

### 3.2 Storage

All completed postmortems are stored in:

```
docs/operations/postmortems/YYYY-MM-DD-incident-id-brief-title.md
```

Example: `docs/operations/postmortems/2026-03-15-INC-042-api-gateway-timeout.md`

### 3.3 Cross-References

- **Incident Response Plan:** `docs/governance/incident-response.md` (GOV-IR-001)
- **Change Management Policy:** `docs/governance/change-management.md` (GOV-CM-001)
- **Breach Notification Procedure:** `docs/governance/BREACH_NOTIFICATION_PROCEDURE.md`
- **Data Breach Response Plan:** `docs/governance/DATA_BREACH_RESPONSE_PLAN.md`

---

## 4. Postmortem Template

Copy the template below for each new postmortem. Replace all placeholder text in square brackets.

---

### POSTMORTEM: [Incident Title]

---

#### Incident Metadata

| Field | Value |
|-------|-------|
| **Incident ID** | [e.g. INC-042] |
| **Date** | [Date incident began, e.g. 2026-03-15] |
| **Duration** | [Total duration from detection to resolution, e.g. 2h 15m] |
| **Severity** | [SEV1 / SEV2 / SEV3] |
| **Status** | [Draft / In Review / Final] |
| **Author** | [Name of the postmortem author] |
| **Reviewers** | [Names of reviewers] |
| **Review Meeting Date** | [Date of postmortem review meeting] |
| **Related Issues/PRs** | [GitHub issue and PR links] |

---

#### Summary

*[One to two sentences describing what happened. Be specific about the impact and duration.]*

Example: "Between 14:00 and 16:15 AEDT on 15 March 2026, the API gateway returned 503 errors for all authenticated requests due to a database connection pool exhaustion caused by a long-running migration."

---

#### Impact

| Dimension | Detail |
|-----------|--------|
| **Users Affected** | [Number and type of users affected, e.g. "All 47 active organisations (~120 users)"] |
| **Data Affected** | [Was any data lost, corrupted, or exposed? e.g. "No data loss. 3 BAS returns were in DRAFT status and unaffected."] |
| **Financial Impact** | [Any direct financial impact, e.g. "None -- no payments were in flight during the incident"] |
| **Compliance Impact** | [Any impact on compliance deadlines, BAS lodgment, or regulatory obligations, e.g. "No BAS deadlines were affected. Next lodgment deadline is 28 March."] |
| **Reputational Impact** | [Any customer-facing impact, e.g. "2 customers contacted support regarding the outage."] |
| **Data Breach** | [Yes / No. If Yes, reference the Data Breach Response Plan and notification timeline.] |

---

#### Timeline

*[Chronological, timestamped account of events. Use 24-hour AEDT/AEST format. Include detection, escalation, investigation, mitigation, and resolution milestones.]*

| Time (AEDT) | Event |
|-------------|-------|
| [14:00] | [e.g. Deployment of v1.36.1 initiated via GitHub Actions] |
| [14:05] | [e.g. Prisma migration begins -- adds index on ledger_entries.periodId] |
| [14:12] | [e.g. CloudWatch alarm fires: API 5xx rate > 5% over 2 minutes] |
| [14:15] | [e.g. Engineering Lead acknowledges alarm, begins investigation] |
| [14:22] | [e.g. Root cause identified: migration holding exclusive lock on ledger_entries table] |
| [14:25] | [e.g. Decision made to wait for migration to complete rather than rollback] |
| [14:45] | [e.g. Migration completes, connection pool recovers] |
| [14:50] | [e.g. Health checks pass, 5xx rate returns to 0%] |
| [15:00] | [e.g. Monitoring confirms stable operation. Incident resolved.] |

---

#### Root Cause Analysis

*[Use the "5 Whys" technique to identify the root cause. Start with the observable symptom and work backwards.]*

| Why # | Question | Answer |
|-------|----------|--------|
| **1** | Why did the API return 503 errors? | [e.g. The database connection pool was exhausted -- all connections were waiting on a table lock.] |
| **2** | Why was the connection pool exhausted? | [e.g. A Prisma migration acquired an exclusive lock on the ledger_entries table, blocking all queries.] |
| **3** | Why did the migration acquire an exclusive lock? | [e.g. The CREATE INDEX statement runs with a full table lock by default in PostgreSQL.] |
| **4** | Why was the migration not run with CONCURRENTLY? | [e.g. The Prisma migration generator does not add CONCURRENTLY by default, and we did not customise the migration SQL.] |
| **5** | Why was there no pre-deployment check for long-running migrations? | [e.g. Our change management process does not require migration impact assessment for schema changes.] |

**Root Cause:** [e.g. Prisma-generated migration used a blocking CREATE INDEX instead of CREATE INDEX CONCURRENTLY, and the deployment process lacks migration impact assessment.]

---

#### Contributing Factors

*[List factors that did not directly cause the incident but contributed to its severity, duration, or likelihood.]*

- [e.g. No database connection pool timeout was configured, so connections waited indefinitely]
- [e.g. The staging environment has a much smaller dataset, so the migration completed in <1 second during pre-deployment testing]
- [e.g. Health check endpoint does not verify database query latency, only connection availability]

---

#### What Went Well

*[Acknowledge things that worked correctly during the incident. This reinforces good practices.]*

- [e.g. CloudWatch alarm detected the elevated error rate within 2 minutes]
- [e.g. Engineering Lead was available and responded within 3 minutes of the alarm]
- [e.g. No data was lost or corrupted -- the immutability middleware prevented any writes during the degraded period]
- [e.g. Customer communication was sent within 30 minutes of detection]

---

#### What Went Poorly

*[Identify areas where the response or systems could have been better. Be specific and constructive.]*

- [e.g. It took 10 minutes to identify the root cause because we had to manually query pg_stat_activity]
- [e.g. There was no runbook for database lock contention scenarios]
- [e.g. The migration was not flagged as high-risk during change review]
- [e.g. Rollback was not straightforward because the migration had partially completed]

---

#### Action Items

| ID | Action | Owner | Priority | Due Date | Status | Issue/PR |
|----|--------|-------|----------|----------|--------|----------|
| AI-001 | [e.g. Add CONCURRENTLY to all future CREATE INDEX migrations] | [Name] | High | [Date] | Open | [Link] |
| AI-002 | [e.g. Configure database connection pool timeout (30s)] | [Name] | High | [Date] | Open | [Link] |
| AI-003 | [e.g. Add migration impact assessment to change management checklist] | [Name] | Medium | [Date] | Open | [Link] |
| AI-004 | [e.g. Create runbook for database lock contention] | [Name] | Medium | [Date] | Open | [Link] |
| AI-005 | [e.g. Add database query latency to health check endpoint] | [Name] | Medium | [Date] | Open | [Link] |

**Priority definitions:**
- **Critical** -- Must be completed before the next deployment
- **High** -- Complete within 7 days
- **Medium** -- Complete within 30 days
- **Low** -- Complete within 90 days

---

#### Lessons Learned

*[Broader insights that may apply beyond this specific incident.]*

- [e.g. Database migrations on large tables need special handling in production -- we should maintain a "migration safety checklist"]
- [e.g. Staging environments should have representative data volumes for migration testing]
- [e.g. Connection pool exhaustion is a common failure mode -- we need circuit breakers]

---

#### Detection

| Question | Answer |
|----------|--------|
| **How was the incident detected?** | [e.g. CloudWatch alarm on 5xx error rate exceeding 5%] |
| **How long after onset was it detected?** | [e.g. 12 minutes] |
| **How should it have been detected?** | [e.g. A pre-deployment migration check could have flagged the blocking DDL statement before deployment] |
| **Can we improve detection time?** | [e.g. Yes -- add a database query latency metric to the health check, with a 5-second threshold alarm] |

---

#### Follow-Up

| Item | Link |
|------|------|
| GitHub Issues Created | [Links to issues for each action item] |
| Pull Requests | [Links to PRs implementing fixes] |
| Related Postmortems | [Links to related past postmortems, if any] |
| Process Changes | [Links to updated runbooks, policies, or checklists] |

---

*End of postmortem.*

---

## 5. Postmortem Review Meeting Guide

### 5.1 Attendees

- Incident author (facilitates)
- All personnel involved in the incident
- Engineering Lead
- Security Lead (for security-related incidents)
- Additional stakeholders as appropriate

### 5.2 Agenda (30--60 minutes)

1. **Read-through** (5 min) -- Everyone reads the draft postmortem silently
2. **Timeline review** (10 min) -- Walk through the timeline, fill in gaps, correct inaccuracies
3. **Root cause discussion** (10 min) -- Validate the 5 Whys analysis, identify missed factors
4. **Action items review** (15 min) -- Confirm action items are specific, achievable, and assigned
5. **Lessons learned** (5 min) -- Discuss broader implications
6. **Process improvements** (5 min) -- Identify any improvements to the postmortem process itself

### 5.3 Meeting Ground Rules

- No blame, no finger-pointing
- Focus on "what" and "why", not "who"
- Everyone's perspective is valuable -- encourage participation from all attendees
- Disagreements are resolved through evidence, not seniority
- Action items must have a single owner (not a team)

---

## 6. Postmortem Index

*Maintain a running index of all postmortems for quick reference.*

| Date | ID | Severity | Title | Duration | Action Items | Status |
|------|----|----------|-------|----------|-------------|--------|
| *No postmortems recorded to date* | | | | | | |

---

## 7. Related Documents

| Document | ID | Relevance |
|----------|-----|-----------|
| Incident Response Plan | GOV-IR-001 | Severity classification and response procedures |
| Change Management Policy | GOV-CM-001 | Change control and rollback procedures |
| Breach Notification Procedure | -- | Mandatory notification process for data breaches |
| Data Breach Response Plan | -- | Response plan for data breach incidents |
| Runbooks | -- | Operational runbooks for common failure scenarios |
| Monitoring | -- | Monitoring and alerting configuration |

---

*This template is based on practices from Google SRE and PagerDuty postmortem frameworks. It should be reviewed and updated annually, or whenever the postmortem process is improved following a review meeting.*
