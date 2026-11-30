#!/usr/bin/env bash
# =============================================================================
# ClearCompliance AWS Bootstrap Script
# =============================================================================
#
# FROZEN — 2026-11-29 (ADR-0013: One Deploy Path).
# The single deploy path is Terraform staging + .github/workflows/deploy-aws.yml
# (see docs/operations/deployment.md section 0). This script provisions
# everything from scratch via CLI (Terraform apply, image push, migration,
# S3 upload) and duplicates both deploy-aws.sh and deploy-aws.yml, so it is
# frozen as a deploy path. It refuses to run (a dry run, which changes
# nothing, is still allowed for inspection). The one-time bootstrap it used
# to do (state backend, ACM certs, GitHub OIDC) is covered by
# deploy-aws.sh --phase 3/4/9 and by infra/terraform/backend.tf.example.
# To unfreeze, follow the procedure in docs/adr/0013-single-deploy-path.md.
#
# Provisions the entire AWS infrastructure from scratch via CLI.
# Usage: ./scripts/aws-bootstrap.sh [--env staging|production] [--skip-terraform] [--skip-deploy] [--dry-run]
#
# Prerequisites:
#   - AWS CLI v2 configured with admin credentials
#   - Terraform >= 1.0 installed
#   - Docker installed and running
#   - jq installed
#   - Domain configured in Route 53 (or ready to update DNS)
#
# What this script does:
#   Phase 1: Pre-flight checks (tools, credentials, config)
#   Phase 2: Terraform state backend (S3 + DynamoDB)
#   Phase 3: Generate secrets (JWT, encryption keys)
#   Phase 4: GitHub Actions OIDC provider + IAM role
#   Phase 5: ACM certificates (ALB in ap-southeast-2, CloudFront in us-east-1)
#   Phase 6: Terraform init + apply (VPC → KMS → ECR → RDS → Redis → ECS → ALB → CDN)
#   Phase 7: Build & push Docker images to ECR
#   Phase 8: Add application secrets to Secrets Manager
#   Phase 9: Run Prisma database migration
#   Phase 10: Upload webapp to S3 + CloudFront invalidation
#   Phase 11: Health verification
#   Phase 12: Output DNS records and GitHub secrets to configure
# =============================================================================

set -euo pipefail

# Colour output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# Defaults
ENVIRONMENT="staging"
REGION="ap-southeast-2"
SKIP_TERRAFORM=false
SKIP_DEPLOY=false
DRY_RUN=false
GITHUB_REPO=""
DOMAIN=""
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TF_DIR="${PROJECT_ROOT}/infra/terraform/environments"

# Parse arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --env)
      ENVIRONMENT="$2"
      shift 2
      ;;
    --domain)
      DOMAIN="$2"
      shift 2
      ;;
    --github-repo)
      GITHUB_REPO="$2"
      shift 2
      ;;
    --skip-terraform)
      SKIP_TERRAFORM=true
      shift
      ;;
    --skip-deploy)
      SKIP_DEPLOY=true
      shift
      ;;
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    --help|-h)
      echo "Usage: $0 [OPTIONS]"
      echo ""
      echo "Options:"
      echo "  --env <staging|production>  Target environment (default: staging)"
      echo "  --domain <domain>           Base domain (e.g. clearcompliance.com.au)"
      echo "  --github-repo <owner/repo>  GitHub repo for OIDC (e.g. user/ClearCompliance)"
      echo "  --skip-terraform            Skip Terraform apply (infrastructure already exists)"
      echo "  --skip-deploy               Skip Docker build and deployment steps"
      echo "  --dry-run                   Show what would be done without executing"
      echo "  --help                      Show this help message"
      exit 0
      ;;
    *)
      echo -e "${RED}Unknown option: $1${NC}"
      exit 1
      ;;
  esac
done

# Environment-specific naming
NAME="clearcompliance-${ENVIRONMENT}"
if [ "$ENVIRONMENT" = "production" ]; then
  SHORT="prod"
else
  SHORT="staging"
fi

# =============================================================================
# Helper functions
# =============================================================================

log_phase() {
  echo ""
  echo -e "${BLUE}================================================================${NC}"
  echo -e "${BLUE}  Phase $1: $2${NC}"
  echo -e "${BLUE}================================================================${NC}"
  echo ""
}

log_step() {
  echo -e "  ${CYAN}→${NC} $1"
}

log_ok() {
  echo -e "  ${GREEN}✓${NC} $1"
}

log_warn() {
  echo -e "  ${YELLOW}!${NC} $1"
}

log_err() {
  echo -e "  ${RED}✗${NC} $1"
}

log_dry() {
  echo -e "  ${YELLOW}[DRY-RUN]${NC} $1"
}

confirm() {
  if $DRY_RUN; then return 0; fi
  echo ""
  read -r -p "  Continue? [y/N] " response
  case "$response" in
    [yY][eE][sS]|[yY]) return 0 ;;
    *) echo "Aborted."; exit 1 ;;
  esac
}

run_cmd() {
  if $DRY_RUN; then
    log_dry "$*"
    return 0
  fi
  "$@"
}

generate_secret() {
  openssl rand -hex "$1" 2>/dev/null || python3 -c "import secrets; print(secrets.token_hex($1))"
}

