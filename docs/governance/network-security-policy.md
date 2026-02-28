# Network Security Policy

> **Last verified:** 25 February 2026 | **Codebase:** v1.43.0 | **Status:** New document

**Document ID:** NSP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-25
**Next Review:** 2026-08-25

---

## 1. Purpose

This policy establishes the network security controls, segmentation strategy, and monitoring requirements for all ClearCompliance network infrastructure. It ensures that network architecture protects the confidentiality, integrity, and availability of client tax and payroll data processed by the APGMS platform.

This policy supports compliance with:

- **ISO/IEC 27001:2022 Annex A.8.20** -- Networks security
- **ISO/IEC 27001:2022 Annex A.8.21** -- Security of network services
- **ISO/IEC 27001:2022 Annex A.8.22** -- Segregation of networks
- **SOC 2 CC6.6** -- Logical access security measures against threats from sources outside the system boundary
- **ATO DSP OSF Domain D5** -- Communications Security
- **Australian Signals Directorate (ASD) Cloud Security Guidance** -- Network controls

ClearCompliance operates a 100% cloud-native architecture on Amazon Web Services (AWS) in the ap-southeast-2 (Sydney) region. There is no on-premise network infrastructure. All network controls described in this policy are implemented through AWS-native services and Terraform Infrastructure as Code (IaC).

---

## 2. Scope

This policy applies to:

- All AWS Virtual Private Cloud (VPC) resources across all environments (production, staging)
- All network-layer security controls including security groups, route tables, and network access control lists (NACLs)
- All load balancers, CDN distributions, and DNS configurations
- All encrypted communication channels (TLS) between system components
- All inbound and outbound network traffic
- All personnel who create, manage, or access network infrastructure
- All third-party network services (CloudFront CDN, Route 53 DNS)

### 2.1 Exclusions

- Physical network infrastructure (managed entirely by AWS under the shared responsibility model)
- Application-layer security controls (covered by ISP-001 and SA-001)
- Identity and access management for network administration (covered by CSP-001 Section 6)

---

## 3. Definitions

| Term | Definition |
|------|-----------|
| **VPC** | Virtual Private Cloud -- an isolated virtual network within AWS |
| **Security Group** | Stateful virtual firewall controlling inbound and outbound traffic at the resource level |
| **NACL** | Network Access Control List -- stateless firewall controlling traffic at the subnet level |
| **ALB** | Application Load Balancer -- Layer 7 load balancer with TLS termination |
| **NAT Gateway** | Network Address Translation gateway enabling outbound internet access from private subnets |
| **TLS** | Transport Layer Security -- cryptographic protocol for encrypted communication |
| **WAF** | Web Application Firewall -- Layer 7 firewall filtering HTTP/HTTPS traffic |
| **VPC Flow Logs** | Network traffic metadata captured at the VPC, subnet, or network interface level |
| **CIDR** | Classless Inter-Domain Routing -- IP address range notation |

---

## 4. Network Architecture Overview

### 4.1 VPC Layout

ClearCompliance production infrastructure resides in a single dedicated VPC in the ap-southeast-2 (Sydney) region, spanning 3 Availability Zones (AZs) for high availability.

