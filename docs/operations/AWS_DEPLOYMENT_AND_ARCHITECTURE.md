# AWS Deployment & Architecture — ClearCompliance APGMS

**Version:** 1.42.0
**Date:** 2026-02-28
**Region:** `ap-southeast-2` (Sydney)
**Approach:** ECS Fargate + ALB + CloudFront/S3 (Prototype that Scales Cleanly)

> **Deploy-path status (2026-11-29, ADR-0013):** the architecture in this
> document is the single deploy path — Terraform staging + the
> `deploy-aws.yml` workflow. The `deploy-aws.sh` **deploy phases are
> frozen**: do not run a full `./scripts/deploy-aws.sh` deploy and do not
> use `--phase 5/6/7/8/10` (see §3.3). Only its one-time bootstrap phases
> (1–4, 9) remain permitted. The procedure in
> `docs/operations/deployment.md` §0 is canonical.

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Infrastructure as Code](#2-infrastructure-as-code)
3. [Deployment Process](#3-deployment-process)
4. [Production Configuration](#4-production-configuration)
5. [Monitoring & Health Checks](#5-monitoring--health-checks)
6. [Security](#6-security)
7. [Cost Estimates](#7-cost-estimates)
8. [Risk Register](#8-risk-register)

---

## 1. Architecture Overview

### 1.1 Design Principles

1. **Prototype-ready**: Deploy in < 1 day with minimal AWS experience
2. **Scales cleanly**: No re-architecture needed from 1 to 100 tenants
3. **Security-first**: Private subnets, encryption everywhere, least-privilege IAM
4. **Cost-conscious**: Start < $200/month, scale linearly
5. **Compliance-aligned**: Meets DSP OSF, ISO 27001 A.8, SOC 2 CC6

### 1.2 How It Works

ClearCompliance is a standard multi-tenant web SaaS stack. It does **not** require a headless browser or per-customer file loading. All organisations share the same database with row-level tenant isolation (34 models with auto-injected `organisationId`).

1. **Customer signs up** — creates an Organisation record (tenant)
2. **All data is isolated** by `organisationId` (tenant middleware handles this automatically across 45 models)
3. **No "customer file" to load** — it's a multi-tenant SaaS, all orgs share the same database with row-level isolation
4. **React webapp** is served as static files from S3/CloudFront — zero server load per user for the UI
5. **API calls** hit Fargate containers behind a load balancer
6. **Scales horizontally** by adding more Fargate tasks

### 1.3 Architecture Diagram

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

### 1.4 Data Flow

```
                         +----------------------------------+
                         |           Internet                |
                         +----------+------------------------+
                                    |
                    +---------------+---------------+
                    |                               |
              +-----v-----+                 +------v------+
              | CloudFront |                 |     ALB      |
              |  (webapp)  |                 | (api-gateway)|
              +-----+-----+                 +------+------+
                    |                               |
              +-----v-----+                 +------v------+
              |  S3 Bucket |                 | ECS Fargate  |
              |  (static)  |                 |  (api tasks) |
              +-----------+                 +------+------+
                                                   |
                                    +--------------+-------------+
                                    |              |              |
                              +-----v----+  +-----v----+  +-----v-----+
                              |   RDS    |  |  Redis   |  | Secrets   |
                              | Postgres |  |ElastiCache|  | Manager   |
                              +----------+  +----------+  +-----------+
```

### 1.5 Component Inventory

| Component | Type | Source | Runtime | Health / Port |
|-----------|------|--------|---------|---------------|
| **api-gateway** | Fastify HTTP API | `apps/api-gateway/` | Node 20 (Alpine) | `:3000` — `GET /health -> {"ok":true}` |
| **webapp** | React SPA | `apps/webapp/` | nginx:alpine (static) | `:80` — `GET /health -> "healthy"` |
| **shared** | TypeScript library | `packages/shared/` | Build-time only | — |
| **plugins** | Plugin framework | `packages/plugins/` | Build-time only | — |
| **connectors** | Integration adapters | `packages/connectors/` | Build-time only | — |
| **PostgreSQL** | Primary datastore | Prisma schema: `infra/prisma/schema.prisma` | postgres:15 | `:5432` — `pg_isready` |
| **Redis** | Cache + rate limiting | ioredis client | redis:7 | `:6379` — `redis-cli ping` |
| **Prisma Migrate** | Schema migration runner | Dockerfile target: `builder` | One-shot job | Exit code 0 |

### 1.6 API Surface

38 route files registering 244 HTTP endpoints (156 business + 2 health) under `/v1/` prefix:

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

### 1.7 Data Model Summary

- **45 Prisma models** including: Period, PeriodSnapshot, User, Organisation, Account, LedgerEntry, IdempotencyRecord, ConnectorCredential, ConnectorIntegration, ConnectorSyncLog, ConnectorAccountMapping, RegulatorToken, AuditLog, SecurityAuditLog, EvidencePack, Obligation, Alert, Incident, BasReturn, BasField, TaxProfile, LearnCourse, LearnLesson, LearnProgress, LearnCertificate, AiAnomalyAlert, AiChatMessage, PayToAgreement, PayToPayment, IngestSweepLog, MfaSecret, MfaRecoveryCode, WebAuthnCredential, OutboundPayment, PaymentEvent, TrustHold, Subscription, BillingInvoice, OrgSettings
- **23 enums**: PeriodType, PeriodStatus, LedgerEntryType, AccountType, Role, AlertSeverity, AlertType, ObligationType, ObligationStatus, IncidentSeverity, IncidentType, IntegrationStatus, SecurityEventSeverity, BasReturnStatus, PayToAgreementStatus, PayToPaymentStatus, AccessLevel, MfaMethod, ConnectorType, PaymentTimingStrategy
- **60+ composite indexes** on `organisationId` + key fields (tenant isolation)
- **20+ migrations** tracked in `infra/prisma/migrations/`

### 1.8 Docker Build Matrix

| Image | Dockerfile | Build Target | Runtime Base | Size |
|-------|-----------|-------------|-------------|------|
| api-gateway | `apps/api-gateway/Dockerfile` | Multi-stage (builder -> runner) | `node:20-alpine` | ~180MB |
| webapp | `apps/webapp/Dockerfile` | Multi-stage (builder -> runner) | `nginx:alpine` | ~25MB |
| migrate | `apps/api-gateway/Dockerfile` | `builder` stage | `node:20-alpine` | ~500MB |

### 1.9 AWS Service Selection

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

### 1.10 Network Architecture

```
VPC: 10.0.0.0/16 (ap-southeast-2)
+-- Public Subnets (10.0.0.0/20, 10.0.16.0/20, 10.0.32.0/20)
|   +-- ALB (api-gateway)
|   +-- NAT Gateway(s)
|   +-- Internet Gateway
+-- Private Subnets (10.0.48.0/20, 10.0.64.0/20, 10.0.80.0/20)
|   +-- ECS Fargate Tasks (api-gateway)
|   +-- ElastiCache Redis
+-- Database Subnets (10.0.96.0/20, 10.0.112.0/20, 10.0.128.0/20)
    +-- RDS PostgreSQL (Multi-AZ)
```

**AZs:** `ap-southeast-2a`, `ap-southeast-2b`, `ap-southeast-2c`

#### Security Groups

| SG Name | Ingress | Source |
|---------|---------|--------|
| `alb-sg` | 443 (HTTPS) | 0.0.0.0/0 |
| `ecs-sg` | 3000 | `alb-sg` only |
| `redis-sg` | 6379 | `ecs-sg` only |
| `rds-sg` | 5432 | `ecs-sg` only |

### 1.11 Why ECS Fargate?

#### Why Not EKS?

| Factor | EKS | ECS Fargate | Winner |
|--------|-----|-------------|--------|
| Operational overhead | High (control plane, node groups, kubectl) | Minimal (AWS-managed) | ECS |
| Time to deploy | 2-3 days | < 1 day | ECS |
| Cost (staging) | ~$200/month (control plane: $73) | ~$108/month | ECS |
| Cost (production) | ~$700/month | ~$512/month | ECS |
| Scaling | Excellent (HPA + Cluster Autoscaler) | Good (Application Auto Scaling) | ECS (marginal) |
| Ecosystem | Helm, Istio, ArgoCD | AWS-native only | EKS |
| Migration path | ECS -> EKS if needed | Docker images portable | ECS |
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

#### Why Not Headless Browser?

A headless browser approach (loading a customer's file in a browser on the server) is unnecessary because:

1. **Data is already in the database** — customer data is stored in PostgreSQL, not in files
2. **The React app is a thin client** — it makes API calls and renders responses
3. **Server-side rendering is not needed** — the SPA approach with API calls is more efficient
4. **Scaling is simpler** — stateless API containers scale horizontally without browser instances

#### Why Multi-Tenant Shared Database?

1. **Simpler operations** — one database to backup, migrate, monitor
2. **Lower cost** — no per-customer database overhead
3. **Tenant isolation is already enforced** — middleware auto-injects `organisationId` on 45 models
4. **Easy to shard later** — if needed at massive scale, can partition by organisation

### 1.12 Desktop App as Complementary Option

The desktop app (Electron) remains a **complementary option** for customers who want on-premises deployment:

- **Accountants** with data sovereignty requirements
- **Rural practices** with unreliable internet
- **Security-conscious firms** that prefer local data

The desktop app bundles embedded PostgreSQL and runs the full stack locally. It does not require any cloud infrastructure.

**Recommended approach:** Offer both SaaS (primary) and Desktop (premium tier) as deployment options.

---

## 2. Infrastructure as Code

All Terraform code is in `infra/terraform/`:

```
infra/terraform/
+-- modules/
|   +-- vpc/          # VPC, subnets, NAT, route tables
|   +-- rds/          # PostgreSQL, security group, secrets
|   +-- ecs/          # ECS cluster, task def, service, auto-scaling
|   +-- alb/          # ALB, target group, listeners, WAF
|   +-- cdn/          # S3, CloudFront, OAC
+-- environments/
|   +-- staging/      # Staging configuration (t4g.micro, single-AZ)
|   +-- production/   # Production configuration (r6g.large, Multi-AZ)
+-- backend.tf.example
```

See individual module files for full configuration.

### 2.1 Variant Parameters

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Container registry | ECR (not GHCR) | VPC endpoints, no egress charges, native ECS integration |
| NAT Gateway | Single (staging), 3x HA (prod) | Cost vs reliability tradeoff |
| RDS | Single-AZ (staging), Multi-AZ (prod) | 4h RTO met by Multi-AZ auto-failover |
| Redis auth | IAM auth (not passwords) | Zero credential rotation burden |
| Deployment strategy | Rolling (staging), Blue/Green (prod) | Zero-downtime with instant rollback |
| Log aggregation | CloudWatch Logs -> Insights | No third-party dependency, sufficient for < 50 tenants |
| Alerting | SNS -> Slack webhook | Low-cost, team-accessible |

### 2.2 ECS Fargate Task Definition

#### api-gateway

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

### 2.3 CloudFront + S3 Configuration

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

### 2.4 RDS PostgreSQL Configuration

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

**Key points:**

- Prisma migrations run automatically on deploy (`prisma migrate deploy`)
- Connection pooling via PgBouncer or Prisma connection pool settings
- Multi-AZ for automatic failover
- Encryption at rest (AWS KMS)
- Read replicas optional for reporting queries

### 2.5 ElastiCache Redis Configuration

| Parameter | Staging | Production |
|-----------|---------|------------|
| Node type | `cache.t4g.micro` | `cache.r6g.large` |
| Nodes | 1 | 2 (primary + replica) |
| Encryption at rest | Yes (KMS) | Yes (KMS) |
| Encryption in transit | Yes (TLS) | Yes (TLS) |
| Auto-failover | No | Yes |
| Snapshot retention | 1 day | 7 days |

**Key points:**

- Rate limiting state (per-route categories)
- Idempotency middleware cache (SHA-256 fingerprints)
- Optional: BullMQ job queue for background tasks (emails, exports)

---

## 3. Deployment Process

### 3.1 Prerequisites

#### Create an AWS Account

1. Go to https://aws.amazon.com and click **Create an AWS Account**
2. Use a dedicated email (e.g. `aws@clearcompliance.com.au`)
3. Select **Business** account type
4. Add a payment method (credit card required)
5. Select the **Basic Support** plan (free) — upgrade later if needed

#### Create an IAM Admin User

Do NOT use the root account for deployment. Create a dedicated admin user:

```bash
# After signing in as root, go to IAM console:
# https://console.aws.amazon.com/iam/

# Or via CLI if you've set up root access keys (then delete them):
aws iam create-user --user-name cc-admin
aws iam attach-user-policy --user-name cc-admin \
  --policy-arn arn:aws:iam::aws:policy/AdministratorAccess
aws iam create-access-key --user-name cc-admin
# Save the AccessKeyId and SecretAccessKey securely
```

#### Install Required Tools

**AWS CLI v2:**

```bash
# Linux (x86_64)
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install

# macOS
brew install awscli

# Verify
aws --version  # Should be 2.x
```

**Terraform:**

```bash
# Linux
sudo apt-get update && sudo apt-get install -y gnupg software-properties-common
wget -O- https://apt.releases.hashicorp.com/gpg | \
  gpg --dearmor | sudo tee /usr/share/keyrings/hashicorp-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/hashicorp-archive-keyring.gpg] \
  https://apt.releases.hashicorp.com $(lsb_release -cs) main" | \
  sudo tee /etc/apt/sources.list.d/hashicorp.list
sudo apt update && sudo apt install terraform

# macOS
brew tap hashicorp/tap && brew install hashicorp/tap/terraform

# Verify
terraform --version  # Should be >= 1.0
```

**Docker:**

```bash
# Linux (Ubuntu/Debian)
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
# Log out and back in for group membership

# macOS
brew install --cask docker
# Open Docker Desktop app

# Verify
docker --version
docker info  # Should show daemon running
```

**Other tools:**

```bash
# jq (JSON processor)
sudo apt install jq        # Linux
brew install jq             # macOS

# GitHub CLI
sudo apt install gh         # Linux
brew install gh             # macOS
gh auth login               # Authenticate with GitHub

# Node.js 20+
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install nodejs     # Linux
brew install node           # macOS

# pnpm
npm install -g pnpm
```

#### Configure AWS CLI

```bash
aws configure
```

You'll be prompted for 4 values:

```
AWS Access Key ID [None]: AKIA...your-access-key...
AWS Secret Access Key [None]: wJalr...your-secret-key...
Default region name [None]: ap-southeast-2
Default output format [None]: json
```

**Where to get these values:**
- **Access Key ID + Secret Access Key**: From the IAM user creation step above
- **Region**: Always `ap-southeast-2` (Sydney) for ClearCompliance
- **Output format**: `json`

**Verify configuration:**

```bash
# Should print your account ID and user ARN
aws sts get-caller-identity
```

Expected output:
```json
{
    "UserId": "AIDA...",
    "Account": "123456789012",
    "Arn": "arn:aws:iam::123456789012:user/cc-admin"
}
```

**Named profiles (optional):**

If you have multiple AWS accounts, use named profiles:

```bash
aws configure --profile clearcompliance
```

Then set the profile before running a bootstrap phase of the deploy script
(bootstrap phases 1–4, 9 only — deploy phases are frozen, ADR-0013):
```bash
export AWS_PROFILE=clearcompliance
./scripts/deploy-aws.sh --phase 3 --env staging
```

### 3.2 What You Need Before Running

#### Required (You Must Provide)

| Item | Description | Example |
|------|-------------|---------|
| **AWS Account** | Active AWS account with billing | Account ID: 123456789012 |
| **IAM Access Keys** | From an admin IAM user | AKIA... + secret |
| **Payment Method** | Credit card on AWS account | Required for any AWS resources |

#### Optional (Improves the Deployment)

| Item | Description | Example |
|------|-------------|---------|
| **Custom Domain** | For webapp URL | `app.clearcompliance.com.au` |
| **API Domain** | For API URL | `api.clearcompliance.com.au` |
| **DNS Access** | To validate SSL certificates | Route 53 or external registrar |
| **Slack Webhook** | For deploy notifications | `https://hooks.slack.com/...` |

#### What the Script Creates Automatically

You do NOT need to create any of these — the script handles everything:

- VPC with public/private/database subnets
- RDS PostgreSQL 15 (managed database)
- ElastiCache Redis 7 (managed cache)
- ECS Fargate cluster (serverless containers)
- Application Load Balancer with HTTPS
- S3 bucket for webapp static files
- CloudFront CDN distribution
- ECR container registry
- KMS encryption keys
- Secrets Manager entries (JWT, encryption keys)
- IAM roles and policies
- GitHub Actions OIDC integration

### 3.3 Deploy Script

**Script:** `scripts/deploy-aws.sh`

#### Quick Start (First Time)

```bash
# 1. Make sure you're in the project root
cd /path/to/ClearCompliance

# 2. Verify prerequisites (bootstrap phase 1 — still permitted)
./scripts/deploy-aws.sh --phase 1

# 3. One-time bootstrap only: state backend, certs, OIDC (phases 3, 4, 9)
./scripts/deploy-aws.sh --phase 3 --env staging
./scripts/deploy-aws.sh --phase 4 --env staging
./scripts/deploy-aws.sh --phase 9 --env staging

# 4. Deploy: Terraform apply for staging, then the deploy-aws.yml workflow.
#    Full runs (./scripts/deploy-aws.sh --env staging) and deploy phases
#    5-8 and 10 are FROZEN (ADR-0013) — the script refuses them.
cd infra/terraform/environments/staging
terraform init && terraform plan && terraform apply
# Then push to main (deploy-aws.yml deploys staging) or dispatch it manually.
```

#### Script Flags

| Flag | Description |
|------|-------------|
| `--env staging` | Deploy to staging environment |
| `--env production` | Deploy to production environment |
| `--phase N` | Run only phase N (1-10) |
| `--dry-run` | Show what would happen without executing |
| `--help` | Show usage information |

#### Phase-by-Phase Walkthrough

> **Frozen phases (ADR-0013):** phases 5–8 and 10 are frozen — the script
> refuses them. Their work is done by Terraform (`terraform apply`, phase 5)
> and the `deploy-aws.yml` workflow (build, migrate, deploy, verify —
> phases 6, 7, 8, 10). Phases 1–4 and 9 (prereqs, config, state backend,
> ACM certs, OIDC) remain permitted as one-time bootstrap.

**Phase 1: Prerequisites Check**
```bash
./scripts/deploy-aws.sh --phase 1
```
Verifies all 7 CLI tools are installed and AWS credentials are valid.

**Phase 2: Configuration**
```bash
./scripts/deploy-aws.sh --phase 2
```
Prompts for environment, domain names, and GitHub repo. Saves to `.deploy-config.env`.

**Phase 3: Terraform State Backend**
```bash
./scripts/deploy-aws.sh --phase 3
```
Creates S3 bucket and DynamoDB table for Terraform state. Safe to re-run.

**Phase 4: ACM Certificates**
```bash
./scripts/deploy-aws.sh --phase 4
```
Requests SSL certificates. If you provided domain names, you'll need to add DNS CNAME records for validation. The script prints the exact records needed.

DNS validation example:
```
Add this CNAME record to your DNS:
  Name:  _abc123.staging.clearcompliance.com.au
  Value: _def456.acm-validations.aws
```

**Phase 5: Terraform Apply — FROZEN (ADR-0013). Use `terraform apply` directly (see Quick Start above).**
```bash
./scripts/deploy-aws.sh --phase 5
```
Creates all AWS infrastructure: VPC, RDS, ECS, ALB, CloudFront, S3, Redis, etc.

This is the main infrastructure phase. It will:
- Show a Terraform plan (what will be created)
- Ask for confirmation before proceeding
- Take 10-15 minutes to complete
- Display all resource endpoints when done

**Phase 6: Build & Push — FROZEN (ADR-0013). Done by the `deploy-aws.yml` build job.**
```bash
./scripts/deploy-aws.sh --phase 6
```
Builds Docker images and uploads them to AWS.

**Phase 7: Database Migration — FROZEN (ADR-0013). Done by the `deploy-aws.yml` migrate job (ECS run-task).**
```bash
./scripts/deploy-aws.sh --phase 7
```
Runs Prisma migrations against the new RDS database.

**Phase 8: Deploy Application — FROZEN (ADR-0013). Done by the `deploy-aws.yml` deploy jobs (ECS + S3/CloudFront).**
```bash
./scripts/deploy-aws.sh --phase 8
```
Starts the application on ECS Fargate and invalidates CloudFront cache.

**Phase 9: GitHub CI/CD Setup**
```bash
./scripts/deploy-aws.sh --phase 9
```
Sets up OIDC authentication so GitHub Actions can deploy automatically on push to main.

**Phase 10: Smoke Tests — FROZEN (ADR-0013). Done by the `deploy-aws.yml` smoke-test job.**
```bash
./scripts/deploy-aws.sh --phase 10
```
Verifies everything is working and prints the final summary.

### 3.4 Build & Test Commands

| Command | Purpose | Duration |
|---------|---------|----------|
| `pnpm install --frozen-lockfile` | Install dependencies | ~30s |
| `pnpm -r build` | Build all packages | ~45s |
| `pnpm -r test` | Run all 2,853+ tests | ~60s |
| `pnpm exec prisma generate` | Generate Prisma client | ~10s |
| `pnpm exec prisma migrate deploy` | Run migrations | ~5s |

### 3.5 Implementation Plan

#### Day 0 — Foundation (4 hours)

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

#### Day 1 — Compute + Deploy (4 hours)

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

#### Week 1 — Harden + Automate (8 hours)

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

#### Rollout Checklist

```
Day 0: Foundation
  - Terraform state backend
  - VPC + subnets + NAT
  - KMS key
  - RDS PostgreSQL
  - ElastiCache Redis
  - Secrets Manager
  - ECR repositories
  - Docker images pushed

Day 1: Compute + Deploy
  - ECS cluster + task definitions
  - ALB + HTTPS listener
  - ECS service running
  - Database migrated
  - S3 + CloudFront for webapp
  - Webapp deployed
  - DNS configured
  - Health checks passing

Week 1: Harden
  - CloudWatch alarms
  - WAF rules
  - CI/CD pipeline
  - Auto-scaling
  - ACM certificates
  - Security verification
  - Runbook complete
  - Production deployed
```

### 3.6 CI/CD Pipeline

#### Deployment Pipeline Flow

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

#### Workflows

| Workflow | Trigger | Function |
|----------|---------|----------|
| `deploy-aws.yml` | Push to main, workflow_dispatch | Build -> Push ECR -> Deploy ECS + S3 |
| `terraform-plan.yml` | PR to main (infra changes) | Terraform plan + cost estimate |
| `ci.yml` | Push/PR | Lint, unit tests, E2E tests |

Once CI/CD is set up (Phase 9), every push to `main` triggers automatic deployment:

```
git push origin main
  -> GitHub Actions: Build -> Migrate -> Deploy API -> Deploy Webapp -> Smoke Test
```

#### Manual Redeploy

Redeploy just the application (no infra changes) via the `deploy-aws.yml`
workflow: push to `main` (it deploys staging) or dispatch it manually from
the Actions tab. The old script phases for this are frozen (ADR-0013):

```bash
# FROZEN — these refuse to run:
# ./scripts/deploy-aws.sh --phase 6   # Build + push
# ./scripts/deploy-aws.sh --phase 7   # Migrate
# ./scripts/deploy-aws.sh --phase 8   # Deploy
# ./scripts/deploy-aws.sh --phase 10  # Verify
```

#### Destroy Infrastructure

```bash
cd infra/terraform/environments/staging  # or production
terraform destroy
```

**Warning:** This deletes ALL resources including the database. Ensure you have backups.

---

## 4. Production Configuration

### 4.1 Required Environment Variables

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

### 4.2 Secrets in AWS Secrets Manager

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

Secrets are injected from Secrets Manager via ECS task definition `secrets` block:
- `DATABASE_URL` -> `arn:aws:secretsmanager:...:rds-credentials:url`
- `ENCRYPTION_KEY` -> `arn:aws:secretsmanager:...:app-secrets:ENCRYPTION_KEY`
- `REDIS_PASSWORD` -> `arn:aws:secretsmanager:...:redis-auth:password`

### 4.3 Container Environment (Plain)

```bash
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
LOG_LEVEL=info
REDIS_HOST=<elasticache-endpoint>
REDIS_PORT=6379
CACHE_ENABLED=true
CORS_ORIGIN=https://app.clearcompliance.com.au
RATE_LIMIT_ENABLED=true
```

### 4.4 Scaling Strategy

#### Horizontal Scaling (API)

```
Low traffic (0-100 users):     2 Fargate tasks (0.5 vCPU, 1GB each)
Medium traffic (100-1000):     4-8 Fargate tasks (1 vCPU, 2GB each)
High traffic (1000-10000):     8-20 Fargate tasks + read replicas
```

#### Vertical Scaling (Database)

```
MVP (0-100 orgs):              db.t3.micro (2 vCPU, 1GB)
Growth (100-500 orgs):         db.t3.medium (2 vCPU, 4GB)
Scale (500-5000 orgs):         db.r6g.large (2 vCPU, 16GB) + read replica
Enterprise (5000+ orgs):       db.r6g.xlarge + multiple read replicas
```

**Scaling path:** Each additional Fargate task adds ~$30/month. RDS can scale storage automatically. Auto-scaling handles traffic bursts without pre-provisioning.

---

## 5. Monitoring & Health Checks

### 5.1 CloudWatch Alarms

| Alarm | Metric | Threshold | Action |
|-------|--------|-----------|--------|
| API 5xx rate | `ALBTargetGroup5XXCount` | > 10 in 5 min | SNS -> Slack |
| API latency p99 | `TargetResponseTime` | > 3s for 5 min | SNS -> Slack |
| ECS CPU high | `CPUUtilization` | > 80% for 5 min | Auto-scale + SNS |
| ECS Memory high | `MemoryUtilization` | > 85% for 5 min | SNS -> Slack |
| RDS CPU high | `CPUUtilization` | > 80% for 10 min | SNS -> Slack |
| RDS connections | `DatabaseConnections` | > 80% max | SNS -> Slack |
| RDS free storage | `FreeStorageSpace` | < 10 GB | SNS -> Slack |
| Redis CPU | `EngineCPUUtilization` | > 70% for 5 min | SNS -> Slack |
| Redis memory | `DatabaseMemoryUsagePercentage` | > 80% | SNS -> Slack |
| Health check | Route 53 | Unhealthy 3x | SNS -> PagerDuty |

### 5.2 Log Groups

| Log Group | Source | Retention |
|-----------|--------|-----------|
| `/ecs/clearcompliance-api` | ECS task stdout/stderr | 30 days (staging), 90 days (prod) |
| `/alb/clearcompliance` | ALB access logs | 90 days |
| `/rds/clearcompliance/postgresql` | RDS slow query + error | 90 days |

### 5.3 Health Check Endpoints

| Endpoint | Auth | Purpose |
|----------|------|---------|
| `GET /health` | None | Basic liveness check, returns `{"ok":true}` |
| `GET /health/ready` | Rate-limited | Readiness check including dependencies |

---

## 6. Security

### 6.1 Runtime Security Controls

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

### 6.2 Infrastructure Security

1. **Never commit AWS access keys** to git. Use `aws configure` or environment variables.
2. **Delete root access keys** after creating the IAM admin user.
3. **Enable MFA** on both root and admin IAM accounts.
4. **The deploy script** uses OIDC for GitHub Actions — no long-lived AWS credentials in GitHub.
5. **RDS** is not publicly accessible — only reachable from ECS tasks in private subnets.
6. **All secrets** (JWT, encryption keys, DB credentials) are stored in AWS Secrets Manager with KMS encryption.
7. **WAF** protects ALB and CloudFront with OWASP managed rule sets.
8. **VPC** uses 3-tier subnet architecture with security groups restricting traffic flow.

---

## 7. Cost Estimates

### 7.1 Staging (~$108/month)

| Resource | Spec | Cost/month |
|----------|------|-----------|
| ECS Fargate | 0.5 vCPU, 1 GB, 1 task | ~$15 |
| RDS PostgreSQL | db.t4g.micro, 20 GB, single-AZ | ~$15 |
| ElastiCache Redis | cache.t4g.micro, 1 node | ~$12 |
| ALB | Application Load Balancer | ~$22 |
| NAT Gateway | Single (cost-saving) | ~$33 |
| CloudFront | Included tier | ~$1 |
| S3, KMS, Secrets | Usage-based | ~$5 |
| ECR | Image storage | ~$1 |
| CloudWatch | Logs + metrics | ~$4 |
| **Total** | | **~$108** |

### 7.2 Production (~$512/month)

| Resource | Spec | Cost/month |
|----------|------|-----------|
| ECS Fargate | 1 vCPU, 2 GB, 2 tasks (scales to 6) | ~$60 |
| RDS PostgreSQL | db.r6g.large, 100 GB, Multi-AZ | ~$200 |
| ElastiCache Redis | cache.r6g.large, 2 nodes + failover | ~$95 |
| ALB | Application Load Balancer | ~$22 |
| NAT Gateway | HA (multi-AZ) | ~$66 |
| CloudFront | Standard distribution | ~$10 |
| S3, KMS, Secrets | Usage-based | ~$10 |
| ECR | Image storage | ~$2 |
| CloudWatch | Enhanced monitoring | ~$15 |
| WAF | Optional | ~$10 |
| Route 53 | 1 hosted zone + health checks | ~$5 |
| **Total** | | **~$512** |

### 7.3 Growth-Phase Scaling Costs

#### MVP / Early Customers (0-100 users, ~$65/month)

| Component | Spec | Monthly Cost |
|-----------|------|-------------|
| ECS Fargate | 2 tasks, 0.5 vCPU, 1GB | ~$30 |
| RDS PostgreSQL | db.t3.micro, Multi-AZ | ~$15 |
| ElastiCache | cache.t3.micro | ~$12 |
| CloudFront + S3 | Minimal traffic | ~$5 |
| Route 53 | 1 hosted zone | ~$1 |
| Secrets Manager | 5 secrets | ~$2 |
| **Total** | | **~$65/month** |

#### Growth Phase (100-1000 users, ~$250/month)

| Component | Spec | Monthly Cost |
|-----------|------|-------------|
| ECS Fargate | 4 tasks, 1 vCPU, 2GB | ~$120 |
| RDS PostgreSQL | db.t3.medium, Multi-AZ | ~$70 |
| ElastiCache | cache.t3.small | ~$25 |
| CloudFront + S3 | Moderate traffic | ~$10 |
| CloudWatch | Logs + metrics | ~$20 |
| **Total** | | **~$250/month** |

---

## 8. Risk Register

### 8.1 Top 10 Deployment Risks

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

### 8.2 Risk Matrix

```
            Low Impact    Medium Impact   High Impact    Critical Impact
High Prob   |            |               |              |
Med Prob    |            | R-002, R-006  |              |
Low Prob    | R-004      | R-008         | R-003, R-009 | R-001, R-005
            |            | R-007         |              |
```

### 8.3 Resolved Risks

**R-010 (Mock Authentication)** — RESOLVED in v1.3.0. The platform now implements:

1. JWT HS256 access tokens (15-minute expiry) + SHA-256 hashed refresh tokens (7-day expiry)
2. Dual-secret key rotation (`JWT_SECRET` + `JWT_SECRET_PREVIOUS`) for zero-downtime
3. MFA: TOTP (otplib, AES-256-GCM encrypted secrets) + WebAuthn (FIDO2 hardware keys)
4. Account lockout: 5 failures -> 15-minute lockout
5. Rate limiting: 20/min (auth), 60/min (regulator), 100/min (default)
6. Header-based auth fallback **blocked** when `NODE_ENV=production`

---

## Appendix: Troubleshooting

### "Unable to locate credentials"
```bash
aws configure  # Re-enter your access keys
aws sts get-caller-identity  # Verify
```

### "AccessDenied" errors
Your IAM user needs `AdministratorAccess` policy. Check:
```bash
aws iam list-attached-user-policies --user-name cc-admin
```

### Terraform state lock
If a previous run was interrupted:
```bash
cd infra/terraform/environments/staging
terraform force-unlock LOCK_ID
```

### ECS service not starting
Check CloudWatch logs:
```bash
aws logs get-log-events \
  --log-group-name /ecs/clearcompliance-staging-api \
  --log-stream-name $(aws logs describe-log-streams \
    --log-group-name /ecs/clearcompliance-staging-api \
    --order-by LastEventTime --descending \
    --query 'logStreams[0].logStreamName' --output text) \
  --limit 50
```

### CloudFront showing old content
Force invalidation:
```bash
aws cloudfront create-invalidation \
  --distribution-id YOUR_DIST_ID \
  --paths "/*"
```

### Database connection issues
Verify security groups allow ECS -> RDS traffic:
```bash
aws ec2 describe-security-groups \
  --filters "Name=group-name,Values=*clearcompliance*rds*" \
  --query 'SecurityGroups[].IpPermissions'
```

---

## Related Documents

| Document | Purpose |
|----------|---------|
| `docs/operations/AWS_TRANSITION_GUIDE.md` | Migration from local/desktop to AWS |
| `docs/architecture/AWS_KMS_MIGRATION.md` | KMS encryption key migration |
| `docs/runbooks/aws-operations.md` | Operational runbook (rollback, secrets rotation, incident response) |

---

*AWS Deployment & Architecture v1.43.0 — ClearCompliance APGMS*
*Date: 2026-02-28*
*Related files: `scripts/deploy-aws.sh`, `infra/terraform/`, `.github/workflows/deploy-aws.yml`*