# =============================================================================
# FROZEN (ADR-0013): this script is no longer a deploy path. Refuse to run,
# except --dry-run, which changes nothing and is allowed for inspection.
# =============================================================================
if ! $DRY_RUN; then
  echo -e "${RED}FROZEN (ADR-0013): aws-bootstrap.sh is a frozen deploy path.${NC}" >&2
  echo "The single deploy path is Terraform staging + .github/workflows/deploy-aws.yml — see docs/operations/deployment.md section 0." >&2
  echo "One-time bootstrap (state backend, ACM certs, GitHub OIDC) is covered by deploy-aws.sh --phase 3/4/9 and infra/terraform/backend.tf.example." >&2
  exit 1
fi

# =============================================================================
# Phase 1: Pre-flight checks
# =============================================================================

log_phase "1" "Pre-flight Checks"

MISSING_TOOLS=()

# Check required tools
for tool in aws terraform docker jq openssl; do
  if command -v "$tool" &>/dev/null; then
    VERSION=$("$tool" --version 2>&1 | head -1 || echo "installed")
    log_ok "$tool: $VERSION"
  else
    log_err "$tool: NOT FOUND"
    MISSING_TOOLS+=("$tool")
  fi
done

# Check pnpm (needed for builds)
if command -v pnpm &>/dev/null; then
  log_ok "pnpm: $(pnpm --version)"
else
  log_err "pnpm: NOT FOUND"
  MISSING_TOOLS+=("pnpm")
fi

