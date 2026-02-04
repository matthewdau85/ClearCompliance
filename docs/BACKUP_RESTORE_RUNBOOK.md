# Backup & Restore Runbook

**Document Version:** 1.0
**Last Updated:** 2026-02-03
**Classification:** Operations

---

## Overview

This runbook provides procedures for backing up and restoring the ClearCompliance APGMS system. Following these procedures ensures data integrity and enables disaster recovery.

## System Components

| Component | Data Type | Backup Priority |
|-----------|-----------|-----------------|
| PostgreSQL Database | Transactional data | Critical |
| Evidence Packs | Compliance artifacts | Critical |
| Audit Logs | Security/compliance | Critical |
| Configuration | System settings | High |
| Application Logs | Debugging | Medium |

---

## Backup Procedures

### 1. Database Backup

#### Automated Daily Backup

```bash
#!/bin/bash
# backup-database.sh

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/postgres"
DB_NAME="clearcompliance"
RETENTION_DAYS=30

# Create backup directory
mkdir -p $BACKUP_DIR

# Perform backup with compression
pg_dump -h localhost -U postgres -Fc $DB_NAME > "$BACKUP_DIR/backup_$TIMESTAMP.dump"

# Verify backup
pg_restore --list "$BACKUP_DIR/backup_$TIMESTAMP.dump" > /dev/null 2>&1
if [ $? -eq 0 ]; then
    echo "Backup successful: backup_$TIMESTAMP.dump"
else
    echo "ERROR: Backup verification failed"
    exit 1
fi

# Calculate checksum
sha256sum "$BACKUP_DIR/backup_$TIMESTAMP.dump" > "$BACKUP_DIR/backup_$TIMESTAMP.sha256"

# Remove old backups
find $BACKUP_DIR -name "backup_*.dump" -mtime +$RETENTION_DAYS -delete
find $BACKUP_DIR -name "backup_*.sha256" -mtime +$RETENTION_DAYS -delete

echo "Database backup complete"
```

#### Manual Backup

```bash
# Stop application (optional, for consistent backup)
docker-compose stop api-gateway

# Create backup
pg_dump -h localhost -U postgres -Fc clearcompliance > backup_manual.dump

# Restart application
docker-compose start api-gateway
```

### 2. Evidence Pack Backup

Evidence packs are immutable compliance artifacts and must be backed up separately.

```bash
#!/bin/bash
# backup-evidence.sh

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/evidence"
EVIDENCE_DIR="/data/evidence"

# Create backup
tar -czf "$BACKUP_DIR/evidence_$TIMESTAMP.tar.gz" -C "$EVIDENCE_DIR" .

# Verify integrity
tar -tzf "$BACKUP_DIR/evidence_$TIMESTAMP.tar.gz" > /dev/null 2>&1
if [ $? -eq 0 ]; then
    echo "Evidence backup successful"
else
    echo "ERROR: Evidence backup verification failed"
    exit 1
fi

# Calculate checksum
sha256sum "$BACKUP_DIR/evidence_$TIMESTAMP.tar.gz" > "$BACKUP_DIR/evidence_$TIMESTAMP.sha256"
```

### 3. Configuration Backup

```bash
#!/bin/bash
# backup-config.sh

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/config"

mkdir -p $BACKUP_DIR

# Backup environment files (excluding secrets)
cp .env.example "$BACKUP_DIR/env_$TIMESTAMP.example"

# Backup Docker configuration
cp docker-compose.yml "$BACKUP_DIR/docker-compose_$TIMESTAMP.yml"
cp docker-compose.dev.yml "$BACKUP_DIR/docker-compose.dev_$TIMESTAMP.yml"

# Backup Prisma schema
cp packages/database/prisma/schema.prisma "$BACKUP_DIR/schema_$TIMESTAMP.prisma"

echo "Configuration backup complete"
```

### 4. Full System Backup