```
                           INTERNET
                              |
                     ┌────────┴────────┐
                     │   CloudFront    │  (CDN — webapp static assets)
                     │   Distribution  │  (S3 origin, security headers, TLS 1.2+)
                     └────────┬────────┘
                              |
         ┌────────────────────┴──────────────────────┐
         |                                            |
    Static assets                              API traffic
    (S3 bucket)                                      |
                                                     |
    ═══════════════════════ VPC (10.0.0.0/16) ═══════════════════════
    ║                                                               ║
    ║  ┌──────────────────────────────────────────────────────────┐ ║
    ║  │  PUBLIC SUBNETS (3x AZs)                                │ ║
    ║  │  ┌────────────────────────────────────────────────────┐  │ ║
    ║  │  │           Application Load Balancer (ALB)          │  │ ║
    ║  │  │  • 443/tcp inbound (HTTPS from internet)           │  │ ║
    ║  │  │  • 80/tcp inbound (HTTP → 301 redirect to HTTPS)   │  │ ║
    ║  │  │  • TLS 1.3 termination (ELBSecurityPolicy-TLS13)   │  │ ║
    ║  │  │  • Drop invalid header fields enabled               │  │ ║
    ║  │  └────────────────────────────────────────────────────┘  │ ║
    ║  │                                                          │ ║
    ║  │  ┌────────────┐  ┌────────────┐  ┌────────────┐         │ ║
    ║  │  │ NAT GW     │  │ NAT GW     │  │ NAT GW     │         │ ║
    ║  │  │ (AZ-a)     │  │ (AZ-b)     │  │ (AZ-c)     │         │ ║
    ║  │  └────────────┘  └────────────┘  └────────────┘         │ ║
    ║  └──────────────────────────────────────────────────────────┘ ║
    ║                            |                                  ║
    ║  ┌──────────────────────────────────────────────────────────┐ ║
    ║  │  PRIVATE SUBNETS (3x AZs)                               │ ║
    ║  │  ┌────────────────────────────────────────────────────┐  │ ║
    ║  │  │        ECS Fargate Tasks (API Gateway)             │  │ ║
    ║  │  │  • Inbound: app port from ALB SG only              │  │ ║
    ║  │  │  • Outbound: 5432 to RDS, 6379 to Redis,          │  │ ║
    ║  │  │    443 to external APIs (via NAT GW)               │  │ ║
    ║  │  │  • No public IP, no direct internet inbound        │  │ ║
    ║  │  │  • 2–6 tasks (auto-scaling on CPU)                 │  │ ║
    ║  │  └────────────────────────────────────────────────────┘  │ ║
    ║  │                                                          │ ║
    ║  │  ┌────────────────────────────────────────────────────┐  │ ║
    ║  │  │        ElastiCache Redis                           │  │ ║
    ║  │  │  • Inbound: 6379 from ECS SG only                  │  │ ║
    ║  │  │  • Encryption at rest (KMS) and in transit (TLS)   │  │ ║
    ║  │  │  • Multi-AZ with automatic failover                │  │ ║
    ║  │  └────────────────────────────────────────────────────┘  │ ║
    ║  └──────────────────────────────────────────────────────────┘ ║
    ║                            |                                  ║
    ║  ┌──────────────────────────────────────────────────────────┐ ║
    ║  │  DATABASE SUBNETS (3x AZs) — isolated                  │ ║
    ║  │  ┌────────────────────────────────────────────────────┐  │ ║
    ║  │  │        RDS PostgreSQL 15                            │  │ ║
    ║  │  │  • Inbound: 5432 from ECS SG only                  │  │ ║
    ║  │  │  • No public IP, no internet access                │  │ ║
    ║  │  │  • Multi-AZ synchronous standby                    │  │ ║
    ║  │  │  • Encryption at rest (KMS) and in transit (TLS)   │  │ ║
    ║  │  │  • 30-day automated backup retention               │  │ ║
    ║  │  └────────────────────────────────────────────────────┘  │ ║
    ║  └──────────────────────────────────────────────────────────┘ ║
    ║                                                               ║
    ═════════════════════════════════════════════════════════════════
```

### 4.2 Key Architecture Principles

| Principle | Implementation |
|-----------|---------------|
| **Defence in depth** | Three network tiers (public/private/database) with distinct security groups at each layer |
| **Least privilege** | Security groups restrict traffic to the minimum required ports and sources |
| **No public data access** | Database and cache resources have no public IP addresses and no internet routes |
| **Encryption everywhere** | TLS on all network paths: client-to-ALB, ALB-to-ECS, ECS-to-RDS, ECS-to-Redis |
| **High availability** | Resources distributed across 3 AZs; NAT Gateway per AZ in production |
| **Infrastructure as Code** | All network configuration defined in Terraform (`infra/terraform/modules/vpc/`) |

