# Capacity Management Plan

| Field            | Value                                |
|------------------|--------------------------------------|
| Document ID      | CMP-001                             |
| Version          | 1.0                                 |
| Classification   | Internal                            |
| Owner            | CTO / Engineering Lead              |
| Last verified    | 25 February 2026                    |
| Codebase version | v1.43.0                             |
| Status           | Active                              |

---

## 1. Purpose

This document defines the capacity management practices for the ClearCompliance APGMS platform (Australian Pay & GST Management System). It ensures that infrastructure resources are provisioned, monitored, and scaled to meet current and projected demand while maintaining service availability and performance targets.

**Regulatory alignment:**

- **ISO 27001:2022 Annex A.8.6** — Capacity Management: requires organisations to monitor the use of resources, project future capacity requirements, and ensure adequate capacity is available.
- **SOC 2 Trust Services Criteria A1.1** — Availability: requires that the entity maintains, monitors, and evaluates current processing capacity and use of system components to manage capacity demand and to enable the implementation of additional capacity to help meet its objectives.

This plan covers all production infrastructure components of the ClearCompliance platform deployed on AWS (ap-southeast-2).

---

## 2. Scope

This plan applies to:

- AWS ECS Fargate compute (API gateway and background workers)
- AWS RDS PostgreSQL database
- AWS ElastiCache Redis cache layer
- AWS S3 object storage
- AWS CloudFront CDN
- AWS Application Load Balancer (ALB)
- Supporting services (CloudWatch, WAF, Route 53, ACM)

Out of scope: developer workstations, CI/CD runners (GitHub Actions), desktop/mobile app client-side resources.

---

## 3. Current Capacity Baseline

### 3.1 Compute — ECS Fargate

| Parameter              | Value                                  |
|------------------------|----------------------------------------|
| Service                | api-gateway (Fastify + Prisma)         |
| Task definition        | 1 vCPU / 2 GB memory per task          |
| Minimum tasks          | 2                                      |
| Maximum tasks          | 6                                      |
| Auto-scaling triggers  | CPU utilisation, memory utilisation     |
| Deployment strategy    | Rolling (minimum healthy 100%)         |
| Platform version       | LATEST (Fargate 1.4.0)                |
| Current utilisation    | Pre-production; nominal load only      |

### 3.2 Database — RDS PostgreSQL 15

| Parameter              | Value                                  |
|------------------------|----------------------------------------|
| Instance class         | db.t3.medium (2 vCPU, 4 GB RAM)       |
| Deployment             | Multi-AZ (synchronous standby)         |
| Storage type           | gp3                                    |
| Allocated storage      | 100 GB                                 |
| Max storage (autoscale)| 500 GB                                 |
| Storage IOPS           | 3,000 baseline (gp3 default)           |
| Prisma models          | 45                                     |
| Backup retention       | 7 days (automated snapshots)           |
| Current utilisation    | Pre-production; < 1 GB data            |

### 3.3 Cache — ElastiCache Redis 7

| Parameter              | Value                                  |
|------------------------|----------------------------------------|
| Node type              | cache.t3.medium (2 vCPU, 3.09 GB)     |
| Cluster mode           | Disabled (replication group)           |
| Nodes                  | 2 (primary + replica)                  |
| Automatic failover     | Enabled                                |
| Current utilisation    | Pre-production; session/token cache    |

### 3.4 Static Assets & Storage — S3

| Parameter              | Value                                  |
|------------------------|----------------------------------------|
| Buckets                | Webapp static assets, evidence storage |
| Storage class          | S3 Standard                            |
| Capacity limit         | Unlimited (AWS managed)                |
| Lifecycle policies     | [INPUT REQUIRED] — define retention for evidence packs |
| Versioning             | Enabled on evidence bucket             |

### 3.5 Content Delivery — CloudFront

