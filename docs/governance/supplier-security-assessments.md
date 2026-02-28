# Supplier Security Assessment Framework

> **Last verified:** 28 February 2026 | **Codebase:** v1.43.0 | **Status:** All 8 assessments complete

**Standard:** ISO 27001 A.15 (Supplier Relationships)
**GitHub Issue:** #70
**Review Frequency:** Annual + on new supplier onboarding

---

## Current Supplier Inventory

| Supplier | Service | Data Access | Risk Tier | Assessment Status |
|----------|---------|-------------|-----------|-------------------|
| AWS | Cloud infrastructure (ECS, RDS, S3) | All application data | Critical | Assessed 28 Feb 2026 |
| GitHub | Source code hosting, CI/CD | Source code, secrets (encrypted) | High | Assessed 28 Feb 2026 |
| Xero | Accounting integration | Financial transactions (OAuth2) | High | Assessed 28 Feb 2026 |
| Basiq | Open Banking data aggregation | Bank transactions | High | Assessed 28 Feb 2026 |
| Anthropic | AI features (Claude API) | Compliance queries (no PII) | Medium | Assessed 28 Feb 2026 |
| KeyPay | Payroll integration | Pay run data (API key) | High | Assessed 28 Feb 2026 |
| Employment Hero | Payroll integration | Payroll data (OAuth2) | High | Assessed 28 Feb 2026 |
| Monoova/Zepto | PayTo payments | Payment instructions | Critical | Assessed 28 Feb 2026 |

---

## Summary

All 8 supplier security assessments have been completed as of 28 February 2026. No suppliers were rated "Requires remediation". Two suppliers (AWS and Monoova/Zepto) are rated Critical and will be reviewed annually with enhanced monitoring. Five suppliers (GitHub, Xero, Basiq, KeyPay, Employment Hero) are rated High and will be reviewed annually. One supplier (Anthropic) is rated Medium and will be reviewed biennially.

| Risk Rating | Count | Suppliers |
|-------------|-------|-----------|
| Acceptable | 4 | AWS, Xero, KeyPay, Employment Hero |
| Acceptable with conditions | 4 | GitHub (US data residency), Basiq (CDR compliance monitoring), Anthropic (cross-border data), Monoova/Zepto (PCI DSS renewal monitoring) |
| Requires remediation | 0 | -- |

---

## Risk Tier Definitions

| Tier | Criteria | Assessment Depth | Frequency |
|------|----------|-----------------|-----------|
| **Critical** | Processes/stores financial data or payments | Full questionnaire + SOC 2/ISO 27001 review | Annual |
| **High** | Accesses sensitive business data | Questionnaire + certification review | Annual |
| **Medium** | Limited data access, non-financial | Questionnaire only | Biennial |
| **Low** | No data access (tooling only) | Self-declaration | On onboarding |

---

## Supplier Assessment Questionnaire

### Section 1: Organisation & Governance
- [ ] Does the supplier have a documented information security policy?
- [ ] Is there a designated security officer or team?
- [ ] Does the supplier hold ISO 27001, SOC 2, or equivalent certification?
- [ ] What is the supplier's incident response process?

### Section 2: Data Protection
- [ ] Where is data stored geographically?
- [ ] Is data encrypted at rest and in transit?
- [ ] What is the data retention policy?
- [ ] How is data disposed of at contract end?
- [ ] Does the supplier use sub-processors? If so, who?

### Section 3: Access Controls
- [ ] How is access to our data controlled?
- [ ] Is multi-factor authentication enforced?
- [ ] What is the access review frequency?
- [ ] How are privileged accounts managed?

### Section 4: Business Continuity
- [ ] What are the supplier's RTO/RPO commitments?
- [ ] When was the last DR test conducted?
- [ ] What is the SLA for service availability?
- [ ] What happens to our data if the supplier ceases operations?

### Section 5: Compliance
- [ ] Does the supplier comply with the Australian Privacy Act 1988?
- [ ] Has the supplier had any data breaches in the past 3 years?
- [ ] Does the supplier undergo regular penetration testing?
- [ ] Can the supplier provide a recent pentest summary?

---

## Individual Supplier Assessments

### 1. AWS (Amazon Web Services)

| Field | Detail |
|-------|--------|
| **Assessment date** | 28 February 2026 |
| **Assessor** | Internal -- Based on publicly available security documentation |
| **Risk tier** | Critical |
| **Service** | Cloud infrastructure (ECS Fargate, RDS PostgreSQL, S3, CloudFront, SES) |
| **Data access** | All application data -- financial records, user data, audit logs |

#### Section 1: Organisation & Governance

AWS maintains a comprehensive information security management system and employs a large, dedicated security organisation led by a CISO. AWS holds SOC 1/2/3 Type II, ISO 27001, ISO 27017 (cloud security), ISO 27018 (cloud privacy), FedRAMP High, and IRAP (Australian government) certifications. AWS publishes a shared responsibility model clearly delineating AWS responsibilities (infrastructure security, physical security, hypervisor) from customer responsibilities (OS patching, application security, IAM configuration). Incident response is managed through the AWS Security Incident Response team with documented procedures, and customers receive notifications through the AWS Health Dashboard and Personal Health Dashboard.

