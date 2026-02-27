# Backup Immutability Architecture with S3 Object Lock

| Field | Value |
|---|---|
| **Document ID** | BIA-001 |
| **Version** | 1.0 |
| **Date** | 28 February 2026 |
| **Classification** | Confidential |
| **Owner** | Platform Engineering |
| **Status** | Planned (B12) |
| **Review Cycle** | Quarterly or on infrastructure change |

---

## 1. Purpose

This document defines the architecture for immutable backups using Amazon S3 Object Lock, providing compliance-grade data protection that satisfies ATO 7-year retention requirements, SOC 2 system operations criteria, and the organisation's business continuity objectives.

Immutable backups prevent accidental or malicious deletion of backup data, ensuring that recovery is always possible even in the event of a compromised administrator account or ransomware attack.

This architecture supports:
- DRBCP-001 (Disaster Recovery and Business Continuity Plan) -- backup integrity
- SOC 2 CC7 (System Operations) -- backup and recovery controls
- SOC 2 A1 (Availability) -- recovery plan testing
- ISO 27001 A.8.13 (Information Backup) -- backup protection
- ATO record-keeping requirements (TAA 1953 s.262A) -- 7-year retention
- DRP-001 (Data Retention Policy) -- retention schedule enforcement

---

## 2. Current State

### 2.1 Existing Backup Mechanisms

| Component | Backup Method | Retention | RPO | Reference |
|---|---|---|---|---|
| RDS PostgreSQL | Automated snapshots with PITR | 35 days (AWS default max) | 1 hour | DRBCP-001 |
| Evidence packs | S3 storage (standard) | Lifetime of organisation | N/A (immutable by design) | Evidence service |
| Audit logs | Database table (immutable via Prisma middleware) | 7 years (DRP-001) | 1 hour (via DB backup) | Audit service |
| Application logs | CloudWatch Logs | 90 days | N/A | Deployment config |
| Code and config | Git repository (GitHub) | Indefinite | N/A | GitHub |

### 2.2 Current Limitations

| Limitation | Risk |
|---|---|
| RDS snapshots limited to 35 days | Cannot meet 7-year retention with RDS snapshots alone |
| No Object Lock on evidence S3 bucket | Evidence packs can be deleted by any IAM principal with `s3:DeleteObject` |
| No immutability on audit log exports | Database-level immutability does not extend to backup copies |
| No verification of backup integrity | No automated checksums or restore testing |
| No lifecycle transitions | All data stored in S3 Standard regardless of age |

---

## 3. Target Architecture

### 3.1 Architecture Overview

```
+------------------------------------------------------------------+
|                     AWS Account (ap-southeast-2)                  |
|                                                                   |
|  +------------------+     +-----------------------------------+   |
|  |   RDS PostgreSQL |     |   AWS Backup                      |   |
|  |   (Multi-AZ)     |     |                                   |   |
|  |                   |     |   Backup Vault                    |   |
|  |  Automated        |     |   (Vault Lock: min 7yr retention) |   |
|  |  snapshots (35d)  |     |                                   |   |
|  +--------+----------+     +--------+-----+-------------------+   |
|           |                         |     |                       |
|           |  Daily export           |     | AWS Backup copies     |
|           |  (Lambda trigger)       |     | RDS snapshots         |
|           v                         v     v                       |
|  +--------------------------------------------------------------+ |
|  |   S3 Bucket: clearcompliance-backups-immutable               | |
|  |   (Object Lock: ENABLED at creation)                         | |
|  |                                                               | |
|  |   /rds-exports/                                               | |
|  |     /daily/2026-02-28/          (90-day Object Lock)         | |
|  |     /monthly/2026-02/           (365-day Object Lock)        | |
|  |                                                               | |
|  |   /evidence-packs/                                            | |
|  |     /{orgId}/{periodId}/        (7-year Object Lock)         | |
|  |                                                               | |
|  |   /audit-logs/                                                | |
|  |     /daily/2026-02-28.jsonl.gz  (7-year Object Lock)        | |
|  |                                                               | |
|  |   Lifecycle Rules:                                            | |
|  |     S3 Standard   ->  S3 Glacier (after 90 days)            | |
|  |     S3 Glacier    ->  Deep Archive (after 365 days)         | |
|  +--------------------------------------------------------------+ |
|                                                                   |
|  +---------------------------+  +-----------------------------+   |
|  |   Lambda: backup-exporter |  |   CloudWatch Alarms         |   |
|  |   (daily at 02:00 AEST)  |  |   - Backup failure          |   |
|  |                           |  |   - Export failure           |   |
|  |   - Export RDS snapshot   |  |   - Object Lock expiry      |   |
|  |   - Export audit logs     |  |   - S3 deletion attempt     |   |
|  |   - Set Object Lock       |  +-----------------------------+   |
|  |   - Verify checksums     |                                     |
|  +---------------------------+                                    |
+------------------------------------------------------------------+
```

