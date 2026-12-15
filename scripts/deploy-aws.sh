#!/usr/bin/env bash
# =============================================================================
# ClearCompliance AWS Deployment Script
# =============================================================================
#
# FROZEN AS A DEPLOY PATH — 2026-11-29 (ADR-0013: One Deploy Path).
# The single deploy path is Terraform staging + .github/workflows/deploy-aws.yml
# (see docs/operations/deployment.md section 0). This script refuses to run
# its deploy phases (5-8, 10) and full runs. Only the one-time bootstrap
# phases remain permitted: 1 (prereqs), 2 (config), 3 (state backend),
# 4 (ACM certs), 9 (GitHub OIDC) — because the single path has no other
# bootstrap tooling. Run those with: ./scripts/deploy-aws.sh --phase N --env staging
# To unfreeze, follow the procedure in docs/adr/0013-single-deploy-path.md.
#
# Automates the full AWS deployment for ClearCompliance:
#   Phase 1:  Prerequisites check
#   Phase 2:  Configuration (interactive prompts)
#   Phase 3:  Terraform state backend (S3 + DynamoDB)
#   Phase 4:  ACM certificates (ALB + CloudFront)
#   Phase 5:  Terraform infrastructure provisioning
#   Phase 6:  Build & push Docker images / webapp to S3
#   Phase 7:  Database migration (Prisma via ECS run-task)
#   Phase 8:  Deploy application (ECS + CloudFront invalidation)
#   Phase 9:  GitHub OIDC setup (IAM role + GitHub secrets)
#   Phase 10: Smoke tests & summary
#
# Usage:
#   ./scripts/deploy-aws.sh                          # Full deploy (interactive)
#   ./scripts/deploy-aws.sh --env staging             # Specify environment
#   ./scripts/deploy-aws.sh --phase 3                 # Run single phase
#   ./scripts/deploy-aws.sh --phase 5 --env production
#   ./scripts/deploy-aws.sh --dry-run                 # Preview without executing
#   ./scripts/deploy-aws.sh --help
#
# Prerequisites:
#   aws, terraform, docker, jq, gh, node, pnpm
#   AWS CLI configured with ap-southeast-2 region
#
# Idempotent: safe to re-run. Each phase checks before creating resources.
# =============================================================================

set -euo pipefail

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
readonly SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
readonly CONFIG_FILE="$PROJECT_ROOT/.deploy-config.env"
readonly AWS_REGION="ap-southeast-2"
readonly CLOUDFRONT_CERT_REGION="us-east-1"
readonly STATE_BUCKET="clearcompliance-terraform-state"
readonly LOCK_TABLE="clearcompliance-terraform-locks"
readonly GITHUB_REPO_DEFAULT="matthewdau85/ClearCompliance"
readonly IMAGE_TAG="$(git -C "$PROJECT_ROOT" rev-parse --short HEAD 2>/dev/null || echo "latest")"

# ---------------------------------------------------------------------------
# Color helpers
# ---------------------------------------------------------------------------
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m' # No Color

info()    { echo -e "${BLUE}[INFO]${NC}  $*"; }
success() { echo -e "${GREEN}[OK]${NC}    $*"; }
warn()    { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error()   { echo -e "${RED}[ERROR]${NC} $*" >&2; }
header()  { echo -e "\n${BOLD}${CYAN}======================================================================${NC}"; \
            echo -e "${BOLD}${CYAN}  $*${NC}"; \
            echo -e "${BOLD}${CYAN}======================================================================${NC}\n"; }
step()    { echo -e "  ${BLUE}-->  $*${NC}"; }

die() { error "$@"; exit 1; }

# ---------------------------------------------------------------------------
# Global state
# ---------------------------------------------------------------------------
DRY_RUN=false
DEPLOY_ENV=""
SINGLE_PHASE=""
WEBAPP_DOMAIN=""
API_DOMAIN=""
GITHUB_REPO=""

# Terraform outputs captured in phase 5
TF_ALB_DNS=""
TF_CF_DOMAIN=""
TF_CF_DIST_ID=""
TF_ECR_URL=""
TF_ECS_CLUSTER=""
TF_ECS_SERVICE=""
TF_S3_BUCKET=""

# ---------------------------------------------------------------------------
# CLI argument parsing
# ---------------------------------------------------------------------------
usage() {
    cat <<'USAGE'
Usage: deploy-aws.sh [OPTIONS]

Options:
  --env staging|production    Target environment (prompted if omitted)
  --phase N                   Run only phase N (1-10)
  --dry-run                   Show what would happen without executing
  --help                      Show this help message

Phases:
   1  Prerequisites check
   2  Configuration (interactive prompts)
   3  Terraform state backend (S3 + DynamoDB)
   4  ACM certificates
   5  Terraform infrastructure
   6  Build & push Docker images
   7  Database migration
   8  Deploy application
   9  GitHub OIDC setup
  10  Smoke tests & summary

Examples:
  ./scripts/deploy-aws.sh --env staging
  ./scripts/deploy-aws.sh --phase 5 --env production
  ./scripts/deploy-aws.sh --dry-run --env staging
USAGE
    exit 0
}

parse_args() {
    while [[ $# -gt 0 ]]; do
        case "$1" in
            --env)
                DEPLOY_ENV="$2"
                if [[ "$DEPLOY_ENV" != "staging" && "$DEPLOY_ENV" != "production" ]]; then
                    die "Environment must be 'staging' or 'production', got: $DEPLOY_ENV"
                fi
                shift 2
                ;;
            --phase)
                SINGLE_PHASE="$2"
                if ! [[ "$SINGLE_PHASE" =~ ^([1-9]|10)$ ]]; then
                    die "Phase must be 1-10, got: $SINGLE_PHASE"
                fi
                shift 2
                ;;
            --dry-run)
                DRY_RUN=true
                shift
                ;;
            --help|-h)
                usage
                ;;
            *)
                die "Unknown option: $1 (try --help)"
                ;;
        esac
    done
}

# ---------------------------------------------------------------------------
# Dry-run wrapper: executes command only when not in dry-run mode
# ---------------------------------------------------------------------------
run() {
    if $DRY_RUN; then
        echo -e "  ${YELLOW}[DRY-RUN]${NC} $*"
        return 0
    fi
    "$@"
}

# ---------------------------------------------------------------------------
# Helper: prompt with default
# ---------------------------------------------------------------------------
prompt() {
    local var_name="$1"
    local prompt_text="$2"
    local default_val="${3:-}"

    local display_default=""
    if [[ -n "$default_val" ]]; then
        display_default=" [${default_val}]"
    fi

    local answer
    read -rp "  ${prompt_text}${display_default}: " answer
    answer="${answer:-$default_val}"
    eval "$var_name=\"$answer\""
}