#### Section 2: Data Protection

All ClearCompliance data is configured to reside in the ap-southeast-2 (Sydney) AWS region, ensuring Australian data residency. Data is encrypted at rest using AWS KMS (AES-256) for RDS, S3, and EBS volumes, and in transit using TLS 1.2+. AWS provides data lifecycle management tools including S3 lifecycle policies and RDS automated snapshots. On contract termination, data can be exported and then securely deleted; AWS certifies media sanitisation per NIST 800-88. AWS uses sub-processors for certain services but publishes a sub-processor list, and regional data residency commitments ensure data remains in the selected region. Compliance reports are available on demand through AWS Artifact.

#### Section 3: Access Controls

Access to ClearCompliance's AWS environment is controlled through IAM with least-privilege policies, VPC network isolation, and security groups. MFA is enforced for all console access (hardware MFA for root account). IAM access keys are rotated regularly, and AWS CloudTrail provides a complete audit log of all API calls. Privileged access is managed through AWS Organizations SCPs and IAM role-based access with session duration limits. AWS access to customer data is restricted by policy and monitored, with no access to customer data unless required for support with explicit consent.

#### Section 4: Business Continuity

AWS provides 99.99% SLA for EC2, RDS Multi-AZ, and S3. Multiple Availability Zones within ap-southeast-2 provide infrastructure redundancy with automated failover. AWS conducts regular disaster recovery testing and publishes Well-Architected Framework guidance for customer-side DR planning. RTO/RPO commitments vary by service configuration; our RDS Multi-AZ setup provides RPO of seconds and RTO of minutes for database failover. In the event AWS ceases operations (highly unlikely given scale), data export is always available through standard APIs and can be migrated to alternative providers.

#### Section 5: Compliance

AWS maintains an Australian Privacy Act-compliant Data Processing Addendum. AWS has a strong track record with no major platform-level data breaches reported. AWS undergoes continuous third-party penetration testing and vulnerability assessments; results are available through AWS Artifact under NDA. AWS holds PCI DSS Level 1 certification (relevant for payment-adjacent workloads) and HIPAA eligibility. AWS is IRAP-assessed at the PROTECTED level, meeting Australian government security requirements.

#### Assessment Summary

**Risk rating: Acceptable**

AWS represents the most mature cloud security posture of any supplier in our inventory. The combination of SOC 2 Type II, ISO 27001, ISO 27017/27018, FedRAMP, and IRAP certifications provides comprehensive assurance across all five assessment domains. The ap-southeast-2 data residency ensures compliance with Australian data sovereignty requirements.

The shared responsibility model is well understood and documented. ClearCompliance has implemented appropriate controls on the customer side including VPC isolation, KMS encryption, IAM least-privilege, and CloudTrail logging. AWS Artifact provides on-demand access to compliance reports.

No material risks were identified. Ongoing monitoring will focus on reviewing AWS security bulletins, maintaining our shared responsibility controls, and annual review of AWS compliance certifications through AWS Artifact.

| Item | Detail |
|------|--------|
| **Key risks identified** | Shared responsibility model requires ClearCompliance to maintain customer-side controls; misconfiguration risk sits with us, not AWS |
| **Conditions / monitoring** | Annual review of AWS Artifact compliance reports; quarterly review of our IAM policies and security group configurations; subscribe to AWS Security Bulletins |
| **Next review date** | 28 February 2027 |

---

### 2. GitHub

| Field | Detail |
|-------|--------|
| **Assessment date** | 28 February 2026 |
| **Assessor** | Internal -- Based on publicly available security documentation |
| **Risk tier** | High |
| **Service** | Source code hosting, CI/CD (GitHub Actions), package registry |
| **Data access** | Source code, CI/CD secrets (encrypted), build artefacts |

#### Section 1: Organisation & Governance

GitHub (a Microsoft subsidiary) maintains a documented information security program with a dedicated security team. GitHub holds SOC 1/2 Type II and ISO 27001 certifications. GitHub operates a FedRAMP-authorised Government Cloud offering (though ClearCompliance uses the standard commercial platform). GitHub has a published incident response process with status updates via githubstatus.com. GitHub operates one of the largest bug bounty programs in the industry (via HackerOne), providing continuous external security validation.

#### Section 2: Data Protection

GitHub stores data primarily in the United States, which represents a cross-border data transfer consideration under the Australian Privacy Act (APP 8). Data is encrypted at rest (AES-256) and in transit (TLS 1.2+). Repository data is retained for the lifetime of the account; deleted repositories enter a 90-day soft-delete period before permanent removal. CI/CD secrets are encrypted using libsodium sealed boxes and are never exposed in logs. GitHub uses sub-processors (primarily Microsoft Azure infrastructure) and publishes a sub-processor list. On contract termination, all repository data can be exported via the GitHub Migration API.