### 3.2 Data Flows

**Daily RDS Export:**
1. CloudWatch Events triggers Lambda at 02:00 AEST
2. Lambda identifies the latest RDS automated snapshot
3. Lambda initiates `rds:StartExportTask` to export snapshot to S3 (Parquet format)
4. On completion, Lambda sets Object Lock retention (90 days for daily, 365 days for monthly)
5. Lambda computes SHA-256 checksum of exported files and stores in metadata

**Evidence Pack Storage:**
1. Evidence packs generated by the application are stored in S3 with Object Lock
2. Retention period: 7 years from creation (matching ATO requirements)
3. Evidence packs include Ed25519 signatures and SHA-256 manifests (existing)
4. Object Lock prevents deletion before retention expiry

**Audit Log Export:**
1. Lambda queries audit logs for the previous day via the API
2. Exports as gzipped JSONL to S3
3. Sets 7-year Object Lock retention
4. Computes and stores integrity checksum

### 3.3 Retention Policies

| Data Type | S3 Prefix | Object Lock Retention | Storage Class Transitions | Rationale |
|---|---|---|---|---|
| Daily RDS exports | `/rds-exports/daily/` | 90 days (Governance) | Standard -> Glacier at 90d | Short-term recovery |
| Monthly RDS exports | `/rds-exports/monthly/` | 365 days (Governance) | Standard -> Glacier at 90d -> Deep Archive at 365d | Medium-term recovery |
| Quarterly RDS exports | `/rds-exports/quarterly/` | 7 years (Governance) | Standard -> Glacier at 90d -> Deep Archive at 365d | ATO 7-year retention |
| Evidence packs | `/evidence-packs/` | 7 years (Governance) | Standard -> Glacier at 90d -> Deep Archive at 365d | ATO 7-year retention; regulatory audit evidence |
| Audit log exports | `/audit-logs/` | 7 years (Governance) | Standard -> Glacier at 90d -> Deep Archive at 365d | ATO 7-year retention; SOC 2 CC7 |

---

## 4. S3 Object Lock Configuration

### 4.1 Governance vs Compliance Mode

S3 Object Lock offers two retention modes:

| Mode | Behaviour | Override Possible | Use Case |
|---|---|---|---|
| **Governance** | Objects cannot be deleted or overwritten during retention period | Yes -- IAM principals with `s3:BypassGovernanceRetention` permission can override | Recommended for ClearCompliance |
| **Compliance** | Objects cannot be deleted or overwritten by anyone, including root account | No -- truly immutable, cannot be undone | Highly regulated environments |

**Recommendation: Governance mode.**

Rationale:
- Governance mode provides strong protection against accidental deletion and ransomware
- Allows emergency override by designated principals (break-glass scenario)
- Compliance mode creates risk of unrecoverable storage costs if misconfigured
- Governance mode satisfies SOC 2 and ATO requirements when combined with IAM restrictions
- The `s3:BypassGovernanceRetention` permission is restricted to a break-glass IAM role with MFA requirement

