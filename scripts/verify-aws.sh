#!/usr/bin/env bash
# ClearCompliance AWS Health Verification Script
# Usage: ./scripts/verify-aws.sh [staging|production]

set -euo pipefail

ENV="${1:-staging}"
REGION="ap-southeast-2"
CLUSTER="clearcompliance-${ENV}-cluster"
SERVICE="clearcompliance-${ENV}-api"
S3_BUCKET="clearcompliance-${ENV}-webapp"
PASS=0
FAIL=0
WARN=0

check() {
  local name="$1"
  local result="$2"
  if [ "$result" = "PASS" ]; then
    echo "  [PASS] $name"
    PASS=$((PASS + 1))
  elif [ "$result" = "WARN" ]; then
    echo "  [WARN] $name"
    WARN=$((WARN + 1))
  else
    echo "  [FAIL] $name"
    FAIL=$((FAIL + 1))
  fi
}

echo "=============================================="
echo "ClearCompliance Health Verification"
echo "Environment: ${ENV}"
echo "Region: ${REGION}"
echo "Time: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "=============================================="

# --- ECS ---
echo ""
echo "--- ECS Cluster ---"

CLUSTER_STATUS=$(aws ecs describe-clusters --clusters "$CLUSTER" \
  --query 'clusters[0].status' --output text 2>/dev/null || echo "NOT_FOUND")
check "ECS cluster exists" "$([ "$CLUSTER_STATUS" = "ACTIVE" ] && echo PASS || echo FAIL)"

RUNNING=$(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
  --query 'services[0].runningCount' --output text 2>/dev/null || echo "0")
DESIRED=$(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
  --query 'services[0].desiredCount' --output text 2>/dev/null || echo "0")
check "ECS tasks running ($RUNNING/$DESIRED)" \
  "$([ "$RUNNING" = "$DESIRED" ] && [ "$RUNNING" -gt 0 ] && echo PASS || echo FAIL)"

DEPLOYMENT_STATUS=$(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
  --query 'services[0].deployments[0].rolloutState' --output text 2>/dev/null || echo "UNKNOWN")
check "ECS deployment stable ($DEPLOYMENT_STATUS)" \
  "$([ "$DEPLOYMENT_STATUS" = "COMPLETED" ] && echo PASS || echo WARN)"

# --- ALB ---
echo ""
echo "--- Load Balancer ---"

TG_ARN=$(aws elbv2 describe-target-groups \
  --names "clearcompliance-${ENV}-api-tg" \
  --query 'TargetGroups[0].TargetGroupArn' --output text 2>/dev/null || echo "")

if [ -n "$TG_ARN" ] && [ "$TG_ARN" != "None" ]; then
  HEALTHY=$(aws elbv2 describe-target-health --target-group-arn "$TG_ARN" \
    --query 'TargetHealthDescriptions[?TargetHealth.State==`healthy`] | length(@)' --output text)
  TOTAL=$(aws elbv2 describe-target-health --target-group-arn "$TG_ARN" \
    --query 'TargetHealthDescriptions | length(@)' --output text)
  check "ALB targets healthy ($HEALTHY/$TOTAL)" \
    "$([ "$HEALTHY" = "$TOTAL" ] && [ "$HEALTHY" -gt 0 ] && echo PASS || echo FAIL)"
else
  check "ALB target group exists" "FAIL"
fi

# --- RDS ---
echo ""
echo "--- Database ---"

RDS_ID="clearcompliance-${ENV}-postgres"
RDS_STATUS=$(aws rds describe-db-instances --db-instance-identifier "$RDS_ID" \
  --query 'DBInstances[0].DBInstanceStatus' --output text 2>/dev/null || echo "NOT_FOUND")
check "RDS instance available ($RDS_STATUS)" \
  "$([ "$RDS_STATUS" = "available" ] && echo PASS || echo FAIL)"

if [ "$ENV" = "production" ]; then
  MULTI_AZ=$(aws rds describe-db-instances --db-instance-identifier "$RDS_ID" \
    --query 'DBInstances[0].MultiAZ' --output text 2>/dev/null || echo "false")
  check "RDS Multi-AZ enabled" "$([ "$MULTI_AZ" = "True" ] && echo PASS || echo FAIL)"

  ENCRYPTED=$(aws rds describe-db-instances --db-instance-identifier "$RDS_ID" \
    --query 'DBInstances[0].StorageEncrypted' --output text 2>/dev/null || echo "false")
  check "RDS encryption enabled" "$([ "$ENCRYPTED" = "True" ] && echo PASS || echo FAIL)"
fi

FREE_STORAGE=$(aws cloudwatch get-metric-statistics \
  --namespace AWS/RDS --metric-name FreeStorageSpace \
  --dimensions Name=DBInstanceIdentifier,Value="$RDS_ID" \
  --start-time "$(date -u -d '10 min ago' +%Y-%m-%dT%H:%M:%SZ)" \
  --end-time "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  --period 300 --statistics Average \
  --query 'Datapoints[0].Average' --output text 2>/dev/null || echo "0")
FREE_GB=$(echo "$FREE_STORAGE / 1073741824" | bc 2>/dev/null || echo "0")
check "RDS free storage (${FREE_GB} GB)" \
  "$([ "${FREE_GB:-0}" -gt 5 ] && echo PASS || echo WARN)"

# --- Redis ---
echo ""
echo "--- Redis ---"

REDIS_STATUS=$(aws elasticache describe-replication-groups \
  --replication-group-id "clearcompliance-${ENV}-redis" \
  --query 'ReplicationGroups[0].Status' --output text 2>/dev/null || echo "NOT_FOUND")
check "Redis available ($REDIS_STATUS)" \
  "$([ "$REDIS_STATUS" = "available" ] && echo PASS || echo FAIL)"

# --- S3 + CloudFront ---
echo ""
echo "--- Webapp (S3 + CloudFront) ---"

INDEX_EXISTS=$(aws s3api head-object --bucket "$S3_BUCKET" --key "index.html" \
  --query 'ContentLength' --output text 2>/dev/null || echo "0")
check "S3 index.html exists (${INDEX_EXISTS} bytes)" \
  "$([ "${INDEX_EXISTS:-0}" -gt 0 ] && echo PASS || echo FAIL)"

# --- Secrets Manager ---
echo ""
echo "--- Secrets ---"

for SECRET_PREFIX in "app" "rds"; do
  SECRET_COUNT=$(aws secretsmanager list-secrets \
    --filters Key=name,Values="clearcompliance-${ENV}-${SECRET_PREFIX}" \
    --query 'SecretList | length(@)' --output text 2>/dev/null || echo "0")
  check "Secret '${SECRET_PREFIX}' exists" \
    "$([ "${SECRET_COUNT:-0}" -gt 0 ] && echo PASS || echo FAIL)"
done

# --- Summary ---
echo ""
echo "=============================================="
echo "RESULTS: ${PASS} passed, ${FAIL} failed, ${WARN} warnings"
echo "=============================================="

if [ "$FAIL" -gt 0 ]; then
  echo "STATUS: UNHEALTHY"
  exit 1
else
  echo "STATUS: HEALTHY"
  exit 0
fi