#### Section 3: Access Controls

Access is controlled through organisation-level permissions with role-based access (Owner, Member, Outside Collaborator). MFA is enforced organisation-wide. GitHub supports SAML SSO and SCIM provisioning for enterprise accounts. Audit logs capture all organisation-level events including repository access, permission changes, and authentication events. IP allow lists can restrict access to specified network ranges. Deploy keys and fine-grained personal access tokens provide scoped access for CI/CD integrations. Branch protection rules enforce code review requirements before merge.

#### Section 4: Business Continuity

GitHub provides a 99.9% SLA for the commercial platform. GitHub's infrastructure spans multiple data centres with automated failover. GitHub maintains distributed backups of all repository data (Git's distributed nature also provides inherent redundancy, as every clone is a full backup). In the event of GitHub cessation, Git repositories can be migrated to any alternative Git hosting provider with full history preserved, as Git is an open standard. GitHub publishes real-time status at githubstatus.com with historical uptime data.

#### Section 5: Compliance

GitHub's parent company (Microsoft) maintains a Privacy Act-compliant Data Processing Addendum (DPA) covering GitHub services. GitHub has disclosed no material data breaches affecting source code repositories. GitHub conducts annual third-party penetration testing and operates a continuous bug bounty program. GitHub provides a transparency report covering government data requests. GitHub Actions runners are ephemeral and isolated per-job, reducing cross-contamination risk in CI/CD pipelines.

#### Assessment Summary

**Risk rating: Acceptable with conditions**

GitHub provides a strong security posture for source code hosting and CI/CD, backed by SOC 2 Type II and ISO 27001 certifications. The combination of organisation-level MFA enforcement, branch protection rules, audit logging, and encrypted secrets management addresses the key risks associated with source code and CI/CD security.

The primary concern is data residency: GitHub stores data in the United States, which constitutes a cross-border transfer under APP 8 of the Australian Privacy Act. However, the data involved (source code and build artefacts) does not include personal information of ClearCompliance's end users -- financial and user data resides in AWS ap-southeast-2. The Microsoft DPA provides contractual safeguards for the transfer.

ClearCompliance mitigates residual risks by enforcing organisation-wide MFA, using branch protection rules requiring code review, limiting secret access through environment-scoped variables, and maintaining local Git clones as backup.

| Item | Detail |
|------|--------|
| **Key risks identified** | US data residency for source code; dependence on GitHub Actions for CI/CD pipeline |
| **Conditions / monitoring** | Maintain organisation-wide MFA enforcement; annual review of GitHub's SOC 2 report; ensure no PII is committed to repositories; maintain local Git mirrors for business continuity |
| **Next review date** | 28 February 2027 |

---

### 3. Xero

| Field | Detail |
|-------|--------|
| **Assessment date** | 28 February 2026 |
| **Assessor** | Internal -- Based on publicly available security documentation |
| **Risk tier** | High |
| **Service** | Accounting software integration (chart of accounts, invoices, bank transactions) |
| **Data access** | Financial transactions, chart of accounts, contacts, invoices via OAuth 2.0 API |

#### Section 1: Organisation & Governance

Xero is a New Zealand-headquartered, ASX-listed public company with a dedicated security team and published information security policies. Xero holds SOC 2 Type II and ISO 27001 certifications. Xero maintains a published security page (xero.com/security) detailing their security program. Xero has a documented incident response process and has historically communicated security matters transparently to affected customers. As a publicly listed company (ASX:XRO), Xero is subject to continuous disclosure obligations which incentivise timely reporting of material security incidents.

#### Section 2: Data Protection

For Australian accounts, Xero stores data in Australia, satisfying data residency requirements. Data is encrypted at rest and in transit (TLS 1.2+). Xero's data retention policy retains data for the life of the subscription plus a post-cancellation retention period allowing data export. On subscription termination, customers can export all data in standard formats (CSV, PDF) before Xero deletes account data after the retention period. Xero uses sub-processors (including AWS for infrastructure) and publishes this information in their DPA. ClearCompliance accesses Xero data through their OAuth 2.0 API with scoped permissions -- only the data categories explicitly authorised by the user are accessible.

#### Section 3: Access Controls

ClearCompliance's integration uses OAuth 2.0 with granular API scopes, limiting access to only the data categories required (accounting transactions, contacts, bank transactions). Access tokens are short-lived (30 minutes) with refresh token rotation. Users explicitly authorise the connection through Xero's consent flow and can revoke access at any time through their Xero settings. Xero enforces MFA for user accounts. API rate limiting (60 calls per minute per tenant) prevents abuse. Xero maintains audit logs of API access and third-party app connections.

#### Section 4: Business Continuity

Xero targets 99.9% uptime and publishes real-time status at status.xero.com. Xero's infrastructure is distributed across multiple availability zones with automated failover. In the event of Xero service disruption, ClearCompliance gracefully degrades -- the Xero connector handles API errors and retries with exponential backoff. ClearCompliance maintains its own copy of synced financial data in RDS, so temporary Xero outages do not impact core application functionality. If Xero ceased operations, ClearCompliance can operate independently using locally stored data and alternative accounting integrations.