### 4.2 Object Lock Must Be Set at Bucket Creation

S3 Object Lock can only be enabled when a bucket is created. It cannot be added to an existing bucket. This means:
- The immutable backup bucket must be a new, dedicated bucket
- Existing evidence pack data must be copied to the new bucket with Object Lock applied
- The application must be updated to write to the new bucket

---

## 5. Implementation Plan

### Phase 1: Create S3 Bucket with Object Lock (Week 1)

| Task | Detail |
|---|---|
| Create S3 bucket with Object Lock enabled | Must be set at bucket creation; versioning automatically enabled |
| Configure default retention | Governance mode, 90-day default (overridden per-object) |
| Enable server-side encryption | AES-256 (SSE-S3) or KMS (SSE-KMS) if KMS-001 is implemented |
| Block public access | `BlockPublicAcls`, `IgnorePublicAcls`, `BlockPublicPolicy`, `RestrictPublicBuckets` all enabled |
| Configure lifecycle rules | Standard -> Glacier (90d), Glacier -> Deep Archive (365d) |
| Configure access logging | S3 access logs to separate logging bucket |

### Phase 2: Configure AWS Backup Vault (Week 1-2)

| Task | Detail |
|---|---|
| Create AWS Backup vault | Dedicated vault for ClearCompliance |
| Apply vault lock policy | Minimum retention 7 years; prevents vault deletion |
| Configure backup plan for RDS | Daily snapshots retained 90 days; monthly retained 365 days; quarterly retained 7 years |
| Configure copy to S3 | AWS Backup copies snapshots to the Object Lock bucket |
| Test backup plan | Verify first backup completes successfully |

### Phase 3: Lambda Export Function (Week 2-3)

| Task | Detail |
|---|---|
| Create Lambda function | Node.js 20; `backup-exporter` |
| Implement RDS snapshot export | `rds:StartExportTask` with S3 target |
| Implement audit log export | Query audit log API; export as gzipped JSONL |
| Set Object Lock retention per-object | `s3:PutObjectRetention` with appropriate retention period |
| Compute and store checksums | SHA-256 of each exported object; stored in S3 object metadata |
| Schedule via CloudWatch Events | Daily at 02:00 AEST (16:00 UTC previous day) |
| Configure DLQ | SQS dead-letter queue for failed exports |

### Phase 4: Migrate Evidence Packs (Week 3-4)

| Task | Detail |
|---|---|
| Copy existing evidence packs | S3-to-S3 copy with Object Lock retention applied |
| Update application config | Point evidence service to new Object Lock bucket |
| Verify evidence pack signatures | Confirm Ed25519 signatures still valid after copy |
| Remove old bucket (or retain as secondary) | After verification period |

### Phase 5: Monitoring and Alerting (Week 4)

| Task | Detail |
|---|---|
| CloudWatch alarm: backup failure | Alert if daily backup Lambda fails |
| CloudWatch alarm: export failure | Alert if RDS export task fails |
| CloudWatch alarm: deletion attempt | Alert on `s3:DeleteObject` or `s3:PutObjectRetention` (reduce retention) events |
| CloudWatch alarm: Object Lock bypass | Alert on `s3:BypassGovernanceRetention` usage |
| Dashboard | Backup status, storage usage, retention distribution |

---

## 6. Terraform Resources

### 6.1 S3 Bucket with Object Lock