if [ ${#MISSING_TOOLS[@]} -gt 0 ]; then
  echo ""
  log_err "Missing required tools: ${MISSING_TOOLS[*]}"
  echo "  Install them and retry."
  exit 1
fi

# Check AWS credentials
log_step "Checking AWS credentials..."
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query 'Account' --output text 2>/dev/null || echo "")
if [ -z "$AWS_ACCOUNT_ID" ]; then
  log_err "AWS credentials not configured. Run 'aws configure' first."
  exit 1
fi
AWS_IDENTITY=$(aws sts get-caller-identity --query 'Arn' --output text)
log_ok "AWS Account: ${AWS_ACCOUNT_ID}"
log_ok "AWS Identity: ${AWS_IDENTITY}"
log_ok "AWS Region: ${REGION}"

# Check Docker daemon
if ! docker info &>/dev/null; then
  log_warn "Docker daemon not running. Docker builds will fail."
  if ! $SKIP_DEPLOY; then
    log_err "Start Docker or use --skip-deploy"
    exit 1
  fi
fi

# Auto-detect GitHub repo if not provided
if [ -z "$GITHUB_REPO" ]; then
  GITHUB_REPO=$(git -C "$PROJECT_ROOT" remote get-url origin 2>/dev/null | sed 's/.*github.com[:/]//' | sed 's/.git$//' || echo "")
  if [ -n "$GITHUB_REPO" ]; then
    log_ok "GitHub repo (auto-detected): ${GITHUB_REPO}"
  else
    log_warn "Could not detect GitHub repo. OIDC setup will be skipped."
  fi
else
  log_ok "GitHub repo: ${GITHUB_REPO}"
fi

# Check for existing Terraform files
if [ ! -d "${TF_DIR}/${ENVIRONMENT}" ]; then
  log_err "Terraform environment not found: ${TF_DIR}/${ENVIRONMENT}"
  exit 1
fi
log_ok "Terraform config: ${TF_DIR}/${ENVIRONMENT}"

# Prompt for domain if not set
if [ -z "$DOMAIN" ]; then
  echo ""
  read -r -p "  Enter your base domain (e.g. clearcompliance.com.au) or press Enter to skip: " DOMAIN
  if [ -z "$DOMAIN" ]; then
    log_warn "No domain provided. Certificates and DNS will be skipped."
  fi
fi

# Display plan
echo ""
echo -e "${CYAN}Bootstrap Plan:${NC}"
echo "  Environment:    ${ENVIRONMENT}"
echo "  Region:         ${REGION}"
echo "  Name prefix:    ${NAME}"
echo "  AWS Account:    ${AWS_ACCOUNT_ID}"
echo "  GitHub Repo:    ${GITHUB_REPO:-none}"
echo "  Domain:         ${DOMAIN:-none}"
echo "  Skip Terraform: ${SKIP_TERRAFORM}"
echo "  Skip Deploy:    ${SKIP_DEPLOY}"
echo "  Dry Run:        ${DRY_RUN}"

confirm

# =============================================================================
# Phase 2: Terraform State Backend
# =============================================================================

log_phase "2" "Terraform State Backend (S3 + DynamoDB)"

STATE_BUCKET="clearcompliance-terraform-state"
LOCK_TABLE="clearcompliance-terraform-locks"

# Check if S3 bucket exists
if aws s3api head-bucket --bucket "$STATE_BUCKET" 2>/dev/null; then
  log_ok "S3 state bucket already exists: ${STATE_BUCKET}"
else
  log_step "Creating S3 bucket: ${STATE_BUCKET}"
  run_cmd aws s3api create-bucket \
    --bucket "$STATE_BUCKET" \
    --region "$REGION" \
    --create-bucket-configuration LocationConstraint="$REGION"

  log_step "Enabling versioning..."
  run_cmd aws s3api put-bucket-versioning \
    --bucket "$STATE_BUCKET" \
    --versioning-configuration Status=Enabled

  log_step "Enabling encryption..."
  run_cmd aws s3api put-bucket-encryption \
    --bucket "$STATE_BUCKET" \
    --server-side-encryption-configuration \
    '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'

  log_step "Blocking public access..."
  run_cmd aws s3api put-public-access-block \
    --bucket "$STATE_BUCKET" \
    --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

  log_ok "S3 state bucket created and secured"
fi

# Check if DynamoDB table exists
if aws dynamodb describe-table --table-name "$LOCK_TABLE" --region "$REGION" &>/dev/null; then
  log_ok "DynamoDB lock table already exists: ${LOCK_TABLE}"
else
  log_step "Creating DynamoDB lock table: ${LOCK_TABLE}"
  run_cmd aws dynamodb create-table \
    --table-name "$LOCK_TABLE" \
    --attribute-definitions AttributeName=LockID,AttributeType=S \
    --key-schema AttributeName=LockID,KeyType=HASH \
    --billing-mode PAY_PER_REQUEST \
    --region "$REGION"

  log_step "Waiting for table to become active..."
  if ! $DRY_RUN; then
    aws dynamodb wait table-exists --table-name "$LOCK_TABLE" --region "$REGION"
  fi
  log_ok "DynamoDB lock table created"
fi

# =============================================================================
# Phase 3: Generate Application Secrets
# =============================================================================

log_phase "3" "Generate Application Secrets"

SECRETS_FILE=$(mktemp)
trap 'rm -f "$SECRETS_FILE"' EXIT

log_step "Generating JWT_SECRET (64 bytes)..."
JWT_SECRET=$(generate_secret 64)
log_ok "JWT_SECRET generated"

log_step "Generating EVIDENCE_SIGNING_KEY (32 bytes)..."
EVIDENCE_SIGNING_KEY=$(generate_secret 32)
log_ok "EVIDENCE_SIGNING_KEY generated"

log_step "Generating CONNECTOR_SECRET_KEY (32 bytes)..."
CONNECTOR_SECRET_KEY=$(generate_secret 32)
log_ok "CONNECTOR_SECRET_KEY generated"

# Write to temp file for later use
cat > "$SECRETS_FILE" <<EOF
JWT_SECRET=${JWT_SECRET}
EVIDENCE_SIGNING_KEY=${EVIDENCE_SIGNING_KEY}
CONNECTOR_SECRET_KEY=${CONNECTOR_SECRET_KEY}
EOF

log_ok "Secrets saved to temporary file (will be cleaned up on exit)"

# =============================================================================
# Phase 4: GitHub Actions OIDC Provider + IAM Role
# =============================================================================

log_phase "4" "GitHub Actions OIDC Provider + IAM Role"

OIDC_PROVIDER_ARN="arn:aws:iam::${AWS_ACCOUNT_ID}:oidc-provider/token.actions.githubusercontent.com"
DEPLOY_ROLE_NAME="clearcompliance-github-deploy"

if [ -z "$GITHUB_REPO" ]; then
  log_warn "No GitHub repo configured. Skipping OIDC setup."
  log_warn "You'll need to set up CI/CD credentials manually."
else
  # Check if OIDC provider exists
  if aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_PROVIDER_ARN" &>/dev/null; then
    log_ok "GitHub OIDC provider already exists"
  else
    log_step "Creating GitHub OIDC provider..."
    THUMBPRINT="6938fd4d98bab03faadb97b34396831e3780aea1"
    run_cmd aws iam create-open-id-connect-provider \
      --url "https://token.actions.githubusercontent.com" \
      --client-id-list "sts.amazonaws.com" \
      --thumbprint-list "$THUMBPRINT"
    log_ok "GitHub OIDC provider created"
  fi

  # Check if deploy role exists
  if aws iam get-role --role-name "$DEPLOY_ROLE_NAME" &>/dev/null; then
    log_ok "Deploy role already exists: ${DEPLOY_ROLE_NAME}"
  else
    log_step "Creating deploy IAM role: ${DEPLOY_ROLE_NAME}"

    TRUST_POLICY=$(cat <<POLICY
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::${AWS_ACCOUNT_ID}:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
        },
        "StringLike": {
          "token.actions.githubusercontent.com:sub": "repo:${GITHUB_REPO}:*"
        }
      }
    }
  ]
}
POLICY
)
    run_cmd aws iam create-role \
      --role-name "$DEPLOY_ROLE_NAME" \
      --assume-role-policy-document "$TRUST_POLICY" \
      --description "GitHub Actions deploy role for ClearCompliance" \
      --tags Key=Project,Value=ClearCompliance Key=ManagedBy,Value=bootstrap

    # Attach required policies
    DEPLOY_POLICY=$(cat <<POLICY
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ECR",
      "Effect": "Allow",
      "Action": [
        "ecr:GetAuthorizationToken",
        "ecr:BatchCheckLayerAvailability",
        "ecr:GetDownloadUrlForLayer",
        "ecr:BatchGetImage",
        "ecr:InitiateLayerUpload",
        "ecr:UploadLayerPart",
        "ecr:CompleteLayerUpload",
        "ecr:PutImage"
      ],
      "Resource": "*"
    },
    {
      "Sid": "ECS",
      "Effect": "Allow",
      "Action": [
        "ecs:DescribeServices",
        "ecs:DescribeTaskDefinition",
        "ecs:DescribeTasks",
        "ecs:RegisterTaskDefinition",
        "ecs:UpdateService",
        "ecs:RunTask",
        "ecs:ListTasks"
      ],
      "Resource": "*"
    },
    {
      "Sid": "IAMPassRole",
      "Effect": "Allow",
      "Action": "iam:PassRole",
      "Resource": "arn:aws:iam::${AWS_ACCOUNT_ID}:role/${NAME}-*"
    },
    {
      "Sid": "S3Webapp",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::${NAME}-webapp",
        "arn:aws:s3:::${NAME}-webapp/*"
      ]
    },
    {
      "Sid": "CloudFront",
      "Effect": "Allow",
      "Action": "cloudfront:CreateInvalidation",
      "Resource": "*"
    },
    {
      "Sid": "SecretsManager",
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue",
        "secretsmanager:UpdateSecret"
      ],
      "Resource": "arn:aws:secretsmanager:${REGION}:${AWS_ACCOUNT_ID}:secret:${NAME}-*"
    },
    {
      "Sid": "CloudWatchLogs",
      "Effect": "Allow",
      "Action": [
        "logs:GetLogEvents",
        "logs:DescribeLogStreams"
      ],
      "Resource": "arn:aws:logs:${REGION}:${AWS_ACCOUNT_ID}:log-group:/ecs/${NAME}:*"
    }
  ]
}
POLICY
)
    run_cmd aws iam put-role-policy \
      --role-name "$DEPLOY_ROLE_NAME" \
      --policy-name "ClearComplianceDeployPolicy" \
      --policy-document "$DEPLOY_POLICY"

    log_ok "Deploy role created with policies"
  fi

  DEPLOY_ROLE_ARN="arn:aws:iam::${AWS_ACCOUNT_ID}:role/${DEPLOY_ROLE_NAME}"
  log_ok "Deploy role ARN: ${DEPLOY_ROLE_ARN}"