# ---------------------------------------------------------------------------
# Helper: load saved configuration
# ---------------------------------------------------------------------------
load_config() {
    if [[ -f "$CONFIG_FILE" ]]; then
        info "Loading saved config from $CONFIG_FILE"
        # shellcheck disable=SC1090
        source "$CONFIG_FILE"
        DEPLOY_ENV="${DEPLOY_ENV:-${SAVED_ENV:-}}"
        WEBAPP_DOMAIN="${WEBAPP_DOMAIN:-${SAVED_WEBAPP_DOMAIN:-}}"
        API_DOMAIN="${API_DOMAIN:-${SAVED_API_DOMAIN:-}}"
        GITHUB_REPO="${GITHUB_REPO:-${SAVED_GITHUB_REPO:-$GITHUB_REPO_DEFAULT}}"
    fi
}

# ---------------------------------------------------------------------------
# Helper: save configuration for re-runs
# ---------------------------------------------------------------------------
save_config() {
    cat > "$CONFIG_FILE" <<EOF
# ClearCompliance deployment configuration
# Generated on $(date -u +"%Y-%m-%dT%H:%M:%SZ")
SAVED_ENV="${DEPLOY_ENV}"
SAVED_WEBAPP_DOMAIN="${WEBAPP_DOMAIN}"
SAVED_API_DOMAIN="${API_DOMAIN}"
SAVED_GITHUB_REPO="${GITHUB_REPO}"
EOF
    success "Config saved to $CONFIG_FILE"
}

# ---------------------------------------------------------------------------
# Helper: resolve environment name prefix used in Terraform resources
# ---------------------------------------------------------------------------
env_prefix() {
    if [[ "$DEPLOY_ENV" == "production" ]]; then
        echo "clearcompliance-prod"
    else
        echo "clearcompliance-staging"
    fi
}

# ---------------------------------------------------------------------------
# Helper: Terraform directory for the selected environment
# ---------------------------------------------------------------------------
tf_dir() {
    echo "$PROJECT_ROOT/infra/terraform/environments/$DEPLOY_ENV"
}

# ---------------------------------------------------------------------------
# Helper: load Terraform outputs into shell variables
# ---------------------------------------------------------------------------
load_tf_outputs() {
    local dir
    dir="$(tf_dir)"
    if [[ ! -f "$dir/terraform.tfstate" ]] && ! terraform -chdir="$dir" state list &>/dev/null; then
        warn "No Terraform state found -- skipping output loading"
        return 0
    fi

    info "Loading Terraform outputs..."
    local outputs
    outputs="$(terraform -chdir="$dir" output -json 2>/dev/null || echo "{}")"

    TF_ALB_DNS="$(echo "$outputs" | jq -r '.alb_dns_name.value // empty' 2>/dev/null || true)"
    TF_CF_DOMAIN="$(echo "$outputs" | jq -r '.cloudfront_domain.value // empty' 2>/dev/null || true)"
    TF_CF_DIST_ID="$(echo "$outputs" | jq -r '.cloudfront_distribution_id.value // empty' 2>/dev/null || true)"
    TF_ECR_URL="$(echo "$outputs" | jq -r '.ecr_repository_url.value // empty' 2>/dev/null || true)"
    TF_ECS_CLUSTER="$(echo "$outputs" | jq -r '.ecs_cluster_name.value // empty' 2>/dev/null || true)"
    TF_ECS_SERVICE="$(echo "$outputs" | jq -r '.ecs_service_name.value // empty' 2>/dev/null || true)"
    TF_S3_BUCKET="$(echo "$outputs" | jq -r '.s3_webapp_bucket.value // empty' 2>/dev/null || true)"

    if [[ -n "$TF_ALB_DNS" ]]; then
        success "Terraform outputs loaded"
    fi
}

# =============================================================================
# PHASE 1: Prerequisites Check
# =============================================================================
phase_1_prerequisites() {
    header "Phase 1: Prerequisites Check"

    local missing=0

    # Required CLI tools
    local tools=("aws" "terraform" "docker" "jq" "gh" "node" "pnpm")
    for tool in "${tools[@]}"; do
        if command -v "$tool" &>/dev/null; then
            local ver
            case "$tool" in
                aws)       ver="$(aws --version 2>&1 | head -1)" ;;
                terraform) ver="$(terraform version -json 2>/dev/null | jq -r '.terraform_version' 2>/dev/null || terraform version | head -1)" ;;
                docker)    ver="$(docker --version 2>/dev/null)" ;;
                jq)        ver="$(jq --version 2>/dev/null)" ;;
                gh)        ver="$(gh version 2>/dev/null | head -1)" ;;
                node)      ver="$(node --version 2>/dev/null)" ;;
                pnpm)      ver="$(pnpm --version 2>/dev/null)" ;;
            esac
            success "$tool  --  $ver"
        else
            error "$tool is not installed"
            missing=$((missing + 1))
        fi
    done

    if [[ $missing -gt 0 ]]; then
        die "Missing $missing prerequisite(s). Install them and re-run."
    fi

    # AWS CLI configuration check
    step "Verifying AWS credentials..."
    local identity
    if $DRY_RUN; then
        echo -e "  ${YELLOW}[DRY-RUN]${NC} aws sts get-caller-identity"
    else
        identity="$(aws sts get-caller-identity --region "$AWS_REGION" --output json 2>/dev/null)" \
            || die "AWS CLI is not configured. Run 'aws configure' first."

        local account_id arn
        account_id="$(echo "$identity" | jq -r '.Account')"
        arn="$(echo "$identity" | jq -r '.Arn')"

        success "AWS Account:  $account_id"
        success "IAM ARN:      $arn"
    fi

    # Validate default region
    step "Checking AWS region..."
    local configured_region
    configured_region="$(aws configure get region 2>/dev/null || echo "")"
    if [[ -n "$configured_region" && "$configured_region" != "$AWS_REGION" ]]; then
        warn "Default region is '$configured_region', but this script uses $AWS_REGION"
        warn "All commands will explicitly use --region $AWS_REGION"
    fi
    success "Target region: $AWS_REGION (ap-southeast-2 / Sydney)"

    # Docker daemon check
    step "Checking Docker daemon..."
    if ! $DRY_RUN; then
        docker info &>/dev/null || die "Docker daemon is not running. Start Docker and re-run."
        success "Docker daemon is running"
    fi

    echo ""
    success "All prerequisites satisfied"
}