```hcl
resource "aws_s3_bucket" "immutable_backups" {
  bucket = "clearcompliance-backups-immutable-${var.environment}"

  object_lock_enabled = true

  tags = {
    Environment = var.environment
    Service     = "clearcompliance"
    Purpose     = "immutable-backups"
    ManagedBy   = "terraform"
  }
}

resource "aws_s3_bucket_versioning" "immutable_backups" {
  bucket = aws_s3_bucket.immutable_backups.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_object_lock_configuration" "immutable_backups" {
  bucket = aws_s3_bucket.immutable_backups.id

  rule {
    default_retention {
      mode = "GOVERNANCE"
      days = 90
    }
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "immutable_backups" {
  bucket = aws_s3_bucket.immutable_backups.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "aws:kms"
      kms_master_key_id = aws_kms_key.data_encryption.arn  # From KMS-001
    }
    bucket_key_enabled = true
  }
}

resource "aws_s3_bucket_public_access_block" "immutable_backups" {
  bucket = aws_s3_bucket.immutable_backups.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_lifecycle_configuration" "immutable_backups" {
  bucket = aws_s3_bucket.immutable_backups.id

  rule {
    id     = "transition-to-glacier"
    status = "Enabled"

    transition {
      days          = 90
      storage_class = "GLACIER"
    }

    transition {
      days          = 365
      storage_class = "DEEP_ARCHIVE"
    }

    filter {
      prefix = ""
    }
  }
}
```

### 6.2 AWS Backup Vault

```hcl
resource "aws_backup_vault" "main" {
  name        = "clearcompliance-vault-${var.environment}"
  kms_key_arn = aws_kms_key.data_encryption.arn

  tags = {
    Environment = var.environment
    Service     = "clearcompliance"
    ManagedBy   = "terraform"
  }
}

resource "aws_backup_vault_lock_configuration" "main" {
  backup_vault_name   = aws_backup_vault.main.name
  min_retention_days  = 2555  # 7 years (7 * 365)
  max_retention_days  = 2920  # 8 years (buffer)
  changeable_for_days = 3     # 3-day grace period to modify lock
}
```

### 6.3 AWS Backup Plan

```hcl
resource "aws_backup_plan" "rds" {
  name = "clearcompliance-rds-backup-${var.environment}"

  # Daily backups retained 90 days
  rule {
    rule_name         = "daily-backup"
    target_vault_name = aws_backup_vault.main.name
    schedule          = "cron(0 16 * * ? *)"  # 02:00 AEST (16:00 UTC)
    start_window      = 60   # minutes
    completion_window = 180  # minutes

    lifecycle {
      delete_after = 90
    }

    copy_action {
      destination_vault_arn = aws_backup_vault.main.arn
      lifecycle {
        delete_after = 90
      }
    }
  }

  # Monthly backups retained 365 days
  rule {
    rule_name         = "monthly-backup"
    target_vault_name = aws_backup_vault.main.name
    schedule          = "cron(0 16 1 * ? *)"  # 1st of month, 02:00 AEST
    start_window      = 60
    completion_window = 360

    lifecycle {
      delete_after = 365
    }
  }

  # Quarterly backups retained 7 years
  rule {
    rule_name         = "quarterly-backup"
    target_vault_name = aws_backup_vault.main.name
    schedule          = "cron(0 16 1 1,4,7,10 ? *)"  # 1st of Jan/Apr/Jul/Oct
    start_window      = 60
    completion_window = 360

    lifecycle {
      cold_storage_after = 90
      delete_after       = 2555  # 7 years
    }
  }

  tags = {
    Environment = var.environment
    Service     = "clearcompliance"
    ManagedBy   = "terraform"
  }
}

resource "aws_backup_selection" "rds" {
  iam_role_arn = aws_iam_role.backup_role.arn
  name         = "clearcompliance-rds-selection"
  plan_id      = aws_backup_plan.rds.id

  resources = [
    aws_db_instance.main.arn
  ]
}
```

### 6.4 Lambda Function

