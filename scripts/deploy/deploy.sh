#!/usr/bin/env bash
#
# ClearCompliance Deployment Script
#
# Usage:
#   ./scripts/deploy/deploy.sh [environment] [version]
#
# Examples:
#   ./scripts/deploy/deploy.sh staging latest
#   ./scripts/deploy/deploy.sh production v1.0.0
#
#
# FROZEN — 2026-11-29 (ADR-0013: One Deploy Path).
# Kubernetes deploy (kubectl/kustomize). Replaced by deploy-aws.yml (ECS service update).
# The single deploy path is Terraform staging + .github/workflows/deploy-aws.yml
# (see docs/operations/deployment.md section 0). This script refuses to run.
# To unfreeze, follow the procedure in docs/adr/0013-single-deploy-path.md.

set -euo pipefail

# FROZEN (ADR-0013): this script is a frozen deploy path. Refuse to run.
echo "FROZEN (ADR-0013): deploy.sh is a frozen deploy path." >&2
echo "The single deploy path is Terraform staging + .github/workflows/deploy-aws.yml — see docs/operations/deployment.md section 0." >&2
echo "Deploy via .github/workflows/deploy-aws.yml (single deploy path, ADR-0013)." >&2
exit 1


# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
ENVIRONMENT="${1:-staging}"
VERSION="${2:-latest}"
NAMESPACE="clearcompliance-${ENVIRONMENT}"
KUSTOMIZE_DIR="k8s/${ENVIRONMENT}"

# Validate environment
if [[ ! "$ENVIRONMENT" =~ ^(staging|production)$ ]]; then
    echo -e "${RED}Error: Invalid environment. Must be 'staging' or 'production'${NC}"
    exit 1
fi

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}ClearCompliance Deployment${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Environment: ${ENVIRONMENT}"
echo "Version:     ${VERSION}"
echo "Namespace:   ${NAMESPACE}"
echo ""

# Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"

if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}Error: kubectl is not installed${NC}"
    exit 1
fi

if ! command -v kustomize &> /dev/null; then
    echo -e "${RED}Error: kustomize is not installed${NC}"
    exit 1
fi

# Verify cluster connection
if ! kubectl cluster-info &> /dev/null; then
    echo -e "${RED}Error: Cannot connect to Kubernetes cluster${NC}"
    exit 1
fi

echo -e "${GREEN}Prerequisites OK${NC}"
echo ""

# Production confirmation
if [[ "$ENVIRONMENT" == "production" ]]; then
    echo -e "${YELLOW}WARNING: You are deploying to PRODUCTION!${NC}"
    read -p "Type 'yes' to continue: " confirm
    if [[ "$confirm" != "yes" ]]; then
        echo "Deployment cancelled."
        exit 0
    fi
fi

# Create namespace if not exists
echo -e "${YELLOW}Creating namespace if needed...${NC}"
kubectl create namespace "$NAMESPACE" --dry-run=client -o yaml | kubectl apply -f -

# Update image tags
echo -e "${YELLOW}Updating image tags to ${VERSION}...${NC}"

if [[ "$ENVIRONMENT" == "staging" ]]; then
    # For staging, use the VERSION directly
    cd "$KUSTOMIZE_DIR"
    kustomize edit set image "ghcr.io/clearcompliance/api-gateway:${VERSION}"
    kustomize edit set image "ghcr.io/clearcompliance/webapp:${VERSION}"
    cd - > /dev/null
fi

# Build and apply manifests
echo -e "${YELLOW}Building manifests...${NC}"
kustomize build "$KUSTOMIZE_DIR" > /tmp/manifests.yaml

echo -e "${YELLOW}Applying manifests...${NC}"
kubectl apply -f /tmp/manifests.yaml

# Wait for rollout
echo -e "${YELLOW}Waiting for rollout...${NC}"

echo "Waiting for api-gateway..."
kubectl rollout status deployment/api-gateway -n "$NAMESPACE" --timeout=300s || {
    echo -e "${RED}API Gateway rollout failed${NC}"
    exit 1
}

echo "Waiting for webapp..."
kubectl rollout status deployment/webapp -n "$NAMESPACE" --timeout=300s || {
    echo -e "${RED}Webapp rollout failed${NC}"
    exit 1
}

# Run smoke tests
echo -e "${YELLOW}Running smoke tests...${NC}"

# Get the service URL
API_URL=$(kubectl get ingress clearcompliance -n "$NAMESPACE" -o jsonpath='{.spec.rules[1].host}' 2>/dev/null || echo "")

if [[ -n "$API_URL" ]]; then
    echo "Testing API at https://${API_URL}/health..."
    if curl -sf "https://${API_URL}/health" > /dev/null; then
        echo -e "${GREEN}API health check passed${NC}"
    else
        echo -e "${YELLOW}Warning: Health check failed (may still be starting)${NC}"
    fi
else
    echo "Skipping external health check (no ingress found)"
fi

# Cleanup
rm -f /tmp/manifests.yaml

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deployment Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Environment: ${ENVIRONMENT}"
echo "Version:     ${VERSION}"
echo "Namespace:   ${NAMESPACE}"

# Show pod status
echo ""
echo "Pod Status:"
kubectl get pods -n "$NAMESPACE" -l app.kubernetes.io/part-of=clearcompliance
