# Break-Glass Emergency Access Procedure

**Document ID:** BG-001
**Version:** 1.0
**Classification:** Confidential
**Owner:** Platform Engineering
**Effective Date:** 2026-02-27
**Next Review:** 2026-08-27

---

## 1. Purpose

This runbook defines emergency ("break-glass") access procedures for situations where normal access controls are insufficient to resolve a critical incident. Break-glass access bypasses standard RBAC and approval workflows to enable rapid incident response.

## 2. Scope

Covers emergency access to:
- Production database (PostgreSQL on RDS)
- Application servers (ECS Fargate tasks)
- AWS infrastructure (IAM, secrets, networking)
- Electron desktop local database

## 3. Authorisation

| Severity | Who May Authorise | Notification Required |
|----------|-------------------|----------------------|
| P1 (Critical) | CTO or Engineering Lead | Notify CEO within 1 hour |
| P2 (High) | Engineering Lead | Notify CTO within 4 hours |
| P3+ | Not eligible for break-glass | Use standard access procedures |

## 4. Break-Glass Procedures

### 4.1 Production Database Access

**Scenario:** Direct database access needed for data corruption, stuck migrations, or incident investigation.

**Steps:**
1. **Deploy temporary bastion** (no standing bastion exists by design):
   ```bash
   # Deploy bastion in private subnet with RDS access
   aws ec2 run-instances \
     --image-id ami-0abcdef1234567890 \
     --instance-type t3.micro \
     --subnet-id $PRIVATE_SUBNET_ID \
     --security-group-ids $BASTION_SG_ID \
     --key-name emergency-access \
     --tag-specifications 'ResourceType=instance,Tags=[{Key=Purpose,Value=break-glass},{Key=Ticket,Value=INC-XXXX}]'
   ```
2. **Connect via AWS SSM Session Manager** (preferred — no SSH key management):
   ```bash
   aws ssm start-session --target $INSTANCE_ID
   ```
3. **Retrieve database credentials** from Secrets Manager:
   ```bash
   aws secretsmanager get-secret-value --secret-id apgms/production/database
   ```
4. **Connect to RDS** with read-only user first; escalate to write only if required:
   ```bash
   psql -h $RDS_ENDPOINT -U readonly -d apgms
   ```
5. **Record all SQL commands** in incident log
6. **Terminate bastion** immediately after use:
   ```bash
   aws ec2 terminate-instances --instance-ids $INSTANCE_ID
   ```

### 4.2 Application Emergency Access

**Scenario:** Need to bypass authentication, disable a feature, or force maintenance mode.

**Steps:**
1. **Enable maintenance mode** via environment variable:
   ```bash
   aws ecs update-service --cluster apgms-prod \
     --service api-gateway \
     --force-new-deployment \
     --task-definition apgms-api:$REVISION  # with MAINTENANCE_MODE=true
   ```
2. **Force-rotate JWT signing keys** (invalidates all sessions):
   ```bash
   # Generate new key pair
   openssl genpkey -algorithm ED25519 -out new-jwt-key.pem
   # Update Secrets Manager
   aws secretsmanager update-secret --secret-id apgms/production/jwt-signing-key \
     --secret-string file://new-jwt-key.pem
   # Force new deployment to pick up new key
   aws ecs update-service --cluster apgms-prod --service api-gateway --force-new-deployment
   ```
3. **Disable specific user/organisation** (direct DB if API unavailable):
   ```sql
   UPDATE users SET "isActive" = false WHERE id = '<user-id>';
   UPDATE organisations SET "prototypeMode" = true WHERE id = '<org-id>';
   ```

### 4.3 AWS Infrastructure Emergency Access

**Scenario:** IAM lockout, compromised credentials, infrastructure failure.

**Steps:**
1. **Activate root account** (requires MFA from secure vault)
2. **Revoke compromised IAM credentials**:
   ```bash
   aws iam update-access-key --user-name $USER --access-key-id $KEY_ID --status Inactive
   ```
3. **Rotate all secrets** per `docs/runbooks/key-rotation.md`
4. **Review CloudTrail** for unauthorised access:
   ```bash
   aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=ConsoleLogin \
     --start-time $(date -d '24 hours ago' -Iseconds)
   ```

### 4.4 Desktop/Electron Emergency Access

**Scenario:** User's local database is corrupted or application won't start.

**Steps:**
1. **Locate database directory**: `%APPDATA%/apgms/data/` (Windows) or `~/Library/Application Support/apgms/data/` (macOS)
2. **Backup existing data**: Copy entire `data/` directory
3. **Reset database**: Delete `data/` directory; application will reinitialise on next start
4. **Restore from backup** if available: Replace `data/` with known-good backup

## 5. Post-Access Requirements

| Requirement | Timeframe | Owner |
|-------------|-----------|-------|
| Log all actions taken during break-glass | During incident | Responder |
| Create SecurityAuditLog entry | Within 1 hour of access | Responder |
| File incident report | Within 24 hours | Engineering Lead |
| Rotate any credentials used | Within 4 hours | Platform Engineering |
| Terminate temporary infrastructure | Immediately after use | Responder |
| Post-incident review | Within 5 business days | Engineering Lead + CTO |

## 6. Access Credentials Location

| Credential | Storage | Access Method |
|------------|---------|---------------|
| RDS master password | AWS Secrets Manager | `apgms/production/database` |
| JWT signing key | AWS Secrets Manager | `apgms/production/jwt-signing-key` |
| Connector encryption key | AWS Secrets Manager | `apgms/production/connector-secret-key` |
| AWS root account MFA | Physical security vault | CEO/CTO physical access only |
| Emergency SSH key pair | AWS Systems Manager Parameter Store | `/apgms/emergency/ssh-key` |

## 7. Testing

- **Quarterly**: Tabletop exercise of database access scenario
- **Semi-annually**: Live drill deploying and terminating bastion instance
- **Annually**: Full break-glass exercise including credential rotation

## 8. Related Documents

- `docs/governance/incident-response.md` — Incident response plan
- `docs/governance/BREACH_NOTIFICATION_PROCEDURE.md` — Breach notification
- `docs/runbooks/key-rotation.md` — Key rotation procedures
- `docs/governance/disaster-recovery-bcp.md` — Business continuity plan

---

*Break-Glass Emergency Access Procedure v1.0 — ClearCompliance Pty Ltd*
*Document ID: BG-001*