```hcl
resource "aws_lambda_function" "backup_exporter" {
  function_name = "clearcompliance-backup-exporter-${var.environment}"
  runtime       = "nodejs20.x"
  handler       = "index.handler"
  timeout       = 900  # 15 minutes
  memory_size   = 256

  role = aws_iam_role.backup_exporter_role.arn

  environment {
    variables = {
      BACKUP_BUCKET   = aws_s3_bucket.immutable_backups.id
      RDS_INSTANCE_ID = aws_db_instance.main.identifier
      KMS_KEY_ARN     = aws_kms_key.data_encryption.arn
      ENVIRONMENT     = var.environment
    }
  }

  dead_letter_config {
    target_arn = aws_sqs_queue.backup_dlq.arn
  }

  tags = {
    Environment = var.environment
    Service     = "clearcompliance"
    ManagedBy   = "terraform"
  }
}

resource "aws_cloudwatch_event_rule" "daily_backup_export" {
  name                = "clearcompliance-daily-backup-export"
  description         = "Triggers daily RDS export and audit log backup"
  schedule_expression = "cron(0 16 * * ? *)"  # 02:00 AEST
}

resource "aws_cloudwatch_event_target" "backup_exporter" {
  rule      = aws_cloudwatch_event_rule.daily_backup_export.name
  target_id = "BackupExporter"
  arn       = aws_lambda_function.backup_exporter.arn
}
```

### 6.5 IAM Roles

```hcl
# Backup exporter Lambda role
resource "aws_iam_role" "backup_exporter_role" {
  name = "clearcompliance-backup-exporter-${var.environment}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "backup_exporter_policy" {
  name = "backup-exporter-policy"
  role = aws_iam_role.backup_exporter_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "RDSExport"
        Effect = "Allow"
        Action = [
          "rds:StartExportTask",
          "rds:DescribeExportTasks",
          "rds:DescribeDBSnapshots"
        ]
        Resource = ["*"]
      },
      {
        Sid    = "S3Write"
        Effect = "Allow"
        Action = [
          "s3:PutObject",
          "s3:PutObjectRetention",
          "s3:GetObject",
          "s3:ListBucket"
        ]
        Resource = [
          aws_s3_bucket.immutable_backups.arn,
          "${aws_s3_bucket.immutable_backups.arn}/*"
        ]
      },
      {
        Sid    = "KMSEncrypt"
        Effect = "Allow"
        Action = [
          "kms:GenerateDataKey",
          "kms:Decrypt"
        ]
        Resource = [aws_kms_key.data_encryption.arn]
      },
      {
        Sid    = "CloudWatchLogs"
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ]
        Resource = ["arn:aws:logs:*:*:*"]
      }
    ]
  })
}

# Break-glass role for Governance mode override (emergency only)
resource "aws_iam_role" "break_glass" {
  name = "clearcompliance-break-glass-${var.environment}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { AWS = "arn:aws:iam::${data.aws_caller_identity.current.account_id}:root" }
      Condition = {
        Bool = { "aws:MultiFactorAuthPresent" = "true" }
      }
    }]
  })
}

resource "aws_iam_role_policy" "break_glass_policy" {
  name = "break-glass-governance-bypass"
  role = aws_iam_role.break_glass.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid    = "GovernanceBypass"
      Effect = "Allow"
      Action = ["s3:BypassGovernanceRetention"]
      Resource = ["${aws_s3_bucket.immutable_backups.arn}/*"]
    }]
  })
}
```

---

## 7. Cost Estimate

| Component | Unit Cost | Monthly Estimate | Notes |
|---|---|---|---|
| S3 Standard (first 90 days) | $0.025/GB | $2.50 (100 GB) | Recent backups, evidence packs |
| S3 Glacier (90-365 days) | $0.005/GB | $2.50 (500 GB) | Intermediate-age backups |
| S3 Glacier Deep Archive (365d+) | $0.002/GB | $2.00 (1 TB) | Long-term 7-year retention |
| AWS Backup vault | Included in S3 costs | -- | Metadata only |
| Lambda (backup-exporter) | $0.20 per 1M requests | $0.01 | 30 invocations/month |
| RDS snapshot export | $0.01/GB | $1.00 (100 GB) | Parquet format export |
| S3 API requests | $0.005/1000 PUT | $0.05 | Daily exports |
| CloudWatch alarms | $0.10/alarm | $0.50 | 5 alarms |
| **Total (Year 1)** | | **~$20-30/month** | Growing to ~$40-50/month by Year 3 |
| **Total (7-year cumulative)** | | **~$2,000-4,000** | Depends on data growth |

