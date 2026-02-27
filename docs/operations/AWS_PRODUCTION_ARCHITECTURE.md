# ClearCompliance AWS Production Architecture

> Version 1.37.0 | 2026-02-17

---

## Overview

ClearCompliance is a standard multi-tenant web SaaS stack. It does **not** require a headless browser or per-customer file loading. All organisations share the same database with row-level tenant isolation (34 models with auto-injected `organisationId`).

---

## Architecture Diagram

```
                        CloudFront (CDN)
                             |
                 +-----------+-----------+
                 |                       |
         Static webapp (S3)      ALB (load balancer)
         (React SPA)                     |
                                ECS Fargate (API)
                                +-- Container 1
                                +-- Container 2
                                +-- Container N
                                         |
                         +---------------+---------------+
                         |                               |
                   RDS PostgreSQL                  ElastiCache Redis
                   (Multi-AZ)                    (sessions/cache)
```

---

## How It Works Per Customer

1. **Customer signs up** — creates an Organisation record (tenant)
2. **All data is isolated** by `organisationId` (tenant middleware handles this automatically across 45 models)
3. **No "customer file" to load** — it's a multi-tenant SaaS, all orgs share the same database with row-level isolation
4. **React webapp** is served as static files from S3/CloudFront — zero server load per user for the UI
5. **API calls** hit Fargate containers behind a load balancer
6. **Scales horizontally** by adding more Fargate tasks

---

## Component Breakdown

### Frontend: S3 + CloudFront

The React webapp (`apps/webapp`) is built with Vite and produces static HTML/JS/CSS files.

| Component | Purpose |
|-----------|---------|
| S3 bucket | Stores webapp build output (`dist/`) |
| CloudFront | CDN for global edge caching, HTTPS termination |
| Route 53 | DNS for `app.clearcompliance.com.au` |

**Key points:**

- Static files are immutable per deploy (content-hashed filenames)
- CloudFront invalidation on deploy
- SPA routing: all paths return `index.html`, client-side router handles navigation
- Cost: essentially free at scale (pennies per million requests)

### Backend: ECS Fargate

The Fastify API (`apps/api-gateway`) runs as containerised tasks in ECS Fargate.

| Component | Purpose |
|-----------|---------|
| ECS Cluster | Manages container tasks |
| Fargate tasks | Serverless containers (no EC2 to manage) |
| ALB | Load balancer with health checks |
| ECR | Docker image registry |

**Key points:**

- Each task runs the full API server (Fastify + Prisma)
- Auto-scaling based on CPU/memory or request count
- Rolling deployments with zero downtime
- Health checks at `/health` and `/health/ready`
- Structured logging via Pino to CloudWatch

### Database: RDS PostgreSQL

| Component | Purpose |
|-----------|---------|
| RDS PostgreSQL | Primary database (Multi-AZ for HA) |
| Automated backups | Daily snapshots + point-in-time recovery |
| Read replicas | Optional for reporting queries |

**Key points:**

- Prisma migrations run automatically on deploy (`prisma migrate deploy`)
- Connection pooling via PgBouncer or Prisma connection pool settings
- Multi-AZ for automatic failover
- Encryption at rest (AWS KMS)

### Cache: ElastiCache Redis

| Component | Purpose |
|-----------|---------|
| ElastiCache Redis | Rate limiting, session cache, idempotency keys |

**Key points:**

- Rate limiting state (per-route categories)
- Idempotency middleware cache (SHA-256 fingerprints)
- Optional: BullMQ job queue for background tasks (emails, exports)

---

## Scaling Strategy

### Horizontal Scaling (API)

```
Low traffic (0-100 users):     2 Fargate tasks (0.5 vCPU, 1GB each)
Medium traffic (100-1000):     4-8 Fargate tasks (1 vCPU, 2GB each)
High traffic (1000-10000):     8-20 Fargate tasks + read replicas
```

### Vertical Scaling (Database)

```
MVP (0-100 orgs):              db.t3.micro (2 vCPU, 1GB)
Growth (100-500 orgs):         db.t3.medium (2 vCPU, 4GB)
Scale (500-5000 orgs):         db.r6g.large (2 vCPU, 16GB) + read replica
Enterprise (5000+ orgs):       db.r6g.xlarge + multiple read replicas
```