# =============================================================================
# PHASE 2: Configuration
# =============================================================================
phase_2_configuration() {
    header "Phase 2: Configuration"

    load_config

    # Environment
    if [[ -z "$DEPLOY_ENV" ]]; then
        echo ""
        echo "  Select target environment:"
        echo "    1) staging    (~\$108/month)"
        echo "    2) production (~\$512/month)"
        echo ""
        local choice
        read -rp "  Enter 1 or 2: " choice
        case "$choice" in
            1|staging)    DEPLOY_ENV="staging" ;;
            2|production) DEPLOY_ENV="production" ;;
            *)            die "Invalid choice: $choice" ;;
        esac
    fi
    success "Environment: $DEPLOY_ENV"

    # Domain names
    echo ""
    info "Domain configuration (leave blank to use default AWS endpoints)"
    prompt WEBAPP_DOMAIN "Webapp domain (e.g. app.clearcompliance.com.au)" "$WEBAPP_DOMAIN"
    prompt API_DOMAIN    "API domain    (e.g. api.clearcompliance.com.au)" "$API_DOMAIN"

    if [[ -n "$WEBAPP_DOMAIN" ]]; then
        success "Webapp domain: $WEBAPP_DOMAIN"
    else
        info "Webapp: CloudFront default domain (no custom domain)"
    fi

    if [[ -n "$API_DOMAIN" ]]; then
        success "API domain: $API_DOMAIN"
    else
        info "API: ALB default DNS (no custom domain)"
    fi

    # GitHub repo
    echo ""
    prompt GITHUB_REPO "GitHub repository" "${GITHUB_REPO:-$GITHUB_REPO_DEFAULT}"
    success "GitHub repo: $GITHUB_REPO"

    # Save for re-runs
    save_config

    echo ""
    info "Configuration summary:"
    echo "  Environment:   $DEPLOY_ENV"
    echo "  Webapp domain: ${WEBAPP_DOMAIN:-<default CloudFront>}"
    echo "  API domain:    ${API_DOMAIN:-<default ALB DNS>}"
    echo "  GitHub repo:   $GITHUB_REPO"
    echo "  Image tag:     $IMAGE_TAG"
    echo ""

    if ! $DRY_RUN; then
        read -rp "  Continue? (y/N): " confirm
        [[ "$confirm" =~ ^[Yy]$ ]] || die "Aborted by user"
    fi
}

# =============================================================================
# PHASE 3: Terraform State Backend
# =============================================================================
phase_3_state_backend() {
    header "Phase 3: Terraform State Backend Setup"

    # ---- S3 Bucket ----
    step "Checking S3 state bucket: $STATE_BUCKET"
    if aws s3api head-bucket --bucket "$STATE_BUCKET" --region "$AWS_REGION" 2>/dev/null; then
        success "S3 bucket already exists: $STATE_BUCKET"
    else
        info "Creating S3 bucket: $STATE_BUCKET"
        run aws s3api create-bucket \
            --bucket "$STATE_BUCKET" \
            --region "$AWS_REGION" \
            --create-bucket-configuration LocationConstraint="$AWS_REGION"

        step "Enabling versioning..."
        run aws s3api put-bucket-versioning \
            --bucket "$STATE_BUCKET" \
            --region "$AWS_REGION" \
            --versioning-configuration Status=Enabled

        step "Enabling server-side encryption (AES256)..."
        run aws s3api put-bucket-encryption \
            --bucket "$STATE_BUCKET" \
            --region "$AWS_REGION" \
            --server-side-encryption-configuration \
            '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"},"BucketKeyEnabled":true}]}'

        step "Blocking public access..."
        run aws s3api put-public-access-block \
            --bucket "$STATE_BUCKET" \
            --region "$AWS_REGION" \
            --public-access-block-configuration \
            "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"

        success "S3 state bucket created and configured"
    fi

    # ---- DynamoDB Lock Table ----
    step "Checking DynamoDB lock table: $LOCK_TABLE"
    if aws dynamodb describe-table --table-name "$LOCK_TABLE" --region "$AWS_REGION" &>/dev/null; then
        success "DynamoDB table already exists: $LOCK_TABLE"
    else
        info "Creating DynamoDB table: $LOCK_TABLE"
        run aws dynamodb create-table \
            --table-name "$LOCK_TABLE" \
            --attribute-definitions AttributeName=LockID,AttributeType=S \
            --key-schema AttributeName=LockID,KeyType=HASH \
            --billing-mode PAY_PER_REQUEST \
            --region "$AWS_REGION"

        if ! $DRY_RUN; then
            step "Waiting for table to become active..."
            aws dynamodb wait table-exists --table-name "$LOCK_TABLE" --region "$AWS_REGION"
        fi
        success "DynamoDB lock table created"
    fi

    echo ""
    success "State backend is ready"
}