| Parameter              | Value                                  |
|------------------------|----------------------------------------|
| Distribution           | Webapp SPA + static assets             |
| Bandwidth limit        | Unlimited (AWS managed)                |
| Price class            | PriceClass_All                         |
| Edge locations         | Global (primary audience: Australia)   |

### 3.6 Load Balancer — ALB

| Parameter              | Value                                  |
|------------------------|----------------------------------------|
| Type                   | Application Load Balancer              |
| Scaling                | Connection-based (AWS managed)         |
| Health checks          | /health and /health/ready endpoints    |
| Target group           | ECS Fargate tasks                      |
| Idle timeout           | 60 seconds (default)                   |

---

## 4. Capacity Thresholds and Alerts

### 4.1 Threshold Definitions

| Resource           | Metric                     | Warning (P3)  | Critical (P1) | Action                              |
|--------------------|----------------------------|---------------|----------------|--------------------------------------|
| ECS Fargate        | Average CPU utilisation     | 60%           | 80%            | Scale out (add tasks)                |
| ECS Fargate        | Average memory utilisation  | 65%           | 85%            | Scale out (add tasks)                |
| ECS Fargate        | Task count                  | 5 of 6 max    | 6 of 6 max     | Increase max tasks, review sizing    |
| RDS PostgreSQL     | CPU utilisation             | 60%           | 80%            | Assess vertical scale-up             |
| RDS PostgreSQL     | Freeable memory             | < 1 GB        | < 500 MB       | Vertical scale-up required           |
| RDS PostgreSQL     | Free storage space          | < 100 GB      | < 50 GB        | Verify autoscaling; increase max     |
| RDS PostgreSQL     | Database connections        | 70% of max    | 90% of max     | Review connection pooling            |
| RDS PostgreSQL     | Read replica lag            | > 100 ms      | > 500 ms       | Investigate replication health       |
| ElastiCache Redis  | CPU utilisation             | 60%           | 80%            | Scale up node type                   |
| ElastiCache Redis  | Memory utilisation          | 70%           | 85%            | Scale up or add shards               |
| ElastiCache Redis  | Evictions                   | > 0/min       | > 100/min      | Increase memory; review TTLs         |
| ALB                | 5xx error rate              | > 1%          | > 5%           | Investigate origin health            |
| ALB                | Target response time (p99)  | > 2 seconds   | > 5 seconds    | Scale compute; investigate queries   |
| S3                 | Bucket size (evidence)      | > 250 GB      | > 400 GB       | Review lifecycle/archival policies   |

### 4.2 Alerting Configuration

Alerts must be configured through AWS CloudWatch Alarms and routed via SNS to:

- **P1 (Critical):** PagerDuty / on-call engineer — immediate response within 15 minutes
- **P3 (Warning):** Slack #ops-alerts channel — triage within 4 business hours
- **Weekly digest:** Capacity utilisation summary emailed to Engineering Lead

**Current gap:** CloudWatch alarms are not yet configured. See Section 11 (Known Gaps).

---

## 5. Scaling Strategy

### 5.1 Compute — Horizontal Scaling (ECS Fargate)

The API gateway is stateless (JWT-based auth, no sticky sessions). Horizontal scaling is the primary strategy.

| Phase       | Min Tasks | Max Tasks | Task Size         | Trigger                            |
|-------------|-----------|-----------|-------------------|------------------------------------|
| Pre-launch  | 2         | 6         | 1 vCPU / 2 GB     | CPU > 60% for 3 minutes           |
| Year 1      | 2         | 10        | 1 vCPU / 2 GB     | CPU > 60% for 3 minutes           |
| Year 2      | 3         | 15        | 1 vCPU / 2 GB     | CPU > 55% for 3 minutes           |
| Year 3      | 4         | 20        | 2 vCPU / 4 GB     | CPU > 55% for 3 minutes           |

**Scale-out policy:** Add 2 tasks when average CPU exceeds threshold for 3 consecutive 1-minute evaluation periods. Cooldown: 120 seconds.

