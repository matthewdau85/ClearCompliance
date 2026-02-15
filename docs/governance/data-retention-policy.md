# Data Retention and Destruction Policy

**Document ID:** DRP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Privacy Officer
**Approved By:** CISO / Executive Leadership
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This policy defines the retention schedules, storage requirements, and destruction procedures for all data classes managed by the ClearCompliance APGMS platform. It ensures compliance with:
- Australian Privacy Act 1988, APP 11 (Security of Personal Information)
- Taxation Administration Act 1953, s.262A (Record-keeping obligations)
- ATO DSP Operational Security Framework
- ISO 27001 Annex A.5.33 (Protection of Records)

## 2. Scope

This policy applies to all data created, collected, processed, or stored by the ClearCompliance platform, including:
- Data in production databases (PostgreSQL)
- Data in backup systems
- Data in application logs
- Data in evidence packs
- Data in connector integrations
- Data in user sessions and tokens

## 3. Data Classification and Retention Schedule

| Data Class | Classification | Retention Period | Retention Start | Legal Basis | Destruction Method |
|------------|---------------|------------------|-----------------|-------------|-------------------|
| **Payroll transaction data** | Confidential | 7 years | End of financial year in which the period closes | TAA 1953 s.262A; ATO record-keeping | Cryptographic erasure + database purge |
| **Tax calculation records** | Confidential | 7 years | End of financial year in which calculation was performed | TAA 1953 s.262A | Cryptographic erasure + database purge |
| **Ledger entries** | Confidential | 7 years | End of financial year containing the entry | TAA 1953 s.262A; audit integrity | Cryptographic erasure + database purge |
| **Period snapshots** | Confidential | 7 years | Period lock date | Audit evidence integrity | Cryptographic erasure + database purge |
| **Evidence packs** | Confidential | 7 years | Period lock date (generation date) | Regulatory audit support | Cryptographic erasure + file deletion |
| **Audit logs** | Internal | 7 years | Log entry creation date | Security and compliance auditability | Database purge |
| **User account data** | Confidential | Account lifetime + 90 days | Account deactivation date | Access management; reactivation grace | Database purge |
| **Organisation data** | Internal | Account lifetime + 90 days | Account termination date | Tenant management | Database purge |
| **Regulator tokens** | Confidential | Token expiry + 1 year | Token expiry date | Regulator access audit trail | Database purge |
| **Connector credentials** | Confidential | Credential lifetime + 30 days | Credential revocation/replacement | Integration management | Cryptographic erasure |
| **Application access logs** | Internal | 12 months | Log entry creation date | Security monitoring | Log rotation + deletion |
| **Session tokens** | Internal | Session lifetime + 24 hours | Session expiry | Access management | Automatic expiry |
| **CI/CD build artefacts** | Internal | 6 months | Build date | Debugging and audit | Automated cleanup |
| **Database backups** | Confidential | 90 days (daily), 1 year (monthly) | Backup creation date | Disaster recovery | Secure deletion of backup files |

## 4. Retention Rules

### 4.1 Minimum Retention
Data must not be destroyed before the minimum retention period expires, even upon customer request, where legal or regulatory obligations require retention.

### 4.2 Maximum Retention
Data must not be retained beyond the maximum retention period unless:
- A regulatory hold is in effect (Section 6)
- A legal proceeding or investigation requires preservation
- An explicit, documented exception is approved by the Privacy Officer

### 4.3 Period Archival
The APGMS platform supports period archival (ARCHIVED status) which:
- Marks periods as read-only beyond LOCKED
- Preserves all ledger entries and evidence packs for the retention period
- Prevents further modifications to period data

### 4.4 Soft Delete
The following models use soft delete (setting `deletedAt` timestamp) rather than hard delete:
- Account
- Obligation
- Alert
- Incident

Soft-deleted records retain their data for the applicable retention period. Hard deletion occurs during the scheduled destruction process after the retention period expires.

