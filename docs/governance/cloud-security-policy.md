# Cloud Security Policy

> **Last verified:** 24 February 2026 | **Codebase:** v1.42.0 | **Status:** New document

**Document ID:** CSP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Engineering Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This policy establishes the security requirements, controls, and governance procedures for cloud services used by ClearCompliance Pty Ltd. It ensures that cloud deployments meet the organisation's security, privacy, and regulatory obligations, including the Australian Privacy Act 1988, ATO Digital Service Provider requirements, and SOC 2 Trust Services Criteria.

This policy supports compliance with:

- ISO/IEC 27001:2022 -- Annex A, Control A.5.23 (Information security for use of cloud services)
- AWS Well-Architected Framework -- Security Pillar
- Australian Signals Directorate (ASD) Cloud Security Guidance
- ACSC Information Security Manual (ISM) -- Cloud Computing
- SOC 2 Common Criteria CC6.1 (Logical and Physical Access Controls)

---

## 2. Scope

This policy applies to:

- All cloud services and infrastructure operated by or on behalf of ClearCompliance
- All cloud service provider (CSP) accounts, subscriptions, and resources
- All environments: development, staging, and production
- All personnel who create, manage, or access cloud resources
- All data stored, processed, or transmitted via cloud services

### 2.1 Cloud Services in Use

| Service Provider | Services Used | Purpose | Data Classification |
|-----------------|---------------|---------|---------------------|
| **Amazon Web Services (AWS)** | ECS Fargate, RDS PostgreSQL, S3, CloudFront, Route 53, VPC, IAM, KMS, CloudTrail, CloudWatch, GuardDuty, Secrets Manager, ALB | Primary infrastructure platform | Critical / Confidential |
| **GitHub** | Repositories, Actions, Dependabot, Security Advisories | Source code management and CI/CD | Confidential |
| **Anthropic** | Claude API | AI-assisted compliance features (anomaly detection, chatbot) | Confidential (query content) |

---

## 3. Cloud Service Provider Selection Criteria

Before adopting any new cloud service, the following criteria must be evaluated:

| Criterion | Requirement | Verification |
|-----------|-------------|-------------|
| **Security Certifications** | Must hold SOC 2 Type II, ISO 27001, or equivalent. AWS must hold IRAP assessment. | Review current attestation reports |
| **Data Residency** | Must offer data storage in Australia (ap-southeast-2 or equivalent) | Confirm region availability in service documentation |
| **Encryption** | Must support encryption at rest and in transit with customer-managed keys | Review encryption documentation |
| **Access Controls** | Must support IAM, MFA, and audit logging | Review IAM and logging capabilities |
| **SLA** | Must provide documented availability SLAs appropriate to the service criticality | Review SLA documentation |
| **Incident Notification** | Must commit to timely notification of security incidents affecting customer data | Review shared responsibility and incident notification terms |
| **Data Processing Agreement** | Must provide a DPA or equivalent covering Australian Privacy Act obligations | Review legal terms |
| **Exit Strategy** | Data export and account termination procedures must be documented | Confirm data portability options |

New cloud services must be approved by the Engineering Lead and documented in the vendor register (see `docs/governance/vendor-management-policy.md`).

---

## 4. Shared Responsibility Model

### 4.1 AWS Shared Responsibility

| Layer | AWS Responsibility | ClearCompliance Responsibility |
|-------|-------------------|-------------------------------|
| **Physical Infrastructure** | Data centre physical security, power, cooling, networking hardware | N/A |
| **Hypervisor / Host** | Compute isolation, host OS patching, hardware maintenance | N/A |
| **Managed Services** | RDS engine patching, S3 durability and availability, CloudFront edge security | Configuration, access policies, encryption settings |
| **Network** | Core backbone, DDoS mitigation (Shield Standard) | VPC design, security groups, NACLs, routing |
| **Identity** | IAM service availability | IAM policies, user management, MFA enforcement, key rotation |
| **Application** | N/A | Application code security, authentication, authorisation, input validation |
| **Data** | Storage durability (per service SLA) | Data classification, encryption key management, access controls, backup validation |
| **Compliance** | AWS compliance attestations (SOC 2, ISO 27001, IRAP) | Application-level compliance, audit evidence, regulatory reporting |

### 4.2 GitHub Shared Responsibility

| Layer | GitHub Responsibility | ClearCompliance Responsibility |
|-------|----------------------|-------------------------------|
| **Platform** | Service availability, repository integrity, runner security | Repository access controls, branch protection, secret management |
| **CI/CD** | Actions runner isolation, marketplace security | Workflow security, dependency pinning, secret scoping |
| **Security** | Dependabot service, advisory database | Triage and remediation of alerts, dependency update policy |

---