fi

# =============================================================================
# Phase 5: ACM Certificates
# =============================================================================

log_phase "5" "ACM Certificates"

ALB_CERT_ARN=""
CF_CERT_ARN=""

if [ -z "$DOMAIN" ]; then
  log_warn "No domain configured. Running HTTP-only (no TLS)."
  log_warn "Set --domain to enable HTTPS."
else
  # Determine subdomains
  if [ "$ENVIRONMENT" = "production" ]; then
    API_DOMAIN="api.${DOMAIN}"
    APP_DOMAIN="app.${DOMAIN}"
  else
    API_DOMAIN="api.staging.${DOMAIN}"
    APP_DOMAIN="app.staging.${DOMAIN}"
  fi

  log_step "API domain: ${API_DOMAIN}"
  log_step "App domain: ${APP_DOMAIN}"

  # ALB certificate (ap-southeast-2)
  log_step "Requesting ALB certificate (${REGION})..."
  EXISTING_ALB_CERT=$(aws acm list-certificates --region "$REGION" \
    --query "CertificateSummaryList[?DomainName=='${API_DOMAIN}'].CertificateArn | [0]" \
    --output text 2>/dev/null || echo "None")

  if [ "$EXISTING_ALB_CERT" != "None" ] && [ -n "$EXISTING_ALB_CERT" ]; then
    ALB_CERT_ARN="$EXISTING_ALB_CERT"
    log_ok "ALB certificate already exists: ${ALB_CERT_ARN}"
  else
    if ! $DRY_RUN; then
      ALB_CERT_ARN=$(aws acm request-certificate \
        --region "$REGION" \
        --domain-name "$API_DOMAIN" \
        --subject-alternative-names "*.${DOMAIN}" \
        --validation-method DNS \
        --query 'CertificateArn' --output text)
      log_ok "ALB certificate requested: ${ALB_CERT_ARN}"
      log_warn "Validate via DNS — see Phase 12 output for CNAME records."
    else
      log_dry "Would request ALB certificate for ${API_DOMAIN}"
    fi
  fi

  # CloudFront certificate (must be us-east-1)
  log_step "Requesting CloudFront certificate (us-east-1)..."
  EXISTING_CF_CERT=$(aws acm list-certificates --region "us-east-1" \
    --query "CertificateSummaryList[?DomainName=='${APP_DOMAIN}'].CertificateArn | [0]" \
    --output text 2>/dev/null || echo "None")

  if [ "$EXISTING_CF_CERT" != "None" ] && [ -n "$EXISTING_CF_CERT" ]; then
    CF_CERT_ARN="$EXISTING_CF_CERT"
    log_ok "CloudFront certificate already exists: ${CF_CERT_ARN}"
  else
    if ! $DRY_RUN; then
      CF_CERT_ARN=$(aws acm request-certificate \
        --region "us-east-1" \
        --domain-name "$APP_DOMAIN" \
        --subject-alternative-names "*.${DOMAIN}" \
        --validation-method DNS \
        --query 'CertificateArn' --output text)
      log_ok "CloudFront certificate requested: ${CF_CERT_ARN}"
      log_warn "Validate via DNS — see Phase 12 output for CNAME records."
    else
      log_dry "Would request CloudFront certificate for ${APP_DOMAIN}"
    fi
  fi

  # Show DNS validation records
  if [ -n "$ALB_CERT_ARN" ] && ! $DRY_RUN; then
    echo ""
    log_step "Certificate DNS validation records:"
    sleep 3  # Wait for AWS to generate validation records

    for CERT_ARN in "$ALB_CERT_ARN" "$CF_CERT_ARN"; do
      if [ -z "$CERT_ARN" ]; then continue; fi
      CERT_REGION="$REGION"
      if [[ "$CERT_ARN" == *"us-east-1"* ]]; then CERT_REGION="us-east-1"; fi

      VALIDATION=$(aws acm describe-certificate \
        --certificate-arn "$CERT_ARN" \
        --region "$CERT_REGION" \
        --query 'Certificate.DomainValidationOptions[0]' \
        --output json 2>/dev/null || echo "{}")

      CNAME_NAME=$(echo "$VALIDATION" | jq -r '.ResourceRecord.Name // empty')
      CNAME_VALUE=$(echo "$VALIDATION" | jq -r '.ResourceRecord.Value // empty')

      if [ -n "$CNAME_NAME" ]; then
        echo "    CNAME: ${CNAME_NAME} → ${CNAME_VALUE}"
      fi
    done

    echo ""
    log_warn "Add the CNAME records above to your DNS, then wait for validation."
    log_warn "Run: aws acm wait certificate-validated --certificate-arn <ARN> --region <REGION>"
    echo ""
    read -r -p "  Have you added the DNS records? Waiting for validation... [press Enter to continue, or Ctrl+C to exit and return later] "
  fi