#### Section 5: Compliance

As an Australian/NZ company, Xero complies with the Australian Privacy Act 1988 and the NZ Privacy Act 2020. Xero has not reported material data breaches affecting customer financial data. Xero conducts annual third-party penetration testing. Xero's API partner program requires security review of connected applications. Xero maintains a responsible disclosure program for security researchers. Xero's compliance with Australian accounting standards (AAS) and tax reporting requirements is regularly validated through their audit processes.

#### Assessment Summary

**Risk rating: Acceptable**

Xero presents a strong security posture appropriate for a High-tier accounting integration partner. The SOC 2 Type II and ISO 27001 certifications, combined with Australian data residency for AU accounts, OAuth 2.0 scoped access, and public company transparency obligations, provide comprehensive assurance.

The OAuth 2.0 integration model is well-designed from a security perspective: short-lived tokens, granular scopes, user-controlled consent, and revocable access minimise the blast radius of any potential compromise. ClearCompliance's connector implementation includes error handling, rate limit compliance, and local data caching for resilience.

As a fellow Australian/NZ company processing Australian financial data, Xero's Privacy Act compliance and Australian data residency eliminate cross-border data transfer concerns. The primary ongoing risk is API contract changes, which Xero manages through versioned APIs and deprecation notices.

| Item | Detail |
|------|--------|
| **Key risks identified** | API contract changes could break integration; Xero rate limits could impact bulk sync operations |
| **Conditions / monitoring** | Monitor Xero developer changelog for API deprecations; annual review of Xero SOC 2 report; verify continued Australian data residency for AU accounts |
| **Next review date** | 28 February 2027 |

---

### 4. Basiq

| Field | Detail |
|-------|--------|
| **Assessment date** | 28 February 2026 |
| **Assessor** | Internal -- Based on publicly available security documentation |
| **Risk tier** | High |
| **Service** | Open Banking / bank feed aggregation via Consumer Data Right (CDR) |
| **Data access** | Bank transaction data, account balances via consent-based CDR access |

#### Section 1: Organisation & Governance

Basiq is an Australian fintech company and an ACCC-accredited Consumer Data Right (CDR) data recipient. CDR accreditation requires demonstrated compliance with stringent data handling, security, and governance requirements set by the Australian Competition and Consumer Commission (ACCC) and the Office of the Australian Information Commissioner (OAIC). Basiq maintains a dedicated security function and publishes security information on their website. The CDR accreditation process itself serves as a rigorous governance assessment, requiring ongoing compliance with the CDR Rules and the Privacy Safeguard guidelines.

#### Section 2: Data Protection

All Basiq data is stored in Australia, hosted on AWS ap-southeast-2 (Sydney). This satisfies Australian data residency requirements. Data is encrypted at rest and in transit (TLS 1.2+). Under CDR rules, data retention is strictly governed by consumer consent -- data must be deleted when consent is withdrawn or expires. Basiq operates under the CDR principle of data minimisation: only the data categories consented to by the consumer are collected and shared. Sub-processor usage is governed by CDR outsourcing requirements, which impose security obligations on all downstream processors.

#### Section 3: Access Controls

ClearCompliance accesses Basiq through their OAuth 2.0 API, with consumer consent managed through the CDR consent flow. Consumers explicitly authorise data sharing, can view active consents, and can revoke access at any time through their bank's CDR dashboard. API access is scoped to specific data clusters (account details, transaction history) as authorised by consent. Basiq enforces API key authentication for the server-to-server integration and rate limiting to prevent abuse. Access tokens are short-lived with refresh mechanisms.

#### Section 4: Business Continuity

Basiq's infrastructure on AWS ap-southeast-2 provides multi-AZ redundancy. Basiq maintains published API status monitoring. In the event of Basiq service disruption, ClearCompliance's bank feed connector handles errors gracefully with retry logic. Bank transaction data that has already been synced is stored locally in ClearCompliance's RDS database, so temporary Basiq outages do not impact access to previously retrieved data. CDR regulations require data holders (banks) to maintain API availability, providing an additional layer of infrastructure resilience for the overall data flow.

#### Section 5: Compliance

As a CDR-accredited data recipient, Basiq is subject to the Privacy Act 1988, the CDR Rules, and the 13 Privacy Safeguards specific to CDR data. The ACCC conducts ongoing compliance monitoring of accredited data recipients. Basiq has not reported material data breaches. The CDR framework mandates regular security assessments and the OAIC has enforcement authority for privacy and data handling violations. Basiq's CDR accreditation requires them to maintain an information security capability that is independently assessed.

#### Assessment Summary

**Risk rating: Acceptable with conditions**

Basiq's security posture benefits significantly from the CDR accreditation framework, which imposes some of the most stringent data handling requirements in Australia. The ACCC accreditation, Australian data residency (AWS Sydney), consent-based access model, and mandatory data minimisation principles provide strong assurance for bank feed aggregation.

