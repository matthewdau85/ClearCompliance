# AWS Operations Runbook — ClearCompliance APGMS

**Version:** 1.0.0
**Last Updated:** 2026-02-06
**Environment:** AWS ECS Fargate (ap-southeast-2)

---

## Table of Contents

1. [Deployment](#1-deployment)
2. [Rollback](#2-rollback)
3. [Database Migrations](#3-database-migrations)
4. [Secrets Rotation](#4-secrets-rotation)
5. [Scaling](#5-scaling)
6. [Monitoring & Troubleshooting](#6-monitoring--troubleshooting)
7. [Disaster Recovery](#7-disaster-recovery)
8. [Health Verification Script](#8-health-verification-script)

---

## Prerequisites

```bash
# Required tools
aws --version          # AWS CLI v2
terraform --version    # >= 1.0
docker --version       # For local builds
jq --version          # JSON processing

# Configure AWS CLI
aws configure --profile clearcompliance
export AWS_PROFILE=clearcompliance
export AWS_REGION=ap-southeast-2
```

### Environment Variables

```bash
# Set these for the target environment
export ENV=staging        # or "production"
export CLUSTER="clearcompliance-${ENV}-cluster"
export SERVICE="clearcompliance-${ENV}-api"
export TASK_DEF="clearcompliance-${ENV}-api"
export S3_BUCKET="clearcompliance-${ENV}-webapp"
```

---

## 1. Deployment

### 1.1 Deploy API (ECS Fargate)

```bash
# Build and push Docker image
ECR_REPO=$(aws ecr describe-repositories \
  --repository-names "clearcompliance-${ENV}/api-gateway" \
  --query 'repositories[0].repositoryUri' --output text)

IMAGE_TAG=$(git rev-parse --short HEAD)

# Login to ECR
aws ecr get-login-password --region $AWS_REGION | \
  docker login --username AWS --password-stdin "$ECR_REPO"

# Build and push
docker build -t "${ECR_REPO}:${IMAGE_TAG}" -f apps/api-gateway/Dockerfile .
docker push "${ECR_REPO}:${IMAGE_TAG}"

# Update ECS service
TASK_DEF_ARN=$(aws ecs describe-services \
  --cluster "$CLUSTER" --services "$SERVICE" \
  --query 'services[0].taskDefinition' --output text)

TASK_DEF_JSON=$(aws ecs describe-task-definition \
  --task-definition "$TASK_DEF_ARN" --query 'taskDefinition')

NEW_TASK_DEF=$(echo "$TASK_DEF_JSON" | jq \
  --arg IMAGE "${ECR_REPO}:${IMAGE_TAG}" \
  '.containerDefinitions[0].image = $IMAGE |
  del(.taskDefinitionArn, .revision, .status, .requiresAttributes,
      .compatibilities, .registeredAt, .registeredBy)')

NEW_ARN=$(aws ecs register-task-definition \
  --cli-input-json "$NEW_TASK_DEF" \
  --query 'taskDefinition.taskDefinitionArn' --output text)

aws ecs update-service \
  --cluster "$CLUSTER" --service "$SERVICE" \
  --task-definition "$NEW_ARN" --force-new-deployment

# Wait for deployment
aws ecs wait services-stable --cluster "$CLUSTER" --services "$SERVICE"
echo "API deployment complete: ${IMAGE_TAG}"
```

### 1.2 Deploy Webapp (S3 + CloudFront)

```bash
# Build webapp
cd apps/webapp
VITE_API_URL="/api" pnpm build

# Sync to S3 — assets with long cache, HTML with short cache
aws s3 sync dist/ "s3://${S3_BUCKET}/" \
  --delete \
  --cache-control "public, max-age=31536000, immutable" \
  --exclude "*.html" --exclude "*.json"

aws s3 sync dist/ "s3://${S3_BUCKET}/" \
  --cache-control "public, max-age=300" \
  --include "*.html" --include "*.json"

# Invalidate CloudFront
DIST_ID=$(aws cloudfront list-distributions \
  --query "DistributionList.Items[?contains(Origins.Items[0].DomainName, '${S3_BUCKET}')].Id" \
  --output text)

aws cloudfront create-invalidation \
  --distribution-id "$DIST_ID" \
  --paths "/index.html" "/manifest.json"

echo "Webapp deployment complete"
```

---

## 2. Rollback

### 2.1 Rollback API (ECS)

```bash
# List recent task definitions
aws ecs list-task-definitions \
  --family-prefix "$TASK_DEF" \
  --sort DESC --max-items 5

# Rollback to previous task definition
PREVIOUS_ARN=$(aws ecs list-task-definitions \
  --family-prefix "$TASK_DEF" --sort DESC \
  --query 'taskDefinitionArns[1]' --output text)

echo "Rolling back to: $PREVIOUS_ARN"

aws ecs update-service \
  --cluster "$CLUSTER" --service "$SERVICE" \
  --task-definition "$PREVIOUS_ARN" --force-new-deployment

aws ecs wait services-stable --cluster "$CLUSTER" --services "$SERVICE"
echo "Rollback complete"
```

### 2.2 Rollback Webapp (S3)

```bash
# S3 versioning allows restoring previous versions
# List previous versions of index.html
aws s3api list-object-versions \
  --bucket "$S3_BUCKET" --prefix "index.html" \
  --max-items 5

# Restore a specific version
VERSION_ID="<version-id-from-above>"
aws s3api copy-object \
  --bucket "$S3_BUCKET" --key "index.html" \
  --copy-source "${S3_BUCKET}/index.html?versionId=${VERSION_ID}"

# Invalidate CloudFront
aws cloudfront create-invalidation \
  --distribution-id "$DIST_ID" --paths "/*"
```

### 2.3 ECS Deployment Circuit Breaker

ECS deployment circuit breaker is enabled. If a deployment fails health checks, ECS automatically rolls back to the last stable task definition. Check CloudWatch logs for failure details:

```bash
aws logs tail "/ecs/clearcompliance-${ENV}" --since 30m --follow
```

---

## 3. Database Migrations

### 3.1 Run Migrations

```bash
# Get network config from ECS service
NETWORK=$(aws ecs describe-services \
  --cluster "$CLUSTER" --services "$SERVICE" \
  --query 'services[0].networkConfiguration.awsvpcConfiguration')

SUBNETS=$(echo "$NETWORK" | jq -r '.subnets | join(",")')
SECURITY_GROUPS=$(echo "$NETWORK" | jq -r '.securityGroups | join(",")')

# Run migration as one-off ECS task
TASK_ARN=$(aws ecs run-task \
  --cluster "$CLUSTER" \
  --task-definition "$TASK_DEF" \
  --launch-type FARGATE \
  --network-configuration \
    "awsvpcConfiguration={subnets=[$SUBNETS],securityGroups=[$SECURITY_GROUPS],assignPublicIp=DISABLED}" \
  --overrides '{
    "containerOverrides": [{
      "name": "api-gateway",
      "command": ["npx", "prisma", "migrate", "deploy", "--schema", "/app/infra/prisma/schema.prisma"]
    }]
  }' \
  --query 'tasks[0].taskArn' --output text)

echo "Migration task: $TASK_ARN"

# Wait for completion
aws ecs wait tasks-stopped --cluster "$CLUSTER" --tasks "$TASK_ARN"

# Check result
EXIT_CODE=$(aws ecs describe-tasks \
  --cluster "$CLUSTER" --tasks "$TASK_ARN" \
  --query 'tasks[0].containers[0].exitCode' --output text)

if [ "$EXIT_CODE" = "0" ]; then
  echo "Migration successful"
else
  echo "Migration FAILED (exit code: $EXIT_CODE)"
  # Check logs
  aws logs tail "/ecs/clearcompliance-${ENV}" --since 10m
  exit 1
fi
```

### 3.2 Pre-Migration Safety

**Always do before production migrations:**

```bash
# 1. Create RDS snapshot
RDS_ID="clearcompliance-${ENV}-postgres"
SNAPSHOT_ID="${RDS_ID}-pre-migration-$(date +%Y%m%d%H%M)"

aws rds create-db-snapshot \
  --db-instance-identifier "$RDS_ID" \
  --db-snapshot-identifier "$SNAPSHOT_ID"

aws rds wait db-snapshot-available \
  --db-snapshot-identifier "$SNAPSHOT_ID"

echo "Snapshot created: $SNAPSHOT_ID"

# 2. Test migration on staging first
# 3. Review migration SQL: npx prisma migrate diff
# 4. Run migration on production
```

---

## 4. Secrets Rotation

### 4.1 Rotate ENCRYPTION_KEY

```bash
# Generate new key
NEW_KEY=$(openssl rand -hex 32)

# Update Secrets Manager
SECRET_ARN=$(aws secretsmanager list-secrets \
  --filters Key=name,Values="clearcompliance-${ENV}-app" \
  --query 'SecretList[0].ARN' --output text)

CURRENT=$(aws secretsmanager get-secret-value \
  --secret-id "$SECRET_ARN" --query 'SecretString' --output text)

UPDATED=$(echo "$CURRENT" | jq --arg KEY "$NEW_KEY" '.ENCRYPTION_KEY = $KEY')

aws secretsmanager put-secret-value \
  --secret-id "$SECRET_ARN" \
  --secret-string "$UPDATED"

# Force ECS to pick up new secret (new deployment)
aws ecs update-service \
  --cluster "$CLUSTER" --service "$SERVICE" \
  --force-new-deployment

aws ecs wait services-stable --cluster "$CLUSTER" --services "$SERVICE"
echo "ENCRYPTION_KEY rotated and deployed"
```

### 4.2 Rotate RDS Password

```bash
RDS_SECRET_ARN=$(aws secretsmanager list-secrets \
  --filters Key=name,Values="clearcompliance-${ENV}-rds" \
  --query 'SecretList[0].ARN' --output text)

# Generate new password
NEW_PASSWORD=$(openssl rand -base64 32 | tr -d '/+=')

# Update RDS instance
RDS_ID="clearcompliance-${ENV}-postgres"
aws rds modify-db-instance \
  --db-instance-identifier "$RDS_ID" \
  --master-user-password "$NEW_PASSWORD" \
  --apply-immediately

# Wait for modification
aws rds wait db-instance-available --db-instance-identifier "$RDS_ID"

# Update Secrets Manager
CURRENT=$(aws secretsmanager get-secret-value \
  --secret-id "$RDS_SECRET_ARN" --query 'SecretString' --output text)

UPDATED=$(echo "$CURRENT" | jq \
  --arg PW "$NEW_PASSWORD" \
  '.password = $PW | .url = (.url | sub(":[^:@]*@"; ":" + $PW + "@"))')

aws secretsmanager put-secret-value \
  --secret-id "$RDS_SECRET_ARN" \
  --secret-string "$UPDATED"

# Force ECS to pick up new secret
aws ecs update-service \
  --cluster "$CLUSTER" --service "$SERVICE" \
  --force-new-deployment

aws ecs wait services-stable --cluster "$CLUSTER" --services "$SERVICE"
echo "RDS password rotated and deployed"
```

---

## 5. Scaling

### 5.1 Manual Scaling

```bash
# Scale ECS tasks
aws ecs update-service \
  --cluster "$CLUSTER" --service "$SERVICE" \
  --desired-count 4

aws ecs wait services-stable --cluster "$CLUSTER" --services "$SERVICE"
```

### 5.2 Check Auto-Scaling Status

```bash
# View auto-scaling targets
aws application-autoscaling describe-scalable-targets \
  --service-namespace ecs \
  --resource-ids "service/${CLUSTER}/${SERVICE}"

# View scaling activities
aws application-autoscaling describe-scaling-activities \
  --service-namespace ecs \
  --resource-id "service/${CLUSTER}/${SERVICE}" \
  --max-results 10
```

### 5.3 RDS Storage Scaling

RDS storage autoscaling is configured. Monitor:

```bash
aws cloudwatch get-metric-statistics \
  --namespace AWS/RDS \
  --metric-name FreeStorageSpace \
  --dimensions Name=DBInstanceIdentifier,Value="clearcompliance-${ENV}-postgres" \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 300 --statistics Average \
  --output table
```

---

## 6. Monitoring & Troubleshooting

### 6.1 View ECS Logs

```bash
# Tail live logs
aws logs tail "/ecs/clearcompliance-${ENV}" --follow --since 30m

# Search for errors
aws logs filter-log-events \
  --log-group-name "/ecs/clearcompliance-${ENV}" \
  --filter-pattern "ERROR" \
  --start-time $(date -u -d '1 hour ago' +%s)000
```

### 6.2 Check ECS Task Health

```bash
# List running tasks
aws ecs list-tasks --cluster "$CLUSTER" --service-name "$SERVICE"

# Describe task (health, network, containers)
TASK_ARN=$(aws ecs list-tasks --cluster "$CLUSTER" --service-name "$SERVICE" \
  --query 'taskArns[0]' --output text)

aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$TASK_ARN"
```

### 6.3 Check ALB Target Health

```bash
TG_ARN=$(aws elbv2 describe-target-groups \
  --names "clearcompliance-${ENV}-api-tg" \
  --query 'TargetGroups[0].TargetGroupArn' --output text)

aws elbv2 describe-target-health --target-group-arn "$TG_ARN"
```

### 6.4 Check RDS Status

```bash
aws rds describe-db-instances \
  --db-instance-identifier "clearcompliance-${ENV}-postgres" \
  --query 'DBInstances[0].{Status:DBInstanceStatus,Storage:AllocatedStorage,MultiAZ:MultiAZ,Engine:EngineVersion}'
```

### 6.5 Check Redis Status

```bash
aws elasticache describe-replication-groups \
  --replication-group-id "clearcompliance-${ENV}-redis" \
  --query 'ReplicationGroups[0].{Status:Status,Nodes:MemberClusters}'
```

---

## 7. Disaster Recovery

### 7.1 RDS Point-in-Time Recovery

```bash
# Restore to a specific point in time
RESTORE_TIME="2026-02-06T10:00:00Z"  # UTC
RDS_ID="clearcompliance-${ENV}-postgres"

aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier "$RDS_ID" \
  --target-db-instance-identifier "${RDS_ID}-restored" \
  --restore-time "$RESTORE_TIME" \
  --db-instance-class db.t4g.micro

# After verification, rename instances to swap
# aws rds modify-db-instance --db-instance-identifier "$RDS_ID" --new-db-instance-identifier "${RDS_ID}-old"
# aws rds modify-db-instance --db-instance-identifier "${RDS_ID}-restored" --new-db-instance-identifier "$RDS_ID"
```

### 7.2 RDS Snapshot Restore

```bash
# List available snapshots
aws rds describe-db-snapshots \
  --db-instance-identifier "clearcompliance-${ENV}-postgres" \
  --query 'DBSnapshots[*].{ID:DBSnapshotIdentifier,Time:SnapshotCreateTime,Status:Status}' \
  --output table

# Restore from snapshot
SNAPSHOT_ID="<snapshot-id>"
aws rds restore-db-instance-from-db-snapshot \
  --db-instance-identifier "clearcompliance-${ENV}-postgres-restored" \
  --db-snapshot-identifier "$SNAPSHOT_ID"
```

### 7.3 Recovery Targets

| Metric | Staging | Production |
|--------|---------|------------|
| RTO | 4 hours | 1 hour |
| RPO | 24 hours | 1 hour |
| Backup frequency | Daily | Continuous (PITR) |
| Multi-AZ | No | Yes (auto-failover) |

---

## 8. Health Verification Script

Save as `scripts/verify-aws.sh` and run after deployment:

```bash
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
```

---

*AWS Operations Runbook v1.0.0 — ClearCompliance APGMS*
*Last Updated: 2026-02-06*