---

## 5. Network Segmentation Strategy

### 5.1 Subnet Tiers

ClearCompliance implements a three-tier network segmentation model aligned with ISO 27001:2022 Annex A.8.22 (Segregation of networks).

| Tier | Subnet Type | CIDR Allocation | Purpose | Internet Access |
|------|------------|-----------------|---------|----------------|
| **Tier 1** | Public | `10.0.0.0/20`, `10.0.16.0/20`, `10.0.32.0/20` | ALB and NAT Gateways only | Full (inbound + outbound) |
| **Tier 2** | Private | `10.0.48.0/20`, `10.0.64.0/20`, `10.0.80.0/20` | ECS Fargate tasks, ElastiCache Redis | Outbound only (via NAT Gateway) |
| **Tier 3** | Database (isolated) | `10.0.96.0/20`, `10.0.112.0/20`, `10.0.128.0/20` | RDS PostgreSQL | None |

### 5.2 Segmentation Rules

| Source Tier | Destination Tier | Permitted Traffic | Rationale |
|-------------|-----------------|-------------------|-----------|
| Internet | Tier 1 (Public) | 443/tcp (HTTPS), 80/tcp (HTTP redirect only) | Client access to API via ALB |
| Tier 1 (Public) | Tier 2 (Private) | Application port (ECS container port) from ALB SG | ALB forwards validated requests to application |
| Tier 2 (Private) | Tier 3 (Database) | 5432/tcp from ECS SG | Application queries to PostgreSQL |
| Tier 2 (Private) | Tier 2 (Private) | 6379/tcp from ECS SG to Redis SG | Application access to cache |
| Tier 2 (Private) | Internet | 443/tcp (HTTPS) via NAT Gateway | External API calls (ATO, Xero, Anthropic) |
| Tier 3 (Database) | Any | **None** | Database has no outbound internet access |
| Internet | Tier 2 (Private) | **Blocked** | No direct internet access to application tier |
| Internet | Tier 3 (Database) | **Blocked** | No direct internet access to database tier |

### 5.3 Environment Separation

| Environment | VPC | Segmentation | NAT Gateway |
|-------------|-----|-------------|-------------|
| **Production** | Dedicated VPC | 3 AZs, 9 subnets (3 per tier) | 1 per AZ (high availability) |
| **Staging** | Dedicated VPC | 3 AZs, 9 subnets (3 per tier) | Single (cost optimisation) |

Production and staging environments reside in separate VPCs with no VPC peering. There is no network path between environments.

---

## 6. Firewall and Security Group Rules

### 6.1 Security Group Definitions

Security groups act as stateful firewalls at the resource level. All security groups follow the principle of least privilege: deny all by default, permit only required traffic.

#### 6.1.1 ALB Security Group

| Direction | Port | Protocol | Source / Destination | Description |
|-----------|------|----------|---------------------|-------------|
| **Inbound** | 443 | TCP | `0.0.0.0/0` | HTTPS from internet |
| **Inbound** | 80 | TCP | `0.0.0.0/0` | HTTP (301 redirect to HTTPS) |
| **Outbound** | All | All | `0.0.0.0/0` | Responses and health checks to targets |

**Hardening applied:**
- `drop_invalid_header_fields = true` (rejects malformed HTTP headers)
- HTTP/2 enabled for performance and connection multiplexing
- Deletion protection enabled in production

#### 6.1.2 ECS Security Group

| Direction | Port | Protocol | Source / Destination | Description |
|-----------|------|----------|---------------------|-------------|
| **Inbound** | Application port | TCP | ALB security group | API traffic from load balancer |
| **Outbound** | All | All | `0.0.0.0/0` | Database, cache, and external API access via NAT |

**Hardening applied:**
- Inbound traffic permitted only from the ALB security group (not by IP range)
- No public IP assigned (`assign_public_ip = false`)
- Tasks run in private subnets with no internet-routable addresses