# =============================================================================
# PHASE 4: ACM Certificates
# =============================================================================
phase_4_acm_certificates() {
    header "Phase 4: ACM Certificates"

    if [[ -z "$API_DOMAIN" && -z "$WEBAPP_DOMAIN" ]]; then
        info "No custom domains configured -- skipping certificate creation"
        info "Services will use default AWS endpoints (ALB DNS, CloudFront *.cloudfront.net)"
        return 0
    fi

    local alb_cert_arn=""
    local cf_cert_arn=""

    # ---- ALB certificate (ap-southeast-2) ----
    if [[ -n "$API_DOMAIN" ]]; then
        step "Checking for existing ALB certificate for $API_DOMAIN in $AWS_REGION..."
        alb_cert_arn="$(aws acm list-certificates \
            --region "$AWS_REGION" \
            --certificate-statuses ISSUED PENDING_VALIDATION \
            --query "CertificateSummaryList[?DomainName=='$API_DOMAIN'].CertificateArn | [0]" \
            --output text 2>/dev/null || true)"

        if [[ -n "$alb_cert_arn" && "$alb_cert_arn" != "None" && "$alb_cert_arn" != "null" ]]; then
            success "ALB certificate exists: $alb_cert_arn"
        else
            info "Requesting ALB certificate for $API_DOMAIN in $AWS_REGION..."
            if ! $DRY_RUN; then
                alb_cert_arn="$(aws acm request-certificate \
                    --domain-name "$API_DOMAIN" \
                    --validation-method DNS \
                    --region "$AWS_REGION" \
                    --query 'CertificateArn' \
                    --output text)"
                success "ALB certificate requested: $alb_cert_arn"
            else
                echo -e "  ${YELLOW}[DRY-RUN]${NC} aws acm request-certificate --domain-name $API_DOMAIN --region $AWS_REGION"
            fi
        fi
    fi

    # ---- CloudFront certificate (us-east-1, required by CloudFront) ----
    if [[ -n "$WEBAPP_DOMAIN" ]]; then
        step "Checking for existing CloudFront certificate for $WEBAPP_DOMAIN in $CLOUDFRONT_CERT_REGION..."
        cf_cert_arn="$(aws acm list-certificates \
            --region "$CLOUDFRONT_CERT_REGION" \
            --certificate-statuses ISSUED PENDING_VALIDATION \
            --query "CertificateSummaryList[?DomainName=='$WEBAPP_DOMAIN'].CertificateArn | [0]" \
            --output text 2>/dev/null || true)"

        if [[ -n "$cf_cert_arn" && "$cf_cert_arn" != "None" && "$cf_cert_arn" != "null" ]]; then
            success "CloudFront certificate exists: $cf_cert_arn"
        else
            info "Requesting CloudFront certificate for $WEBAPP_DOMAIN in $CLOUDFRONT_CERT_REGION..."
            if ! $DRY_RUN; then
                cf_cert_arn="$(aws acm request-certificate \
                    --domain-name "$WEBAPP_DOMAIN" \
                    --validation-method DNS \
                    --region "$CLOUDFRONT_CERT_REGION" \
                    --query 'CertificateArn' \
                    --output text)"
                success "CloudFront certificate requested: $cf_cert_arn"
            else
                echo -e "  ${YELLOW}[DRY-RUN]${NC} aws acm request-certificate --domain-name $WEBAPP_DOMAIN --region $CLOUDFRONT_CERT_REGION"
            fi
        fi
    fi

    # ---- DNS validation instructions ----
    echo ""
    info "DNS Validation Required"
    echo "  To validate your certificates, create the following DNS CNAME records"
    echo "  in your domain's DNS configuration:"
    echo ""

    if [[ -n "$alb_cert_arn" && "$alb_cert_arn" != "None" && "$alb_cert_arn" != "null" ]] && ! $DRY_RUN; then
        local alb_validation
        alb_validation="$(aws acm describe-certificate \
            --certificate-arn "$alb_cert_arn" \
            --region "$AWS_REGION" \
            --query 'Certificate.DomainValidationOptions[0]' \
            --output json 2>/dev/null || echo "{}")"

        local alb_cname_name alb_cname_value
        alb_cname_name="$(echo "$alb_validation" | jq -r '.ResourceRecord.Name // "pending..."')"
        alb_cname_value="$(echo "$alb_validation" | jq -r '.ResourceRecord.Value // "pending..."')"

        echo "  ALB Certificate ($AWS_REGION):"
        echo "    CNAME Name:  $alb_cname_name"
        echo "    CNAME Value: $alb_cname_value"
        echo ""
    fi

    if [[ -n "$cf_cert_arn" && "$cf_cert_arn" != "None" && "$cf_cert_arn" != "null" ]] && ! $DRY_RUN; then
        local cf_validation
        cf_validation="$(aws acm describe-certificate \
            --certificate-arn "$cf_cert_arn" \
            --region "$CLOUDFRONT_CERT_REGION" \
            --query 'Certificate.DomainValidationOptions[0]' \
            --output json 2>/dev/null || echo "{}")"

        local cf_cname_name cf_cname_value
        cf_cname_name="$(echo "$cf_validation" | jq -r '.ResourceRecord.Name // "pending..."')"
        cf_cname_value="$(echo "$cf_validation" | jq -r '.ResourceRecord.Value // "pending..."')"

        echo "  CloudFront Certificate ($CLOUDFRONT_CERT_REGION):"
        echo "    CNAME Name:  $cf_cname_name"
        echo "    CNAME Value: $cf_cname_value"
        echo ""
    fi

    # ---- Wait for validation ----
    if ! $DRY_RUN; then
        echo ""
        read -rp "  Have you created the DNS records? Wait for validation? (y/N): " wait_confirm
        if [[ "$wait_confirm" =~ ^[Yy]$ ]]; then
            if [[ -n "$alb_cert_arn" && "$alb_cert_arn" != "None" && "$alb_cert_arn" != "null" ]]; then
                step "Waiting for ALB certificate validation (this may take several minutes)..."
                aws acm wait certificate-validated \
                    --certificate-arn "$alb_cert_arn" \
                    --region "$AWS_REGION" \
                    && success "ALB certificate validated" \
                    || warn "ALB certificate validation timed out. It will continue in the background."
            fi

            if [[ -n "$cf_cert_arn" && "$cf_cert_arn" != "None" && "$cf_cert_arn" != "null" ]]; then
                step "Waiting for CloudFront certificate validation..."
                aws acm wait certificate-validated \
                    --certificate-arn "$cf_cert_arn" \
                    --region "$CLOUDFRONT_CERT_REGION" \
                    && success "CloudFront certificate validated" \
                    || warn "CloudFront certificate validation timed out. It will continue in the background."
            fi
        else
            warn "Skipping certificate validation wait. Terraform will use the ARNs as-is."
            warn "Certificates must be validated before HTTPS will work."
        fi
    fi

    # Export for later phases
    export ALB_CERT_ARN="${alb_cert_arn:-}"
    export CF_CERT_ARN="${cf_cert_arn:-}"

    echo ""
    success "ACM certificate phase complete"
}

# =============================================================================
# PHASE 5: Terraform Infrastructure
# =============================================================================
phase_5_terraform() {
    header "Phase 5: Terraform Infrastructure"

    local dir
    dir="$(tf_dir)"

    if [[ ! -d "$dir" ]]; then
        die "Terraform environment directory not found: $dir"
    fi

    # ---- Uncomment backend config ----
    step "Enabling S3 backend configuration in $dir/main.tf..."
    local main_tf="$dir/main.tf"

    if grep -q '# backend "s3"' "$main_tf" 2>/dev/null; then
        info "Uncommenting S3 backend block..."
        if ! $DRY_RUN; then
            # Remove comment markers from the backend block
            sed -i \
                '/# Backend configuration/,/# }/ {
                    s|^  # backend "s3" {|  backend "s3" {|
                    s|^  #   bucket|    bucket|
                    s|^  #   key|    key|
                    s|^  #   region|    region|
                    s|^  #   encrypt|    encrypt|
                    s|^  #   dynamodb_table|    dynamodb_table|
                    s|^  # }|  }|
                }' "$main_tf"
            success "Backend configuration uncommented"
        else
            echo -e "  ${YELLOW}[DRY-RUN]${NC} sed -i ... $main_tf (uncomment backend block)"
        fi
    else
        success "Backend configuration already enabled"
    fi

    # ---- Terraform init ----
    step "Running terraform init..."
    run terraform -chdir="$dir" init \
        -backend-config="bucket=$STATE_BUCKET" \
        -backend-config="key=$DEPLOY_ENV/terraform.tfstate" \
        -backend-config="region=$AWS_REGION" \
        -backend-config="encrypt=true" \
        -backend-config="dynamodb_table=$LOCK_TABLE" \
        -reconfigure

    # ---- Build tfvars arguments ----
    local -a tf_var_args=()
    tf_var_args+=(-var "aws_region=$AWS_REGION")
    tf_var_args+=(-var "image_tag=$IMAGE_TAG")

    if [[ -n "${ALB_CERT_ARN:-}" && "${ALB_CERT_ARN}" != "None" && "${ALB_CERT_ARN}" != "null" ]]; then
        tf_var_args+=(-var "certificate_arn=$ALB_CERT_ARN")
    fi
    if [[ -n "${CF_CERT_ARN:-}" && "${CF_CERT_ARN}" != "None" && "${CF_CERT_ARN}" != "null" ]]; then
        tf_var_args+=(-var "cloudfront_certificate_arn=$CF_CERT_ARN")
    fi
    if [[ -n "$WEBAPP_DOMAIN" ]]; then
        tf_var_args+=(-var "webapp_domain_names=[\"$WEBAPP_DOMAIN\"]")
    fi
    if [[ -n "$WEBAPP_DOMAIN" ]]; then
        tf_var_args+=(-var "cors_origin=https://$WEBAPP_DOMAIN")
    fi

    # ---- Terraform plan ----
    step "Running terraform plan..."
    run terraform -chdir="$dir" plan "${tf_var_args[@]}" -out=tfplan

    # ---- Confirmation ----
    if ! $DRY_RUN; then
        echo ""
        read -rp "  Apply the above plan? (y/N): " apply_confirm
        [[ "$apply_confirm" =~ ^[Yy]$ ]] || die "Terraform apply aborted by user"
    fi

    # ---- Terraform apply ----
    step "Running terraform apply..."
    run terraform -chdir="$dir" apply -auto-approve tfplan

    # ---- Capture outputs ----
    if ! $DRY_RUN; then
        load_tf_outputs
    fi

    echo ""
    success "Infrastructure provisioned successfully"
    if [[ -n "$TF_ALB_DNS" ]]; then
        info "ALB DNS:           $TF_ALB_DNS"
        info "CloudFront domain: $TF_CF_DOMAIN"
        info "ECR URL:           $TF_ECR_URL"
        info "ECS Cluster:       $TF_ECS_CLUSTER"
        info "ECS Service:       $TF_ECS_SERVICE"
        info "S3 Bucket:         $TF_S3_BUCKET"
    fi
}

