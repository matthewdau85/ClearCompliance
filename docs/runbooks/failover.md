# Failover Runbook

## Purpose
Procedures for failing over ClearCompliance APGMS services when primary infrastructure becomes unavailable.

## Failover Scenarios

| Scenario | Detection | Failover Target | RTO |
|----------|-----------|-----------------|-----|
| API Gateway container crash | Health check failure (3 consecutive) | Auto-restart / replica takeover | 1-2 min |
| Database primary failure | Connection refused / replication lag spike | Promote read replica | 5-15 min |
| Region outage | Provider status page; all health checks fail | Secondary region (if configured) | 30-60 min |
| DNS failure | Cannot resolve API hostname | DNS failover record | 5-10 min |

## Application Failover

### Container Auto-Restart (Docker)

Docker Compose restart policy handles container crashes automatically:

```yaml
# Already configured in docker-compose.yml
restart: unless-stopped
```

Verify: `docker-compose ps` — unhealthy containers restart automatically.

### Kubernetes Pod Failover

Kubernetes handles pod failover via replica sets:

```bash
# Check pod status
kubectl get pods -n clearcompliance

# If pod is stuck in CrashLoopBackOff, check logs:
kubectl logs -f <pod-name> -n clearcompliance

# Force pod recreation
kubectl delete pod <pod-name> -n clearcompliance
# ReplicaSet will create a new pod automatically

# If deployment is unhealthy, rollback:
kubectl rollout undo deployment/api-gateway -n clearcompliance
```

## Database Failover

### Promote Read Replica

If primary database is unavailable and a read replica exists:

```bash
# AWS RDS example:
aws rds promote-read-replica \
  --db-instance-identifier clearcompliance-read

# Wait for promotion (typically 5-10 minutes)
aws rds wait db-instance-available \
  --db-instance-identifier clearcompliance-read
```

### Update Connection String

After promoting a replica:

1. Update `DATABASE_URL` environment variable to point to the promoted instance
2. Restart application services:
   ```bash
   # Docker
   docker-compose restart api-gateway

   # Kubernetes
   kubectl rollout restart deployment/api-gateway -n clearcompliance
   ```
3. Verify connectivity: `curl http://localhost:3000/health`

### Restore from Backup (No Replica)

If no replica is available, follow `docs/runbooks/BACKUP_RESTORE_RUNBOOK.md`:

1. Identify latest backup
2. Create new database instance
3. Restore from backup
4. Apply PITR if available
5. Update connection string
6. Restart services
7. Verify data integrity (hash chain verification)

## Load Balancer Failover

### Health Check Configuration

```yaml
# Expected health check configuration
healthcheck:
  path: /health
  interval: 10s
  timeout: 5s
  unhealthy_threshold: 3
  healthy_threshold: 2
```

When a backend fails 3 consecutive health checks, the load balancer removes it from the pool. When it passes 2 consecutive checks, it's re-added.

### Manual Backend Removal

```bash
# Kubernetes: cordon a node to prevent new pods
kubectl cordon <node-name>

# Drain node (moves pods to other nodes)
kubectl drain <node-name> --ignore-daemonsets --delete-emptydir-data
```

## DNS Failover

If DNS provider supports failover records:

```
# Primary
api.clearcompliance.example.com → primary-lb (health checked)

# Failover
api.clearcompliance.example.com → secondary-lb (activated on primary failure)
```

## Communication During Failover

1. **Internal:** Notify engineering team via chat channel immediately
2. **External (> 15 min outage):** Post status update for client organisations
3. **External (> 1 hour):** Email notification to affected clients
4. **Regulatory:** If compliance deadlines affected, notify ATO per DSP requirements

## Post-Failover Verification

- [ ] Health check endpoint returning 200
- [ ] API routes returning correct data
- [ ] Database connections stable
- [ ] Audit log writing successfully (hash chain intact)
- [ ] Evidence pack generation functional
- [ ] No orphaned locks or stale connections
- [ ] Monitoring re-established on new infrastructure

## Post-Failover Recovery

After the primary infrastructure is restored:

1. **Assess:** Determine if failback is needed or if current state is stable
2. **Sync:** If database was promoted, set up new replication from promoted primary
3. **Failback (if needed):** Schedule failback during maintenance window
4. **Post-Incident:** Follow incident response Phase 5 (post-incident review)

---
*Runbook version 1.0 — ClearCompliance APGMS*