**Scale-in policy:** Remove 1 task when average CPU is below 30% for 10 consecutive 1-minute evaluation periods. Cooldown: 300 seconds. Minimum tasks never breached.

### 5.2 Database — Vertical Scaling (RDS PostgreSQL)

RDS PostgreSQL scales vertically. Instance changes require a brief outage (~30 seconds with Multi-AZ failover). Schedule during maintenance windows.

| Phase       | Instance Class   | vCPU | RAM    | Max Connections | Storage   |
|-------------|------------------|------|--------|-----------------|-----------|
| Pre-launch  | db.t3.medium     | 2    | 4 GB   | ~150            | 100-500 GB|
| Year 1      | db.t3.medium     | 2    | 4 GB   | ~150            | 100-500 GB|
| Year 2      | db.r6g.large     | 2    | 16 GB  | ~400            | 200-1000 GB|
| Year 3      | db.r6g.xlarge    | 4    | 32 GB  | ~800            | 500-2000 GB|

**Read replicas:** Add a read replica in Year 2 if read-heavy analytics queries cause contention. Route reporting/dashboard queries to replica using Prisma read-replica extension.

**Connection pooling:** PgBouncer sidecar or RDS Proxy should be introduced when connection count exceeds 70% of instance maximum. Currently, Prisma manages a pool per ECS task (default pool size: 10 connections per task).

### 5.3 Cache — Vertical then Horizontal (ElastiCache Redis)

| Phase       | Node Type          | Nodes | Total Memory |
|-------------|--------------------|-------|--------------|
| Pre-launch  | cache.t3.medium    | 2     | ~6 GB        |
| Year 1      | cache.t3.medium    | 2     | ~6 GB        |
| Year 2      | cache.r6g.large    | 2     | ~26 GB       |
| Year 3      | cache.r6g.large    | 3     | ~39 GB       |

Redis use cases: session/refresh token storage, BAS calculation cache, rate limiting counters, AI response cache.

### 5.4 Scaling Decision Flowchart

```
Response time degradation detected
        |
        v
Is average CPU > threshold?
    YES --> Scale out ECS tasks (horizontal)
    NO  --> Is DB CPU > threshold?
                YES --> Assess RDS vertical scale-up
                NO  --> Is Redis eviction rate > 0?
                            YES --> Scale Redis node
                            NO  --> Profile application code; check for N+1 queries
```

---

## 6. Growth Projections

### 6.1 Customer Growth Model

| Metric                     | Year 1        | Year 2         | Year 3          |
|----------------------------|---------------|----------------|-----------------|
| Organisations (tenants)    | 100           | 500            | 2,000           |
| Users (avg 2.5 per org)   | 250           | 1,250          | 5,000           |
| Concurrent users (peak)   | 25            | 125            | 500             |
| API requests/day (avg)    | 50,000        | 250,000        | 1,000,000       |
| API requests/day (peak)   | 150,000       | 750,000        | 3,000,000       |

**Assumptions:**
- Target market: ~800,000 quarterly BAS lodgers in Australia
- Year 3 penetration: 0.25% of addressable market
- Pricing tiers: Starter ($29/mo), Professional ($49/mo), Enterprise ($99/mo)
- Average blended ARPU: [INPUT REQUIRED] — estimated $45/mo based on tier mix

### 6.2 Per-Resource Capacity Estimates

#### ECS Fargate

| Year | Avg Requests/sec (peak) | Tasks Required (peak) | Headroom (max) |
|------|-------------------------|-----------------------|-----------------|
| 1    | ~2 req/s                | 2                     | 10              |
| 2    | ~9 req/s                | 4                     | 15              |
| 3    | ~35 req/s               | 8                     | 20              |

Estimate: Each Fargate task (1 vCPU / 2 GB) handles ~80-120 req/s for typical CRUD operations, ~15-25 req/s for BAS calculation endpoints. Blended capacity: ~5 req/s sustained per task (conservative, pending load test validation).