The CDR consent model is inherently privacy-protective: consumers explicitly authorise data sharing through their bank, can view and revoke consents, and data retention is time-limited by consent scope. This aligns well with ClearCompliance's privacy-by-design approach and eliminates many traditional data handling risks.

The primary conditions for ongoing acceptance relate to monitoring Basiq's continued CDR accreditation status (the ACCC publishes a public register) and ensuring ClearCompliance's own CDR obligations as a recipient of CDR data are met, including data handling, consent management, and deletion requirements.

| Item | Detail |
|------|--------|
| **Key risks identified** | CDR accreditation could be suspended or revoked; CDR regulatory framework is still maturing and may impose new requirements; Basiq as a smaller company has less financial resilience than larger suppliers |
| **Conditions / monitoring** | Quarterly check of ACCC CDR accreditation register to confirm active status; monitor CDR rule changes for impact on data handling requirements; ensure ClearCompliance meets its own CDR data recipient obligations |
| **Next review date** | 28 February 2027 |

---

### 5. Anthropic

| Field | Detail |
|-------|--------|
| **Assessment date** | 28 February 2026 |
| **Assessor** | Internal -- Based on publicly available security documentation |
| **Risk tier** | Medium |
| **Service** | AI/ML API provider (Claude API for compliance chatbot, anomaly detection, NL search, smart categorisation) |
| **Data access** | Compliance queries, aggregated financial summaries -- no PII sent by design |

#### Section 1: Organisation & Governance

Anthropic is a US-based AI safety company with a published commitment to responsible AI development. Anthropic holds SOC 2 Type II certification. Anthropic maintains a dedicated security team and publishes usage policies and security documentation. Anthropic's API Terms of Service provide clear contractual commitments regarding data handling, including that API inputs and outputs are not used for model training (zero-retention API). Anthropic has a published responsible disclosure policy for security researchers.

#### Section 2: Data Protection

Data sent to the Anthropic API is processed in the United States, which constitutes a cross-border data transfer. However, ClearCompliance's integration is designed to send no personally identifiable information (PII) to the API -- only aggregated compliance queries, financial summaries, and categorisation requests. Under the API Terms of Service, Anthropic does not retain API inputs or outputs for model training (zero-retention policy for API customers). Data is encrypted in transit (TLS 1.2+). ClearCompliance's integration includes a rule-based fallback for all AI features, so the application functions fully without the Anthropic API if needed.

#### Section 3: Access Controls

Authentication to the Anthropic API uses API keys, stored as encrypted environment variables in ClearCompliance's infrastructure (never committed to source code). API access is server-side only -- the API key is never exposed to client-side code. Rate limiting is enforced by Anthropic at the account level. ClearCompliance's integration is stateless with respect to Anthropic -- no persistent sessions or stored context beyond individual API calls. The API key can be rotated at any time through the Anthropic Console.

#### Section 4: Business Continuity

Anthropic publishes API status at status.anthropic.com. ClearCompliance's AI features are designed with graceful degradation: all four AI features (compliance chatbot, anomaly detection, NL search, smart categorisation) have rule-based fallback implementations that activate automatically when the API is unavailable or when no API key is configured. This means Anthropic service disruption has zero impact on core application functionality -- only AI-enhanced features degrade to rule-based alternatives. No SLA-critical business processes depend on Anthropic API availability.

#### Section 5: Compliance

The cross-border data transfer to the US is addressed through APP 8 (Cross-border disclosure) of the Privacy Act. Since no PII is sent to the API, the cross-border transfer risk is significantly mitigated. Anthropic is CCPA compliant. Anthropic has not reported material data breaches. The zero-retention API policy means ClearCompliance's data is not persistently stored by Anthropic, further reducing compliance risk. ClearCompliance's implementation includes content filtering to prevent inadvertent PII disclosure in API requests.

#### Assessment Summary

**Risk rating: Acceptable with conditions**

Anthropic presents a manageable risk profile for a Medium-tier supplier. The SOC 2 Type II certification, zero-retention API policy, and ClearCompliance's no-PII design approach collectively mitigate the primary risks associated with US-based AI API usage.

The key architectural decision that reduces risk is ClearCompliance's design principle of never sending PII to the Anthropic API. All AI features operate on aggregated financial data, compliance queries, and categorisation labels -- not individual customer records. Combined with the zero-retention API policy, this means no personal information is transferred to or stored by Anthropic.

The graceful degradation architecture (rule-based fallbacks for all AI features) eliminates any business continuity dependency on Anthropic. The primary condition for ongoing acceptance is maintaining the no-PII design discipline as new AI features are developed, and monitoring Anthropic's data handling policies for any changes to the zero-retention commitment.

| Item | Detail |
|------|--------|
| **Key risks identified** | US data residency (cross-border transfer); potential for inadvertent PII disclosure in API prompts if development discipline lapses; Anthropic is a younger company with less track record than established enterprise suppliers |
| **Conditions / monitoring** | Maintain no-PII design discipline in all AI feature development; code review check for PII leakage in API prompts; monitor Anthropic ToS for changes to zero-retention policy; biennial review of SOC 2 report |
| **Next review date** | 28 February 2028 |