# =============================================================================
# PHASE 6: Build & Push Docker Images
# =============================================================================
phase_6_build_push() {
    header "Phase 6: Build & Push Docker Images"

    # Load TF outputs if not already loaded
    if [[ -z "$TF_ECR_URL" ]]; then
        load_tf_outputs
    fi

    if [[ -z "$TF_ECR_URL" ]] && ! $DRY_RUN; then
        die "ECR repository URL not found. Run phase 5 first."
    fi

    local account_id
    if ! $DRY_RUN; then
        account_id="$(aws sts get-caller-identity --query Account --output text --region "$AWS_REGION")"
    else
        account_id="123456789012"
    fi

    local ecr_registry="${account_id}.dkr.ecr.${AWS_REGION}.amazonaws.com"

    # ---- ECR Login ----
    step "Logging in to Amazon ECR..."
    if ! $DRY_RUN; then
        aws ecr get-login-password --region "$AWS_REGION" | \
            docker login --username AWS --password-stdin "$ecr_registry"
        success "ECR login successful"
    else
        echo -e "  ${YELLOW}[DRY-RUN]${NC} aws ecr get-login-password | docker login --username AWS ..."
    fi

    # ---- Build API image ----
    step "Building API Gateway Docker image..."
    local api_image="${TF_ECR_URL:-$ecr_registry/$(env_prefix)/api-gateway}:${IMAGE_TAG}"
    local api_latest="${TF_ECR_URL:-$ecr_registry/$(env_prefix)/api-gateway}:latest"

    run docker buildx build \
        --platform linux/amd64 \
        --tag "$api_image" \
        --tag "$api_latest" \
        --file "$PROJECT_ROOT/apps/api-gateway/Dockerfile" \
        --push \
        "$PROJECT_ROOT"

    success "API image pushed: $api_image"

    # ---- Build Webapp ----
    step "Building webapp (pnpm build)..."
    local vite_api_url="/api"
    if [[ -n "$API_DOMAIN" ]]; then
        vite_api_url="https://$API_DOMAIN"
    fi

    if ! $DRY_RUN; then
        (
            cd "$PROJECT_ROOT"
            # Build shared package first (TypeScript project references)
            pnpm --filter @clearcompliance/shared build
            # Build webapp with VITE_API_URL
            VITE_API_URL="$vite_api_url" pnpm --filter @clearcompliance/webapp build
        )
        success "Webapp built successfully"
    else
        echo -e "  ${YELLOW}[DRY-RUN]${NC} pnpm --filter @clearcompliance/shared build"
        echo -e "  ${YELLOW}[DRY-RUN]${NC} VITE_API_URL=$vite_api_url pnpm --filter @clearcompliance/webapp build"
    fi

    # ---- Upload webapp to S3 ----
    local s3_bucket="${TF_S3_BUCKET:-$(env_prefix)-webapp}"
    step "Uploading webapp to S3: s3://$s3_bucket/"

    # Sync static assets with long-lived cache headers
    run aws s3 sync "$PROJECT_ROOT/apps/webapp/dist/" "s3://$s3_bucket/" \
        --region "$AWS_REGION" \
        --delete \
        --cache-control "public, max-age=31536000, immutable" \
        --exclude "*.html" \
        --exclude "*.json"

    # Sync HTML and JSON with short cache (5 min)
    run aws s3 sync "$PROJECT_ROOT/apps/webapp/dist/" "s3://$s3_bucket/" \
        --region "$AWS_REGION" \
        --cache-control "public, max-age=300" \
        --include "*.html" \
        --include "*.json"

    success "Webapp uploaded to S3"
    echo ""
    success "Build & push phase complete"
}

# =============================================================================
# PHASE 7: Database Migration
# =============================================================================
phase_7_database_migration() {
    header "Phase 7: Database Migration (Prisma)"

    if [[ -z "$TF_ECS_CLUSTER" ]]; then
        load_tf_outputs
    fi

    local cluster="${TF_ECS_CLUSTER:-$(env_prefix)-cluster}"
    local service_name="${TF_ECS_SERVICE:-$(env_prefix)-api}"
    local task_def="$(env_prefix)-api"

    step "Fetching network configuration from ECS service..."
    if $DRY_RUN; then
        echo -e "  ${YELLOW}[DRY-RUN]${NC} aws ecs describe-services --cluster $cluster --services $service_name"
        echo -e "  ${YELLOW}[DRY-RUN]${NC} aws ecs run-task --cluster $cluster --overrides prisma migrate deploy"
        return 0
    fi

    local network_config
    network_config="$(aws ecs describe-services \
        --cluster "$cluster" \
        --services "$service_name" \
        --region "$AWS_REGION" \
        --query 'services[0].networkConfiguration' \
        --output json 2>/dev/null)" || die "Failed to describe ECS service. Is the infrastructure deployed?"

    local subnets security_groups
    subnets="$(echo "$network_config" | jq -r '.awsvpcConfiguration.subnets | join(",")')"
    security_groups="$(echo "$network_config" | jq -r '.awsvpcConfiguration.securityGroups | join(",")')"

    step "Running Prisma migration as ECS run-task..."
    local task_arn
    task_arn="$(aws ecs run-task \
        --cluster "$cluster" \
        --task-definition "$task_def" \
        --launch-type FARGATE \
        --region "$AWS_REGION" \
        --network-configuration "awsvpcConfiguration={subnets=[$subnets],securityGroups=[$security_groups],assignPublicIp=DISABLED}" \
        --overrides '{
            "containerOverrides": [{
                "name": "api-gateway",
                "command": ["npx", "prisma", "migrate", "deploy", "--schema", "/app/infra/prisma/schema.prisma"]
            }]
        }' \
        --query 'tasks[0].taskArn' \
        --output text)"

    info "Migration task ARN: $task_arn"

    step "Waiting for migration task to complete..."
    aws ecs wait tasks-stopped \
        --cluster "$cluster" \
        --tasks "$task_arn" \
        --region "$AWS_REGION"

    local exit_code
    exit_code="$(aws ecs describe-tasks \
        --cluster "$cluster" \
        --tasks "$task_arn" \
        --region "$AWS_REGION" \
        --query 'tasks[0].containers[0].exitCode' \
        --output text)"

    if [[ "$exit_code" != "0" ]]; then
        error "Migration failed with exit code: $exit_code"
        info "Check CloudWatch logs for details:"
        info "  Log group: /ecs/$(env_prefix)"
        die "Database migration failed"
    fi

    echo ""
    success "Database migration completed successfully (exit code: 0)"
}