fi

# =============================================================================
# Phase 6: Terraform Init + Apply
# =============================================================================

log_phase "6" "Terraform Init + Apply"

if $SKIP_TERRAFORM; then
  log_warn "Skipping Terraform (--skip-terraform flag set)"
else
  TF_ENV_DIR="${TF_DIR}/${ENVIRONMENT}"

  # Enable the S3 backend by uncommenting the backend block
  log_step "Enabling S3 backend in Terraform config..."
  if ! $DRY_RUN; then
    MAIN_TF="${TF_ENV_DIR}/main.tf"
    if grep -q '# backend "s3"' "$MAIN_TF"; then
      # Create a backend.tf file instead of modifying main.tf
      cat > "${TF_ENV_DIR}/backend.tf" <<BACKEND
terraform {
  backend "s3" {
    bucket         = "${STATE_BUCKET}"
    key            = "${ENVIRONMENT}/terraform.tfstate"
    region         = "${REGION}"
    encrypt        = true
    dynamodb_table = "${LOCK_TABLE}"
  }
}
BACKEND
      log_ok "Created backend.tf with S3 configuration"
    else
      log_ok "Backend already configured"
    fi
  fi

  # Build tfvars
  TFVARS_FILE="${TF_ENV_DIR}/bootstrap.auto.tfvars"
  log_step "Generating Terraform variables..."
  if ! $DRY_RUN; then
    {
      echo "# Auto-generated by aws-bootstrap.sh on $(date -u +%Y-%m-%dT%H:%M:%SZ)"
      echo "aws_region = \"${REGION}\""
      if [ -n "$ALB_CERT_ARN" ]; then
        echo "certificate_arn = \"${ALB_CERT_ARN}\""
      fi
      if [ -n "$CF_CERT_ARN" ]; then
        echo "cloudfront_certificate_arn = \"${CF_CERT_ARN}\""
      fi
      if [ -n "$DOMAIN" ]; then
        if [ "$ENVIRONMENT" = "production" ]; then
          echo "webapp_domain_names = [\"app.${DOMAIN}\"]"
          echo "cors_origin = \"https://app.${DOMAIN}\""
        else
          echo "webapp_domain_names = [\"app.staging.${DOMAIN}\"]"
          echo "cors_origin = \"https://app.staging.${DOMAIN}\""
        fi
      fi
    } > "$TFVARS_FILE"
    log_ok "Generated ${TFVARS_FILE}"
  fi

  # Terraform init
  log_step "Running terraform init..."
  run_cmd terraform -chdir="$TF_ENV_DIR" init

  # Terraform plan
  log_step "Running terraform plan..."
  run_cmd terraform -chdir="$TF_ENV_DIR" plan -out=tfplan

  if ! $DRY_RUN; then
    echo ""
    log_warn "Review the plan above carefully."
    confirm

    # Terraform apply
    log_step "Running terraform apply..."
    terraform -chdir="$TF_ENV_DIR" apply tfplan

    # Capture outputs
    log_step "Capturing Terraform outputs..."
    ECR_URL=$(terraform -chdir="$TF_ENV_DIR" output -raw ecr_repository_url 2>/dev/null || echo "")
    ALB_DNS=$(terraform -chdir="$TF_ENV_DIR" output -raw alb_dns_name 2>/dev/null || echo "")
    CF_DOMAIN=$(terraform -chdir="$TF_ENV_DIR" output -raw cloudfront_domain 2>/dev/null || echo "")
    CF_DIST_ID=$(terraform -chdir="$TF_ENV_DIR" output -raw cloudfront_distribution_id 2>/dev/null || echo "")
    S3_BUCKET=$(terraform -chdir="$TF_ENV_DIR" output -raw s3_webapp_bucket 2>/dev/null || echo "")
    APP_SECRET_ARN=$(terraform -chdir="$TF_ENV_DIR" output -raw app_secret_arn 2>/dev/null || echo "")
    ECS_CLUSTER=$(terraform -chdir="$TF_ENV_DIR" output -raw ecs_cluster_name 2>/dev/null || echo "")
    ECS_SERVICE=$(terraform -chdir="$TF_ENV_DIR" output -raw ecs_service_name 2>/dev/null || echo "")
    RDS_SECRET_ARN=$(terraform -chdir="$TF_ENV_DIR" output -raw rds_secret_arn 2>/dev/null || echo "")

    log_ok "Infrastructure provisioned successfully"
  fi