```bash
#!/bin/bash
# full-backup.sh

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/full/$TIMESTAMP"

mkdir -p $BACKUP_DIR

echo "Starting full system backup..."

# Database
./backup-database.sh
cp /backups/postgres/backup_*.dump $BACKUP_DIR/

# Evidence
./backup-evidence.sh
cp /backups/evidence/evidence_*.tar.gz $BACKUP_DIR/

# Configuration
./backup-config.sh
cp -r /backups/config/* $BACKUP_DIR/

# Create manifest
cat > "$BACKUP_DIR/manifest.json" << EOF
{
  "timestamp": "$TIMESTAMP",
  "type": "full",
  "components": ["database", "evidence", "config"],
  "version": "$(git describe --tags 2>/dev/null || echo 'unknown')"
}
EOF

# Create archive
tar -czf "/backups/full_backup_$TIMESTAMP.tar.gz" -C "/backups/full" "$TIMESTAMP"

echo "Full backup complete: /backups/full_backup_$TIMESTAMP.tar.gz"
```

---

## Restore Procedures

### 1. Database Restore

#### Full Database Restore

```bash
#!/bin/bash
# restore-database.sh

BACKUP_FILE=$1

if [ -z "$BACKUP_FILE" ]; then
    echo "Usage: ./restore-database.sh <backup_file.dump>"
    exit 1
fi

# Verify backup integrity
if [ -f "${BACKUP_FILE}.sha256" ]; then
    sha256sum -c "${BACKUP_FILE}.sha256"
    if [ $? -ne 0 ]; then
        echo "ERROR: Backup checksum verification failed"
        exit 1
    fi
fi

# Stop application
docker-compose stop api-gateway

# Drop and recreate database
psql -h localhost -U postgres -c "DROP DATABASE IF EXISTS clearcompliance;"
psql -h localhost -U postgres -c "CREATE DATABASE clearcompliance;"

# Restore from backup
pg_restore -h localhost -U postgres -d clearcompliance "$BACKUP_FILE"

if [ $? -eq 0 ]; then
    echo "Database restore successful"
else
    echo "ERROR: Database restore failed"
    exit 1
fi

# Restart application
docker-compose start api-gateway

echo "Database restore complete"
```

#### Point-in-Time Recovery (if WAL archiving enabled)

```bash
# Stop PostgreSQL
docker-compose stop postgres

# Restore base backup
pg_basebackup -D /var/lib/postgresql/data_new -Fp -Xs -P

# Configure recovery
cat > /var/lib/postgresql/data_new/recovery.conf << EOF
restore_command = 'cp /backups/wal/%f %p'
recovery_target_time = '2026-02-03 14:00:00'
EOF

# Start with recovery
docker-compose start postgres
```

### 2. Evidence Pack Restore

```bash
#!/bin/bash
# restore-evidence.sh

BACKUP_FILE=$1
EVIDENCE_DIR="/data/evidence"

if [ -z "$BACKUP_FILE" ]; then
    echo "Usage: ./restore-evidence.sh <evidence_backup.tar.gz>"
    exit 1
fi

# Verify integrity
if [ -f "${BACKUP_FILE}.sha256" ]; then
    sha256sum -c "${BACKUP_FILE}.sha256"
    if [ $? -ne 0 ]; then
        echo "ERROR: Backup checksum verification failed"
        exit 1
    fi
fi

# Backup current evidence (just in case)
if [ -d "$EVIDENCE_DIR" ]; then
    mv "$EVIDENCE_DIR" "${EVIDENCE_DIR}_old_$(date +%Y%m%d_%H%M%S)"
fi

# Restore evidence
mkdir -p "$EVIDENCE_DIR"
tar -xzf "$BACKUP_FILE" -C "$EVIDENCE_DIR"

echo "Evidence restore complete"
```

### 3. Full System Restore

```bash
#!/bin/bash
# full-restore.sh

BACKUP_FILE=$1

if [ -z "$BACKUP_FILE" ]; then
    echo "Usage: ./full-restore.sh <full_backup.tar.gz>"
    exit 1
fi

RESTORE_DIR="/tmp/restore_$(date +%Y%m%d_%H%M%S)"
mkdir -p $RESTORE_DIR

# Extract backup
tar -xzf "$BACKUP_FILE" -C "$RESTORE_DIR"

# Find the backup directory
BACKUP_DIR=$(ls -d $RESTORE_DIR/*/ | head -1)

echo "Restoring from: $BACKUP_DIR"

# Restore database
DB_BACKUP=$(ls $BACKUP_DIR/*.dump | head -1)
./restore-database.sh "$DB_BACKUP"

# Restore evidence
EVIDENCE_BACKUP=$(ls $BACKUP_DIR/*.tar.gz | head -1)
./restore-evidence.sh "$EVIDENCE_BACKUP"

echo "Full restore complete"
```

