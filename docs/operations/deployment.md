# Deployment Guide

| Field | Value |
|-------|-------|
| **Document ID** | OPS-DEP-001 |
| **Version** | 1.38.0 |
| **Date** | 2026-11-29 |
| **Classification** | Internal -- Operations |
| **Owner** | Platform Engineering |

---

## 0. Single Deploy Path (2026-11-29, ADR-0013)

**There is one deploy path: Terraform staging + the `deploy-aws.yml`
workflow, both in AWS Sydney (`ap-southeast-2`). Everything else in this
document that describes another way to deploy is frozen — marked
**FROZEN** below — and must not be followed.**

| Step | What | Where |
|------|------|-------|
| 1. One-time bootstrap | Terraform state backend, ACM certs, GitHub OIDC | `deploy-aws.sh --phase 3/4/9 --env staging` (only these phases remain permitted) or the plain commands in `infra/terraform/backend.tf.example` |
| 2. Infrastructure | VPC, ECS Fargate, RDS, Redis, ALB, S3 + CloudFront | `cd infra/terraform/environments/staging && terraform init && terraform plan && terraform apply` |
| 3. Application | ECR build → ECS run-task migration → ECS service update → S3 sync → CloudFront invalidation → smoke tests | Push to `main` (the `deploy-aws.yml` workflow deploys staging) or dispatch it manually from the Actions tab |
| 4. Verify | Health endpoints, smoke tests | `deploy-aws.yml` smoke-test job; `./scripts/verify-aws.sh staging` |

Why: the repo accumulated seven deploy paths (Kubernetes, Docker Compose,
two imperative AWS bootstrap scripts, Terraform + CI, an Oracle free-VM
trial, and alternative clouds in this guide). Only the Terraform design was
ever specified end-to-end for the AU-hosting decision, and only
`deploy-aws.yml` deploys onto the resource names Terraform creates. The
full history — why each path exists, what is frozen, and how to unfreeze
one — is in `docs/adr/0013-single-deploy-path.md`.

Staging only: the production Terraform environment exists as code but is
not a deploy target. `deploy-aws.yml` accepts staging only and
`terraform-plan.yml` plans staging only.

---

## Table of Contents