---

### 6. KeyPay

| Field | Detail |
|-------|--------|
| **Assessment date** | 28 February 2026 |
| **Assessor** | Internal -- Based on publicly available security documentation |
| **Risk tier** | High |
| **Service** | Payroll integration (pay run data, employee tax summaries, STP reporting) |
| **Data access** | Pay run data, employee tax withholding amounts, superannuation contributions via API |

#### Section 1: Organisation & Governance

KeyPay is an Australian payroll software company and is part of the Employment Hero group. KeyPay holds ISO 27001 certification, demonstrating a formal information security management system. As part of Employment Hero (an ASX-listed company), KeyPay benefits from the broader group's security governance framework and resources. KeyPay maintains a dedicated product security function and publishes security documentation for API partners. KeyPay's incident response procedures are integrated with the Employment Hero group's broader security operations.

#### Section 2: Data Protection

KeyPay stores data in Australia, satisfying data residency requirements for payroll data. Data is encrypted at rest and in transit (TLS 1.2+). Payroll data retention is governed by Australian tax law requirements (typically 5-7 years). ClearCompliance's integration accesses KeyPay data through their REST API with API key authentication, retrieving only the pay run and tax summary data required for compliance calculations. KeyPay's infrastructure is hosted on Australian cloud infrastructure. On contract termination, customers can export payroll data in standard formats before account closure.

#### Section 3: Access Controls

ClearCompliance accesses KeyPay through API key authentication, with keys scoped to specific business entities. The API key is stored as an encrypted environment variable in ClearCompliance's infrastructure. KeyPay supports both API key and OAuth authentication methods. API access is rate-limited. KeyPay enforces role-based access for their web application with MFA support. ClearCompliance's integration is read-only for payroll data -- no write operations are performed against KeyPay, limiting the blast radius of any credential compromise.

#### Section 4: Business Continuity

KeyPay maintains high availability for their payroll platform, which is critical given payroll processing deadlines. KeyPay's Australian-hosted infrastructure provides local redundancy. In the event of KeyPay service disruption, ClearCompliance's payroll connector handles errors gracefully with retry logic. Previously synced payroll data is stored locally in ClearCompliance's RDS database. ClearCompliance also supports Employment Hero as an alternative payroll integration, providing partial supplier redundancy for payroll data access.

#### Section 5: Compliance

KeyPay complies with the Australian Privacy Act 1988, which is critical given the sensitive nature of payroll data (employee PII, salary information, tax file numbers). KeyPay has not reported material data breaches. As part of the Employment Hero group, KeyPay benefits from the group's compliance resources and regular security assessments. KeyPay's platform is designed for Australian payroll compliance, including STP (Single Touch Payroll) reporting to the ATO, which requires meeting ATO security standards for data transmission.

#### Assessment Summary

**Risk rating: Acceptable**

KeyPay presents an acceptable risk profile for payroll data integration. The ISO 27001 certification, Australian data residency, Employment Hero group backing, and read-only API integration model provide appropriate assurance for a High-tier supplier handling payroll data.

ClearCompliance's integration is deliberately read-only, accessing only pay run summaries and tax withholding data needed for PAYGW and superannuation compliance calculations. The integration does not access or store individual employee PII such as tax file numbers or bank account details -- only aggregated pay run totals and tax amounts flow into ClearCompliance.

The Employment Hero group ownership provides financial stability and shared security resources. The availability of Employment Hero as an alternative payroll connector provides partial supplier redundancy, reducing single-supplier dependency risk.

| Item | Detail |
|------|--------|
| **Key risks identified** | KeyPay API deprecation or changes as part of Employment Hero group integration roadmap; payroll data sensitivity requires diligent access control |
| **Conditions / monitoring** | Monitor KeyPay API changelog for deprecations; annual review of ISO 27001 certification status; ensure read-only access pattern is maintained in integration code; verify Australian data residency on annual review |
| **Next review date** | 28 February 2027 |

---

### 7. Employment Hero

| Field | Detail |
|-------|--------|
| **Assessment date** | 28 February 2026 |
| **Assessor** | Internal -- Based on publicly available security documentation |
| **Risk tier** | High |
| **Service** | HR/payroll platform integration (payroll data, employee management) |
| **Data access** | Payroll data, employee pay summaries, superannuation contributions via OAuth 2.0 API |

#### Section 1: Organisation & Governance

Employment Hero is an Australian-headquartered, ASX-listed company providing HR, payroll, and benefits solutions. Employment Hero holds ISO 27001 and SOC 2 Type II certifications, demonstrating comprehensive security governance. As a publicly listed company (ASX:EH1), Employment Hero is subject to continuous disclosure obligations and investor scrutiny, incentivising security and governance investment. Employment Hero maintains a dedicated security team led by a CISO and publishes security documentation including a Trust Centre. The company has a documented incident response process and security governance framework.