fi

# Fall back to naming conventions if Terraform outputs not captured
ECR_URL="${ECR_URL:-${AWS_ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com/${NAME}/api-gateway}"
ECS_CLUSTER="${ECS_CLUSTER:-${NAME}-cluster}"
ECS_SERVICE="${ECS_SERVICE:-${NAME}-api}"
S3_BUCKET="${S3_BUCKET:-${NAME}-webapp}"

# =============================================================================
# Phase 7: Build & Push Docker Images
# =============================================================================

log_phase "7" "Build & Push Docker Images"

if $SKIP_DEPLOY; then
  log_warn "Skipping Docker build (--skip-deploy flag set)"
else
  IMAGE_TAG=$(git -C "$PROJECT_ROOT" rev-parse --short HEAD 2>/dev/null || echo "latest")

  # Login to ECR
  log_step "Logging in to ECR..."
  run_cmd aws ecr get-login-password --region "$REGION" | \
    docker login --username AWS --password-stdin "${AWS_ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com"

  # Build API Gateway image
  log_step "Building API Gateway image (tag: ${IMAGE_TAG})..."
  run_cmd docker build \
    -t "${ECR_URL}:${IMAGE_TAG}" \
    -t "${ECR_URL}:latest" \
    -f "${PROJECT_ROOT}/apps/api-gateway/Dockerfile" \
    "$PROJECT_ROOT"

  log_step "Pushing API Gateway image..."
  run_cmd docker push "${ECR_URL}:${IMAGE_TAG}"
  run_cmd docker push "${ECR_URL}:latest"
  log_ok "API Gateway image pushed: ${ECR_URL}:${IMAGE_TAG}"

  # Build Webapp
  log_step "Building webapp..."
  if [ -n "$DOMAIN" ]; then
    if [ "$ENVIRONMENT" = "production" ]; then
      VITE_API_URL="https://api.${DOMAIN}"
    else
      VITE_API_URL="https://api.staging.${DOMAIN}"
    fi
  elif [ -n "${ALB_DNS:-}" ]; then
    VITE_API_URL="http://${ALB_DNS}"
  else
    VITE_API_URL="/api"
  fi

  run_cmd bash -c "cd '${PROJECT_ROOT}' && \
    pnpm --filter @clearcompliance/shared build && \
    VITE_API_URL='${VITE_API_URL}' pnpm --filter @clearcompliance/webapp build"
  log_ok "Webapp built with VITE_API_URL=${VITE_API_URL}"
fi

# =============================================================================
# Phase 8: Application Secrets in Secrets Manager
# =============================================================================

log_phase "8" "Application Secrets in Secrets Manager"

APP_SECRET_ARN="${APP_SECRET_ARN:-}"

if [ -z "$APP_SECRET_ARN" ]; then
  # Find it by name prefix
  APP_SECRET_ARN=$(aws secretsmanager list-secrets \
    --filters Key=name,Values="${NAME}-app" \
    --query 'SecretList[0].ARN' --output text 2>/dev/null || echo "None")
fi

if [ "$APP_SECRET_ARN" = "None" ] || [ -z "$APP_SECRET_ARN" ]; then
  log_warn "App secret not found. Terraform may not have run yet."
  log_warn "Secrets will need to be added manually."
else
  log_step "Updating application secrets in Secrets Manager..."
  APP_SECRETS=$(jq -n \
    --arg jwt "$JWT_SECRET" \
    --arg evidence "$EVIDENCE_SIGNING_KEY" \
    --arg connector "$CONNECTOR_SECRET_KEY" \
    '{
      JWT_SECRET: $jwt,
      EVIDENCE_SIGNING_KEY: $evidence,
      CONNECTOR_SECRET_KEY: $connector
    }')

  # Merge with existing secret (keeps ENCRYPTION_KEY from Terraform)
  if ! $DRY_RUN; then
    EXISTING_SECRET=$(aws secretsmanager get-secret-value \
      --secret-id "$APP_SECRET_ARN" \
      --query 'SecretString' --output text 2>/dev/null || echo "{}")

    MERGED_SECRET=$(echo "$EXISTING_SECRET" | jq --argjson new "$APP_SECRETS" '. + $new')

    aws secretsmanager update-secret \
      --secret-id "$APP_SECRET_ARN" \
      --secret-string "$MERGED_SECRET"

    log_ok "Application secrets updated in Secrets Manager"
    log_ok "  Keys: JWT_SECRET, EVIDENCE_SIGNING_KEY, CONNECTOR_SECRET_KEY, ENCRYPTION_KEY"
  else
    log_dry "Would update secret: ${APP_SECRET_ARN}"
  fi
fi

# =============================================================================
# Phase 9: Database Migration
# =============================================================================

log_phase "9" "Database Migration"

if $SKIP_DEPLOY; then
  log_warn "Skipping migration (--skip-deploy flag set)"