## 5. Data Residency and Sovereignty

### 5.1 Requirements

| Requirement | Detail |
|-------------|--------|
| **Primary Region** | All data must reside in AWS ap-southeast-2 (Sydney, New South Wales, Australia) |
| **Cross-Region Replication** | Not permitted without explicit written approval from Executive Leadership and legal review |
| **Data Sovereignty** | All data is subject to Australian law. No data may be transferred to jurisdictions without adequate privacy protections without a Data Transfer Impact Assessment |
| **CDN Edge Caching** | CloudFront may cache static assets (HTML, CSS, JS) at edge locations globally. No customer data is cached at edge locations. |
| **Backup Storage** | All backups must reside within ap-southeast-2 |

### 5.2 Verification

Data residency is enforced through:

- Terraform `provider` blocks specifying `region = "ap-southeast-2"`
- AWS Service Control Policies (SCPs) restricting resource creation to approved regions (planned)
- Quarterly review of all resources to confirm region compliance

---

## 6. Identity and Access Management

### 6.1 AWS IAM Policy

| Control | Requirement |
|---------|-------------|
| **Root Account** | Root account credentials must be secured with a hardware MFA device. Root must not be used for day-to-day operations. Root access events trigger immediate alerts. |
| **IAM Users** | Individual IAM users for each person requiring console or CLI access. No shared accounts. |
| **MFA** | Multi-factor authentication is mandatory for all IAM users with console access. Hardware tokens preferred; virtual MFA (TOTP) acceptable. |
| **Least Privilege** | IAM policies grant the minimum permissions necessary for each role. Wildcard (`*`) resource permissions are prohibited in production. |
| **Access Keys** | Programmatic access keys must be rotated every 90 days. Unused keys must be deactivated after 30 days of inactivity. |
| **Service Roles** | ECS tasks, Lambda functions, and other services use IAM roles with scoped policies -- never long-lived access keys. |
| **SSO** | AWS IAM Identity Centre (SSO) is the preferred access method when team size warrants. |

### 6.2 Access Review

| Review | Frequency | Reviewer | Scope |
|--------|-----------|----------|-------|
| IAM user and role audit | Quarterly | Engineering Lead | All IAM users, roles, and policies |
| Console access review | Quarterly | Engineering Lead | Active console users, MFA status |
| Access key age review | Monthly | Automated (CloudWatch rule) | Keys older than 90 days |
| Permission boundary review | Annually | Security Lead | IAM permission boundaries and SCPs |

---

## 7. Network Security

### 7.1 VPC Architecture

| Component | Configuration |
|-----------|--------------|
| **VPC** | Dedicated VPC per environment (production, staging) |
| **Public Subnets** | Application Load Balancer only. No application or data tier resources in public subnets. |
| **Private Subnets** | ECS Fargate tasks (API Gateway) in private subnets with NAT Gateway egress |
| **Data Subnets** | RDS PostgreSQL instances in isolated data subnets with no internet access |
| **Availability Zones** | Resources distributed across at least 2 AZs in ap-southeast-2 |
| **NAT Gateway** | Single NAT Gateway per AZ for private subnet egress (outbound API calls, package downloads) |

### 7.2 Security Groups

| Resource | Inbound | Outbound |
|----------|---------|----------|
| ALB | 443/tcp from 0.0.0.0/0 (HTTPS) | ECS security group on application port |
| ECS Tasks | Application port from ALB security group only | 5432/tcp to RDS security group; 443/tcp for external APIs |
| RDS | 5432/tcp from ECS security group only | None (no internet access) |

### 7.3 Network Controls

| Control | Status |
|---------|--------|
| **No public database access** | Enforced -- RDS is in isolated data subnets with no public IP |
| **TLS everywhere** | ALB terminates TLS 1.3; internal traffic encrypted in transit |
| **VPC Flow Logs** | Enabled for all VPCs, stored in CloudWatch Logs |
| **AWS WAF** | Planned -- for ALB ingress, managed rule groups for OWASP Top 10 |
| **Private Link** | Planned -- for S3 and other AWS service access without internet traversal |

---

## 8. Encryption

### 8.1 Encryption at Rest

| Resource | Encryption | Key Management |
|----------|-----------|----------------|
| RDS PostgreSQL | AES-256 (AWS KMS) | AWS-managed key (default) or customer-managed CMK |
| S3 Buckets | AES-256 (SSE-S3 or SSE-KMS) | Per-bucket key policy |
| EBS Volumes | AES-256 (AWS KMS) | Default EBS encryption enabled at account level |
| Application Data | AES-256-GCM (connector credentials) | Application-managed key from AWS Secrets Manager |
| Secrets Manager | AES-256 (AWS KMS) | AWS-managed key |