#### RDS PostgreSQL

See Section 8 (Database Capacity Planning) for detailed row and storage projections.

#### ElastiCache Redis

| Year | Cached Keys (est.) | Memory Required | Node Type        |
|------|--------------------|-----------------|------------------|
| 1    | ~50,000            | < 500 MB        | cache.t3.medium  |
| 2    | ~250,000           | < 2 GB          | cache.t3.medium  |
| 3    | ~1,000,000         | < 5 GB          | cache.r6g.large  |

#### S3 Storage

| Year | Evidence Packs (est.) | Avg Size  | Total Storage |
|------|-----------------------|-----------|---------------|
| 1    | 400 (4/org/yr)        | 5 MB      | ~2 GB         |
| 2    | 2,500                 | 5 MB      | ~15 GB        |
| 3    | 12,000                | 5 MB      | ~75 GB        |

---

## 7. BAS Quarter Peak Planning

### 7.1 Australian BAS Lodgment Calendar

BAS lodgment deadlines create predictable demand spikes. All dates are for quarterly lodgers (the majority of our target market).

| Quarter     | Period       | Due Date          | Peak Window          |
|-------------|-------------|-------------------|----------------------|
| Q1 (Jul-Sep)| 1 Jul - 30 Sep | 28 October      | 20 Oct - 28 Oct      |
| Q2 (Oct-Dec)| 1 Oct - 31 Dec | 28 February     | 20 Feb - 28 Feb      |
| Q3 (Jan-Mar)| 1 Jan - 31 Mar | 28 April        | 20 Apr - 28 Apr      |
| Q4 (Apr-Jun)| 1 Apr - 30 Jun | 28 July (Note 1)| 20 Jul - 28 Jul      |

**Note 1:** When the 28th falls on a weekend or public holiday, the ATO extends to the next business day. Tax agent lodgment dates differ and extend further.

### 7.2 Peak Load Characteristics

During the 8-day peak window before each deadline:

- **3-5x increase** in BAS preparation API calls (calculation, validation, preview)
- **2-3x increase** in ledger read operations (reconciliation checks)
- **Spike in write operations** on lodgment day (BAS status transitions, AuditLog writes, OutboundPayment creation)
- **AI endpoints** see increased load (anomaly checks, forecasting, compliance chatbot queries)

### 7.3 Peak Preparedness Actions

| Timing              | Action                                                        |
|---------------------|---------------------------------------------------------------|
| 14 days before peak | Review current utilisation metrics; verify autoscaling config |
| 7 days before peak  | Pre-scale ECS to Year-appropriate minimum +2 tasks            |
| 7 days before peak  | Warm Redis caches (BAS calculation lookups, tax tables)       |
| 3 days before peak  | Freeze non-critical deployments; engineering on-call roster    |
| Peak day (28th)     | Active monitoring; engineering lead available for escalation   |
| 3 days after peak   | Scale down pre-scaled resources; conduct retrospective        |

### 7.4 Scheduled Scaling for Peak Periods

Configure AWS Application Auto Scaling scheduled actions:

```
# Pre-scale 7 days before deadline
aws application-autoscaling put-scheduled-action \
  --service-namespace ecs \
  --resource-id service/clearcomp-cluster/api-gateway \
  --scheduled-action-name "bas-peak-scale-up" \
  --schedule "cron(0 0 21 1,4,7,10 ? *)" \
  --scalable-dimension ecs:service:DesiredCount \
  --scalable-target-action MinCapacity=4,MaxCapacity=12

# Scale back 3 days after deadline
aws application-autoscaling put-scheduled-action \
  --service-namespace ecs \
  --resource-id service/clearcomp-cluster/api-gateway \
  --scheduled-action-name "bas-peak-scale-down" \
  --schedule "cron(0 0 1 2,5,8,11 ? *)" \
  --scalable-dimension ecs:service:DesiredCount \
  --scalable-target-action MinCapacity=2,MaxCapacity=6
```