## 5. Destruction Procedures

### 5.1 Cryptographic Erasure
For data encrypted with AES-256-GCM (connector credentials, sensitive fields):
1. Destroy the encryption key associated with the data
2. Verify the data is irrecoverable by attempting decryption
3. Log the destruction event in the audit trail

### 5.2 Database Purge
For unencrypted database records:
1. Execute DELETE statements targeting records past retention
2. Run VACUUM to reclaim storage and prevent recovery from database pages
3. Verify deletion via row count confirmation
4. Log the destruction event

### 5.3 File Deletion
For evidence packs and file-based artefacts:
1. Delete files from storage
2. Overwrite storage blocks (if physical media; cloud provider handles for managed storage)
3. Remove references from database
4. Log the destruction event

### 5.4 Backup Destruction
For database backups past retention:
1. Delete backup files from backup storage
2. Remove from backup catalogue
3. Verify deletion
4. Log the destruction event

### 5.5 Destruction Schedule

| Frequency | Action |
|-----------|--------|
| Daily | Expired session tokens automatically cleaned |
| Weekly | Expired regulator tokens purged |
| Monthly | Application access logs older than 12 months rotated and deleted |
| Quarterly | Data retention review — identify records approaching or past retention |
| Annually | Full retention audit — verify all data classes comply with schedules |

### 5.6 Destruction Log
All destruction events must be logged with:
- Data class and record identifiers
- Destruction method used
- Date and time of destruction
- Person or automated process that performed destruction
- Verification that destruction was successful

Destruction logs are retained for 7 years (they are audit records).

## 6. Regulatory Holds

A regulatory hold suspends normal destruction schedules when:
- A legal proceeding, investigation, or audit requires data preservation
- The ATO or another regulator issues a preservation notice
- Internal investigation requires evidence preservation

### 6.1 Hold Procedures
1. **Initiation:** Privacy Officer or Legal counsel issues hold notice specifying scope (data classes, date ranges, organisations)
2. **Implementation:** Operations team flags affected data as held; destruction scripts skip held records
3. **Monitoring:** Hold status reviewed monthly
4. **Release:** Hold removed when legal/regulatory basis expires; normal retention resumes
5. **Documentation:** All holds documented with dates, scope, and authorising party

## 7. Customer Data Requests

### 7.1 Data Export (APP 12)
Client organisations may request export of their data. ClearCompliance will:
1. Provide data in structured format (JSON/CSV) within 30 business days
2. Include all data classes held for the requesting organisation
3. Exclude data of other tenants (tenant isolation maintained)

### 7.2 Data Deletion Request
When a client organisation terminates service:
1. Organisation data enters the 90-day grace period
2. After 90 days, active data is purged from production database
3. Data subject to minimum retention (tax records, evidence packs) remains until retention period expires
4. All retained data is clearly marked as retention-only (not accessible via API)

## 8. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| **Privacy Officer** | Policy owner; approve exceptions; manage regulatory holds |
| **Operations Lead** | Implement destruction scripts; execute scheduled destruction; verify completions |
| **Engineering Lead** | Build automated retention enforcement; soft delete and archival mechanisms |
| **CISO** | Oversee retention compliance; approve hold requests |
| **All Personnel** | Do not retain data beyond approved periods; report potential violations |

## 9. Related Documents

| Document | Reference |
|----------|-----------|
| Information Security Policy | ISP-001 |
| Privacy Policy | PP-001 |
| Privacy Impact Assessment | PIA-001 |
| Backup & Restore Runbook | `docs/runbooks/BACKUP_RESTORE_RUNBOOK.md` |

## 10. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | Privacy Officer | 2026-02-06 |
| Reviewed | — | CISO | Pending |
| Reviewed | — | Legal | Pending |
| Approved | — | Executive | Pending |

---

*Data Retention and Destruction Policy v1.0 — ClearCompliance Pty Ltd*
*Document ID: DRP-001*