### 8.2 Encryption in Transit

| Path | Protocol | Minimum Version |
|------|----------|----------------|
| Client to ALB | TLS | 1.2 (1.3 preferred) |
| ALB to ECS | TLS or encrypted overlay | Per ECS task configuration |
| ECS to RDS | TLS | 1.2 (enforced via `sslmode=require`) |
| ECS to S3 | HTTPS | TLS 1.2 |
| ECS to external APIs | HTTPS | TLS 1.2 |

### 8.3 Key Management

| Requirement | Detail |
|-------------|--------|
| **KMS Key Policy** | Key policies restrict access to authorised IAM roles only |
| **Key Rotation** | Automatic annual rotation enabled for all CMKs |
| **Application Keys** | JWT signing secret, AES-256-GCM key, Ed25519 private key stored in AWS Secrets Manager |
| **Key Access Audit** | KMS key usage logged via CloudTrail |

---

## 9. Logging and Monitoring

### 9.1 Logging Services

| Service | Purpose | Retention |
|---------|---------|-----------|
| **AWS CloudTrail** | API call logging for all AWS management and data events | 90 days (default); archived to S3 for 1 year |
| **Amazon CloudWatch Logs** | Application logs, VPC Flow Logs, RDS logs | 30 days active; archived per retention policy |
| **Amazon GuardDuty** | Continuous threat detection across CloudTrail, VPC Flow Logs, DNS logs | Findings retained for 90 days |
| **Application Audit Log** | Immutable, hash-chained audit log within the APGMS database | Indefinite (compliance requirement) |

### 9.2 Alerting

| Alert | Condition | Notification |
|-------|-----------|-------------|
| Root account login | Any root account activity | Immediate -- Engineering Lead + Executive Leadership |
| IAM policy change | Any IAM policy creation, modification, or deletion | Within 15 minutes -- Engineering Lead |
| Security group change | Any inbound rule modification | Within 15 minutes -- Engineering Lead |
| GuardDuty finding (High/Critical) | Severity >= High | Immediate -- Engineering Lead |
| API 5xx error rate | > 5% over 5 minutes | Within 5 minutes -- On-call engineer |
| RDS CPU utilisation | > 80% sustained for 10 minutes | Within 10 minutes -- On-call engineer |
| Unusual API call volume | Anomaly detection via CloudWatch | Within 15 minutes -- Engineering Lead |

### 9.3 Log Protection

- CloudTrail logs are delivered to a dedicated S3 bucket with versioning and MFA Delete enabled
- Log files are validated using CloudTrail log file integrity validation
- Access to log buckets is restricted to read-only for audit purposes; no delete access for non-root users

---

## 10. Container Security

### 10.1 ECS Fargate Controls

| Control | Detail |
|---------|--------|
| **Serverless Containers** | Fargate eliminates the need to manage underlying EC2 instances, reducing the attack surface |
| **Immutable Deployments** | Each deployment creates new task definitions; no in-place patching of running containers |
| **Image Source** | Docker images built from controlled Dockerfiles in the repository |
| **Image Scanning** | ECR image scanning enabled for CVE detection on push (planned: Trivy in CI) |
| **Minimal Base Images** | Node.js Alpine-based images to minimise attack surface |
| **No SSH** | No SSH access to containers; debugging via CloudWatch Logs and ECS Exec (with audit logging) |
| **Read-Only Root** | Container root filesystem is read-only where possible |
| **Resource Limits** | CPU and memory limits defined in task definitions to prevent resource abuse |

### 10.2 Image Management

| Practice | Detail |
|----------|--------|
| **Image Tagging** | Images tagged with git commit SHA and semantic version |
| **Image Retention** | ECR lifecycle policy retains last 10 images per repository |
| **Base Image Updates** | Node.js base image updated monthly or on security advisory |
| **No Secrets in Images** | Secrets injected at runtime via ECS task definition and Secrets Manager |

---

## 11. Backup and Disaster Recovery

### 11.1 RDS Backup

| Setting | Value |
|---------|-------|
| **Automated Backups** | Enabled with 7-day retention (production); 1-day (staging) |
| **Backup Window** | [INPUT REQUIRED: Preferred backup window, e.g. 16:00-17:00 UTC (02:00-03:00 AEDT)] |
| **Multi-AZ** | Enabled for production; synchronous standby in separate AZ |
| **Point-in-Time Recovery** | Enabled; recovery to any second within retention period |
| **Manual Snapshots** | Taken before major migrations or releases |
| **Cross-Region Backup** | Not enabled (data residency constraint); consider for DR if approved |

### 11.2 S3 Backup