#### Section 2: Data Protection

Employment Hero stores Australian customer data in Australia, hosted on AWS ap-southeast-2 (Sydney). Data is encrypted at rest (AES-256 via AWS KMS) and in transit (TLS 1.2+). Data retention policies align with Australian employment and tax record-keeping requirements. ClearCompliance's integration accesses Employment Hero data through their OAuth 2.0 API with scoped permissions. On contract termination, customers can export data before account closure. Employment Hero publishes their sub-processor list, with primary infrastructure on AWS Australia.

#### Section 3: Access Controls

ClearCompliance's integration uses OAuth 2.0 with granular API scopes, limiting access to payroll data required for compliance calculations. OAuth tokens are short-lived with refresh token rotation. Users explicitly authorise the connection through Employment Hero's consent flow and can revoke access at any time. Employment Hero enforces MFA for user accounts and supports SAML SSO for enterprise customers. API rate limiting is enforced. Employment Hero maintains audit logs of API access and third-party integrations.

#### Section 4: Business Continuity

Employment Hero targets high availability for their platform, hosted on AWS ap-southeast-2 with multi-AZ redundancy. Employment Hero publishes a status page for real-time service monitoring. In the event of Employment Hero service disruption, ClearCompliance's payroll connector handles errors gracefully with retry logic. Previously synced payroll data is stored locally in ClearCompliance's RDS database. Employment Hero conducts annual penetration testing and regular disaster recovery exercises. ClearCompliance also supports KeyPay as an alternative payroll connector, providing supplier redundancy.

#### Section 5: Compliance

Employment Hero complies with the Australian Privacy Act 1988 and publishes a comprehensive privacy policy. As an ASX-listed Australian company, Employment Hero is subject to ASIC corporate governance requirements. Employment Hero has not reported material data breaches. Employment Hero conducts annual third-party penetration testing and publishes summary findings to enterprise customers. Employment Hero's platform supports Australian employment law compliance (Fair Work Act, STP reporting, superannuation), requiring ongoing engagement with Australian regulatory requirements.

#### Assessment Summary

**Risk rating: Acceptable**

Employment Hero presents a strong security posture for an HR/payroll integration partner. The combination of ISO 27001 and SOC 2 Type II certifications, Australian data residency on AWS Sydney, ASX listing with public disclosure obligations, and OAuth 2.0 scoped API access provides comprehensive assurance across all assessment domains.

The OAuth 2.0 integration model with granular scopes, user-controlled consent, and revocable access provides a secure foundation for payroll data access. ClearCompliance's integration accesses only the payroll summary data needed for compliance calculations, not sensitive HR records, reducing the data exposure footprint.

As a major Australian HR/payroll platform serving thousands of Australian businesses, Employment Hero has a strong incentive to maintain security and compliance standards. The ASX listing provides additional governance assurance through continuous disclosure obligations. The mutual redundancy with KeyPay (both serving as payroll integration options) reduces single-supplier dependency risk.

| Item | Detail |
|------|--------|
| **Key risks identified** | Breadth of Employment Hero platform means a breach there could be high-impact; integration may require updates as Employment Hero evolves their API |
| **Conditions / monitoring** | Annual review of ISO 27001 and SOC 2 reports; monitor Employment Hero developer portal for API changes; verify continued Australian data residency; review Employment Hero security announcements and Trust Centre updates |
| **Next review date** | 28 February 2027 |

---

### 8. Monoova/Zepto

| Field | Detail |
|-------|--------|
| **Assessment date** | 28 February 2026 |
| **Assessor** | Internal -- Based on publicly available security documentation |
| **Risk tier** | Critical |
| **Service** | Payment gateway (PayTo mandates, NPP real-time payments, BPAY, EFT) |
| **Data access** | Payment instructions, BSB/account numbers, payment amounts, payer/payee details |

#### Section 1: Organisation & Governance

Monoova (which acquired Zepto) is an Australian payments infrastructure company and an Australian Financial Services Licence (AFSL) holder. As an AFSL holder, Monoova is subject to ASIC regulatory oversight with mandated governance, risk management, and compliance obligations. Monoova holds PCI DSS Level 1 certification -- the highest level of payment card security compliance. Monoova is indirectly supervised by APRA through its banking partner relationships. Monoova maintains a dedicated security and compliance team and publishes security documentation for API partners. The company has a documented incident response process aligned with APRA Prudential Standard CPS 234 requirements (via banking partner obligations).

#### Section 2: Data Protection

All Monoova data is stored in Australia, which is essential for payment data given Australian financial regulations. Data is encrypted at rest and in transit (TLS 1.2+). Payment data retention is governed by AML/CTF Act requirements (7-year minimum for transaction records). PCI DSS Level 1 certification mandates strict data handling controls for payment information including network segmentation, access logging, and regular vulnerability scanning. ClearCompliance sends only the minimum payment instruction data required (BSB, account number, amount, reference) -- no broader financial or personal data is transmitted. Sub-processors are governed by PCI DSS requirements, ensuring downstream data handling compliance.