else
  log_step "Running Prisma migration via ECS run-task..."

  if ! $DRY_RUN; then
    # Get network config from ECS service
    NETWORK_CONFIG=$(aws ecs describe-services \
      --cluster "$ECS_CLUSTER" \
      --services "$ECS_SERVICE" \
      --query 'services[0].networkConfiguration' \
      --output json 2>/dev/null || echo "")

    if [ -z "$NETWORK_CONFIG" ] || [ "$NETWORK_CONFIG" = "null" ]; then
      log_warn "ECS service not yet running. Migration will run on first deployment."
      log_warn "Run this manually later:"
      echo "    ./scripts/deploy/migrate.sh ${ENVIRONMENT}"
    else
      SUBNETS=$(echo "$NETWORK_CONFIG" | jq -r '.awsvpcConfiguration.subnets | join(",")')
      SECURITY_GROUPS=$(echo "$NETWORK_CONFIG" | jq -r '.awsvpcConfiguration.securityGroups | join(",")')

      TASK_ARN=$(aws ecs run-task \
        --cluster "$ECS_CLUSTER" \
        --task-definition "${NAME}-api" \
        --launch-type FARGATE \
        --network-configuration "awsvpcConfiguration={subnets=[$SUBNETS],securityGroups=[$SECURITY_GROUPS],assignPublicIp=DISABLED}" \
        --overrides '{
          "containerOverrides": [{
            "name": "api-gateway",
            "command": ["npx", "prisma", "migrate", "deploy", "--schema", "/app/infra/prisma/schema.prisma"]
          }]
        }' \
        --query 'tasks[0].taskArn' \
        --output text)

      log_step "Migration task: ${TASK_ARN}"
      log_step "Waiting for migration to complete..."

      aws ecs wait tasks-stopped --cluster "$ECS_CLUSTER" --tasks "$TASK_ARN"

      EXIT_CODE=$(aws ecs describe-tasks \
        --cluster "$ECS_CLUSTER" \
        --tasks "$TASK_ARN" \
        --query 'tasks[0].containers[0].exitCode' \
        --output text)

      if [ "$EXIT_CODE" = "0" ]; then
        log_ok "Database migration completed successfully"
      else
        log_err "Migration failed with exit code: ${EXIT_CODE}"
        log_err "Check CloudWatch logs: /ecs/${NAME}"
        exit 1
      fi
    fi
  else
    log_dry "Would run Prisma migration via ECS run-task"
  fi
fi

# =============================================================================
# Phase 10: Upload Webapp to S3 + CloudFront Invalidation
# =============================================================================

log_phase "10" "Upload Webapp to S3 + CloudFront Invalidation"

if $SKIP_DEPLOY; then
  log_warn "Skipping webapp upload (--skip-deploy flag set)"
else
  WEBAPP_DIST="${PROJECT_ROOT}/apps/webapp/dist"

  if [ ! -d "$WEBAPP_DIST" ]; then
    log_err "Webapp dist not found at ${WEBAPP_DIST}"
    log_err "Build the webapp first or remove --skip-deploy"
    exit 1
  fi

  log_step "Syncing webapp to S3: ${S3_BUCKET}"

  # Static assets with long cache
  run_cmd aws s3 sync "$WEBAPP_DIST" "s3://${S3_BUCKET}/" \
    --delete \
    --cache-control "public, max-age=31536000, immutable" \
    --exclude "*.html" \
    --exclude "*.json" \
    --exclude "*.webmanifest" \
    --exclude "sw.js" \
    --exclude "workbox-*.js"

  # HTML, JSON, manifest, service worker — short/no cache
  run_cmd aws s3 sync "$WEBAPP_DIST" "s3://${S3_BUCKET}/" \
    --cache-control "public, max-age=300" \
    --include "*.html" \
    --include "*.json" \
    --include "*.webmanifest"

  # Service worker files — must never be cached
  for SW_FILE in sw.js; do
    if [ -f "${WEBAPP_DIST}/${SW_FILE}" ]; then
      run_cmd aws s3 cp "${WEBAPP_DIST}/${SW_FILE}" "s3://${S3_BUCKET}/${SW_FILE}" \
        --cache-control "no-cache, no-store, must-revalidate"
    fi
  done
  for WB_FILE in "${WEBAPP_DIST}"/workbox-*.js; do
    if [ -f "$WB_FILE" ]; then
      run_cmd aws s3 cp "$WB_FILE" "s3://${S3_BUCKET}/$(basename "$WB_FILE")" \
        --cache-control "no-cache, no-store, must-revalidate"
    fi
  done

  log_ok "Webapp uploaded to S3"

  # CloudFront invalidation
  CF_DIST_ID="${CF_DIST_ID:-}"
  if [ -z "$CF_DIST_ID" ]; then
    CF_DIST_ID=$(aws cloudfront list-distributions \
      --query "DistributionList.Items[?Origins.Items[?Id=='s3-webapp' && contains(DomainName, '${S3_BUCKET}')]].Id | [0]" \
      --output text 2>/dev/null || echo "None")
  fi

  if [ -n "$CF_DIST_ID" ] && [ "$CF_DIST_ID" != "None" ]; then
    log_step "Invalidating CloudFront cache (${CF_DIST_ID})..."
    run_cmd aws cloudfront create-invalidation \
      --distribution-id "$CF_DIST_ID" \
      --paths "/index.html" "/manifest.webmanifest" "/sw.js"
    log_ok "CloudFront invalidation created"
  else
    log_warn "No CloudFront distribution found. Skipping invalidation."
  fi
fi

# =============================================================================
# Phase 11: Health Verification
# =============================================================================

log_phase "11" "Health Verification"