| Setting | Value |
|---------|-------|
| **Versioning** | Enabled on all data buckets |
| **MFA Delete** | Enabled on production evidence pack buckets |
| **Lifecycle Policy** | Transition to Glacier after 90 days for archived evidence packs |

### 11.3 Disaster Recovery

| Metric | Target |
|--------|--------|
| **Recovery Time Objective (RTO)** | [INPUT REQUIRED: Target RTO, e.g. 4 hours] |
| **Recovery Point Objective (RPO)** | [INPUT REQUIRED: Target RPO, e.g. 1 hour (continuous replication) or 24 hours (daily backup)] |
| **DR Strategy** | Warm standby with RDS Multi-AZ failover and ECS redeployment from stored images |
| **DR Testing** | Annual DR test per `docs/operations/dr-testing-plan.md` |

---

## 12. Incident Response in Cloud

### 12.1 Cloud-Specific Incident Procedures

In addition to the general Incident Response Plan (GOV-IR-001), the following cloud-specific procedures apply:

| Scenario | Immediate Action | Investigation |
|----------|-----------------|---------------|
| **Compromised IAM credentials** | Deactivate access keys, revoke sessions, rotate credentials | CloudTrail log review for unauthorised actions |
| **GuardDuty critical finding** | Isolate affected resource (modify security group), assess finding | Follow GuardDuty remediation recommendations |
| **Data exposure (S3 misconfiguration)** | Block public access, review bucket policies | S3 access logs, CloudTrail data events |
| **Unauthorised resource creation** | Terminate resources, lock account if necessary | CloudTrail review, billing alert investigation |
| **DDoS attack** | Engage AWS Shield, enable WAF rules | CloudWatch metrics, VPC Flow Log analysis |

### 12.2 AWS Support

| Severity | AWS Support Plan | Response Time |
|----------|-----------------|---------------|
| Production system down | [INPUT REQUIRED: AWS Support plan level, e.g. Business or Enterprise] | Per AWS SLA for selected plan |
| Security event | AWS Abuse / Security team | Via AWS Trust & Safety |

---

## 13. Cost Management and Resource Governance

### 13.1 Cost Controls

| Control | Detail |
|---------|--------|
| **Budgets** | AWS Budgets configured with monthly threshold alerts |
| **Tagging** | All resources tagged with `Environment`, `Service`, `Owner`, `CostCentre` |
| **Right-Sizing** | ECS task CPU/memory reviewed quarterly; RDS instance class reviewed quarterly |
| **Reserved Capacity** | Evaluate RDS Reserved Instances and Savings Plans when usage patterns are established |
| **Unused Resource Cleanup** | Monthly review for unused EBS volumes, unattached ENIs, idle load balancers |

### 13.2 Resource Governance

| Principle | Implementation |
|-----------|---------------|
| **Infrastructure as Code** | All resources defined in Terraform (`infra/` directory). No manual console changes in production. |
| **Approval for New Services** | New AWS services require Engineering Lead approval and documentation |
| **Environment Parity** | Staging mirrors production architecture (smaller instance sizes acceptable) |

---

## 14. Review and Audit

| Activity | Frequency | Responsibility | Output |
|----------|-----------|---------------|--------|
| Cloud security posture review | Annually | Security Lead | Posture assessment report |
| IAM access review | Quarterly | Engineering Lead | Access review record |
| Security group audit | Quarterly | Engineering Lead | Rule review record |
| Cost optimisation review | Quarterly | Engineering Lead | Cost report and recommendations |
| Encryption configuration audit | Annually | Security Lead | Encryption compliance report |
| DR test | Annually | Engineering Lead + Operations | DR test report |
| AWS Well-Architected Review | Annually | Engineering Lead | Well-Architected findings |
| Terraform drift check | Monthly (planned) | Automated / Engineering Lead | Drift report |

---

## 15. Related Documents

| Document | ID | Relevance |
|----------|-----|-----------|
| Information Security Policy | ISP-001 | Overarching security framework |
| AWS Deployment Architecture | -- | Detailed infrastructure architecture |
| AWS Production Architecture | -- | Production-specific configuration |
| AWS Transition Guide | -- | Migration plan from development to AWS production |
| Disaster Recovery and BCP | -- | Business continuity and DR procedures |
| Incident Response Plan | GOV-IR-001 | Incident response procedures |
| Vendor Management Policy | -- | Third-party (AWS, GitHub) risk assessment |
| Change Management Policy | GOV-CM-001 | Change control for infrastructure changes |
| Security Architecture | -- | Detailed security architecture documentation |
| GitHub Secrets Setup | -- | CI/CD secrets configuration |

---

*This policy is reviewed annually or when significant changes occur to the cloud infrastructure. All exceptions to this policy must be documented, risk-assessed, and approved by the Engineering Lead and Executive Leadership.*
