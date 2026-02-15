# Disaster Recovery and Business Continuity Plan

**Document ID:** DRBCP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Operations Lead
**Approved By:** CISO / Executive Leadership
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This document defines the Disaster Recovery (DR) and Business Continuity Plan (BCP) for the ClearCompliance APGMS platform. It establishes recovery objectives, procedures, and testing schedules to ensure the platform can be restored to operational status following a disruptive event.

This plan supports:
- ATO DSP OSF Domain D10 (Business Continuity)
- ISO 27001 Annex A.5.29-A.5.30 (Business Continuity)
- SOC 2 A1 (Availability)

## 2. Scope

This plan covers:
- APGMS API Gateway and Webapp services
- PostgreSQL database and data stores
- CI/CD pipeline and deployment infrastructure
- Cryptographic key material
- Evidence pack storage

## 3. Business Impact Analysis

| Service/Component | Business Function | Impact of Loss | Maximum Tolerable Downtime |
|-------------------|------------------|----------------|---------------------------|
| **API Gateway** | Tax calculation, period management, compliance operations | Users cannot perform compliance operations; BAS lodgment may be delayed | 4 hours (outside filing windows); 1 hour (during filing windows) |
| **PostgreSQL Database** | All persistent data storage | Total service outage; data loss risk | 1 hour |
| **Webapp** | User interface for all operations | Users cannot access platform (API still available for integrations) | 4 hours |
| **Evidence Pack Storage** | Regulatory audit evidence | Cannot generate or download evidence packs; existing packs unavailable | 8 hours |
| **CI/CD Pipeline** | Code deployment and security scanning | Cannot deploy updates or patches; no security scanning | 24 hours |
| **Cryptographic Keys** | Evidence signing, credential encryption | Cannot generate evidence packs or decrypt connector credentials | 2 hours |
| **Connector Integrations** | Payroll data ingestion | Cannot sync payroll data from Xero/MYOB/STP | 24 hours |

## 4. Recovery Objectives

| Objective | Target | Justification |
|-----------|--------|---------------|
| **RTO (Recovery Time Objective)** | 4 hours (standard); 1 hour (filing window) | BAS lodgment deadlines require platform availability; non-filing periods have more tolerance |
| **RPO (Recovery Point Objective)** | 1 hour | Automated backups with Point-in-Time Recovery (PITR); maximum 1 hour data loss |
| **MTPD (Maximum Tolerable Period of Disruption)** | 24 hours | Beyond 24 hours, manual compliance processes may be needed |

### Filing Windows
BAS filing windows (quarterly: 28th of month following quarter end) and STP reporting periods are designated as critical availability periods. During these windows, RTO reduces to 1 hour.

## 5. Disaster Scenarios

### Scenario 1: Database Failure

| Aspect | Detail |
|--------|--------|
| **Trigger** | Hardware failure, corruption, cloud provider outage |
| **Impact** | Total service outage |
| **Recovery** | Restore from latest backup; apply PITR to minimise data loss |
| **RTO** | 1-2 hours |
| **RPO** | < 1 hour (PITR) |
| **Procedure** | See Section 6.1 |

### Scenario 2: Application Service Failure

| Aspect | Detail |
|--------|--------|
| **Trigger** | Container crash, deployment failure, resource exhaustion |
| **Impact** | API or Webapp unavailable |
| **Recovery** | Container restart; rollback to previous image if deployment-related |
| **RTO** | 15-30 minutes |
| **RPO** | 0 (no data loss — stateless services) |
| **Procedure** | See Section 6.2 |

### Scenario 3: Cryptographic Key Compromise

| Aspect | Detail |
|--------|--------|
| **Trigger** | Key exposure, suspected compromise |
| **Impact** | Evidence pack integrity at risk; connector credentials at risk |
| **Recovery** | Emergency key rotation; re-sign active evidence packs; re-encrypt credentials |
| **RTO** | 2-4 hours |
| **RPO** | 0 (key rotation, not data recovery) |
| **Procedure** | See `docs/runbooks/key-rotation.md` |

### Scenario 4: Cloud Provider Outage

| Aspect | Detail |
|--------|--------|
| **Trigger** | Regional outage at hosting provider |
| **Impact** | Total service outage |
| **Recovery** | Wait for provider resolution; or failover to secondary region (if configured) |
| **RTO** | Provider-dependent (typically 1-4 hours) |
| **RPO** | Last backup (typically < 1 hour) |
| **Procedure** | See Section 6.3 |

### Scenario 5: Security Breach

| Aspect | Detail |
|--------|--------|
| **Trigger** | Unauthorised access, data exfiltration |
| **Impact** | Data confidentiality breach; regulatory notification required |
| **Recovery** | Follow Incident Response Plan; contain, investigate, remediate |
| **RTO** | Dependent on breach scope |
| **RPO** | 0 (containment, not data recovery) |
| **Procedure** | See `docs/governance/incident-response.md` |

### Scenario 6: CI/CD Pipeline Compromise

