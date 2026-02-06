# Scaling Runbook

## Purpose
Procedures for scaling ClearCompliance APGMS services in response to increased load or capacity requirements.

## When to Scale

| Indicator | Threshold | Action |
|-----------|-----------|--------|
| API response time (p95) | > 500ms sustained for 5 min | Scale API replicas |
| CPU utilisation | > 80% sustained for 10 min | Scale API replicas |
| Memory utilisation | > 85% sustained for 10 min | Scale API replicas or increase limits |
| Database connections | > 80% of pool limit | Scale connection pool or add read replica |
| Request queue depth | > 100 pending requests | Scale API replicas |
| BAS filing window approaching | Scheduled (quarterly) | Pre-scale before filing deadline |

## Horizontal Scaling (API Gateway)

### Docker Compose

```bash
# Scale API replicas
docker-compose up -d --scale api-gateway=3

# Verify all replicas are healthy
docker-compose ps
```

### Kubernetes

```bash
# Manual scaling
kubectl scale deployment/api-gateway --replicas=3 -n clearcompliance

# Verify pods running
kubectl get pods -n clearcompliance

# Check HPA status (if configured)
kubectl get hpa -n clearcompliance
```

### Horizontal Pod Autoscaler (Recommended)

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api-gateway-hpa
  namespace: clearcompliance
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: api-gateway
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
    - type: Resource
      resource:
        name: memory
        target:
          type: Utilization
          averageUtilization: 80
```

## Vertical Scaling (Resource Limits)

### API Gateway Container

| Setting | Default | Scaled |
|---------|---------|--------|
| CPU request | 250m | 500m |
| CPU limit | 500m | 1000m |
| Memory request | 256Mi | 512Mi |
| Memory limit | 512Mi | 1Gi |

### Database

| Setting | Default | Scaled |
|---------|---------|--------|
| max_connections | 100 | 200 |
| shared_buffers | 256MB | 1GB |
| work_mem | 4MB | 16MB |
| effective_cache_size | 1GB | 4GB |

## Database Scaling

### Read Replica (for reporting queries)

```bash
# Cloud provider-specific; example for AWS RDS
aws rds create-db-instance-read-replica \
  --db-instance-identifier clearcompliance-read \
  --source-db-instance-identifier clearcompliance-primary \
  --db-instance-class db.r6g.large
```

### Connection Pooling (PgBouncer)

```ini
# pgbouncer.ini
[databases]
clearcompliance = host=postgres port=5432 dbname=clearcompliance

[pgbouncer]
listen_port = 6432
pool_mode = transaction
max_client_conn = 400
default_pool_size = 20
```

## Pre-Filing Window Scaling

Before quarterly BAS filing deadlines (28th of month following quarter):

1. **T-7 days:** Review current capacity metrics
2. **T-3 days:** Scale API to minimum 3 replicas
3. **T-1 day:** Verify health checks and backup status
4. **Filing day:** Monitor closely; standby for manual intervention
5. **T+1 day:** Scale back to normal if load returns to baseline

## Rollback

If scaling causes issues:

```bash
# Kubernetes: revert to previous replica count
kubectl scale deployment/api-gateway --replicas=2 -n clearcompliance

# Docker: reduce replicas
docker-compose up -d --scale api-gateway=1

# Database: revert connection settings
# Edit postgresql.conf and restart
```

## Monitoring During Scale Events

- Check health endpoint: `curl http://localhost:3000/health`
- Monitor error rates in logs
- Verify database connection pool is not exhausted
- Confirm all replicas are receiving traffic (load balancer health)

---
*Runbook version 1.0 — ClearCompliance APGMS*
