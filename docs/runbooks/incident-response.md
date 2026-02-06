# Incident Response Runbook

## Purpose
Standardised procedure for responding to security and compliance incidents in ClearCompliance APGMS.

## Severity Classification

| Severity | Description | Response Time | Examples |
|----------|-------------|---------------|----------|
| P1 — Critical | Data breach, system compromise | 15 minutes | Unauthorised data access, evidence tampering |
| P2 — High | Service degradation, compliance risk | 1 hour | Failed reconciliation, signing key exposure |
| P3 — Medium | Operational issue, minor anomaly | 4 hours | Connector sync failure, rate limit exhaustion |
| P4 — Low | Cosmetic or non-urgent | 24 hours | UI rendering issue, log noise |

## Incident Response Phases

### Phase 1: Detection & Triage (0-15 min)
1. **Identify** the incident via monitoring, alerts, or user report
2. **Classify** severity using the table above
3. **Assign** incident commander (on-call engineer)
4. **Create** incident record in audit log

### Phase 2: Containment (15-60 min)
1. **Isolate** affected systems if necessary
2. **Revoke** compromised credentials/tokens
3. **Enable** enhanced logging on affected components
4. **Notify** affected parties per severity level

### Phase 3: Investigation (1-4 hours)
1. **Collect** audit logs, request logs, and system metrics
2. **Identify** root cause and blast radius
3. **Document** timeline of events
4. **Assess** data integrity using evidence pack verification

### Phase 4: Remediation (4-24 hours)
1. **Fix** root cause (patch, config change, key rotation)
2. **Verify** fix in staging environment
3. **Deploy** fix to production
4. **Confirm** normal operation restored

### Phase 5: Post-Incident (24-72 hours)
1. **Write** post-incident report
2. **Conduct** blameless post-mortem
3. **Update** runbooks with lessons learned
4. **File** regulatory notifications if required

## Compliance-Specific Procedures

### Evidence Tampering Suspected
1. Immediately lock all OPEN periods
2. Generate fresh evidence packs for comparison
3. Verify existing packs using ED25519 signatures
4. Compare SHA-256 checksums against audit trail
5. Notify regulator if tampering confirmed

### Unauthorised Access
1. Revoke all active regulator tokens
2. Review audit log for affected organisation
3. Rotate all cryptographic keys (see key-rotation.md)
4. Reset affected user sessions

### Ledger Integrity Concern
1. Run reconciliation on all OPEN periods
2. Verify ledger entry checksums
3. Check Prisma middleware immutability enforcement
4. Compare computed balances against snapshots

## Communication Templates

### Internal Notification
> [SEVERITY] Incident detected in ClearCompliance at [TIME].
> Affected: [COMPONENT]. Status: [INVESTIGATING/CONTAINED/RESOLVED].
> Incident commander: [NAME].

### Regulator Notification
> Compliance incident notification per regulatory obligations.
> Date: [DATE]. Severity: [LEVEL].
> Summary: [DESCRIPTION].
> Impact assessment: [ASSESSMENT].
> Remediation status: [STATUS].

## Escalation Path
1. On-call engineer → Engineering lead (15 min no response)
2. Engineering lead → CTO (P1/P2 incidents)
3. CTO → Legal/Compliance (data breach or regulatory impact)

---
*Runbook version 1.0 — ClearCompliance APGMS*