# =============================================================================
# PHASE 8: Deploy Application
# =============================================================================
phase_8_deploy_application() {
    header "Phase 8: Deploy Application"

    if [[ -z "$TF_ECS_CLUSTER" ]]; then
        load_tf_outputs
    fi

    local cluster="${TF_ECS_CLUSTER:-$(env_prefix)-cluster}"
    local service="${TF_ECS_SERVICE:-$(env_prefix)-api}"
    local cf_dist_id="${TF_CF_DIST_ID:-}"

    # ---- Force new ECS deployment ----
    step "Forcing new ECS deployment..."
    run aws ecs update-service \
        --cluster "$cluster" \
        --service "$service" \
        --force-new-deployment \
        --region "$AWS_REGION" \
        --query 'service.deployments[0].status' \
        --output text

    # ---- Wait for stability ----
    step "Waiting for ECS service to stabilize (this may take 3-5 minutes)..."
    if ! $DRY_RUN; then
        aws ecs wait services-stable \
            --cluster "$cluster" \
            --services "$service" \
            --region "$AWS_REGION" \
            && success "ECS service is stable" \
            || warn "ECS stability wait timed out. Check the AWS Console for deployment status."
    fi

    # ---- CloudFront invalidation ----
    if [[ -n "$cf_dist_id" ]]; then
        step "Invalidating CloudFront cache..."
        run aws cloudfront create-invalidation \
            --distribution-id "$cf_dist_id" \
            --region "$AWS_REGION" \
            --paths "/index.html" "/manifest.webmanifest" "/sw.js" "/assets/*"
        success "CloudFront invalidation created"
    else
        info "No CloudFront distribution ID available -- skipping invalidation"
    fi

    echo ""
    success "Application deployed successfully"
}

# =============================================================================
# PHASE 9: GitHub OIDC Setup
# =============================================================================
phase_9_github_oidc() {
    header "Phase 9: GitHub OIDC Setup for CI/CD"

    local account_id
    if ! $DRY_RUN; then
        account_id="$(aws sts get-caller-identity --query Account --output text --region "$AWS_REGION")"
    else
        account_id="123456789012"
    fi

    local oidc_provider_arn="arn:aws:iam::${account_id}:oidc-provider/token.actions.githubusercontent.com"
    local role_name="ClearCompliance-GitHubActions-Deploy"

    # ---- OIDC Provider ----
    step "Checking for GitHub OIDC provider..."
    if aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$oidc_provider_arn" &>/dev/null 2>&1; then
        success "GitHub OIDC provider already exists"
    else
        info "Creating GitHub OIDC provider..."
        if ! $DRY_RUN; then
            # Get GitHub's OIDC thumbprint
            local thumbprint="6938fd4d98bab03faadb97b34396831e3780aea1"

            aws iam create-open-id-connect-provider \
                --url "https://token.actions.githubusercontent.com" \
                --client-id-list "sts.amazonaws.com" \
                --thumbprint-list "$thumbprint" \
                --region "$AWS_REGION" \
                --output text
            success "OIDC provider created"
        else
            echo -e "  ${YELLOW}[DRY-RUN]${NC} aws iam create-open-id-connect-provider ..."
        fi
    fi

    # ---- IAM Role with trust policy ----
    step "Checking for deploy IAM role: $role_name..."
    if aws iam get-role --role-name "$role_name" &>/dev/null 2>&1; then
        success "IAM role already exists: $role_name"
    else
        info "Creating IAM role: $role_name"

        local trust_policy
        trust_policy=$(cat <<TRUST
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Principal": {
                "Federated": "arn:aws:iam::${account_id}:oidc-provider/token.actions.githubusercontent.com"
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
TRUST
)
        run aws iam create-role \
            --role-name "$role_name" \
            --assume-role-policy-document "$trust_policy" \
            --description "GitHub Actions deployment role for ClearCompliance" \
            --region "$AWS_REGION"

        success "IAM role created"
    fi

    # ---- Attach permissions policy ----
    step "Attaching deployment permissions policy..."
    local ecr_repo_arn="arn:aws:ecr:${AWS_REGION}:${account_id}:repository/$(env_prefix)/api-gateway"
    local s3_bucket_arn="arn:aws:s3:::$(env_prefix)-webapp"

    local deploy_policy
    deploy_policy=$(cat <<POLICY
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "ECRAuth",
            "Effect": "Allow",
            "Action": [
                "ecr:GetAuthorizationToken"
            ],
            "Resource": "*"
        },
        {
            "Sid": "ECRPush",
            "Effect": "Allow",
            "Action": [
                "ecr:BatchCheckLayerAvailability",
                "ecr:GetDownloadUrlForLayer",
                "ecr:BatchGetImage",
                "ecr:PutImage",
                "ecr:InitiateLayerUpload",
                "ecr:UploadLayerPart",
                "ecr:CompleteLayerUpload"
            ],
            "Resource": "${ecr_repo_arn}"
        },
        {
            "Sid": "ECSDeploy",
            "Effect": "Allow",
            "Action": [
                "ecs:DescribeServices",
                "ecs:UpdateService",
                "ecs:DescribeTaskDefinition",
                "ecs:RegisterTaskDefinition",
                "ecs:RunTask",
                "ecs:DescribeTasks",
                "ecs:ListTasks"
            ],
            "Resource": "*"
        },
        {
            "Sid": "ECSPassRole",
            "Effect": "Allow",
            "Action": "iam:PassRole",
            "Resource": [
                "arn:aws:iam::${account_id}:role/$(env_prefix)-ecs-execution",
                "arn:aws:iam::${account_id}:role/$(env_prefix)-ecs-task"
            ]
        },
        {
            "Sid": "S3Sync",
            "Effect": "Allow",
            "Action": [
                "s3:GetObject",
                "s3:PutObject",
                "s3:DeleteObject",
                "s3:ListBucket"
            ],
            "Resource": [
                "${s3_bucket_arn}",
                "${s3_bucket_arn}/*"
            ]
        },
        {
            "Sid": "CloudFrontInvalidate",
            "Effect": "Allow",
            "Action": [
                "cloudfront:CreateInvalidation",
                "cloudfront:GetInvalidation"
            ],
            "Resource": "*"
        },
        {
            "Sid": "SecretsRead",
            "Effect": "Allow",
            "Action": [
                "secretsmanager:GetSecretValue"
            ],
            "Resource": "arn:aws:secretsmanager:${AWS_REGION}:${account_id}:secret:$(env_prefix)-*"
        }
    ]
}
POLICY
)

    local policy_name="ClearCompliance-Deploy-Policy"
    run aws iam put-role-policy \
        --role-name "$role_name" \
        --policy-name "$policy_name" \
        --policy-document "$deploy_policy" \
        --region "$AWS_REGION"

    success "Permissions policy attached"

    # ---- Configure GitHub secrets ----
    step "Configuring GitHub secrets via gh CLI..."

    local role_arn="arn:aws:iam::${account_id}:role/${role_name}"
    local ecr_repo_name="$(env_prefix)/api-gateway"

    if ! $DRY_RUN; then
        # Verify gh is authenticated
        if ! gh auth status &>/dev/null 2>&1; then
            warn "GitHub CLI is not authenticated. Run 'gh auth login' to configure."
            warn "Skipping GitHub secret configuration. Set these manually:"
            echo "  AWS_DEPLOY_ROLE_ARN = $role_arn"
            echo "  ECR_REPO_API        = $ecr_repo_name"
            if [[ -n "$TF_CF_DIST_ID" ]]; then
                echo "  CLOUDFRONT_DISTRIBUTION_ID = $TF_CF_DIST_ID"
            fi
        else
            gh secret set AWS_DEPLOY_ROLE_ARN \
                --body "$role_arn" \
                --repo "$GITHUB_REPO"
            success "Set secret: AWS_DEPLOY_ROLE_ARN"

            gh secret set ECR_REPO_API \
                --body "$ecr_repo_name" \
                --repo "$GITHUB_REPO"
            success "Set secret: ECR_REPO_API"

            if [[ -n "$TF_CF_DIST_ID" ]]; then
                gh secret set CLOUDFRONT_DISTRIBUTION_ID \
                    --body "$TF_CF_DIST_ID" \
                    --repo "$GITHUB_REPO"
                success "Set secret: CLOUDFRONT_DISTRIBUTION_ID"
            fi

            # Set repository variables
            local api_url
            if [[ -n "$API_DOMAIN" ]]; then
                api_url="https://$API_DOMAIN"
            elif [[ -n "$TF_ALB_DNS" ]]; then
                api_url="http://$TF_ALB_DNS"
            fi

            if [[ -n "${api_url:-}" ]]; then
                gh variable set API_URL \
                    --body "$api_url" \
                    --repo "$GITHUB_REPO" 2>/dev/null || true
                gh variable set VITE_API_URL \
                    --body "/api" \
                    --repo "$GITHUB_REPO" 2>/dev/null || true
                success "Set variables: API_URL, VITE_API_URL"
            fi

            local webapp_url
            if [[ -n "$WEBAPP_DOMAIN" ]]; then
                webapp_url="https://$WEBAPP_DOMAIN"
            elif [[ -n "$TF_CF_DOMAIN" ]]; then
                webapp_url="https://$TF_CF_DOMAIN"
            fi

            if [[ -n "${webapp_url:-}" ]]; then
                gh variable set WEBAPP_URL \
                    --body "$webapp_url" \
                    --repo "$GITHUB_REPO" 2>/dev/null || true
                success "Set variable: WEBAPP_URL"
            fi
        fi
    else
        echo -e "  ${YELLOW}[DRY-RUN]${NC} gh secret set AWS_DEPLOY_ROLE_ARN ..."
        echo -e "  ${YELLOW}[DRY-RUN]${NC} gh secret set ECR_REPO_API ..."
        echo -e "  ${YELLOW}[DRY-RUN]${NC} gh secret set CLOUDFRONT_DISTRIBUTION_ID ..."
    fi

    echo ""
    success "GitHub OIDC setup complete"
}