---

## Cost Estimates

### MVP / Early Customers (0-100 users)

| Component | Spec | Monthly Cost |
|-----------|------|-------------|
| ECS Fargate | 2 tasks, 0.5 vCPU, 1GB | ~$30 |
| RDS PostgreSQL | db.t3.micro, Multi-AZ | ~$15 |
| ElastiCache | cache.t3.micro | ~$12 |
| CloudFront + S3 | Minimal traffic | ~$5 |
| Route 53 | 1 hosted zone | ~$1 |
| Secrets Manager | 5 secrets | ~$2 |
| **Total** | | **~$65/month** |

### Growth Phase (100-1000 users)

| Component | Spec | Monthly Cost |
|-----------|------|-------------|
| ECS Fargate | 4 tasks, 1 vCPU, 2GB | ~$120 |
| RDS PostgreSQL | db.t3.medium, Multi-AZ | ~$70 |
| ElastiCache | cache.t3.small | ~$25 |
| CloudFront + S3 | Moderate traffic | ~$10 |
| CloudWatch | Logs + metrics | ~$20 |
| **Total** | | **~$250/month** |

---

## Deployment Pipeline

```
Developer pushes to main
        |
  GitHub Actions CI
  (lint, test, build)
        |
  Build Docker image
  Push to ECR
        |
  Deploy to ECS
  (rolling update)
        |
  Run Prisma migrations
        |
  CloudFront invalidation
  (if webapp changed)
        |
  Health check verification
```

### Existing CI/CD Workflows

| Workflow | Trigger | Purpose |
|----------|---------|---------|
| `ci.yml` | Push/PR | Lint, unit tests, E2E tests |
| `deploy-aws.yml` | Push to main | Deploy to AWS |
| `terraform-plan.yml` | Push to main | Infrastructure changes |

---

## Environment Variables (Production)

### Required Secrets (AWS Secrets Manager)

```bash
DATABASE_URL=postgresql://user:pass@rds-host:5432/clearcompliance
JWT_SECRET=<openssl rand -base64 48>
EVIDENCE_SIGNING_KEY=<Ed25519 keypair>
MFA_ENCRYPTION_KEY=<openssl rand -hex 32>
CONNECTOR_SECRET_KEY=<openssl rand -hex 32>
ANTHROPIC_API_KEY=<for AI features>
XERO_CLIENT_ID=<OAuth app ID>
XERO_CLIENT_SECRET=<OAuth app secret>
```

### Application Config

```bash
NODE_ENV=production
PORT=3210
CORS_ORIGIN=https://app.clearcompliance.com.au
REDIS_HOST=elasticache-host
REDIS_PORT=6379
REDIS_PASSWORD=<ElastiCache auth token>
SENTRY_DSN=<error tracking>
```

---

## Desktop App in Production Context

The desktop app (Electron) remains a **complementary option** for customers who want on-premises deployment:

- **Accountants** with data sovereignty requirements
- **Rural practices** with unreliable internet
- **Security-conscious firms** that prefer local data

The desktop app bundles embedded PostgreSQL and runs the full stack locally. It does not require any cloud infrastructure.

**Recommended approach:** Offer both SaaS (primary) and Desktop (premium tier) as deployment options.

---

## Key Architectural Decisions

### Why Not Headless Browser?

A headless browser approach (loading a customer's file in a browser on the server) is unnecessary because:

1. **Data is already in the database** — customer data is stored in PostgreSQL, not in files
2. **The React app is a thin client** — it makes API calls and renders responses
3. **Server-side rendering is not needed** — the SPA approach with API calls is more efficient
4. **Scaling is simpler** — stateless API containers scale horizontally without browser instances

### Why Multi-Tenant Shared Database?

1. **Simpler operations** — one database to backup, migrate, monitor
2. **Lower cost** — no per-customer database overhead
3. **Tenant isolation is already enforced** — middleware auto-injects `organisationId` on 45 models
4. **Easy to shard later** — if needed at massive scale, can partition by organisation

### Why ECS Fargate (Not Lambda)?

1. **Long-running connections** — WebSocket support for real-time features
2. **Prisma compatibility** — connection pooling works better with persistent processes
3. **Predictable performance** — no cold starts
4. **Cost-effective** — cheaper than Lambda at moderate request volumes
