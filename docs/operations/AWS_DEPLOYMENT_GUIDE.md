# AWS Deployment Guide

**Version:** 1.0
**Date:** 25 February 2026
**Script:** `scripts/deploy-aws.sh`

---

## Prerequisites

### 1. Create an AWS Account

1. Go to https://aws.amazon.com and click **Create an AWS Account**
2. Use a dedicated email (e.g. `aws@clearcompliance.com.au`)
3. Select **Business** account type
4. Add a payment method (credit card required)
5. Select the **Basic Support** plan (free) — upgrade later if needed

### 2. Create an IAM Admin User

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

### 3. Install Required Tools

#### AWS CLI v2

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

#### Terraform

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

#### Docker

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

#### Other Tools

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

### 4. Configure AWS CLI

This is the critical step that connects your terminal to your AWS account.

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
- **Access Key ID + Secret Access Key**: From Step 2 above (IAM user creation)
- **Region**: Always `ap-southeast-2` (Sydney) for ClearCompliance
- **Output format**: `json`

#### Verify Configuration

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

#### Named Profiles (Optional)

If you have multiple AWS accounts, use named profiles:

```bash
aws configure --profile clearcompliance
```

Then set the profile before running the deploy script:
```bash
export AWS_PROFILE=clearcompliance
./scripts/deploy-aws.sh
```

---

## Deployment

### Quick Start (First Time)

```bash
# 1. Make sure you're in the project root
cd /path/to/ClearCompliance

# 2. Verify prerequisites
./scripts/deploy-aws.sh --phase 1

# 3. Run full deployment (interactive)
./scripts/deploy-aws.sh --env staging

# The script will walk you through all 10 phases interactively.
```

### Script Flags

| Flag | Description |
|------|-------------|
| `--env staging` | Deploy to staging environment |
| `--env production` | Deploy to production environment |
| `--phase N` | Run only phase N (1-10) |
| `--dry-run` | Show what would happen without executing |
| `--help` | Show usage information |

### Phase-by-Phase Walkthrough

#### Phase 1: Prerequisites Check
```bash
./scripts/deploy-aws.sh --phase 1
```
Verifies all 7 CLI tools are installed and AWS credentials are valid.

#### Phase 2: Configuration
```bash
./scripts/deploy-aws.sh --phase 2
```
Prompts for environment, domain names, and GitHub repo. Saves to `.deploy-config.env`.

#### Phase 3: Terraform State Backend
```bash
./scripts/deploy-aws.sh --phase 3
```
Creates S3 bucket and DynamoDB table for Terraform state. Safe to re-run.

#### Phase 4: ACM Certificates
```bash
./scripts/deploy-aws.sh --phase 4
```
Requests SSL certificates. If you provided domain names, you'll need to add DNS CNAME records for validation. The script prints the exact records needed.

**DNS Validation Example:**
```
Add this CNAME record to your DNS:
  Name:  _abc123.staging.clearcompliance.com.au
  Value: _def456.acm-validations.aws
```

#### Phase 5: Terraform Apply
```bash
./scripts/deploy-aws.sh --phase 5
```
Creates all AWS infrastructure: VPC, RDS, ECS, ALB, CloudFront, S3, Redis, etc.

**This is the main infrastructure phase.** It will:
- Show a Terraform plan (what will be created)
- Ask for confirmation before proceeding
- Take 10-15 minutes to complete
- Display all resource endpoints when done

#### Phase 6: Build & Push
```bash
./scripts/deploy-aws.sh --phase 6
```
Builds Docker images and uploads them to AWS.

#### Phase 7: Database Migration
```bash
./scripts/deploy-aws.sh --phase 7
```
Runs Prisma migrations against the new RDS database.

#### Phase 8: Deploy Application
```bash
./scripts/deploy-aws.sh --phase 8
```
Starts the application on ECS Fargate and invalidates CloudFront cache.

#### Phase 9: GitHub CI/CD Setup
```bash
./scripts/deploy-aws.sh --phase 9
```
Sets up OIDC authentication so GitHub Actions can deploy automatically on push to main.

#### Phase 10: Smoke Tests
```bash
./scripts/deploy-aws.sh --phase 10
```
Verifies everything is working and prints the final summary.

---

## What You Need Before Running

### Required (You Must Provide)

| Item | Description | Example |
|------|-------------|---------|
| **AWS Account** | Active AWS account with billing | Account ID: 123456789012 |
| **IAM Access Keys** | From an admin IAM user | AKIA... + secret |
| **Payment Method** | Credit card on AWS account | Required for any AWS resources |

### Optional (Improves the Deployment)

| Item | Description | Example |
|------|-------------|---------|
| **Custom Domain** | For webapp URL | `app.clearcompliance.com.au` |
| **API Domain** | For API URL | `api.clearcompliance.com.au` |
| **DNS Access** | To validate SSL certificates | Route 53 or external registrar |
| **Slack Webhook** | For deploy notifications | `https://hooks.slack.com/...` |

### What the Script Creates Automatically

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

---

## Environments

### Staging (~$108/month)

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

### Production (~$512/month)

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
| **Total** | | **~$512** |

---

## After Deployment

### Automatic CI/CD

Once Phase 9 completes, every push to `main` triggers automatic deployment:

```
git push origin main
  → GitHub Actions: Build → Migrate → Deploy API → Deploy Webapp → Smoke Test
```

### Manual Redeploy

```bash
# Redeploy just the application (no infra changes)
./scripts/deploy-aws.sh --phase 6   # Build + push
./scripts/deploy-aws.sh --phase 7   # Migrate
./scripts/deploy-aws.sh --phase 8   # Deploy
./scripts/deploy-aws.sh --phase 10  # Verify
```

### Destroy Infrastructure

```bash
cd infra/terraform/environments/staging  # or production
terraform destroy
```

**Warning:** This deletes ALL resources including the database. Ensure you have backups.

---

## Troubleshooting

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
Verify security groups allow ECS → RDS traffic:
```bash
aws ec2 describe-security-groups \
  --filters "Name=group-name,Values=*clearcompliance*rds*" \
  --query 'SecurityGroups[].IpPermissions'
```

---

## Security Notes

1. **Never commit AWS access keys** to git. Use `aws configure` or environment variables.
2. **Delete root access keys** after creating the IAM admin user.
3. **Enable MFA** on both root and admin IAM accounts.
4. **The deploy script** uses OIDC for GitHub Actions — no long-lived AWS credentials in GitHub.
5. **RDS** is not publicly accessible — only reachable from ECS tasks in private subnets.
6. **All secrets** (JWT, encryption keys, DB credentials) are stored in AWS Secrets Manager with KMS encryption.

---

**Document prepared:** 25 February 2026
**Related files:** `scripts/deploy-aws.sh`, `infra/terraform/`, `.github/workflows/deploy-aws.yml`