---

## 8. Database Capacity Planning

### 8.1 Row Estimates per Organisation

Based on the 45 Prisma models and typical usage patterns for a quarterly BAS lodger:

| Model Category                     | Rows per Org per Year | Notes                                |
|------------------------------------|-----------------------|--------------------------------------|
| Core (Org, User, Settings)         | ~10                   | Mostly static after onboarding       |
| Accounts & Obligations             | ~50                   | Chart of accounts + tax obligations  |
| Periods & Snapshots                | ~4-16                 | 4 quarterly or 12 monthly + snapshots|
| Ledger Entries                     | ~2,000-10,000         | Immutable; depends on transaction volume |
| BAS Records & Line Items           | ~20-80                | 4 BAS per year with line items       |
| Payments (Outbound, PayTo, Trust)  | ~20-50                | 4+ payments per year                 |
| Audit Log                          | ~5,000-15,000         | Immutable; every state change logged |
| AI (Anomalies, Chat)              | ~200-1,000            | Depends on feature usage             |
| Learn (Progress, Certificates)     | ~50-200               | Per-user learning activity           |
| Connectors & Sync History          | ~20-100               | Connector configs + sync records     |

**Estimated total per org per year:** ~8,000-27,000 rows (conservative midpoint: 15,000)

### 8.2 Storage Growth Projection

| Year | Orgs | New Rows (est.)  | Cumulative Rows  | Est. Storage (data) | Est. Storage (indexes) | Total     |
|------|------|------------------|------------------|---------------------|------------------------|-----------|
| 1    | 100  | 1.5M             | 1.5M             | ~1.5 GB             | ~0.8 GB                | ~2.3 GB   |
| 2    | 500  | 7.5M             | 9M               | ~9 GB               | ~4.5 GB                | ~13.5 GB  |
| 3    | 2,000| 30M              | 39M              | ~39 GB              | ~19 GB                 | ~58 GB    |

**Storage headroom:** gp3 autoscaling from 100 GB to 500 GB provides ample headroom through Year 3. Increase maximum to 1,000 GB before Year 3 ramp.

### 8.3 Database Maintenance

| Task                          | Frequency    | Method                               |
|-------------------------------|-------------|--------------------------------------|
| VACUUM ANALYZE                | Daily        | RDS auto-vacuum (enabled by default) |
| Index bloat monitoring        | Weekly       | pg_stat_user_indexes review          |
| Table size monitoring         | Weekly       | pg_total_relation_size queries       |
| Slow query analysis           | Weekly       | pg_stat_statements + CloudWatch Insights |
| Backup verification           | Monthly      | Restore test to non-prod instance    |
| Connection pool tuning        | Quarterly    | Review Prisma pool_size vs RDS max_connections |

### 8.4 Archival Strategy

AuditLog and LedgerEntry rows are immutable and grow without bound. Implement archival after Year 1:

- **AuditLog:** Archive records older than 2 years to S3 (Parquet format) using pg_dump with date filter. Retain 7-year history for compliance (ATO record-keeping requirements).
- **LedgerEntry:** Archive completed financial years after 2 years. Ensure BAS evidence packs are already exported to S3 before archival.
- **Tooling:** AWS Database Migration Service (DMS) for continuous archival, or scheduled pg_dump scripts.
- **Retention policy:** [INPUT REQUIRED] — confirm ATO retention requirements (currently assumed 7 years).

---

## 9. Cost Projections

### 9.1 AWS Monthly Cost Estimates (ap-southeast-2)

All estimates in AUD, approximate, based on AWS published pricing as of February 2026. Actual costs will vary.