# =============================================================================
# PHASE 10: Smoke Tests & Summary
# =============================================================================
phase_10_smoke_tests() {
    header "Phase 10: Smoke Tests & Summary"

    if [[ -z "$TF_ALB_DNS" ]]; then
        load_tf_outputs
    fi

    local api_url
    local webapp_url

    if [[ -n "$API_DOMAIN" ]]; then
        api_url="https://$API_DOMAIN"
    elif [[ -n "$TF_ALB_DNS" ]]; then
        api_url="http://$TF_ALB_DNS"
    else
        api_url=""
    fi

    if [[ -n "$WEBAPP_DOMAIN" ]]; then
        webapp_url="https://$WEBAPP_DOMAIN"
    elif [[ -n "$TF_CF_DOMAIN" ]]; then
        webapp_url="https://$TF_CF_DOMAIN"
    else
        webapp_url=""
    fi

    local test_failures=0

    # ---- API Health Check ----
    if [[ -n "$api_url" ]] && ! $DRY_RUN; then
        step "API health check: ${api_url}/health"

        local http_code
        http_code="$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 10 --max-time 30 "${api_url}/health" 2>/dev/null || echo "000")"

        if [[ "$http_code" == "200" ]]; then
            success "API health check passed (HTTP $http_code)"
        else
            warn "API health check returned HTTP $http_code"
            warn "The service may still be starting up. Check again in a few minutes."
            test_failures=$((test_failures + 1))
        fi

        step "API readiness check: ${api_url}/health/ready"
        http_code="$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 10 --max-time 30 "${api_url}/health/ready" 2>/dev/null || echo "000")"
        if [[ "$http_code" == "200" ]]; then
            success "API readiness check passed (HTTP $http_code)"
        else
            warn "API readiness check returned HTTP $http_code"
            test_failures=$((test_failures + 1))
        fi
    else
        if $DRY_RUN; then
            echo -e "  ${YELLOW}[DRY-RUN]${NC} curl ${api_url:-<api-url>}/health"
        else
            warn "API URL not available -- skipping health check"
        fi
    fi

    # ---- Webapp Health Check ----
    if [[ -n "$webapp_url" ]] && ! $DRY_RUN; then
        step "Webapp health check: $webapp_url"

        local http_code
        http_code="$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 10 --max-time 30 "$webapp_url" 2>/dev/null || echo "000")"

        if [[ "$http_code" == "200" ]]; then
            success "Webapp health check passed (HTTP $http_code)"
        else
            warn "Webapp health check returned HTTP $http_code"
            warn "CloudFront may take a few minutes to propagate."
            test_failures=$((test_failures + 1))
        fi
    else
        if $DRY_RUN; then
            echo -e "  ${YELLOW}[DRY-RUN]${NC} curl ${webapp_url:-<webapp-url>}"
        else
            warn "Webapp URL not available -- skipping health check"
        fi
    fi

    # ---- Summary ----
    echo ""
    header "Deployment Summary"

    echo -e "  ${BOLD}Environment:${NC}     $DEPLOY_ENV"
    echo -e "  ${BOLD}Image Tag:${NC}       $IMAGE_TAG"
    echo -e "  ${BOLD}Region:${NC}          $AWS_REGION"
    echo ""

    echo -e "  ${BOLD}Endpoints:${NC}"
    if [[ -n "$api_url" ]]; then
        echo -e "    API:     $api_url"
        echo -e "    Health:  $api_url/health"
    fi
    if [[ -n "${TF_ALB_DNS:-}" ]]; then
        echo -e "    ALB DNS: $TF_ALB_DNS"
    fi
    if [[ -n "$webapp_url" ]]; then
        echo -e "    Webapp:  $webapp_url"
    fi
    if [[ -n "${TF_CF_DOMAIN:-}" ]]; then
        echo -e "    CF DNS:  $TF_CF_DOMAIN"
    fi
    echo ""

    echo -e "  ${BOLD}Resources:${NC}"
    if [[ -n "${TF_ECR_URL:-}" ]]; then
        echo "    ECR:          $TF_ECR_URL"
    fi
    if [[ -n "${TF_ECS_CLUSTER:-}" ]]; then
        echo "    ECS Cluster:  $TF_ECS_CLUSTER"
        echo "    ECS Service:  $TF_ECS_SERVICE"
    fi
    if [[ -n "${TF_S3_BUCKET:-}" ]]; then
        echo "    S3 Bucket:    $TF_S3_BUCKET"
    fi
    if [[ -n "${TF_CF_DIST_ID:-}" ]]; then
        echo "    CF Dist ID:   $TF_CF_DIST_ID"
    fi
    echo ""

    # ---- Estimated monthly costs ----
    echo -e "  ${BOLD}Estimated Monthly Costs:${NC}"
    if [[ "$DEPLOY_ENV" == "staging" ]]; then
        echo "    ECS Fargate (0.5 vCPU, 1 GB, 1 task):    ~\$18/mo"
        echo "    RDS PostgreSQL (db.t4g.micro, single-AZ): ~\$13/mo"
        echo "    ElastiCache Redis (cache.t4g.micro, 1):   ~\$12/mo"
        echo "    ALB:                                      ~\$22/mo"
        echo "    NAT Gateway (single):                     ~\$33/mo"
        echo "    CloudFront + S3:                          ~\$5/mo"
        echo "    Secrets Manager + KMS + misc:             ~\$5/mo"
        echo "    -----------------------------------------------"
        echo -e "    ${BOLD}Total (staging):                        ~\$108/mo${NC}"
    else
        echo "    ECS Fargate (1 vCPU, 2 GB, 2 tasks):     ~\$73/mo"
        echo "    RDS PostgreSQL (db.r6g.large, Multi-AZ):  ~\$175/mo"
        echo "    ElastiCache Redis (cache.r6g.large, 2):   ~\$130/mo"
        echo "    ALB:                                      ~\$22/mo"
        echo "    NAT Gateway (3 AZs):                      ~\$99/mo"
        echo "    CloudFront + S3:                          ~\$8/mo"
        echo "    Secrets Manager + KMS + misc:             ~\$5/mo"
        echo "    -----------------------------------------------"
        echo -e "    ${BOLD}Total (production):                     ~\$512/mo${NC}"
    fi
    echo ""

    # ---- Next steps ----
    echo -e "  ${BOLD}Next Steps:${NC}"
    if [[ -n "$API_DOMAIN" || -n "$WEBAPP_DOMAIN" ]]; then
        echo "    1. Verify DNS records are propagated"
        echo "    2. Confirm ACM certificates are validated (ISSUED status)"
    fi
    if [[ -n "$WEBAPP_DOMAIN" ]]; then
        echo "    3. Create CNAME/ALIAS for $WEBAPP_DOMAIN -> ${TF_CF_DOMAIN:-<cloudfront-domain>}"
    fi
    if [[ -n "$API_DOMAIN" ]]; then
        echo "    4. Create CNAME/ALIAS for $API_DOMAIN -> ${TF_ALB_DNS:-<alb-dns>}"
    fi
    echo "    5. Test the full application flow (signup, login, dashboard)"
    echo "    6. Set up monitoring & alerting (CloudWatch alarms)"
    echo "    7. Push to main to trigger GitHub Actions CI/CD pipeline"
    echo "    8. Configure Slack webhook for deployment notifications"
    echo ""

    if [[ $test_failures -gt 0 ]]; then
        warn "$test_failures smoke test(s) did not pass. This is normal for first deployments."
        warn "Services may need a few minutes to fully start."
    else
        if ! $DRY_RUN; then
            success "All smoke tests passed"
        fi
    fi

    echo ""
    success "ClearCompliance deployment to $DEPLOY_ENV complete!"
}