0. [Single Deploy Path](#0-single-deploy-path-2026-11-29-adr-0013)

1. [Local Development Environment](#1-local-development-environment)
2. [AWS Production Architecture](#2-aws-production-architecture)
3. [Terraform Infrastructure-as-Code](#3-terraform-infrastructure-as-code)
4. [Environment Configuration](#4-environment-configuration)
5. [Pre-Flight Checklist](#5-pre-flight-checklist)
6. [CI/CD Pipeline](#6-cicd-pipeline)
7. [Container Images](#7-container-images)
8. [Deployment Procedures](#8-deployment-procedures)

---

## 1. Local Development Environment

### 1.1 Docker Compose Services

The local development environment is defined in `docker-compose.yml` at the repository root. It provisions five services across a dedicated `clearcompliance-network` Docker bridge network.

| Service | Image | Container Name | Port | Purpose |
|---------|-------|---------------|------|---------|
| **redis** | `redis:7-alpine` | clearcompliance-redis | 6379:6379 | Rate limiting, caching |
| **db** | `postgres:15-alpine` | clearcompliance-db | 5432:5432 | Primary datastore |
| **api** | Custom (Dockerfile) | clearcompliance-api | 3000:3000 | Fastify API Gateway |
| **webapp** | Custom (Dockerfile) | clearcompliance-webapp | 80:80 | React SPA (Nginx) |
| **migrate** | Custom (builder stage) | clearcompliance-migrate | -- | One-shot migration runner |

### 1.2 Service Dependency Chain

```
migrate ──depends──> db (healthy)
api ──depends──> db (healthy) + redis (healthy)
webapp ──depends──> api
```

The `migrate` service is assigned to the `migrate` profile and must be invoked explicitly:

```bash
docker compose --profile migrate up migrate
```

It runs `pnpm exec prisma migrate deploy --schema=infra/prisma/schema.prisma` against the database and exits upon completion.

### 1.3 Health Checks

Each service declares a Docker health check that the orchestrator uses for dependency readiness gating:

| Service | Health Check Command | Interval | Timeout | Retries |
|---------|---------------------|----------|---------|---------|
| redis | `redis-cli ping` | 10s | 5s | 5 |
| db | `pg_isready -U clearcompliance` | 10s | 5s | 5 |
| api | `wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/health` | 30s | 10s | 3 |
| webapp | `wget --no-verbose --tries=1 --spider http://127.0.0.1:80/health` | 30s | 10s | 3 |

### 1.4 Persistent Volumes

| Volume | Mount Point | Purpose |
|--------|------------|---------|
| `postgres_data` | `/var/lib/postgresql/data` | PostgreSQL data files |
| `redis_data` | `/data` | Redis AOF persistence |

### 1.5 Common Commands

```bash
# Start all services (detached)
docker compose up -d

# Start with migration (first run or after schema changes)
docker compose --profile migrate up migrate && docker compose up -d

# View logs
docker compose logs -f api

# Stop all services
docker compose down

# Stop and remove volumes (full reset)
docker compose down -v
```

### 1.6 Local API Environment Variables

The `docker-compose.yml` pre-configures the API service with development defaults:

| Variable | Default Value | Notes |
|----------|--------------|-------|
| `DATABASE_URL` | `postgresql://clearcompliance:clearcompliance@db:5432/clearcompliance` | Points to `db` service |
| `REDIS_HOST` | `redis` | Points to `redis` service |
| `REDIS_PORT` | `6379` | Standard Redis port |
| `CACHE_ENABLED` | `true` | Enable Redis caching |
| `PORT` | `3000` | API listen port |
| `HOST` | `0.0.0.0` | Bind to all interfaces |
| `NODE_ENV` | `development` | Enables header-based fallback auth |
| `JWT_SECRET` | `dev-jwt-secret-change-in-production-32-bytes-minimum` | Development-only secret |
| `ENCRYPTION_KEY` | Base64-encoded test key | Connector credential encryption |

---

## 2. AWS Production Architecture

### 2.1 High-Level Topology

```
                        Internet
                           |
                    CloudFront CDN
                     (S3 origin for static assets)
                           |
                  Application Load Balancer
                    /               \
            ECS Fargate           ECS Fargate
            (API tasks)          (Webapp tasks)
                |                      |
        +-----------------+    +------------------+
        |                 |    |                  |
   RDS PostgreSQL    ElastiCache Redis       S3 Buckets
   (Multi-AZ)       (cluster mode)     (evidence packs,
                                        Terraform state)
        |
   Secrets Manager
   (JWT_SECRET, DB credentials,
    EVIDENCE_SIGNING_KEY,
    CONNECTOR_SECRET_KEY)
```

### 2.2 Network Layout

| Tier | Subnet Type | Resources | Internet Access |
|------|------------|-----------|-----------------|
| Public | Public subnets (multi-AZ) | ALB, NAT Gateway | Direct via IGW |
| Application | Private subnets (multi-AZ) | ECS Fargate tasks, ElastiCache | Outbound via NAT |
| Data | Isolated database subnets (multi-AZ) | RDS PostgreSQL | None |

### 2.3 Security Groups

| Security Group | Inbound | Outbound | Attached To |
|---------------|---------|----------|-------------|
| ALB SG | 443 (HTTPS) from 0.0.0.0/0 | ECS SG on 3000, 80 | Application Load Balancer |
| ECS SG | 3000, 80 from ALB SG | RDS SG on 5432, ElastiCache SG on 6379 | ECS tasks |
| RDS SG | 5432 from ECS SG | -- | RDS instance |
| ElastiCache SG | 6379 from ECS SG | -- | ElastiCache cluster |

### 2.4 RDS Configuration

| Parameter | Value |
|-----------|-------|
| Engine | PostgreSQL 15 |
| Instance Class | db.r6g.large (production) |
| Multi-AZ | Enabled (automatic failover) |
| Encryption | AES-256 at rest |
| Backup Retention | 7 days (point-in-time recovery) |
| Automated Backups | Enabled |
| Performance Insights | Enabled |

### 2.5 ECS Fargate Configuration

| Parameter | API Tasks | Webapp Tasks |
|-----------|-----------|-------------|
| CPU | 1024 (1 vCPU) | 256 (0.25 vCPU) |
| Memory | 2048 MB | 512 MB |
| Desired Count | 2 (minimum) | 2 (minimum) |
| Health Check Path | `/health` | `/health` |
| Health Check Interval | 30s | 30s |
| Container Registry | GHCR (`ghcr.io`) | GHCR (`ghcr.io`) |

---

## 3. Terraform Infrastructure-as-Code

### 3.1 Module Structure

The Terraform configuration resides in `infra/terraform/` and comprises 21 files across 5 modules and 2 environment configurations:

```
infra/terraform/
  backend.tf.example              # S3 backend configuration template
  environments/
    production/
      main.tf                     # Production module composition
      variables.tf                # Production-specific variables
      outputs.tf                  # Production outputs
    staging/
      main.tf                     # Staging module composition
      variables.tf                # Staging-specific variables
      outputs.tf                  # Staging outputs
  modules/
    vpc/
      main.tf                     # VPC, Subnets, IGW, NAT, Route Tables
      variables.tf                # VPC input variables
      outputs.tf                  # VPC outputs (IDs, CIDRs)
    ecs/
      main.tf                     # ECS Cluster, Task Definitions, Services
      variables.tf                # ECS input variables
      outputs.tf                  # ECS outputs (cluster ARN, service names)
    rds/
      main.tf                     # RDS Instance, Subnet Group, Parameters
      variables.tf                # RDS input variables
      outputs.tf                  # RDS outputs (endpoint, ARN)
    alb/
      main.tf                     # ALB, Target Groups, Listeners
      variables.tf                # ALB input variables
      outputs.tf                  # ALB outputs (DNS name, ARN)
    cdn/
      main.tf                     # CloudFront Distribution, S3 Origin
      variables.tf                # CDN input variables
      outputs.tf                  # CDN outputs (domain name, distribution ID)
```

### 3.2 Module Descriptions

| Module | Resources Created | Key Configuration |
|--------|------------------|-------------------|
| **vpc** | VPC, public/private/database subnets, IGW, NAT Gateway, route tables, DB subnet group, ElastiCache subnet group | Multi-AZ, configurable NAT (single or per-AZ), CIDR auto-calculation |
| **ecs** | ECS Cluster, Task Definitions, ECS Services, Launch Template | Fargate launch type, CPU/memory per service, environment injection |
| **rds** | RDS PostgreSQL instance, DB Subnet Group, Parameter Groups | Multi-AZ, encryption at rest, backup retention, performance insights |
| **alb** | Application Load Balancer, Target Groups, HTTP/HTTPS Listeners | TLS termination, health check configuration, path-based routing |
| **cdn** | CloudFront Distribution, S3 bucket for static assets | Custom domain, TLS certificate, caching policies, origin access control |

### 3.3 Terraform Requirements

| Requirement | Version |
|-------------|---------|
| Terraform | >= 1.0 |
| AWS Provider | ~> 5.0 |

### 3.4 State Management

Terraform state is stored in S3 with DynamoDB locking. See `backend.tf.example` for the configuration template:

```hcl
terraform {
  backend "s3" {
    bucket         = "clearcompliance-terraform-state"
    key            = "env/production/terraform.tfstate"
    region         = "ap-southeast-2"
    dynamodb_table = "terraform-lock"
    encrypt        = true
  }
}
```

---

## 4. Environment Configuration

### 4.1 Configuration Validation

All environment variables are validated at startup using Zod schemas (defined in `packages/shared/src/config/schema.ts`). The API Gateway calls `loadConfigOrExit()` which:

1. Reads environment variables and maps them to a structured configuration object.
2. Validates against the `AppConfigSchema` Zod schema.
3. On failure: prints detailed validation errors with field names, environment variable names, and received values, then calls `process.exit(1)`.
4. On success: returns the validated, typed configuration object.

This is a **fail-fast** design. The server will not start with invalid configuration.

### 4.2 Environment Variable Reference

| Variable | Required (Prod) | Required (Dev) | Default | Purpose |
|----------|:-:|:-:|---------|---------|
| `NODE_ENV` | Yes | No | `development` | Runtime environment (`development`, `test`, `production`) |
| `DATABASE_URL` | Yes | No | -- | PostgreSQL connection string (must be valid URL) |
| `JWT_SECRET` | Yes | No | -- | JWT signing secret (minimum 32 characters) |
| `EVIDENCE_SIGNING_KEY` | Yes | No | -- | Ed25519 private key (base64-encoded) for evidence pack signing |
| `CONNECTOR_SECRET_KEY` | No | No | -- | AES-256-GCM key for connector credential encryption (64-char hex) |
| `HOST` | No | No | `0.0.0.0` | Server bind address |
| `PORT` | No | No | `3000` | Server listen port (1-65535) |
| `LOG_LEVEL` | No | No | `info` | Pino log level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`) |
| `REDIS_HOST` | No | No | `localhost` | Redis server hostname |
| `REDIS_PORT` | No | No | `6379` | Redis server port |
| `CORS_ORIGIN` | No | No | `false` | CORS policy (`true` for all origins, `false` for same-origin, or comma-separated URLs) |
| `ANTHROPIC_API_KEY` | No | No | -- | Anthropic Claude API key for AI features (graceful degradation without it) |
| `SENTRY_DSN` | No | No | -- | Sentry error monitoring DSN |
| `ENCRYPTION_KEY` | No | No | -- | Legacy encryption key (deprecated; use CONNECTOR_SECRET_KEY) |
| `JWT_SECRET_PREVIOUS` | No | No | -- | Previous JWT secret for zero-downtime key rotation |
| `CACHE_ENABLED` | No | No | -- | Enable Redis-based caching |
| `DEMO_MODE` | No | No | `false` | Enable demo mode features |
| `JWT_EXPIRES_IN` | No | No | `15m` | Access token expiry duration |
| `JWT_REFRESH_EXPIRES_IN` | No | No | `7d` | Refresh token expiry duration |

### 4.3 Production Mandatory Configuration

The API Gateway enforces two hard requirements at startup in production (`NODE_ENV=production`):

1. **`EVIDENCE_SIGNING_KEY`** -- If missing, the server prints a fatal error and exits. Evidence packs cannot be unsigned in production.
2. **`JWT_SECRET`** -- If missing, the server prints a fatal error and exits. Header-based fallback authentication is disabled in production; only JWT Bearer tokens are accepted.

### 4.4 Secrets Management (AWS)

In production, sensitive configuration is stored in AWS Secrets Manager and injected into ECS task definitions as environment variables:

| Secret | Secrets Manager Key | Rotation Policy |
|--------|-------------------|-----------------|
| `JWT_SECRET` | `clearcompliance/prod/jwt-secret` | Manual (see Runbook 3) |
| `DATABASE_URL` | `clearcompliance/prod/database-url` | On credential rotation |
| `EVIDENCE_SIGNING_KEY` | `clearcompliance/prod/evidence-signing-key` | Manual (see Failure Recovery) |
| `CONNECTOR_SECRET_KEY` | `clearcompliance/prod/connector-secret-key` | Manual |
| `ANTHROPIC_API_KEY` | `clearcompliance/prod/anthropic-api-key` | As needed |
| `JWT_SECRET_PREVIOUS` | `clearcompliance/prod/jwt-secret-previous` | On JWT key rotation |
| `SENTRY_DSN` | `clearcompliance/prod/sentry-dsn` | N/A (not sensitive) |

---

## 5. Pre-Flight Checklist

Before deploying to production for the first time, complete all items in order.

### 5.1 Generate Cryptographic Material

```bash
# 1. JWT_SECRET (minimum 32 characters, base64-encoded 48 random bytes)
openssl rand -base64 48

# 2. EVIDENCE_SIGNING_KEY (Ed25519 key pair)
# Use the utility from @clearcompliance/shared:
node -e "import('@clearcompliance/shared').then(m => console.log(m.generateSigningKeyPair()))"

# 3. CONNECTOR_SECRET_KEY (64-character hex string = 32 random bytes)
openssl rand -hex 32
```

### 5.2 Provision Infrastructure

> Staging only (ADR-0013). The production environment exists as code but
> is not a deploy target; do not provision it from this checklist.

```bash
# Initialize Terraform (first time only)
cd infra/terraform/environments/staging
cp ../../backend.tf.example backend.tf   # Edit with actual S3 bucket
terraform init

# Plan and review
terraform plan -out=plan.tfplan

# Apply
terraform apply plan.tfplan
```

### 5.3 Store Secrets

```bash
# Store each secret in AWS Secrets Manager
aws secretsmanager create-secret \
  --name clearcompliance/prod/jwt-secret \
  --secret-string "<generated-jwt-secret>"

# Repeat for each secret listed in Section 4.4
```

### 5.4 Run Database Migrations

```bash
# Against production database (from a bastion host or CI runner)
DATABASE_URL="<production-connection-string>" npx prisma migrate deploy
```

### 5.5 Verify Health Endpoints

After deployment, confirm both health endpoints return HTTP 200:

```bash
# Liveness probe
curl -f https://api.clearcompliance.example.com/health
# Expected: {"ok":true}

# Readiness probe (verifies DB connectivity)
curl -f https://api.clearcompliance.example.com/health/ready
# Expected: {"ok":true,"db":"connected"}
```

### 5.6 Verify Authentication

```bash
# Attempt unauthenticated access (should return 401)
curl -s https://api.clearcompliance.example.com/v1/periods | jq .error
# Expected: "Unauthorized"

# Attempt header-based auth (should be rejected in production)
curl -s -H "X-Organisation-Id: test" -H "X-User-Id: test" \
  https://api.clearcompliance.example.com/v1/periods | jq .message
# Expected: "Bearer token required. Header-based authentication is disabled in production."
```

---

## 6. CI/CD Pipeline

### 6.1 Workflow Overview

The project uses 7 GitHub Actions workflows defined in `.github/workflows/`:

| Workflow | File | Trigger | Purpose |
|----------|------|---------|---------|
| **Test** | `test.yml` | Push to `main`/`dev`, PRs | Lint, typecheck, format, unit tests, E2E tests, integration tests, commit lint |
| **Build** | `build.yml` | Push to `main`/`dev` | Install, build, upload artifacts |
| **Deploy** | `deploy.yml` | **FROZEN (ADR-0013)** — parked in `.github/workflows-disabled/`; was Kubernetes via kubectl, triggered on push to `main` | Do not use |
| **Deploy AWS** | `deploy-aws.yml` | Push to `main`, manual dispatch | **The deploy path (staging only):** ECR build → ECS migration → ECS deploy → S3/CloudFront |
| **Release** | `release.yml` | Push of `v*` tag | Test gate, create GitHub Release, build and push Docker images to GHCR |
| **Security** | `security.yml` | Push to `main`/`dev`, PRs, weekly schedule | Dependency scan, CodeQL SAST, secret scan, container scan, license compliance |
| **Terraform Plan** | `terraform-plan.yml` | PR to `main` touching `infra/terraform/**` | Run `terraform plan` for staging only |

### 6.2 Test Pipeline (`test.yml`)

The test workflow runs 6 parallel jobs:

```
lint ──────────────────> (ESLint + TypeScript + Prettier)
test-unit ─────────────> (Vitest unit tests with coverage)
test-e2e ──────────────> (Playwright webapp E2E with Chromium)
test-integration ──────> (Integration tests with live PostgreSQL)
test-e2e-api ──────────> (API E2E tests with live PostgreSQL + seeded data)
commitlint ────────────> (Conventional commit validation on PRs)
```

All jobs use:
- **Node.js 20** with **pnpm 9**
- `pnpm install --frozen-lockfile` for deterministic installs
- Concurrency groups with `cancel-in-progress: true` to avoid redundant runs

### 6.3 Release Pipeline (`release.yml`)

Triggered on any tag push matching `v*`. The pipeline:

1. **Test Gate**: Lint, typecheck, and unit tests must pass.
2. **Create Release**: Generates changelog via `git-cliff`, creates a GitHub Release (pre-release if tag contains `-rc`, `-beta`, or `-alpha`).
3. **Build Release Images**: Builds and pushes Docker images for `api-gateway` and `webapp` to GHCR with both version and `latest` tags.
4. **Notify**: Posts to Slack on successful release.

Container images are published to:
- `ghcr.io/<owner>/clearcompliance/api-gateway:<version>`
- `ghcr.io/<owner>/clearcompliance/webapp:<version>`

### 6.4 Security Pipeline (`security.yml`)

Runs on push, PRs, and weekly (Sunday at midnight):

| Scan | Tool | Severity Threshold |
|------|------|--------------------|
| Dependency Scan | `pnpm audit` + Snyk | HIGH |
| SAST | CodeQL (JavaScript/TypeScript) | security-extended + security-and-quality |
| Secret Scan | Gitleaks + TruffleHog | Any verified secret |
| Container Scan | Trivy + Grype | CRITICAL, HIGH |
| License Compliance | license-checker | GPL, AGPL, LGPL, CPAL (fail on copyleft) |

### 6.5 Deploy Pipeline (`deploy.yml`) — FROZEN (ADR-0013)

This workflow deployed to Kubernetes via kubectl. It is frozen and parked
in `.github/workflows-disabled/deploy.yml`; it must not be restored without
following the unfreeze procedure in ADR-0013. The section below is kept as
a record of what it did, not as a procedure to follow.

Supports two deployment targets:

| Target | Trigger | Strategy |
|--------|---------|----------|
| Staging | Automatic on push to `main`, or manual dispatch | Direct deployment + smoke tests |
| Production | Manual dispatch only | Canary (20%) with 5-minute verification, then full promotion |

Production deployment includes:
1. Deploy canary at 20% traffic.
2. Monitor error rate for 5 minutes (10 checks at 30-second intervals).
3. If error rate > 1%, abort and trigger rollback.
4. If healthy, promote to 100% and remove canary.
5. Run production smoke tests against health endpoints.

---

## 7. Container Images

### 7.1 API Gateway Dockerfile

| Stage | Base Image | Purpose |
|-------|-----------|---------|
| `builder` | `node:20-alpine` | Install dependencies, generate Prisma client, compile TypeScript |
| `runner` | `node:20-alpine` | Production runtime (non-root user, compiled JS only) |

### 7.2 Webapp Dockerfile

| Stage | Base Image | Purpose |
|-------|-----------|---------|
| `builder` | `node:20-alpine` | Install dependencies, build Vite production bundle |
| `runner` | `nginx:alpine` | Serve static assets with Nginx |

Build arguments:
- `VITE_API_URL`: API endpoint URL (defaults to `/api` for reverse-proxy mode)

### 7.3 Body Size Limit

The API Gateway enforces a 1 MB request body size limit (`bodyLimit: 1048576`) at the Fastify level to prevent denial-of-service attacks via large payloads.

---

## 8. Deployment Procedures

For step-by-step deployment procedures, refer to the following companion documents:

- **Runbook 1: Deploy to Production** -- see `docs/operations/runbooks.md`
- **Runbook 2: Database Migration** -- see `docs/operations/runbooks.md`
- **Failure Recovery** -- see `docs/operations/failure-recovery.md`
- **Monitoring** -- see `docs/operations/monitoring.md`

---

## 9. Kubernetes Deployment — FROZEN (ADR-0013)

> **Do not deploy this way.** The Kubernetes path is frozen: no cluster was
> ever provisioned for it, the workflow that used it is parked in
> `.github/workflows-disabled/`, and the scripts that applied it
> (`scripts/deploy/`) refuse to run. This section is kept as a record, not
> as a procedure. The single deploy path is §0 above.

For teams deploying to Kubernetes instead of AWS ECS, the following manifests provide a reference implementation.

### 9.1 Namespace and Configuration

```yaml
# k8s/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: clearcompliance
---
# k8s/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: clearcompliance-config
  namespace: clearcompliance
data:
  NODE_ENV: "production"
  PORT: "3000"
  LOG_LEVEL: "info"
---
# k8s/secret.yaml
apiVersion: v1
kind: Secret
metadata:
  name: clearcompliance-secrets
  namespace: clearcompliance
type: Opaque
stringData:
  DATABASE_URL: "postgresql://user:pass@postgres:5432/clearcompliance"
  CONNECTOR_SECRET_KEY: "<64-char-hex-key>"
  JWT_SECRET: "<generated-jwt-secret>"
  EVIDENCE_SIGNING_KEY: "<base64-ed25519-private-key>"
```

### 9.2 API Gateway Deployment

```yaml
# k8s/api-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-gateway
  namespace: clearcompliance
spec:
  replicas: 2
  selector:
    matchLabels:
      app: api-gateway
  template:
    metadata:
      labels:
        app: api-gateway
    spec:
      containers:
        - name: api-gateway
          image: ghcr.io/<owner>/clearcompliance/api-gateway:latest
          ports:
            - containerPort: 3000
          envFrom:
            - configMapRef:
                name: clearcompliance-config
            - secretRef:
                name: clearcompliance-secrets
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 30
            periodSeconds: 10
          readinessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 5
            periodSeconds: 5
          resources:
            requests:
              memory: "256Mi"
              cpu: "250m"
            limits:
              memory: "512Mi"
              cpu: "500m"
---
# k8s/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: api-gateway
  namespace: clearcompliance
spec:
  selector:
    app: api-gateway
  ports:
    - port: 80
      targetPort: 3000
  type: ClusterIP
```

### 9.3 Ingress with TLS

```yaml
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: clearcompliance-ingress
  namespace: clearcompliance
  annotations:
    kubernetes.io/ingress.class: nginx
    cert-manager.io/cluster-issuer: letsencrypt-prod
spec:
  tls:
    - hosts:
        - api.clearcompliance.example.com
      secretName: clearcompliance-tls
  rules:
    - host: api.clearcompliance.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: api-gateway
                port:
                  number: 80
```

### 9.4 Deploy to Kubernetes

```bash
kubectl apply -f k8s/
kubectl get pods -n clearcompliance
kubectl logs -f deployment/api-gateway -n clearcompliance
```

---

## 10. Alternative Cloud Deployments — FROZEN (ADR-0013)

> **Do not deploy this way.** These were aspirational sections: no GCP or
> Azure code, credentials, or workflows exist. The single deploy path is
> AWS Sydney (§0 above).

### 10.1 Google Cloud (Cloud Run)

```bash
# Build and push
gcloud builds submit --tag gcr.io/PROJECT_ID/api-gateway

# Deploy
gcloud run deploy api-gateway \
  --image gcr.io/PROJECT_ID/api-gateway \
  --platform managed \
  --region australia-southeast1 \
  --set-env-vars "NODE_ENV=production"
```

### 10.2 Azure (Container Apps)

```bash
az containerapp create \
  --name api-gateway \
  --resource-group clearcompliance-rg \
  --image clearcompliance.azurecr.io/api-gateway:latest \
  --target-port 3000 \
  --ingress external
```

---

## 11. SSL/TLS Configuration

### 11.1 Let's Encrypt with Traefik (Docker) — FROZEN (ADR-0013)

> **Do not deploy this way.** Traefik was never the TLS path for any live
> deployment; the trial used Caddy (`docker-compose.caddy.yml`), and the
> AWS path terminates TLS at the ALB/CloudFront. Kept as a record only.

```yaml
services:
  traefik:
    image: traefik:v2.10
    command:
      - "--certificatesresolvers.letsencrypt.acme.email=admin@example.com"
      - "--certificatesresolvers.letsencrypt.acme.storage=/letsencrypt/acme.json"
      - "--certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint=web"
    volumes:
      - letsencrypt:/letsencrypt
```

### 11.2 Custom Certificates

```yaml
volumes:
  - ./certs/server.crt:/etc/ssl/certs/server.crt
  - ./certs/server.key:/etc/ssl/private/server.key
```

---

## 12. Rollback Procedures

### 12.1 Application Rollback (Docker) — FROZEN (ADR-0013)

> Docker Compose is local/demo only, not a deploy path. Roll back staging
> by redeploying the previous image tag via `deploy-aws.yml`.

```bash
docker compose down
docker tag clearcompliance/api-gateway:previous clearcompliance/api-gateway:latest
docker compose up -d
```

### 12.2 Application Rollback (Kubernetes) — FROZEN (ADR-0013)

> The Kubernetes path is frozen; there is no cluster to roll back on.
> Roll back staging by redeploying the previous image tag via
> `deploy-aws.yml`.

```bash
kubectl rollout undo deployment/api-gateway -n clearcompliance
```

### 12.3 Database Rollback

```bash
# Restore from backup (see docs/runbooks/backup-restore.md)
./restore-database.sh /backups/postgres/backup_YYYYMMDD.dump
```

---

## 13. Production Security Checklist

- [ ] HTTPS enabled with valid TLS certificate
- [ ] All environment variables secured (not committed to source control)
- [ ] Database credentials rotated from defaults
- [ ] `CONNECTOR_SECRET_KEY` is a unique 64-character hex string
- [ ] `JWT_SECRET` is at least 32 characters
- [ ] `EVIDENCE_SIGNING_KEY` is a valid Ed25519 private key
- [ ] Rate limiting configured and verified
- [ ] CORS restricted to known origins (`CORS_ORIGIN` set appropriately)
- [ ] Health endpoints not exposing sensitive data
- [ ] Application logs not containing secrets or credentials

---

*End of document OPS-DEP-001*