Cost is modest. Glacier Deep Archive at $0.002/GB makes 7-year retention economically feasible even at scale.

---

## 8. Verification and Testing

### 8.1 Quarterly Backup Restore Test

| Step | Procedure | Expected Result |
|---|---|---|
| 1 | Select a quarterly RDS export from S3 | Object exists with Object Lock retention active |
| 2 | Restore from Glacier (if applicable) | Restore completes within SLA (3-5 hours for Glacier, 12 hours for Deep Archive) |
| 3 | Import into staging RDS instance | `pg_restore` completes without errors |
| 4 | Run audit log hash chain verification | All hash chains valid |
| 5 | Run ledger balance recomputation | Balances match pre-backup state |
| 6 | Run tenant isolation verification | No cross-tenant data leakage |
| 7 | Record results | Logged in DR test history |

### 8.2 Integrity Checksum Verification

| Step | Procedure | Expected Result |
|---|---|---|
| 1 | Retrieve SHA-256 checksum from S3 object metadata | Checksum present |
| 2 | Download object and compute SHA-256 | Computed hash matches stored metadata |
| 3 | Verify evidence pack Ed25519 signatures | All signatures valid |

### 8.3 Deletion Attempt Test

| Step | Procedure | Expected Result |
|---|---|---|
| 1 | Attempt `s3:DeleteObject` on locked object with standard IAM role | Request denied (403 AccessDenied) |
| 2 | Attempt `s3:PutObjectRetention` to reduce retention | Request denied (403 AccessDenied) |
| 3 | Verify CloudWatch alarm fires on deletion attempt | Alarm triggered |
| 4 | Attempt deletion with break-glass role (MFA required) | Request succeeds (Governance mode override) |
| 5 | Verify CloudTrail logs the bypass event | Event logged with principal, timestamp, MFA context |

### 8.4 Test Schedule

| Test | Frequency | Responsible | Record |
|---|---|---|---|
| Backup restore test | Quarterly | Platform Engineering | DR test history (dr-testing-plan.md) |
| Integrity checksum verification | Monthly (automated) | Lambda function | CloudWatch metrics |
| Deletion attempt test | Bi-annually | Security Engineering | Security audit log |
| Glacier retrieval time test | Annually | Platform Engineering | DR test history |

---

## 9. Alignment with Existing Documents

| Document | ID | Alignment |
|---|---|---|
| Disaster Recovery and BCP | DRBCP-001 | Extends RDS backup strategy with immutable S3 storage; supports RTO 4h / RPO 1h targets |
| Data Retention Policy | DRP-001 | Enforces retention schedules via Object Lock: 90d daily, 365d monthly, 7yr tax records |
| SOC 2 TSC Mapping | SOC2-001 | Addresses CC7.1-CC7.5 (system operations), A1.2-A1.3 (backup and recovery) |
| SLO Definitions | SLO-001 | Backup success rate SLO: 100% of scheduled backups |
| Trust Boundaries | ARCH-TB-001 | TB-2 (Gateway to Database): backup data encrypted at rest with same controls |
| KMS Migration | KMS-001 | S3 bucket uses KMS CMK for server-side encryption (SSE-KMS) |
| Privacy Impact Assessment | PIA-001 | Backup data contains PII; Object Lock ensures retention compliance |

---

## 10. Operational Runbook

### 10.1 Responding to Backup Failure Alarm

