# Disaster Recovery Testing Plan

> **Last verified:** 24 February 2026 | **Codebase:** v1.43.0 | **Status:** Content verified

**Standard:** ISO 27001 A.17 (Information Security Aspects of Business Continuity Management)
**GitHub Issue:** #69
**Testing Frequency:** Bi-annual (February and August)

---

## Recovery Objectives

| Metric | Target | Current Capability |
|--------|--------|--------------------|
| **RTO** (Recovery Time Objective) | < 4 hours | Estimated 2-3 hours (ECS redeployment) |
| **RPO** (Recovery Point Objective) | < 1 hour | 1-hour backup frequency (RDS automated) |
| **MTTR** (Mean Time to Recovery) | < 2 hours | Estimated based on runbook steps |

---

## Test Scenarios

### Scenario 1: Database Recovery
- [ ] Simulate RDS instance failure
- [ ] Restore from latest automated backup
- [ ] Verify data integrity (hash chain validation on audit logs)
- [ ] Measure actual RPO (data loss window)
- [ ] Measure actual RTO (time to full service restoration)
- [ ] Verify tenant isolation after recovery

### Scenario 2: Application Recovery
- [ ] Simulate ECS task failure (kill all running tasks)
- [ ] Verify auto-scaling recreates tasks
- [ ] Confirm health check passes
- [ ] Measure time from failure to first successful request
- [ ] Verify in-flight requests are properly handled

### Scenario 3: Region Failover (Future)
- [ ] Simulate ap-southeast-2 outage
- [ ] Failover to backup region (if configured)
- [ ] Verify DNS update propagation
- [ ] Measure full failover time
- [ ] Verify data replication lag

### Scenario 4: Data Corruption
- [ ] Introduce controlled data corruption in staging
- [ ] Run audit log hash chain verification (detect corruption point)
- [ ] Restore from point-in-time backup before corruption
- [ ] Verify ledger balance recomputation matches pre-corruption state
- [ ] Document rollback procedure

### Scenario 5: Desktop App Recovery
- [ ] Simulate embedded PostgreSQL corruption
- [ ] Verify desktop app detects corruption and reports to user
- [ ] Test backup restore from local backup
- [ ] Verify data re-sync from cloud (if connected)

---

## Test Execution Template

| Step | Action | Expected Result | Actual Result | Pass/Fail |
|------|--------|----------------|---------------|-----------|
| 1 | Trigger failure scenario | Service interruption detected | | |
| 2 | Confirm monitoring alerts fire | PagerDuty/CloudWatch alarm | | |
| 3 | Execute recovery runbook | Service restored | | |
| 4 | Verify data integrity | All checks pass | | |
| 5 | Measure RTO/RPO | Within targets | | |

---

## Test History

| Date | Scenario | RTO / RPO Achieved | Issues Found | Remediation |
|------|----------|-------------------|--------------|-------------|
| TBD | | | | |

---

## Related Documents

- [Failure Recovery Runbook](failure-recovery.md)
- [Deployment Guide](deployment.md)
- [Monitoring Setup](monitoring.md)
- [AWS Deployment & Architecture](AWS_DEPLOYMENT_AND_ARCHITECTURE.md)
