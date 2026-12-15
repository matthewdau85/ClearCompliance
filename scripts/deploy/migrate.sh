#!/usr/bin/env bash
#
# ClearCompliance Database Migration Script
#
# Usage:
#   ./scripts/deploy/migrate.sh [environment] [action]
#
# Actions:
#   deploy  - Run pending migrations (default)
#   status  - Show migration status
#   reset   - Reset database (DANGEROUS - development only)
#
# Examples:
#   ./scripts/deploy/migrate.sh staging deploy
#   ./scripts/deploy/migrate.sh production status
#
#
# FROZEN — 2026-11-29 (ADR-0013: One Deploy Path).
# Database migration via kubectl exec into the API pod. Replaced by the deploy-aws.yml 'migrate' job (ECS run-task).
# The single deploy path is Terraform staging + .github/workflows/deploy-aws.yml
# (see docs/operations/deployment.md section 0). This script refuses to run.
# To unfreeze, follow the procedure in docs/adr/0013-single-deploy-path.md.

set -euo pipefail

# FROZEN (ADR-0013): this script is a frozen deploy path. Refuse to run.
echo "FROZEN (ADR-0013): migrate.sh is a frozen deploy path." >&2
echo "The single deploy path is Terraform staging + .github/workflows/deploy-aws.yml — see docs/operations/deployment.md section 0." >&2
echo "Migrate via the deploy-aws.yml 'migrate' job (ECS run-task)." >&2
exit 1


# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
ENVIRONMENT="${1:-staging}"
ACTION="${2:-deploy}"
NAMESPACE="clearcompliance-${ENVIRONMENT}"

# Validate environment
if [[ ! "$ENVIRONMENT" =~ ^(staging|production|development)$ ]]; then
    echo -e "${RED}Error: Invalid environment. Must be 'staging', 'production', or 'development'${NC}"
    exit 1
fi

# Validate action
if [[ ! "$ACTION" =~ ^(deploy|status|reset)$ ]]; then
    echo -e "${RED}Error: Invalid action. Must be 'deploy', 'status', or 'reset'${NC}"
    exit 1
fi

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}ClearCompliance Database Migration${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Environment: ${ENVIRONMENT}"
echo "Action:      ${ACTION}"
echo ""

# For local development
if [[ "$ENVIRONMENT" == "development" ]]; then
    echo -e "${YELLOW}Running local migration...${NC}"

    case "$ACTION" in
        deploy)
            pnpm prisma migrate deploy
            ;;
        status)
            pnpm prisma migrate status
            ;;
        reset)
            echo -e "${YELLOW}WARNING: This will reset your local database!${NC}"
            read -p "Type 'yes' to continue: " confirm
            if [[ "$confirm" == "yes" ]]; then
                pnpm prisma migrate reset
            else
                echo "Reset cancelled."
            fi
            ;;
    esac

    exit 0
fi

# For Kubernetes environments
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}Error: kubectl is not installed${NC}"
    exit 1
fi

# Verify cluster connection
if ! kubectl cluster-info &> /dev/null; then
    echo -e "${RED}Error: Cannot connect to Kubernetes cluster${NC}"
    exit 1
fi

# Production confirmation for dangerous actions
if [[ "$ENVIRONMENT" == "production" && "$ACTION" == "reset" ]]; then
    echo -e "${RED}ERROR: Database reset is not allowed in production!${NC}"
    exit 1
fi

if [[ "$ENVIRONMENT" == "production" && "$ACTION" == "deploy" ]]; then
    echo -e "${YELLOW}WARNING: You are running migrations on PRODUCTION!${NC}"
    read -p "Type 'yes' to continue: " confirm
    if [[ "$confirm" != "yes" ]]; then
        echo "Migration cancelled."
        exit 0
    fi
fi

# Get a running api-gateway pod
POD=$(kubectl get pods -n "$NAMESPACE" -l app=api-gateway -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

if [[ -z "$POD" ]]; then
    echo -e "${RED}Error: No api-gateway pod found in namespace ${NAMESPACE}${NC}"
    exit 1
fi

echo "Using pod: ${POD}"
echo ""

case "$ACTION" in
    deploy)
        echo -e "${YELLOW}Running pending migrations...${NC}"
        kubectl exec -n "$NAMESPACE" "$POD" -- npx prisma migrate deploy
        echo ""
        echo -e "${GREEN}Migrations completed successfully!${NC}"
        ;;
    status)
        echo -e "${YELLOW}Checking migration status...${NC}"
        kubectl exec -n "$NAMESPACE" "$POD" -- npx prisma migrate status
        ;;
    reset)
        echo -e "${YELLOW}WARNING: This will reset the database in ${ENVIRONMENT}!${NC}"
        read -p "Type 'yes' to continue: " confirm
        if [[ "$confirm" == "yes" ]]; then
            kubectl exec -n "$NAMESPACE" "$POD" -- npx prisma migrate reset --force
            echo -e "${GREEN}Database reset completed!${NC}"
        else
            echo "Reset cancelled."
        fi
        ;;
esac

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Migration Script Complete${NC}"
echo -e "${GREEN}========================================${NC}"