# =============================================================================
# Phase dispatcher
# =============================================================================
run_phase() {
    local phase="$1"
    case "$phase" in
        1)  phase_1_prerequisites ;;
        2)  phase_2_configuration ;;
        3)  phase_3_state_backend ;;
        4)  phase_4_acm_certificates ;;
        5)  phase_5_terraform ;;
        6)  phase_6_build_push ;;
        7)  phase_7_database_migration ;;
        8)  phase_8_deploy_application ;;
        9)  phase_9_github_oidc ;;
        10) phase_10_smoke_tests ;;
        *)  die "Unknown phase: $phase" ;;
    esac
}

# =============================================================================
# Main
# =============================================================================
main() {
    parse_args "$@"

    # FROZEN (ADR-0013): this script is no longer a deploy path. Only the
    # one-time bootstrap phases (1-4, 9) may run; deploy phases (5-8, 10)
    # and full runs are refused. A dry run changes nothing, so it is exempt.
    if ! $DRY_RUN; then
        if [[ -z "$SINGLE_PHASE" ]]; then
            die "FROZEN (ADR-0013): full runs of deploy-aws.sh are frozen. The single deploy path is Terraform staging + .github/workflows/deploy-aws.yml — see docs/operations/deployment.md section 0. Bootstrap-only phases 1-4 and 9 may still run: ./scripts/deploy-aws.sh --phase N --env staging"
        fi
        case "$SINGLE_PHASE" in
            1|2|3|4|9)
                warn "FROZEN (ADR-0013): only bootstrap phase $SINGLE_PHASE is permitted. Deploy phases 5-8 and 10 are frozen."
                ;;
            *)
                die "FROZEN (ADR-0013): deploy phase $SINGLE_PHASE is frozen. The single deploy path is Terraform staging + .github/workflows/deploy-aws.yml — see docs/operations/deployment.md section 0."
                ;;
        esac
    fi

    echo ""
    echo -e "${BOLD}${CYAN}  ClearCompliance AWS Deployment Script${NC}"
    echo -e "${CYAN}  Version 1.34.0${NC}"
    if $DRY_RUN; then
        echo -e "  ${YELLOW}*** DRY RUN MODE -- no changes will be made ***${NC}"
    fi
    echo ""

    if [[ -n "$SINGLE_PHASE" ]]; then
        # ---- Single phase mode ----
        # Phases 3+ require config, so load it
        if [[ "$SINGLE_PHASE" -ge 2 ]]; then
            load_config
        fi

        # Phases 3+ require an environment
        if [[ "$SINGLE_PHASE" -ge 3 && -z "$DEPLOY_ENV" ]]; then
            die "Environment required for phase $SINGLE_PHASE. Use --env staging|production"
        fi

        info "Running phase $SINGLE_PHASE only"
        run_phase "$SINGLE_PHASE"
    else
        # ---- Full deployment: all phases sequentially ----
        for phase in $(seq 1 10); do
            run_phase "$phase"
        done
    fi

    echo ""
    success "Done."
}

main "$@"