1. Check CloudWatch alarm details for the failed backup
2. Check Lambda function logs in CloudWatch Logs
3. Check SQS dead-letter queue for failed messages
4. Common causes: RDS snapshot not yet available, S3 permission error, KMS key issue
5. Re-trigger Lambda manually if transient failure
6. If persistent: check RDS snapshot status, IAM permissions, KMS key state
7. Escalate if backup has been failing for more than 24 hours

### 10.2 Retrieving Data from Glacier/Deep Archive

1. Identify the object to retrieve (S3 prefix + date)
2. Initiate S3 restore: `aws s3api restore-object --bucket BUCKET --key KEY --restore-request '{"Days":7,"GlacierJobParameters":{"Tier":"Standard"}}'`
3. Wait for restore completion (Glacier: 3-5 hours; Deep Archive: up to 12 hours)
4. Download restored object
5. Verify checksum before importing

### 10.3 Break-Glass Governance Override

This procedure requires explicit executive approval and MFA authentication.

1. Obtain written approval from CISO or CTO
2. Assume break-glass IAM role with MFA
3. Execute the required operation (delete or modify retention)
4. Log the action in the security audit log with justification
5. Verify CloudTrail recorded the `s3:BypassGovernanceRetention` event
6. Conduct post-action review within 24 hours

---

## 11. Security Considerations

| Consideration | Control |
|---|---|
| Backup encryption | SSE-KMS using the CMK from KMS-001; all data encrypted at rest |
| Access control | Dedicated IAM roles; Lambda has minimal permissions; no direct human write access |
| Governance override | Restricted to break-glass role; requires MFA; logged in CloudTrail |
| Ransomware protection | Object Lock prevents deletion even if IAM credentials are compromised (without break-glass MFA) |
| Cross-region resilience | S3 Cross-Region Replication (CRR) can be added for ap-southeast-4 (Melbourne) as future enhancement |
| Tenant data separation | Backup exports contain all tenants; access restricted to Platform Engineering role only |
| Key dependency | If KMS CMK is deleted, backup data becomes unrecoverable; CMK has 30-day deletion window (KMS-001) |

---

## 12. Future Enhancements

| Enhancement | Priority | Description |
|---|---|---|
| Cross-region replication | Medium | Replicate immutable backups to ap-southeast-4 (Melbourne) for regional DR |
| Per-tenant backup exports | Low | Export individual tenant data for data portability requests (DSAR) |
| Compliance mode evaluation | Low | Evaluate switching from Governance to Compliance mode after operational maturity |
| Automated restore testing | Medium | Lambda-based quarterly restore test with automated verification |
| Backup encryption with per-tenant KMS keys | Low | Aligns with KMS-001 per-tenant DEK architecture |

---

## 13. Related Documents

- `docs/governance/disaster-recovery-bcp.md` -- DRBCP-001 (DR and BCP)
- `docs/governance/data-retention-policy.md` -- DRP-001 (retention schedules)
- `docs/operations/dr-testing-plan.md` -- DR testing plan and schedule
- `docs/operations/failure-recovery.md` -- Failure recovery runbook
- `docs/compliance/soc2-tsc-mapping.md` -- SOC2-001 (CC7, A1 mapping)
- `docs/operations/SLO_DEFINITIONS.md` -- SLO-001 (backup success rate SLO)
- `docs/architecture/AWS_KMS_MIGRATION.md` -- KMS-001 (CMK for backup encryption)
- `docs/operations/AWS_DEPLOYMENT_ARCHITECTURE.md` -- AWS architecture reference
- `docs/operations/AWS_PRODUCTION_ARCHITECTURE.md` -- Production deployment reference
- `docs/architecture/trust-boundaries.md` -- ARCH-TB-001 (TB-2 database boundary)

---

## 14. Revision History

| Version | Date | Author | Changes |
|---|---|---|---|
| 1.0 | 2026-02-28 | Platform Engineering | Initial release |

---

*Backup Immutability Architecture v1.0 -- ClearCompliance Pty Ltd*
*Document ID: BIA-001*
