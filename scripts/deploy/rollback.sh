#!/usr/bin/env bash
#
# ClearCompliance Rollback Script
#
# Usage:
#   ./scripts/deploy/rollback.sh [environment] [revision]
#
# Examples:
#   ./scripts/deploy/rollback.sh staging         # Rollback to previous revision
#   ./scripts/deploy/rollback.sh production 3    # Rollback to specific revision
#
#
# FROZEN — 2026-11-29 (ADR-0013: One Deploy Path).
# Rollback via kubectl rollout undo. Replaced by redeploying the previous image tag via deploy-aws.yml.
# The single deploy path is Terraform staging + .github/workflows/deploy-aws.yml
# (see docs/operations/deployment.md section 0). This script refuses to run.
# To unfreeze, follow the procedure in docs/adr/0013-single-deploy-path.md.

set -euo pipefail

# FROZEN (ADR-0013): this script is a frozen deploy path. Refuse to run.
echo "FROZEN (ADR-0013): rollback.sh is a frozen deploy path." >&2
echo "The single deploy path is Terraform staging + .github/workflows/deploy-aws.yml — see docs/operations/deployment.md section 0." >&2
echo "Roll back by redeploying the previous image tag via deploy-aws.yml." >&2
exit 1


# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
ENVIRONMENT="${1:-staging}"
REVISION="${2:-}"
NAMESPACE="clearcompliance-${ENVIRONMENT}"

# Validate environment
if [[ ! "$ENVIRONMENT" =~ ^(staging|production)$ ]]; then
    echo -e "${RED}Error: Invalid environment. Must be 'staging' or 'production'${NC}"
    exit 1
fi

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}ClearCompliance Rollback${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Environment: ${ENVIRONMENT}"
echo "Namespace:   ${NAMESPACE}"
echo ""

# Check prerequisites
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}Error: kubectl is not installed${NC}"
    exit 1
fi

# Verify cluster connection
if ! kubectl cluster-info &> /dev/null; then
    echo -e "${RED}Error: Cannot connect to Kubernetes cluster${NC}"
    exit 1
fi

# Show current deployment status
echo -e "${YELLOW}Current Deployment Status:${NC}"
kubectl get deployments -n "$NAMESPACE" -l app.kubernetes.io/part-of=clearcompliance
echo ""

# Show rollout history
echo -e "${YELLOW}Rollout History (api-gateway):${NC}"
kubectl rollout history deployment/api-gateway -n "$NAMESPACE" 2>/dev/null || echo "No history available"
echo ""

echo -e "${YELLOW}Rollout History (webapp):${NC}"
kubectl rollout history deployment/webapp -n "$NAMESPACE" 2>/dev/null || echo "No history available"
echo ""

# Production confirmation
if [[ "$ENVIRONMENT" == "production" ]]; then
    echo -e "${YELLOW}WARNING: You are rolling back PRODUCTION!${NC}"
    read -p "Type 'yes' to continue: " confirm
    if [[ "$confirm" != "yes" ]]; then
        echo "Rollback cancelled."
        exit 0
    fi
fi

# Perform rollback
echo -e "${YELLOW}Starting rollback...${NC}"

if [[ -n "$REVISION" ]]; then
    echo "Rolling back to revision ${REVISION}..."

    echo "Rolling back api-gateway..."
    kubectl rollout undo deployment/api-gateway -n "$NAMESPACE" --to-revision="$REVISION" || {
        echo -e "${RED}Failed to rollback api-gateway${NC}"
        exit 1
    }

    echo "Rolling back webapp..."
    kubectl rollout undo deployment/webapp -n "$NAMESPACE" --to-revision="$REVISION" || {
        echo -e "${RED}Failed to rollback webapp${NC}"
        exit 1
    }
else
    echo "Rolling back to previous revision..."

    echo "Rolling back api-gateway..."
    kubectl rollout undo deployment/api-gateway -n "$NAMESPACE" || {
        echo -e "${RED}Failed to rollback api-gateway${NC}"
        exit 1
    }

    echo "Rolling back webapp..."
    kubectl rollout undo deployment/webapp -n "$NAMESPACE" || {
        echo -e "${RED}Failed to rollback webapp${NC}"
        exit 1
    }
fi

# Wait for rollback to complete
echo -e "${YELLOW}Waiting for rollback to complete...${NC}"

echo "Waiting for api-gateway..."
kubectl rollout status deployment/api-gateway -n "$NAMESPACE" --timeout=300s || {
    echo -e "${RED}API Gateway rollback failed${NC}"
    exit 1
}

echo "Waiting for webapp..."
kubectl rollout status deployment/webapp -n "$NAMESPACE" --timeout=300s || {
    echo -e "${RED}Webapp rollback failed${NC}"
    exit 1
}

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Rollback Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Show new pod status
echo "Pod Status:"
kubectl get pods -n "$NAMESPACE" -l app.kubernetes.io/part-of=clearcompliance