| Aspect | Detail |
|--------|--------|
| **Trigger** | Malicious code injection, workflow compromise |
| **Impact** | Cannot deploy trusted code; supply chain risk |
| **Recovery** | Revoke compromised tokens; audit recent deployments; rebuild pipeline |
| **RTO** | 4-8 hours |
| **RPO** | 0 (code in git is authoritative) |
| **Procedure** | See Section 6.4 |

## 6. Recovery Procedures

### 6.1 Database Recovery

1. **Assess** — Confirm database is unavailable or corrupted
2. **Notify** — Alert incident commander and engineering lead
3. **Restore** — Follow `docs/runbooks/BACKUP_RESTORE_RUNBOOK.md`:
   - Identify latest clean backup
   - Restore database from backup
   - Apply PITR to latest available point
4. **Verify** — Run health checks; verify data integrity via hash chain
5. **Reconnect** — Point application services to restored database
6. **Validate** — Run reconciliation on open periods; verify evidence pack integrity

### 6.2 Application Recovery

1. **Assess** — Check container/pod status and logs
2. **Restart** — Restart failed containers:
   ```
   docker-compose restart api-gateway webapp
   # or
   kubectl rollout restart deployment/api-gateway -n clearcompliance
   ```
3. **Rollback** (if deployment-related):
   ```
   kubectl rollout undo deployment/api-gateway -n clearcompliance
   # or
   docker tag clearcompliance/api-gateway:previous clearcompliance/api-gateway:latest
   docker-compose up -d
   ```
4. **Verify** — Health check endpoint returning 200

### 6.3 Cloud Provider Outage

1. **Assess** — Check provider status page; confirm regional vs global
2. **Communicate** — Notify users of outage and expected resolution
3. **Wait or Failover** — If < 4 hours expected: wait; if > 4 hours or filing window: activate secondary region (if configured)
4. **Verify** — Confirm data consistency after resolution

### 6.4 CI/CD Pipeline Recovery

1. **Assess** — Identify scope of compromise
2. **Isolate** — Revoke GitHub tokens and deploy keys
3. **Audit** — Review recent workflow runs and deployments
4. **Rebuild** — Regenerate credentials; verify workflow integrity
5. **Redeploy** — Deploy from known-good commit hash

## 7. Communication Plan

### 7.1 Internal Communication

| Severity | Notification | Channel | Timing |
|----------|-------------|---------|--------|
| Critical (total outage) | All engineering + executives | Chat + phone | Immediate |
| High (partial outage) | Engineering team | Chat | Within 15 minutes |
| Medium (degraded performance) | On-call engineer | Chat | Within 1 hour |

### 7.2 External Communication

| Audience | Trigger | Channel | Template |
|----------|---------|---------|----------|
| Client organisations | Service outage > 1 hour | Email + status page | "ClearCompliance is experiencing [ISSUE]. Expected resolution: [TIME]. Your data is safe." |
| Regulators | Data breach or compliance impact | Email (formal) | Use IR runbook regulator notification template |
| ATO | DSP service disruption | Formal notification | Per DSP OSF requirements |

## 8. Testing Schedule

| Test Type | Frequency | Last Tested | Next Scheduled |
|-----------|-----------|-------------|----------------|
| Database backup restore | Quarterly | — | 2026-05-06 |
| Application failover | Semi-annually | — | 2026-08-06 |
| Full DR simulation | Annually | — | 2027-02-06 |
| Communication plan tabletop | Annually | — | 2027-02-06 |

### 8.1 Test Procedures

**Database restore test:**
1. Select a recent backup
2. Restore to a test environment
3. Verify data integrity (row counts, hash chain, evidence packs)
4. Document restore time and any issues

**Application failover test:**
1. Simulate service failure in staging
2. Verify automatic restart/recovery
3. Test rollback procedure
4. Measure actual recovery time against RTO

## 9. Plan Maintenance

This plan must be updated when:
- Infrastructure architecture changes
- New services or dependencies are added
- Recovery testing reveals gaps
- An actual disaster occurs (lessons learned)
- Business impact thresholds change (e.g., new filing deadlines)

## 10. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| **Operations Lead** | Plan owner; lead recovery operations; coordinate testing |
| **Engineering Lead** | Application recovery; database restore; code rollback |
| **CISO** | Security breach response; regulatory communication |
| **CEO / Executive** | Approve communication to clients; accept residual risk |
| **All Personnel** | Report disruptions immediately; follow communication plan |

## 11. Related Documents

| Document | Reference |
|----------|-----------|
| Backup & Restore Runbook | `docs/runbooks/BACKUP_RESTORE_RUNBOOK.md` |
| Incident Response Runbook | `docs/governance/incident-response.md` |
| Key Rotation Runbook | `docs/runbooks/key-rotation.md` |
| Deployment Guide | `docs/operations/deployment.md` |
| Information Security Policy | ISP-001 |

## 12. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | Operations Lead | 2026-02-06 |
| Reviewed | — | Engineering Lead | Pending |
| Reviewed | — | CISO | Pending |
| Approved | — | Executive | Pending |

---

*Disaster Recovery and Business Continuity Plan v1.0 — ClearCompliance Pty Ltd*
*Document ID: DRBCP-001*
