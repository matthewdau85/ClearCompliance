# Service Level Objectives (SLO) Definitions

**Document ID:** SLO-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Platform Engineering
**Effective Date:** 2026-02-27
**Next Review:** 2026-08-27

---

## 1. Purpose

This document defines the Service Level Objectives (SLOs) for ClearCompliance APGMS. SLOs are internal engineering targets that inform Service Level Agreements (SLAs) offered to customers.

## 2. Scope

Applies to the cloud-hosted APGMS platform (API Gateway, Webapp, Database). Desktop (Electron) installations are excluded — they are self-hosted and performance depends on local hardware.

---

## 3. Availability SLOs

| Service | SLO | Measurement | Error Budget (30d) |
|---------|-----|-------------|-------------------|
| API Gateway | 99.9% uptime | Synthetic health checks (1-min intervals) | 43.2 minutes |
| Webapp (CloudFront) | 99.95% uptime | CloudFront availability metrics | 21.6 minutes |
| Database (RDS) | 99.95% uptime | RDS Multi-AZ availability | 21.6 minutes |
| Overall Platform | 99.9% uptime | All services operational | 43.2 minutes |

**Exclusions:** Scheduled maintenance windows (announced 72h in advance), force majeure, third-party API outages (ATO, bank feeds, Anthropic).

## 4. Latency SLOs

| Endpoint Category | p50 | p95 | p99 | Measurement |
|-------------------|-----|-----|-----|-------------|
| Health checks | < 10ms | < 50ms | < 100ms | Application metrics |
| Read operations (GET) | < 100ms | < 500ms | < 1s | Request duration histogram |
| Write operations (POST/PATCH/DELETE) | < 200ms | < 1s | < 2s | Request duration histogram |
| BAS calculation | < 500ms | < 2s | < 5s | BAS route duration |
| Evidence pack generation | < 1s | < 5s | < 10s | Evidence route duration |
| AI features (Claude API) | < 2s | < 8s | < 15s | AI route duration |
| Search (NL) | < 1s | < 3s | < 5s | Search route duration |
| CSV export | < 2s | < 10s | < 30s | Export route duration |

## 5. Error Rate SLOs

| Metric | SLO | Measurement |
|--------|-----|-------------|
| 5xx error rate | < 0.1% of requests | HTTP response code monitoring |
| 4xx error rate (excl. auth) | < 5% of requests | HTTP response code monitoring |
| Failed BAS calculations | 0% (deterministic) | Application error logs |
| Failed evidence packs | < 0.5% | Evidence generation logs |
| Connector sync failures | < 2% per sync cycle | Connector health metrics |

## 6. Data Integrity SLOs

| Metric | SLO | Measurement |
|--------|-----|-------------|
| Ledger integrity | 100% hash chain validity | Periodic verification job |
| Audit log completeness | 100% of mutations logged | Audit log coverage |
| Tenant isolation | 0 cross-tenant data leaks | RLS + middleware enforcement |
| Backup success rate | 100% of scheduled backups | RDS backup metrics |
| Backup RPO | < 1 hour | Point-in-time recovery window |

## 7. Recovery SLOs

| Scenario | RTO | RPO | Reference |
|----------|-----|-----|-----------|
| Database failure (standard) | < 4 hours | < 1 hour | BCP DRBCP-001 |
| Database failure (filing window) | < 1 hour | < 15 minutes | BCP DRBCP-001 |
| Application failure | < 30 minutes | N/A (stateless) | ECS auto-recovery |
| Key compromise | < 2 hours | N/A | Key rotation runbook |
| Full cloud region outage | < 8 hours | < 1 hour | DR plan |

## 8. BAS-Specific SLOs

| Metric | SLO | Rationale |
|--------|-----|-----------|
| BAS calculation accuracy | 100% against NAT 1004 coefficients | Regulatory requirement |
| BAS lodgment availability | 99.95% during ATO filing windows | Business-critical deadlines |
| Obligation due date accuracy | 100% | ATO deadline compliance |
| Tax coefficient update deployment | < 48 hours of ATO publication | Currency requirement |

## 9. Monitoring & Alerting

| SLO Category | Monitoring Tool | Alert Threshold |
|--------------|----------------|-----------------|
| Availability | CloudWatch + synthetic checks | < 99.5% over 5-min window |
| Latency | Application metrics (Pino structured logs) | p99 > 2x SLO target |
| Error rate | CloudWatch Logs Insights | > 0.5% 5xx over 5-min window |
| Data integrity | Scheduled verification jobs | Any hash chain break |
| Backup | RDS event notifications | Any backup failure |

## 10. Error Budget Policy

When error budget is exhausted (> 43.2 minutes downtime in 30 days):
1. **Freeze non-critical deployments** until budget recovers
2. **Prioritise reliability engineering** over feature work
3. **Conduct incident review** for each SLO breach
4. **Report to stakeholders** within 24 hours of budget exhaustion

## 11. SLO Review Schedule

- **Monthly**: Review SLO compliance metrics
- **Quarterly**: Adjust SLO targets based on operational data
- **Annually**: Comprehensive SLO review aligned with capacity planning

---

## 12. Related Documents

- `docs/governance/disaster-recovery-bcp.md` — Business Continuity Plan (RTO/RPO targets)
- `docs/operations/OBSERVABILITY.md` — Observability stack
- `docs/runbooks/` — Operational runbooks
- `apps/api-gateway/src/routes/sla.ts` — SLA dashboard implementation

---

*Service Level Objectives v1.0 — ClearCompliance Pty Ltd*
*Document ID: SLO-001*