#### Section 3: Access Controls

ClearCompliance's integration uses API authentication with signed requests, providing message integrity and non-repudiation beyond simple API key authentication. IP whitelisting restricts API access to ClearCompliance's known infrastructure IP addresses, adding a network-layer control. API keys are stored as encrypted environment variables. Monoova enforces role-based access for their merchant portal with MFA. All payment API calls are individually authenticated and logged. Payment initiation requires explicit programmatic authorisation matching ClearCompliance's internal approval workflow (trust hold, ATO routing, gateway submission).

#### Section 4: Business Continuity

As a payment infrastructure provider, Monoova maintains high availability requirements aligned with NPP (New Payments Platform) overlay service standards. Monoova's infrastructure provides redundancy for payment processing. Payment settlement operates through the banking system's established infrastructure (NPP, BPAY, EFT), providing inherent resilience through the banking network. In the event of Monoova service disruption, ClearCompliance's payment system queues payments with retry logic (exponential backoff: 5min/20min/80min, max 3 retries). The ATO routing priority (PayTo, BPAY, NPP, EFT) provides fallback payment channels. Daily reconciliation processes detect and surface any payment discrepancies.

#### Section 5: Compliance

Monoova complies with the Australian Privacy Act 1988 and the Anti-Money Laundering and Counter-Terrorism Financing Act 2006 (AML/CTF Act). AML/CTF compliance requires customer identification, transaction monitoring, and suspicious matter reporting to AUSTRAC. The AFSL imposes ongoing compliance obligations monitored by ASIC. PCI DSS Level 1 certification requires annual on-site audit by a Qualified Security Assessor (QSA) and quarterly network vulnerability scans by an Approved Scanning Vendor (ASV). Monoova's NPP participation requires compliance with NPP operating rules and technical standards. Monoova has not reported material data breaches.

#### Assessment Summary

**Risk rating: Acceptable with conditions**

Monoova/Zepto presents a strong but appropriately scrutinised security posture for a Critical-tier payment gateway supplier. The PCI DSS Level 1 certification, AFSL regulatory oversight, AML/CTF compliance, and Australian data residency provide layered assurance for payment processing. The signed-request API authentication with IP whitelisting provides strong access controls beyond standard API key approaches.

The regulatory overlay is substantial: ASIC (AFSL), AUSTRAC (AML/CTF), PCI SSC (PCI DSS), and NPP operating rules collectively impose rigorous security and compliance requirements with external audit verification. This multi-regulator oversight provides assurance that security controls are independently validated.

The conditions for acceptance relate to the critical nature of payment processing: ClearCompliance must verify PCI DSS Level 1 certification renewal annually, monitor Monoova's AFSL status on the ASIC register, and maintain the trust hold and reconciliation controls that provide ClearCompliance-side payment integrity assurance. The 72-hour trust hold mechanism and daily reconciliation provide defence-in-depth for payment accuracy.

| Item | Detail |
|------|--------|
| **Key risks identified** | Payment processing errors could have direct financial impact; PCI DSS certification must be maintained continuously; Monoova business viability as a mid-tier payments provider; banking partner relationship stability |
| **Conditions / monitoring** | Annual verification of PCI DSS Level 1 certification; quarterly check of AFSL status on ASIC Connect register; monitor Monoova security advisories; review daily reconciliation reports for anomalies; annual review of AML/CTF program adequacy; maintain trust hold controls (72-hour hold before payment release) |
| **Next review date** | 28 February 2027 |

---

## Assessment Record

| Supplier | Assessor | Date | Risk Rating / Issues | Next Review |
|----------|----------|------|----------------------|-------------|
| AWS | Internal -- publicly available docs | 28 Feb 2026 | Acceptable -- no material issues | 28 Feb 2027 |
| GitHub | Internal -- publicly available docs | 28 Feb 2026 | Acceptable with conditions -- US data residency | 28 Feb 2027 |
| Xero | Internal -- publicly available docs | 28 Feb 2026 | Acceptable -- no material issues | 28 Feb 2027 |
| Basiq | Internal -- publicly available docs | 28 Feb 2026 | Acceptable with conditions -- CDR compliance monitoring | 28 Feb 2027 |
| Anthropic | Internal -- publicly available docs | 28 Feb 2026 | Acceptable with conditions -- US data residency, no-PII discipline | 28 Feb 2028 |
| KeyPay | Internal -- publicly available docs | 28 Feb 2026 | Acceptable -- no material issues | 28 Feb 2027 |
| Employment Hero | Internal -- publicly available docs | 28 Feb 2026 | Acceptable -- no material issues | 28 Feb 2027 |
| Monoova/Zepto | Internal -- publicly available docs | 28 Feb 2026 | Acceptable with conditions -- PCI DSS renewal monitoring | 28 Feb 2027 |

---

## Related Documents

- [Security Architecture](security-architecture.md)
- [Access Policy](access-policy.md)
- [Risk Assessment](../assurance/risk-assessment.md)