---

## Disaster Recovery

### Recovery Time Objectives (RTO)

| Scenario | Target RTO | Procedure |
|----------|------------|-----------|
| Database corruption | 1 hour | Restore from latest backup |
| Hardware failure | 4 hours | Deploy to new infrastructure |
| Data center outage | 8 hours | Failover to DR site |
| Ransomware attack | 24 hours | Clean restore from offline backup |

### Recovery Point Objectives (RPO)

| Data Type | Target RPO | Backup Frequency |
|-----------|------------|------------------|
| Transactions | 1 hour | Continuous WAL archiving |
| Evidence packs | 24 hours | Daily backup |
| Audit logs | 1 hour | Continuous replication |

### Disaster Recovery Checklist

1. **Assessment**
   - [ ] Identify scope of disaster
   - [ ] Assess data loss extent
   - [ ] Notify stakeholders

2. **Infrastructure**
   - [ ] Provision new infrastructure (if needed)
   - [ ] Configure networking
   - [ ] Install dependencies

3. **Data Restoration**
   - [ ] Restore database from backup
   - [ ] Verify data integrity
   - [ ] Restore evidence packs
   - [ ] Verify evidence checksums

4. **Application**
   - [ ] Deploy application
   - [ ] Run database migrations
   - [ ] Configure environment
   - [ ] Test critical functions

5. **Validation**
   - [ ] Run smoke tests
   - [ ] Verify audit log integrity
   - [ ] Test user access
   - [ ] Confirm reconciliation calculations

6. **Communication**
   - [ ] Notify users of restoration
   - [ ] Document incident
   - [ ] Update runbook if needed

---

## Backup Verification

### Daily Verification

```bash
#!/bin/bash
# verify-backup.sh

BACKUP_DIR="/backups/postgres"
LATEST=$(ls -t $BACKUP_DIR/*.dump | head -1)

# Check backup exists
if [ ! -f "$LATEST" ]; then
    echo "ERROR: No backup found"
    exit 1
fi

# Check backup age (should be less than 25 hours)
AGE=$(( ($(date +%s) - $(stat -c %Y "$LATEST")) / 3600 ))
if [ $AGE -gt 25 ]; then
    echo "WARNING: Latest backup is $AGE hours old"
fi

# Verify backup integrity
pg_restore --list "$LATEST" > /dev/null 2>&1
if [ $? -ne 0 ]; then
    echo "ERROR: Backup integrity check failed"
    exit 1
fi

# Verify checksum
if [ -f "${LATEST}.sha256" ]; then
    sha256sum -c "${LATEST}.sha256"
fi

echo "Backup verification passed"
```

### Monthly Restore Test

1. Provision test environment
2. Restore latest backup
3. Run application test suite
4. Verify data integrity
5. Document results
6. Destroy test environment

---

## Monitoring & Alerts

### Backup Monitoring

Configure alerts for:
- Backup job failure
- Backup older than 25 hours
- Backup size anomaly (>20% change)
- Checksum verification failure
- Storage space < 20%

### Example Alert Configuration

```yaml
# alertmanager.yml
groups:
  - name: backup-alerts
    rules:
      - alert: BackupMissing
        expr: time() - backup_last_success_timestamp > 90000
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "Database backup missing"

      - alert: BackupStorageLow
        expr: backup_storage_free_bytes / backup_storage_total_bytes < 0.2
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Backup storage below 20%"
```

---

## Security Considerations

1. **Encryption at Rest**
   - Encrypt backup files with AES-256
   - Store encryption keys separately from backups

2. **Access Control**
   - Limit backup access to operations team
   - Use separate credentials for backup operations
   - Audit all backup/restore operations

3. **Offsite Storage**
   - Replicate backups to geographically separate location
   - Test offsite restore annually

4. **Retention**
   - Daily backups: 30 days
   - Weekly backups: 12 weeks
   - Monthly backups: 12 months
   - Annual backups: 7 years (compliance requirement)

---

## Contact Information

| Role | Contact | Escalation |
|------|---------|------------|
| On-call Operations | ops@example.com | PagerDuty |
| Database Admin | dba@example.com | Phone |
| Security Team | security@example.com | Slack #security |
