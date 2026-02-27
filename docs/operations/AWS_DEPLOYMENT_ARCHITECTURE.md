# AWS Deployment Architecture — ClearCompliance APGMS

**Version:** 1.37.0
**Date:** 2026-02-18
**Branch:** `dev`
**Approach:** Option B — Prototype that Scales Cleanly
**Region:** `ap-southeast-2` (Sydney)

---

## Table of Contents

1. [Repo-Derived System Map](#1-repo-derived-system-map)
2. [Option B Architecture](#2-option-b-architecture)
3. [Recommended Variant](#3-recommended-variant)
4. [Implementation Plan](#4-implementation-plan)
5. [IaC Reference](#5-iac-reference)
6. [CI/CD Reference](#6-cicd-reference)
7. [Operations Runbook Reference](#7-operations-runbook-reference)
8. [Risk Register](#8-risk-register)

---

## 1. Repo-Derived System Map

### 1.1 Component Inventory

| Component | Type | Source | Runtime | Health / Port |
|-----------|------|--------|---------|---------------|
| **api-gateway** | Fastify HTTP API | `apps/api-gateway/` | Node 20 (Alpine) | `:3000` — `GET /health → {"ok":true}` |
| **webapp** | React SPA | `apps/webapp/` | nginx:alpine (static) | `:80` — `GET /health → "healthy"` |
| **shared** | TypeScript library | `packages/shared/` | Build-time only | — |
| **plugins** | Plugin framework | `packages/plugins/` | Build-time only | — |
| **connectors** | Integration adapters | `packages/connectors/` | Build-time only | — |
| **PostgreSQL** | Primary datastore | Prisma schema: `infra/prisma/schema.prisma` | postgres:15 | `:5432` — `pg_isready` |
| **Redis** | Cache + rate limiting | ioredis client | redis:7 | `:6379` — `redis-cli ping` |
| **Prisma Migrate** | Schema migration runner | Dockerfile target: `builder` | One-shot job | Exit code 0 |

### 1.2 Data Model Summary

- **45 Prisma models** including: Period, PeriodSnapshot, User, Organisation, Account, LedgerEntry, IdempotencyRecord, ConnectorCredential, ConnectorIntegration, ConnectorSyncLog, ConnectorAccountMapping, RegulatorToken, AuditLog, SecurityAuditLog, EvidencePack, Obligation, Alert, Incident, BasReturn, BasField, TaxProfile, LearnCourse, LearnLesson, LearnProgress, LearnCertificate, AiAnomalyAlert, AiChatMessage, PayToAgreement, PayToPayment, IngestSweepLog, MfaSecret, MfaRecoveryCode, WebAuthnCredential, OutboundPayment, PaymentEvent, TrustHold, Subscription, BillingInvoice, OrgSettings
- **23 enums**: PeriodType, PeriodStatus, LedgerEntryType, AccountType, Role, AlertSeverity, AlertType, ObligationType, ObligationStatus, IncidentSeverity, IncidentType, IntegrationStatus, SecurityEventSeverity, BasReturnStatus, PayToAgreementStatus, PayToPaymentStatus, AccessLevel, MfaMethod, ConnectorType, PaymentTimingStrategy
- **60+ composite indexes** on `organisationId` + key fields (tenant isolation)
- **20+ migrations** tracked in `infra/prisma/migrations/`

### 1.3 API Surface

38 route files registering ~261 HTTP endpoints (204 business + 2 health) under `/v1/` prefix:

| Module | Path Prefix | Auth | Mutation |
|--------|-------------|------|----------|
| auth | `/v1/auth` | Public | Yes (signup, login, refresh, logout) |
| periods | `/v1/periods` | RBAC | Yes |
| accounts | `/v1/accounts` | RBAC | Yes |
| ledgers | `/v1/ledger` | RBAC | Yes (immutable) |
| tax | `/v1/tax` | RBAC | Read-only |
| allocations | `/v1/allocations` | RBAC | Yes |
| reconciliation | `/v1/reconciliation` | RBAC | Read-only |
| evidence | `/v1/evidence` | RBAC | Yes |
| obligations | `/v1/obligations` | RBAC | Yes |
| alerts | `/v1/alerts` | RBAC | Yes |
| incidents | `/v1/incidents` | RBAC | Yes |
| audit | `/v1/audit` | RBAC | Read-only |
| connectors | `/v1/connectors` | RBAC | Yes |
| bas | `/v1/bas` | RBAC | Yes |
| basAdjustments | `/v1/bas/:id/adjustments` | RBAC | Yes |
| mfa | `/v1/mfa` | RBAC | Yes |
| learn | `/v1/learn` | RBAC | Yes |
| ai | `/v1/ai` | RBAC | Yes |
| payto | `/v1/payto` | RBAC | Yes |
| trustAccounts | `/v1/trust-accounts` | RBAC | Yes |
| outboundPayments | `/v1/outbound-payments` | RBAC | Yes |
| billing | `/v1/billing` | RBAC | Yes |
| team | `/v1/team` | RBAC | Yes |
| agentClients | `/v1/agent/clients` | RBAC | Yes |
| orgSettings | `/v1/org-settings` | RBAC | Yes |
| regulatorTokens | `/v1/regulator-tokens` | RBAC | Yes |
| regulator | `/v1/regulator` | Token | Read-only |
| search | `/v1/search` | RBAC | Read-only |

Plus: `GET /health` (unauthenticated), `GET /health/ready` (rate-limited).

### 1.4 Required Environment Variables

| Variable | Required | Default | Secret? | Description |
|----------|----------|---------|---------|-------------|
| `DATABASE_URL` | Yes | — | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | — | Yes | JWT signing secret (min 32 chars) |
| `EVIDENCE_SIGNING_KEY` | Yes | — | Yes | Ed25519 private key (base64) for evidence packs |
| `CONNECTOR_SECRET_KEY` | No | — | Yes | AES-256-GCM key for credential encryption (64-char hex) |
| `PORT` | No | `3000` | No | API server port |
| `HOST` | No | `0.0.0.0` | No | Bind address |
| `NODE_ENV` | No | `development` | No | Environment mode |
| `LOG_LEVEL` | No | `info` | No | Pino log level |
| `REDIS_HOST` | No | `localhost` | No | Redis hostname |
| `REDIS_PORT` | No | `6379` | No | Redis port |
| `REDIS_PASSWORD` | No | — | Yes | Redis auth password |
| `CACHE_ENABLED` | No | `true` | No | Enable Redis caching |
| `CORS_ORIGIN` | No | `true` | No | CORS origin policy |
| `RATE_LIMIT_ENABLED` | No | `true` | No | Enable rate limiting |
| `DEMO_MODE` | No | `false` | No | Demo mode flag |
| `ANTHROPIC_API_KEY` | No | — | Yes | Claude API key for AI features (graceful degradation without) |
| `SENTRY_DSN` | No | — | No | Sentry error monitoring DSN |
| `JWT_EXPIRES_IN` | No | `15m` | No | Access token expiry |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | No | Refresh token expiry |
| `VITE_API_URL` | Build | — | No | API URL for webapp build |

### 1.5 Build & Test Commands

| Command | Purpose | Duration |
|---------|---------|----------|
| `pnpm install --frozen-lockfile` | Install dependencies | ~30s |
| `pnpm -r build` | Build all packages | ~45s |
| `pnpm -r test` | Run all 2,764+ tests | ~60s |
| `pnpm exec prisma generate` | Generate Prisma client | ~10s |
| `pnpm exec prisma migrate deploy` | Run migrations | ~5s |

### 1.6 Docker Build Matrix

| Image | Dockerfile | Build Target | Runtime Base | Size |
|-------|-----------|-------------|-------------|------|
| api-gateway | `apps/api-gateway/Dockerfile` | Multi-stage (builder → runner) | `node:20-alpine` | ~180MB |
| webapp | `apps/webapp/Dockerfile` | Multi-stage (builder → runner) | `nginx:alpine` | ~25MB |
| migrate | `apps/api-gateway/Dockerfile` | `builder` stage | `node:20-alpine` | ~500MB |

### 1.7 Security Controls (Runtime)

| Control | Implementation |
|---------|---------------|
| Authentication | JWT HS256 access tokens (15min) + SHA-256 hashed refresh tokens (7 days) |
| MFA | TOTP (otplib, AES-256-GCM encrypted secrets) + WebAuthn (FIDO2 hardware keys) |
| RBAC | 6 roles (OWNER, ADMIN, MEMBER, AGENT, REGULATOR_READONLY, SYSTEM), 49 actions, `authorizeOrThrow()` on every route |
| Tenant isolation | Prisma middleware auto-injects `organisationId` on 45 models via AsyncLocalStorage |
| Immutability | LedgerEntry + AuditLog: update/delete blocked at middleware |
| Soft delete | Account, Obligation, Alert, Incident: `deletedAt` pattern |
| Encryption at rest | AES-256-GCM for connector credentials |
| Signing | ED25519 for evidence packs |
| Hash chaining | SHA-256 on audit logs |
| Rate limiting | 4 tiers: auth 20/min, regulator 60/min, evidence 30/min, general 100/min |
| Security headers | X-Frame-Options, X-Content-Type-Options, CSP, HSTS |
| Request ID | UUID correlation via X-Request-ID |

### 1.8 Data Flow Diagram

```
                         ┌──────────────────────────────────┐
                         │           Internet                │
                         └──────────┬───────────────────────┘
                                    │
                    ┌───────────────┴───────────────┐
                    │                               │
              ┌─────▼─────┐                 ┌──────▼──────┐
              │ CloudFront │                 │     ALB      │
              │  (webapp)  │                 │ (api-gateway)│
              └─────┬─────┘                 └──────┬──────┘
                    │                               │
              ┌─────▼─────┐                 ┌──────▼──────┐
              │  S3 Bucket │                 │ ECS Fargate  │
              │  (static)  │                 │  (api tasks) │
              └───────────┘                 └──────┬──────┘
                                                   │
                                    ┌──────────────┼──────────────┐
                                    │              │              │
                              ┌─────▼────┐  ┌─────▼────┐  ┌─────▼─────┐
                              │   RDS    │  │  Redis   │  │ Secrets   │
                              │ Postgres │  │ElastiCache│  │ Manager   │
                              └──────────┘  └──────────┘  └───────────┘
```

---

## 2. Option B Architecture

### 2.1 Design Principles

1. **Prototype-ready**: Deploy in < 1 day with minimal AWS experience
2. **Scales cleanly**: No re-architecture needed from 1 to 100 tenants
3. **Security-first**: Private subnets, encryption everywhere, least-privilege IAM
4. **Cost-conscious**: Start < $200/month, scale linearly
5. **Compliance-aligned**: Meets DSP OSF, ISO 27001 A.8, SOC 2 CC6

### 2.2 AWS Service Selection

| Layer | Service | Justification |
|-------|---------|---------------|
| **CDN + Static** | CloudFront + S3 | Global edge caching, SPA hosting, zero-server |
| **Load Balancer** | ALB | HTTP/2, path-based routing, health checks, WAF integration |
| **Compute** | ECS Fargate | Serverless containers, no EC2 management, auto-scaling |
| **Database** | RDS PostgreSQL 15 | Managed Postgres, Multi-AZ, automated backups, encryption |
| **Cache** | ElastiCache Redis 7 | Managed Redis, TLS in-transit, rate limiting store |
| **Secrets** | Secrets Manager | Automatic rotation, IAM-controlled, audit trail |
| **DNS** | Route 53 | Managed DNS, health checks, failover routing |
| **TLS** | ACM | Free certificates, auto-renewal, ALB/CloudFront integration |
| **Monitoring** | CloudWatch + X-Ray | Logs, metrics, alarms, distributed tracing |
| **Security** | WAF + Shield Standard | OWASP rule set, DDoS protection (free tier) |
| **Networking** | VPC | 3-tier subnet architecture (public/private/database) |
| **IAM** | IAM Roles | Task-level roles for ECS, least-privilege |
| **Encryption** | KMS | Customer-managed keys, automatic rotation |
| **Container Registry** | ECR | Private registry, vulnerability scanning, lifecycle policies |

### 2.3 Network Architecture

```
VPC: 10.0.0.0/16 (ap-southeast-2)
├── Public Subnets (10.0.0.0/20, 10.0.16.0/20, 10.0.32.0/20)
│   ├── ALB (api-gateway)
│   ├── NAT Gateway(s)
│   └── Internet Gateway
├── Private Subnets (10.0.48.0/20, 10.0.64.0/20, 10.0.80.0/20)
│   ├── ECS Fargate Tasks (api-gateway)
│   └── ElastiCache Redis
└── Database Subnets (10.0.96.0/20, 10.0.112.0/20, 10.0.128.0/20)
    └── RDS PostgreSQL (Multi-AZ)
```

**AZs:** `ap-southeast-2a`, `ap-southeast-2b`, `ap-southeast-2c`

#### Security Groups

| SG Name | Ingress | Source |
|---------|---------|--------|
| `alb-sg` | 443 (HTTPS) | 0.0.0.0/0 |
| `ecs-sg` | 3000 | `alb-sg` only |
| `redis-sg` | 6379 | `ecs-sg` only |
| `rds-sg` | 5432 | `ecs-sg` only |

### 2.4 Compute — ECS Fargate

#### Task Definition: api-gateway

| Parameter | Staging | Production |
|-----------|---------|------------|
| CPU | 512 (0.5 vCPU) | 1024 (1 vCPU) |
| Memory | 1024 MB | 2048 MB |
| Desired count | 1 | 2 |
| Min count | 1 | 2 |
| Max count | 2 | 6 |
| Scale-up threshold | CPU > 70% for 3 min | CPU > 70% for 3 min |
| Scale-down threshold | CPU < 30% for 10 min | CPU < 30% for 10 min |
| Health check path | `/health` | `/health` |
| Health check interval | 30s | 15s |
| Deregistration delay | 30s | 120s |
| Platform version | LATEST (1.4.0) | LATEST (1.4.0) |

#### Container Environment

Secrets injected from Secrets Manager via ECS task definition `secrets` block:
- `DATABASE_URL` → `arn:aws:secretsmanager:...:rds-credentials:url`
- `ENCRYPTION_KEY` → `arn:aws:secretsmanager:...:app-secrets:ENCRYPTION_KEY`
- `REDIS_PASSWORD` → `arn:aws:secretsmanager:...:redis-auth:password`

Plain environment:
- `NODE_ENV=production`
- `PORT=3000`
- `HOST=0.0.0.0`
- `LOG_LEVEL=info`
- `REDIS_HOST=<elasticache-endpoint>`
- `REDIS_PORT=6379`
- `CACHE_ENABLED=true`
- `CORS_ORIGIN=https://app.clearcompliance.com.au`
- `RATE_LIMIT_ENABLED=true`

### 2.5 Static Hosting — CloudFront + S3

| Parameter | Value |
|-----------|-------|
| S3 bucket | `clearcompliance-webapp-{env}` |
| Origin Access Control | OAC (not OAI) |
| Default root object | `index.html` |
| Error page | `index.html` (SPA fallback, 200 status) |
| Cache policy | CachingOptimized for static assets |
| Price class | PriceClass_200 (excludes South America/Africa) |
| TLS | ACM certificate, TLSv1.2 minimum |
| WAF | AWS Managed Rules (CommonRuleSet, KnownBadInputsRuleSet) |
| Custom headers | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` |
| TTL | Static assets: 1 year (immutable hashes), HTML: 5 min |

### 2.6 Database — RDS PostgreSQL

| Parameter | Staging | Production |
|-----------|---------|------------|
| Instance class | `db.t4g.micro` | `db.r6g.large` |
| Storage | 20 GB gp3 | 100 GB gp3, autoscale to 500 GB |
| Multi-AZ | No | Yes |
| Backup retention | 7 days | 30 days |
| Encryption | KMS (CMK) | KMS (CMK) |
| Performance Insights | No | Yes (7 days) |
| Enhanced Monitoring | Disabled | 60s interval |
| Deletion protection | No | Yes |
| Parameter group | pg15 (pg_stat_statements, slow query: 1000ms) | pg15 (pg_stat_statements, slow query: 500ms) |

### 2.7 Cache — ElastiCache Redis

| Parameter | Staging | Production |
|-----------|---------|------------|
| Node type | `cache.t4g.micro` | `cache.r6g.large` |
| Nodes | 1 | 2 (primary + replica) |
| Encryption at rest | Yes (KMS) | Yes (KMS) |
| Encryption in transit | Yes (TLS) | Yes (TLS) |
| Auto-failover | No | Yes |
| Snapshot retention | 1 day | 7 days |

### 2.8 Monitoring & Alerting

#### CloudWatch Alarms

| Alarm | Metric | Threshold | Action |
|-------|--------|-----------|--------|
| API 5xx rate | `ALBTargetGroup5XXCount` | > 10 in 5 min | SNS → Slack |
| API latency p99 | `TargetResponseTime` | > 3s for 5 min | SNS → Slack |
| ECS CPU high | `CPUUtilization` | > 80% for 5 min | Auto-scale + SNS |
| ECS Memory high | `MemoryUtilization` | > 85% for 5 min | SNS → Slack |
| RDS CPU high | `CPUUtilization` | > 80% for 10 min | SNS → Slack |
| RDS connections | `DatabaseConnections` | > 80% max | SNS → Slack |
| RDS free storage | `FreeStorageSpace` | < 10 GB | SNS → Slack |
| Redis CPU | `EngineCPUUtilization` | > 70% for 5 min | SNS → Slack |
| Redis memory | `DatabaseMemoryUsagePercentage` | > 80% | SNS → Slack |
| Health check | Route 53 | Unhealthy 3x | SNS → PagerDuty |

#### Log Groups

| Log Group | Source | Retention |
|-----------|--------|-----------|
| `/ecs/clearcompliance-api` | ECS task stdout/stderr | 30 days (staging), 90 days (prod) |
| `/alb/clearcompliance` | ALB access logs | 90 days |
| `/rds/clearcompliance/postgresql` | RDS slow query + error | 90 days |

### 2.9 Cost Estimate (Monthly, ap-southeast-2)

#### Staging (~$85/month)

| Service | Spec | Cost |
|---------|------|------|
| ECS Fargate | 0.5 vCPU, 1 GB, 1 task | $15 |
| ALB | 1 LCU | $22 |
| RDS | db.t4g.micro, 20 GB, single-AZ | $15 |
| ElastiCache | cache.t4g.micro, 1 node | $12 |
| S3 + CloudFront | < 10 GB transfer | $2 |
| NAT Gateway | 1 (single-AZ) | $35 |
| Secrets Manager | 4 secrets | $2 |
| CloudWatch | Basic metrics + 5 GB logs | $5 |
| **Total** | | **~$108** |

#### Production (~$450/month at baseline)

| Service | Spec | Cost |
|---------|------|------|
| ECS Fargate | 1 vCPU, 2 GB, 2 tasks | $60 |
| ALB | 2-5 LCUs | $35 |
| RDS | db.r6g.large, 100 GB, Multi-AZ | $180 |
| ElastiCache | cache.r6g.large, 2 nodes | $90 |
| S3 + CloudFront | < 100 GB transfer | $10 |
| NAT Gateway | 3 (HA, per-AZ) | $105 |
| Secrets Manager | 4 secrets | $2 |
| CloudWatch | Enhanced metrics + 20 GB logs | $15 |
| WAF | Basic rules | $10 |
| Route 53 | 1 hosted zone + health checks | $5 |
| **Total** | | **~$512** |

**Scaling path:** Each additional Fargate task adds ~$30/month. RDS can scale storage automatically. Auto-scaling handles traffic bursts without pre-provisioning.

---

## 3. Recommended Variant

### 3.1 Selected: **ECS Fargate + ALB + CloudFront/S3** (Option B.1)

#### Why Not EKS?

| Factor | EKS | ECS Fargate | Winner |
|--------|-----|-------------|--------|
| Operational overhead | High (control plane, node groups, kubectl) | Minimal (AWS-managed) | ECS |
| Time to deploy | 2-3 days | < 1 day | ECS |
| Cost (staging) | ~$200/month (control plane: $73) | ~$108/month | ECS |
| Cost (production) | ~$700/month | ~$512/month | ECS |
| Scaling | Excellent (HPA + Cluster Autoscaler) | Good (Application Auto Scaling) | EKS (marginal) |
| Ecosystem | Helm, Istio, ArgoCD | AWS-native only | EKS |
| Migration path | ECS → EKS if needed | ✓ Docker images portable | ECS |
| Team size needed | 2+ DevOps engineers | 1 developer | ECS |

**Verdict:** ECS Fargate is the right choice for a solo developer / small team building a compliance platform. The existing Dockerfiles work as-is. Migration to EKS is straightforward later (same container images, add k8s manifests).

#### Why Not Lambda?

- Fastify cold starts (5-10s) unacceptable for compliance API
- Prisma client binary size causes deployment package issues
- WebSocket/SSE support needed for future real-time features
- Rate limiting state requires long-running processes

#### Why Not EC2?

- Patching burden, capacity planning, no auto-scaling without ASG complexity
- Higher baseline cost for similar capability
- ECS Fargate eliminates all server management

### 3.2 Variant Parameters

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Container registry | ECR (not GHCR) | VPC endpoints, no egress charges, native ECS integration |
| NAT Gateway | Single (staging), 3x HA (prod) | Cost vs reliability tradeoff |
| RDS | Single-AZ (staging), Multi-AZ (prod) | 4h RTO met by Multi-AZ auto-failover |
| Redis auth | IAM auth (not passwords) | Zero credential rotation burden |
| Deployment strategy | Rolling (staging), Blue/Green (prod) | Zero-downtime with instant rollback |
| Log aggregation | CloudWatch Logs → Insights | No third-party dependency, sufficient for < 50 tenants |
| Alerting | SNS → Slack webhook | Low-cost, team-accessible |

---

## 4. Implementation Plan

### 4.0 Prerequisites

- [ ] AWS account with admin access
- [ ] AWS CLI v2 configured (`aws configure`)
- [ ] Terraform >= 1.0 installed
- [ ] Domain registered (e.g., `clearcompliance.com.au`)
- [ ] GitHub repository secrets configured

### 4.1 Day 0 — Foundation (4 hours)

| Step | Action | Deliverable |
|------|--------|-------------|
| 0.1 | Create S3 bucket + DynamoDB table for Terraform state | Remote backend ready |
| 0.2 | `terraform init` + `terraform apply` — VPC module | 3-tier VPC in ap-southeast-2 |
| 0.3 | `terraform apply` — KMS key | CMK for encryption |
| 0.4 | `terraform apply` — RDS module (staging: t4g.micro) | PostgreSQL 15 running |
| 0.5 | `terraform apply` — ElastiCache (staging: t4g.micro) | Redis 7 running |
| 0.6 | `terraform apply` — Secrets Manager | DATABASE_URL + ENCRYPTION_KEY stored |
| 0.7 | Create ECR repositories (api-gateway, webapp) | Container registries ready |
| 0.8 | Push Docker images to ECR | Images available |

### 4.2 Day 1 — Compute + Deploy (4 hours)

| Step | Action | Deliverable |
|------|--------|-------------|
| 1.1 | `terraform apply` — ECS cluster + task definitions | Fargate cluster ready |
| 1.2 | `terraform apply` — ALB + target group + listener | HTTPS load balancer |
| 1.3 | `terraform apply` — ECS service (api-gateway) | API running on Fargate |
| 1.4 | Run Prisma migrations via ECS run-task | Database schema deployed |
| 1.5 | `terraform apply` — S3 bucket + CloudFront | Webapp CDN ready |
| 1.6 | Build + deploy webapp to S3 | SPA accessible via CloudFront |
| 1.7 | Configure Route 53 records | DNS pointing to ALB + CloudFront |
| 1.8 | Verify health checks + smoke test | End-to-end working |

### 4.3 Week 1 — Harden + Automate (8 hours)

| Step | Action | Deliverable |
|------|--------|-------------|
| W1.1 | Configure CloudWatch alarms | 10 critical alarms active |
| W1.2 | Set up WAF rules on ALB + CloudFront | OWASP protection enabled |
| W1.3 | Configure GitHub Actions deploy workflow | CI/CD pipeline |
| W1.4 | Set up auto-scaling policies | CPU-based scaling |
| W1.5 | Create ACM certificates + validate | TLS on ALB + CloudFront |
| W1.6 | Run security verification script | All controls validated |
| W1.7 | Document runbook + train team | Operations readiness |
| W1.8 | Production environment terraform apply | Production infrastructure ready |

### 4.4 Rollout Checklist

```
Day 0: Foundation
  ✓ Terraform state backend
  ✓ VPC + subnets + NAT
  ✓ KMS key
  ✓ RDS PostgreSQL
  ✓ ElastiCache Redis
  ✓ Secrets Manager
  ✓ ECR repositories
  ✓ Docker images pushed

Day 1: Compute + Deploy
  ✓ ECS cluster + task definitions
  ✓ ALB + HTTPS listener
  ✓ ECS service running
  ✓ Database migrated
  ✓ S3 + CloudFront for webapp
  ✓ Webapp deployed
  ✓ DNS configured
  ✓ Health checks passing

Week 1: Harden
  ✓ CloudWatch alarms
  ✓ WAF rules
  ✓ CI/CD pipeline
  ✓ Auto-scaling
  ✓ ACM certificates
  ✓ Security verification
  ✓ Runbook complete
  ✓ Production deployed
```

---

## 5. IaC Reference

All Terraform code is in `infra/terraform/`:

```
infra/terraform/
├── modules/
│   ├── vpc/          # VPC, subnets, NAT, route tables
│   ├── rds/          # PostgreSQL, security group, secrets
│   ├── ecs/          # ECS cluster, task def, service, auto-scaling
│   ├── alb/          # ALB, target group, listeners, WAF
│   └── cdn/          # S3, CloudFront, OAC
├── environments/
│   ├── staging/      # Staging configuration (t4g.micro, single-AZ)
│   └── production/   # Production configuration (r6g.large, Multi-AZ)
└── backend.tf.example
```

See individual module files for full configuration.

---

## 6. CI/CD Reference

Workflows in `.github/workflows/`:

| Workflow | Trigger | Function |
|----------|---------|----------|
| `deploy-aws.yml` | Push to main, workflow_dispatch | Build → Push ECR → Deploy ECS + S3 |
| `terraform-plan.yml` | PR to main (infra changes) | Terraform plan + cost estimate |

See workflow files for full YAML.

---

## 7. Operations Runbook Reference

See `docs/runbooks/aws-operations.md` for:
- Deployment procedures
- Rollback procedures
- Secrets rotation
- Database migration
- Health verification script
- Incident response

---

## 8. Risk Register

### Top 10 Deployment Risks

| # | Risk | Risk Level | Mitigation | Status |
|---|------|-----------|------------|--------|
| R-001 | **DB credential leak** | Low likelihood / Critical impact = **High** | Secrets Manager + KMS; IAM-only; no env var in logs | Open |
| R-002 | **NAT GW failure (stg)** | Med likelihood / Medium impact = **Medium** | Accepted for staging. Prod 3x HA NAT. ~5 min. | Accepted |
| R-003 | **RDS failover** | Low likelihood / High impact = **Medium** | Multi-AZ < 60s. Pool reconnects. Test quarterly. | Open |
| R-004 | **ECS task OOM kill** | Med likelihood / Low impact = **Low** | Memory limit 20% above peak. CloudWatch alarm > 85%. | Open |
| R-005 | **TF state corruption** | Low likelihood / Critical impact = **High** | S3 versioning + DynamoDB lock. No concurrent applies. | Open |
| R-006 | **Container image vuln** | Med likelihood / Medium impact = **Medium** | ECR scan on push. Dependabot base images. Monthly review. | Open |
| R-007 | **CF stale cache** | Med likelihood / Low impact = **Low** | Invalidation on deploy. Vite hashes. HTML TTL: 5 min. | Open |
| R-008 | **Scaling cost overrun** | Low likelihood / Medium impact = **Low** | Max tasks capped (stg: 2, prod: 6). Billing alarm 150%. | Open |
| R-009 | **Migration failure** | Low likelihood / High impact = **Medium** | Staging first. Idempotent. RDS snapshots pre-migration. | Open |
| R-010 | ~~Mock auth in prod~~ | ~~High/Critical~~ | JWT auth (HS256) + MFA shipped in v1.3.0. Header fallback blocked in production. | **RESOLVED** |

### Risk Matrix

```
            Low Impact    Medium Impact   High Impact    Critical Impact
High Prob   |            |               |              |
Med Prob    |            | R-002, R-006  |              |
Low Prob    | R-004      | R-008         | R-003, R-009 | R-001, R-005
            |            | R-007         |              |
```

### Resolved Risks

**R-010 (Mock Authentication)** — RESOLVED in v1.3.0. The platform now implements:

1. JWT HS256 access tokens (15-minute expiry) + SHA-256 hashed refresh tokens (7-day expiry)
2. Dual-secret key rotation (`JWT_SECRET` + `JWT_SECRET_PREVIOUS`) for zero-downtime
3. MFA: TOTP (otplib, AES-256-GCM encrypted secrets) + WebAuthn (FIDO2 hardware keys)
4. Account lockout: 5 failures → 15-minute lockout
5. Rate limiting: 20/min (auth), 60/min (regulator), 100/min (default)
6. Header-based auth fallback **blocked** when `NODE_ENV=production`

---

*AWS Deployment Architecture v1.41.0 — ClearCompliance APGMS*
*Date: 2026-02-18*