#### 6.1.3 RDS Security Group

| Direction | Port | Protocol | Source / Destination | Description |
|-----------|------|----------|---------------------|-------------|
| **Inbound** | 5432 | TCP | ECS security group | PostgreSQL connections from application |
| **Outbound** | All | All | `0.0.0.0/0` | Default (no effective outbound as RDS has no internet route) |

**Hardening applied:**
- `publicly_accessible = false`
- Deployed in isolated database subnets with no internet gateway or NAT route
- Inbound restricted to ECS security group only (not by IP range or CIDR)

#### 6.1.4 Redis Security Group

| Direction | Port | Protocol | Source / Destination | Description |
|-----------|------|----------|---------------------|-------------|
| **Inbound** | 6379 | TCP | ECS security group | Redis connections from application |
| **Outbound** | All | All | `0.0.0.0/0` | Default |

**Hardening applied:**
- `transit_encryption_enabled = true` (TLS for Redis connections)
- `at_rest_encryption_enabled = true` (KMS encryption)
- Deployed in private subnets (ElastiCache subnet group)
- Automatic failover with Multi-AZ when running more than one node

### 6.2 Network Access Control Lists (NACLs)

AWS default NACLs are currently in use, permitting all inbound and outbound traffic at the subnet level. Security groups provide the primary firewall control.

| NACL Rule | Status | Notes |
|-----------|--------|-------|
| Custom NACLs for database subnets | **Planned** | Will restrict to 5432/tcp from private subnet CIDRs only |
| Custom NACLs for private subnets | **Planned** | Will restrict inbound to application port from public subnet CIDRs |

> **Note:** Custom NACLs are on the remediation roadmap (see Section 12). Security groups currently provide equivalent protection through their stateful deny-all-by-default behaviour.

### 6.3 Security Group Change Control

All security group modifications must:

1. Be made via Terraform (no manual console changes in production)
2. Be reviewed via pull request or commit review before application
3. Follow the principle of least privilege (no wildcard source CIDRs for non-public resources)
4. Trigger an automated CloudWatch alert within 15 minutes of any inbound rule change (per CSP-001 Section 9.2)

---

## 7. TLS and Encryption in Transit

### 7.1 TLS Requirements

All data transmitted across network boundaries must be encrypted using TLS. Unencrypted HTTP is permitted only for the purpose of 301 redirection to HTTPS.

| Network Path | Protocol | Minimum Version | Configuration |
|-------------|----------|----------------|---------------|
| Client to CloudFront | TLS | 1.2 | `minimum_protocol_version = TLSv1.2_2021` |
| Client to ALB | TLS | 1.2 (1.3 preferred) | `ssl_policy = ELBSecurityPolicy-TLS13-1-2-2021-06` |
| ALB to ECS | HTTP/TLS | Per ECS task config | Internal traffic within VPC |
| ECS to RDS PostgreSQL | TLS | 1.2 | `sslmode=require` in connection string |
| ECS to ElastiCache Redis | TLS | 1.2 | `transit_encryption_enabled = true` |
| ECS to external APIs | TLS | 1.2 | All outbound API calls use HTTPS |
| CloudFront to S3 | SigV4/HTTPS | N/A | Origin Access Control (OAC) with SigV4 signing |

### 7.2 TLS Configuration Standards

| Requirement | Detail |
|-------------|--------|
| **Minimum protocol** | TLS 1.2 on all endpoints. TLS 1.3 preferred where supported. |
| **Cipher suites** | AWS-managed cipher suite selection via `ELBSecurityPolicy-TLS13-1-2-2021-06`. No manual cipher configuration. |
| **Certificate management** | ACM (AWS Certificate Manager) for ALB and CloudFront certificates. Automatic renewal. |
| **Certificate validation** | DNS validation via Route 53 (automated) |
| **HSTS** | Strict-Transport-Security header with `max-age=31536000; includeSubDomains; preload` (enforced at CloudFront) |
| **HTTP redirect** | ALB listener on port 80 issues 301 redirect to HTTPS when certificate is configured |
| **Deprecated protocols** | SSL 3.0, TLS 1.0, and TLS 1.1 are not supported by the selected ALB security policy |