| Component               | Pre-launch     | Year 1 (100 orgs) | Year 2 (500 orgs) | Year 3 (2,000 orgs) |
|--------------------------|----------------|--------------------|--------------------|----------------------|
| ECS Fargate (compute)    | $150           | $200               | $450               | $1,200               |
| RDS PostgreSQL (Multi-AZ)| $180           | $180               | $450               | $900                 |
| RDS Storage (gp3)        | $15            | $20                | $40                | $100                 |
| ElastiCache Redis        | $140           | $140               | $350               | $500                 |
| S3 Storage               | $1             | $2                 | $5                 | $15                  |
| CloudFront               | $5             | $20                | $80                | $300                 |
| ALB                      | $30            | $35                | $50                | $80                  |
| CloudWatch               | $10            | $20                | $40                | $60                  |
| Data transfer             | $5             | $15                | $50                | $150                 |
| Other (WAF, Route53, ACM)| $20            | $25                | $30                | $40                  |
| **Total (monthly)**      | **~$556**      | **~$657**          | **~$1,545**        | **~$3,345**          |
| **Total (annual)**       | **~$6,672**    | **~$7,884**        | **~$18,540**       | **~$40,140**         |

### 9.2 Unit Economics

| Metric                    | Year 1        | Year 2        | Year 3        |
|---------------------------|---------------|---------------|---------------|
| Monthly AWS cost          | $657          | $1,545        | $3,345        |
| Organisations             | 100           | 500           | 2,000         |
| AWS cost per org/month    | $6.57         | $3.09         | $1.67         |
| Blended ARPU (est.)      | $45           | $45           | $45           |
| Infrastructure margin     | 85.4%         | 93.1%         | 96.3%         |

**Observation:** Infrastructure cost scales sub-linearly relative to customer growth. Per-org cost decreases significantly with density, yielding strong infrastructure margins at all projected scales.

### 9.3 Cost Optimisation Opportunities

| Opportunity                              | Estimated Savings | When to Implement |
|------------------------------------------|-------------------|-------------------|
| Reserved Instances (RDS, ElastiCache)    | 30-40%            | Year 1 (after stable baseline) |
| Fargate Spot for non-critical workers    | 50-70%            | Year 2            |
| S3 Intelligent-Tiering for evidence      | 20-40%            | Year 1            |
| Graviton instances (ARM) for Fargate     | ~20%              | Year 2 (requires ARM Docker image) |
| CloudFront caching optimisation          | Variable          | Year 1            |
| Budget threshold:                        | [INPUT REQUIRED]  | Define monthly AWS budget ceiling per year |

---

## 10. Monitoring and Review Process

### 10.1 Capacity Metrics to Track

| Metric                         | Source          | Dashboard     | Frequency    |
|--------------------------------|-----------------|---------------|--------------|
| ECS CPU/memory utilisation     | CloudWatch      | Grafana / CW  | Real-time    |
| ECS task count                 | CloudWatch      | Grafana / CW  | Real-time    |
| RDS CPU, memory, connections   | CloudWatch      | Grafana / CW  | Real-time    |
| RDS storage used               | CloudWatch      | Grafana / CW  | Daily        |
| Redis memory, evictions, hits  | CloudWatch      | Grafana / CW  | Real-time    |
| API response time (p50/p95/p99)| ALB access logs | Grafana / CW  | Real-time    |
| Error rates (4xx, 5xx)         | ALB access logs | Grafana / CW  | Real-time    |
| Active organisations           | Application DB  | Admin panel   | Daily        |
| Monthly API request volume     | CloudWatch      | Grafana / CW  | Daily        |
| S3 bucket sizes                | S3 metrics      | CW            | Daily        |
| AWS cost (daily)               | Cost Explorer   | CW Billing    | Daily        |

### 10.2 Review Cadence