if $SKIP_DEPLOY || $DRY_RUN; then
  log_warn "Skipping health checks (deploy was skipped or dry-run mode)"
else
  log_step "Waiting 30s for services to stabilise..."
  sleep 30

  log_step "Running health verification..."
  if bash "${PROJECT_ROOT}/scripts/verify-aws.sh" "$ENVIRONMENT"; then
    log_ok "All health checks passed"
  else
    log_warn "Some health checks failed. Review output above."
  fi
fi

# =============================================================================
# Phase 12: Output Summary
# =============================================================================

log_phase "12" "Bootstrap Complete — Next Steps"

echo -e "${GREEN}================================================================${NC}"
echo -e "${GREEN}  Infrastructure provisioned successfully!${NC}"
echo -e "${GREEN}================================================================${NC}"
echo ""

# DNS records
if [ -n "$DOMAIN" ]; then
  echo -e "${CYAN}DNS Records to Configure:${NC}"
  echo ""
  if [ "$ENVIRONMENT" = "production" ]; then
    echo "  api.${DOMAIN}     → CNAME → ${ALB_DNS:-<ALB DNS from Terraform output>}"
    echo "  app.${DOMAIN}     → CNAME → ${CF_DOMAIN:-<CloudFront domain from Terraform output>}"
  else
    echo "  api.staging.${DOMAIN} → CNAME → ${ALB_DNS:-<ALB DNS from Terraform output>}"
    echo "  app.staging.${DOMAIN} → CNAME → ${CF_DOMAIN:-<CloudFront domain from Terraform output>}"
  fi
  echo ""
fi

# GitHub secrets
if [ -n "$GITHUB_REPO" ]; then
  echo -e "${CYAN}GitHub Repository Secrets to Configure:${NC}"
  echo ""
  echo "  Go to: https://github.com/${GITHUB_REPO}/settings/secrets/actions"
  echo ""
  echo "  AWS_DEPLOY_ROLE_ARN          = arn:aws:iam::${AWS_ACCOUNT_ID}:role/${DEPLOY_ROLE_NAME}"
  echo "  ECR_REPO_API                 = ${NAME}/api-gateway"
  echo "  CLOUDFRONT_DISTRIBUTION_ID   = ${CF_DIST_ID:-<from Terraform output>}"
  echo "  SLACK_WEBHOOK_URL            = <your Slack webhook URL>"
  echo ""
  echo -e "${CYAN}GitHub Repository Variables:${NC}"
  echo ""
  echo "  Go to: https://github.com/${GITHUB_REPO}/settings/variables/actions"
  echo ""
  if [ -n "$DOMAIN" ]; then
    if [ "$ENVIRONMENT" = "production" ]; then
      echo "  VITE_API_URL    = https://api.${DOMAIN}"
      echo "  API_URL         = https://api.${DOMAIN}"
      echo "  WEBAPP_URL      = https://app.${DOMAIN}"
    else
      echo "  VITE_API_URL    = https://api.staging.${DOMAIN}"
      echo "  API_URL         = https://api.staging.${DOMAIN}"
      echo "  WEBAPP_URL      = https://app.staging.${DOMAIN}"
    fi
  else
    echo "  VITE_API_URL    = http://${ALB_DNS:-<ALB DNS>}"
    echo "  API_URL         = http://${ALB_DNS:-<ALB DNS>}"
    echo "  WEBAPP_URL      = http://${CF_DOMAIN:-<CloudFront domain>}"
  fi
  echo ""
fi

# Manual secrets reminder
echo -e "${CYAN}Optional: Add to Secrets Manager (${APP_SECRET_ARN:-${NAME}-app-*}):${NC}"
echo ""
echo "  ANTHROPIC_API_KEY     = <your Claude API key, for AI features>"
echo "  SENTRY_DSN            = <your Sentry DSN, for error tracking>"
echo ""

# Quick commands
echo -e "${CYAN}Useful Commands:${NC}"
echo ""
echo "  Verify health:    ./scripts/verify-aws.sh ${ENVIRONMENT}"
echo "  Deploy:           via .github/workflows/deploy-aws.yml (single deploy path, ADR-0013)"
echo "  Run migration:    via the deploy-aws.yml 'migrate' job (ECS run-task)"
echo "  Rollback:         redeploy the previous image tag via deploy-aws.yml"
echo "  View API logs:    aws logs tail /ecs/${NAME} --follow --region ${REGION}"
echo "  Terraform plan:   terraform -chdir=infra/terraform/environments/${ENVIRONMENT} plan"
echo ""

# Cost estimate
if [ "$ENVIRONMENT" = "production" ]; then
  echo -e "${CYAN}Estimated Monthly Cost:${NC}  ~\$280-350/mo"
  echo "  RDS r6g.large Multi-AZ: ~\$140  |  ECS (2x 1vCPU/2GB): ~\$70"
  echo "  Redis r6g.large 2-node: ~\$90   |  NAT 3x + ALB + S3/CF: ~\$50"
else
  echo -e "${CYAN}Estimated Monthly Cost:${NC}  ~\$65-90/mo"
  echo "  RDS t4g.micro: ~\$15   |  ECS (1x 0.5vCPU/1GB): ~\$18"
  echo "  Redis t4g.micro: ~\$12 |  NAT 1x + ALB + S3/CF: ~\$25"
fi

echo ""
echo -e "${GREEN}Done!${NC}"