### 7.3 Security Headers (CloudFront)

CloudFront applies the following security headers to all responses via a response headers policy:

| Header | Value | Purpose |
|--------|-------|---------|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains; preload` | Force HTTPS |
| `X-Content-Type-Options` | `nosniff` | Prevent MIME sniffing |
| `X-Frame-Options` | `DENY` | Prevent clickjacking |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Limit referrer leakage |
| `X-XSS-Protection` | `1; mode=block` | Legacy XSS protection |

---

## 8. DNS and Domain Security

### 8.1 DNS Configuration

| Requirement | Detail |
|-------------|--------|
| **DNS provider** | AWS Route 53 (managed DNS) |
| **Domain registrar** | [INPUT REQUIRED: Domain registrar, e.g. Route 53, Namecheap, GoDaddy] |
| **Primary domain** | [INPUT REQUIRED: Production domain, e.g. app.clearcompliance.com.au] |
| **API domain** | [INPUT REQUIRED: API domain, e.g. api.clearcompliance.com.au] |
| **DNS record types** | A (alias to ALB/CloudFront), CNAME (ACM validation), MX, TXT (SPF/DKIM/DMARC) |

### 8.2 DNS Security Controls

| Control | Status | Detail |
|---------|--------|--------|
| **DNSSEC** | **Planned** | Route 53 supports DNSSEC signing; to be enabled after domain migration |
| **Domain lock** | [INPUT REQUIRED] | Registrar-level transfer lock to prevent unauthorised domain transfer |
| **SPF record** | [INPUT REQUIRED] | `v=spf1 include:... -all` to prevent email spoofing |
| **DKIM** | [INPUT REQUIRED] | DomainKeys Identified Mail for email authentication |
| **DMARC** | [INPUT REQUIRED] | `v=DMARC1; p=reject; ...` for email policy enforcement |
| **CAA record** | **Planned** | Certificate Authority Authorisation to restrict certificate issuance to approved CAs |

---

## 9. DDoS Protection

### 9.1 Current Controls

ClearCompliance benefits from multiple layers of DDoS mitigation through AWS-native services.

| Layer | Service | Protection | Status |
|-------|---------|-----------|--------|
| **Network/Transport (L3/L4)** | AWS Shield Standard | Automatic protection against SYN floods, UDP reflection, and other volumetric attacks | **Active** (included with ALB and CloudFront at no additional cost) |
| **Application (L7)** | CloudFront | Edge caching absorbs volumetric HTTP requests for static assets; global edge network distributes load | **Active** |
| **Application (L7)** | ALB | Connection draining, HTTP/2 support, invalid header rejection | **Active** |
| **Application (L7)** | API rate limiting | Fastify rate-limiting middleware restricts requests per endpoint category | **Active** |
| **Application (L7)** | AWS WAF | Managed rule groups for OWASP Top 10, rate-based rules, bot control | **Planned** (see Section 12) |
| **Network/Transport (L3/L4)** | AWS Shield Advanced | Enhanced DDoS protection with 24/7 DRT access, cost protection | **Not planned** (cost-benefit under review) |

### 9.2 Rate Limiting

| Endpoint Category | Limit | Window | Action on Breach |
|-------------------|-------|--------|-----------------|
| Authentication endpoints | [INPUT REQUIRED: e.g. 10/min] | Per IP | 429 Too Many Requests |
| Standard API endpoints | [INPUT REQUIRED: e.g. 100/min] | Per IP | 429 Too Many Requests |
| Read-only endpoints | [INPUT REQUIRED: e.g. 200/min] | Per IP | 429 Too Many Requests |

---

## 10. Network Monitoring and Logging

### 10.1 Logging Sources

| Source | Data Captured | Retention | Status |
|--------|--------------|-----------|--------|
| **VPC Flow Logs** | Source/destination IP, port, protocol, action (accept/reject), packet/byte counts | 30 days (CloudWatch), archived per retention policy | **Planned** (see Section 12) |
| **ALB Access Logs** | Client IP, request URL, response code, latency, TLS version, cipher suite | 90 days (S3 bucket) | **Active** (when access_logs_bucket configured) |
| **CloudFront Access Logs** | Edge location, client IP, request path, response code, cache hit/miss | 90 days (S3 bucket) | **Active** |
| **CloudTrail** | All AWS API calls including security group changes, VPC modifications, route table changes | 90 days (default), 1 year (S3 archive) | **Active** |
| **GuardDuty** | VPC Flow Log analysis, DNS query analysis, CloudTrail anomaly detection | 90 days | **Active** |
| **Application logs** | Request/response metadata, authentication events, error details | 90 days (CloudWatch) | **Active** |

### 10.2 Network-Specific Alerts

| Alert | Condition | Notification Target | Response Time |
|-------|-----------|-------------------|---------------|
| Security group inbound rule change | Any modification to inbound rules | Engineering Lead | Within 15 minutes |
| Unusual outbound traffic volume | Anomaly detection via CloudWatch | Engineering Lead | Within 15 minutes |
| GuardDuty network finding (High/Critical) | Port scanning, C&C communication, unusual DNS queries | Engineering Lead + Executive Leadership | Immediate |
| ALB 5xx error spike | > 5% error rate sustained over 5 minutes | On-call engineer | Within 5 minutes |
| NAT Gateway throughput anomaly | Sustained throughput exceeding baseline by > 200% | Engineering Lead | Within 15 minutes |
| Rejected VPC Flow Log entries spike | Significant increase in rejected connections | Engineering Lead | Within 30 minutes |

### 10.3 Network Forensics

In the event of a security incident, the following network evidence sources are available:

1. **VPC Flow Logs** (when enabled) -- connection-level metadata for all traffic within the VPC
2. **ALB access logs** -- full HTTP request details including client IP, path, and TLS information
3. **CloudTrail** -- infrastructure change history (who changed which security group and when)
4. **GuardDuty findings** -- correlated threat intelligence across network, DNS, and API layers
5. **Application audit logs** -- hash-chained, immutable records of all authenticated API actions

---

## 11. Remote Access Policy

### 11.1 Principles

ClearCompliance enforces a zero-trust approach to remote access. There is no persistent network-level access to production infrastructure.

| Requirement | Detail |
|-------------|--------|
| **No SSH access** | ECS Fargate tasks do not expose SSH. Debugging is performed via CloudWatch Logs and ECS Exec (with audit logging). |
| **No direct database access** | RDS is in isolated subnets with no public IP and no bastion host. Database access is only through the application layer. |
| **No VPN** | No site-to-site or client VPN is currently configured. All administrative access is through the AWS Console or CLI with MFA. |
| **No bastion host** | No EC2 bastion/jump box exists. This is an intentional security posture for the current team size. |
| **AWS Console access** | Console access requires IAM credentials with MFA. Access logged via CloudTrail. |
| **AWS CLI access** | CLI access uses short-lived credentials via IAM Identity Centre (SSO) or access keys rotated every 90 days. |
| **Emergency database access** | If direct database access is required for incident response, a temporary bastion host may be provisioned via Terraform, used with audit logging, and destroyed immediately after use. |

### 11.2 Permitted Administrative Access Paths

| Access Type | Method | Authentication | Audit Trail |
|-------------|--------|---------------|-------------|
| AWS resource management | AWS Console / CLI | IAM user + MFA | CloudTrail |
| Application logs | CloudWatch Logs console | IAM user + MFA | CloudTrail |
| Container debugging | ECS Exec | IAM user + MFA | CloudTrail + ECS Exec audit log |
| Application API | HTTPS via ALB | JWT authentication | Application audit log |
| Database query (emergency) | Temporary bastion via Terraform | IAM + SSH key + MFA | CloudTrail + SSH session log |

---

## 12. Known Gaps and Remediation Plan

The following network security gaps have been identified and prioritised for remediation.

| ID | Gap | Risk | ISO 27001 Reference | Priority | Target Date | Status |
|----|-----|------|---------------------|----------|-------------|--------|
| NSP-GAP-001 | **AWS WAF not implemented** | Application-layer attacks (SQL injection, XSS, bot abuse) rely solely on application-level validation | A.8.20, A.8.21 | **High** | [INPUT REQUIRED] | Planned |
| NSP-GAP-002 | **No VPN or bastion host** | Emergency database access requires provisioning a temporary bastion, increasing incident response time | A.8.20 | **Medium** | [INPUT REQUIRED] | Under review |
| NSP-GAP-003 | **VPC Flow Logs not yet enabled** | Limits network forensic capability and anomaly detection for east-west traffic | A.8.20, A.8.22 | **High** | [INPUT REQUIRED] | Planned |
| NSP-GAP-004 | **Default NACLs in use** | Subnet-level firewall rules are permissive; relies entirely on security groups | A.8.22 | **Low** | [INPUT REQUIRED] | Planned |
| NSP-GAP-005 | **DNSSEC not enabled** | DNS responses are not cryptographically signed; susceptible to DNS spoofing | A.8.21 | **Medium** | [INPUT REQUIRED] | Planned |
| NSP-GAP-006 | **VPC Endpoints (PrivateLink) not configured** | S3 and Secrets Manager traffic traverses NAT Gateway instead of private AWS backbone | A.8.22 | **Low** | [INPUT REQUIRED] | Planned |
| NSP-GAP-007 | **CAA records not configured** | Any Certificate Authority could issue certificates for the domain | A.8.21 | **Low** | [INPUT REQUIRED] | Planned |

### 12.1 Remediation Details

#### NSP-GAP-001: AWS WAF

- Deploy AWS WAFv2 Web ACL associated with the ALB
- Enable managed rule groups: AWSManagedRulesCommonRuleSet (OWASP Top 10), AWSManagedRulesKnownBadInputsRuleSet, AWSManagedRulesSQLiRuleSet
- Configure rate-based rules at the WAF layer as a supplement to application rate limiting
- Define via Terraform in `infra/terraform/modules/alb/` (WAF association already stubbed in ALB module)
- Test in count mode before switching to block mode

#### NSP-GAP-002: VPN / Bastion Access

- Evaluate AWS Systems Manager Session Manager as a VPN-less alternative for emergency access
- If bastion is required, implement as a Terraform module with auto-termination after 4 hours
- Document emergency access procedure in `docs/runbooks/`

#### NSP-GAP-003: VPC Flow Logs

- Enable VPC Flow Logs for all VPCs, delivered to CloudWatch Logs
- Configure 30-day retention with archival to S3
- Create CloudWatch Insights queries for rejected traffic analysis
- Estimated cost: [INPUT REQUIRED: Monthly cost estimate based on traffic volume]

#### NSP-GAP-006: VPC Endpoints

- Implement Gateway Endpoints for S3 (no additional cost)
- Implement Interface Endpoints for Secrets Manager, ECR, CloudWatch Logs
- Update route tables and security groups accordingly
- Reduces NAT Gateway data processing charges and eliminates internet traversal for AWS service calls

---

## 13. Outbound Network Controls

### 13.1 Permitted Outbound Destinations

ECS Fargate tasks require outbound internet access via NAT Gateway for the following purposes:

| Destination | Port | Purpose | Frequency |
|-------------|------|---------|-----------|
| ATO APIs | 443/tcp | Tax lodgment, STP reporting | Per transaction |
| Xero / MYOB / Reckon APIs | 443/tcp | Accounting data synchronisation | Per sync schedule |
| KeyPay / Employment Hero APIs | 443/tcp | Payroll data synchronisation | Per sync schedule |
| Bank APIs (ANZ, CBA, NAB, Westpac) | 443/tcp | Bank feed data | Per sync schedule |
| Anthropic API (Claude) | 443/tcp | AI-assisted compliance features | Per user request |
| AWS services (ECR, Secrets Manager, CloudWatch) | 443/tcp | Container images, secrets, logging | Continuous |
| npm registry | 443/tcp | Package resolution (build-time only) | CI/CD only |

### 13.2 Outbound Restrictions

| Control | Status | Detail |
|---------|--------|--------|
| **Egress security groups** | Active | ECS tasks have unrestricted outbound (required for NAT Gateway routing) |
| **DNS-based filtering** | **Planned** | Restrict DNS resolution to approved domains via Route 53 Resolver firewall |
| **VPC Endpoints** | **Planned** | Route AWS service traffic over private backbone (see NSP-GAP-006) |

---

## 14. CORS and API Gateway Controls

### 14.1 CORS Configuration

Cross-Origin Resource Sharing (CORS) is configured in the Fastify API Gateway to restrict which origins may make API requests.

| Setting | Configuration |
|---------|--------------|
| **Allowed origins** | Configurable via `CORS_ORIGIN` environment variable. Production restricts to the application domain. |
| **Allowed methods** | GET, POST, PUT, PATCH, DELETE, OPTIONS |
| **Allowed headers** | Authorization, Content-Type, X-Request-ID |
| **Credentials** | Allowed (cookies and authorisation headers) |
| **Preflight cache** | 600 seconds (10 minutes) |

### 14.2 API Gateway Network Controls

| Control | Detail |
|---------|--------|
| **Request body limit** | 1 MB maximum |
| **Input validation** | Zod schemas on all endpoints |
| **Security headers** | HSTS, X-Content-Type-Options, X-Frame-Options, X-XSS-Protection |
| **Rate limiting** | Per-endpoint category limits |
| **Request logging** | All requests logged with correlation ID |

---

## 15. Related Documents

| Document | ID | Relevance |
|----------|-----|-----------|
| Information Security Policy | ISP-001 | Overarching security framework; parent policy |
| Cloud Security Policy | CSP-001 | AWS cloud security controls, IAM, encryption, shared responsibility |
| Security Architecture | SA-001 | Trust boundaries, defence-in-depth layers, data flow diagrams |
| Incident Response Plan | GOV-IR-001 | Incident procedures including network incidents |
| Configuration Management Policy | CMP-001 | Infrastructure as Code change management |
| Disaster Recovery and BCP | -- | Network recovery procedures |
| Risk Treatment Plan | RTP-001 | Risk register including network security risks |
| Vulnerability Management Policy | -- | Vulnerability scanning and patching |
| Access Policy | -- | Access control requirements |
| AWS Deployment Architecture | -- | Detailed infrastructure architecture reference |

---

## 16. Review and Audit

| Activity | Frequency | Responsibility | Output |
|----------|-----------|---------------|--------|
| Security group rule review | Quarterly | Engineering Lead | Rule review record |
| Network segmentation verification | Annually | CISO | Segmentation assessment report |
| TLS configuration audit | Annually | Engineering Lead | TLS compliance report |
| VPC Flow Log review (when enabled) | Monthly | Engineering Lead | Traffic analysis report |
| Terraform drift check | Monthly | Engineering Lead (automated) | Drift report |
| Firewall rule recertification | Annually | CISO | Recertification record |
| DDoS readiness review | Annually | Engineering Lead | DDoS response assessment |
| Penetration testing (network) | Annually | External assessor | Penetration test report |

---

## 17. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-25 | ClearCompliance Engineering | Initial version |

---

*This policy is reviewed every 6 months or when significant changes occur to the network infrastructure. All exceptions to this policy must be documented, risk-assessed, and approved by the CISO and Executive Leadership.*