| Review                     | Frequency     | Participants                    | Output                          |
|----------------------------|---------------|----------------------------------|---------------------------------|
| Capacity utilisation check | Weekly        | Engineering Lead                 | Status update in Slack #ops     |
| Capacity planning review   | Monthly       | CTO, Engineering Lead            | Updated projections if needed   |
| BAS peak readiness review  | Quarterly     | CTO, Engineering Lead, Support   | Peak preparedness checklist     |
| Full capacity plan review  | Semi-annually | CTO, Engineering Lead            | Updated CMP document            |
| Cost review                | Monthly       | CTO, Finance                     | Cost report; budget variance    |

### 10.3 Capacity Review Checklist (Monthly)

- [ ] Review CloudWatch dashboards for all resource utilisation trends
- [ ] Compare actual growth to projections in Section 6
- [ ] Check database storage consumption and growth rate
- [ ] Review slow query log for performance regression
- [ ] Verify autoscaling policies are correctly configured
- [ ] Review AWS Cost Explorer for unexpected cost increases
- [ ] Update this document if projections or thresholds need adjustment
- [ ] Confirm next BAS peak date and pre-scaling schedule

---

## 11. Known Gaps

The following gaps have been identified and are tracked for remediation:

| Gap ID | Description                                          | Risk    | Remediation Target | Status   |
|--------|------------------------------------------------------|---------|---------------------|----------|
| CMP-G1 | CloudWatch alarms not yet configured                 | High    | Before first customer| Open     |
| CMP-G2 | No load testing results to validate capacity estimates| High   | Before first customer| Open     |
| CMP-G3 | No Grafana/dashboard deployment                      | Medium  | Q1 FY2027           | Open     |
| CMP-G4 | No RDS Proxy or PgBouncer for connection pooling     | Low     | Year 2 (500 orgs)   | Open     |
| CMP-G5 | No S3 lifecycle policies for evidence archival       | Low     | Year 1              | Open     |
| CMP-G6 | No database archival process for AuditLog/LedgerEntry| Low     | Year 2              | Open     |
| CMP-G7 | BAS peak scheduled scaling not implemented           | Medium  | Before first BAS peak| Open    |
| CMP-G8 | Cost budgets and billing alarms not configured       | Medium  | Before first customer| Open     |
| CMP-G9 | No reserved instance commitments (cost optimisation) | Low     | Year 1 (post-stable)| Open     |

**Remediation priority:** CMP-G1 and CMP-G2 are prerequisites for production launch. CMP-G7 and CMP-G8 must be resolved before the first BAS quarter peak with paying customers.

---

## 12. Relationship to Other Documents

| Document                          | Relationship                                              |
|-----------------------------------|-----------------------------------------------------------|
| Information Security Policy       | Parent policy; capacity management is a required control  |
| Incident Response Plan            | Capacity exhaustion triggers incident management process  |
| Business Continuity Plan          | Capacity failures may trigger BCP activation              |
| Change Management Policy          | Infrastructure scaling changes follow change management   |
| Risk Register                     | Capacity risks are recorded and tracked in the register   |
| AWS Transition Guide              | Deployment architecture details referenced in this plan   |
| Infrastructure as Code (Terraform)| Scaling parameters defined in Terraform configurations    |

---

## 13. Definitions

| Term              | Definition                                                   |
|-------------------|--------------------------------------------------------------|
| BAS               | Business Activity Statement — quarterly/monthly ATO lodgment |
| ARPU              | Average Revenue Per User (blended across pricing tiers)      |
| gp3               | AWS EBS General Purpose SSD volume type (3rd generation)     |
| Multi-AZ          | AWS deployment across multiple Availability Zones for HA     |
| Horizontal scaling| Adding more instances of the same resource type              |
| Vertical scaling  | Increasing the size (CPU/RAM) of an existing instance        |
| Autoscaling       | Automatic resource adjustment based on utilisation metrics   |

---

## 14. Review History

| Version | Date              | Author                 | Changes                          |
|---------|-------------------|------------------------|----------------------------------|
| 1.0     | 25 February 2026  | CTO / Engineering Lead | Initial capacity management plan |
