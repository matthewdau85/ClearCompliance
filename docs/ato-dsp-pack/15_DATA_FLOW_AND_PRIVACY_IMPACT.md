# Aegis Data Flow and Privacy Impact — Working Architecture

**Status:** Conceptual system/data-flow model for review. Not an as-built architecture or evidence of deployed hosting. Confirm every component, provider, region, backup, support path and data field before OSF submission.

## 1. Proposed system context

```mermaid
flowchart TD
  U[Business user / authorised adviser] -->|TLS 1.3; MFA; explicit authority| W[Web application]
  W -->|Authenticated request| A[API gateway]
  A --> I[Identity, role and tenant checks]
  I --> D[(Tenant-scoped application database)]
  A --> F[(Evidence files / exports)]
  A --> L[Audit and security logging]
  A --> C[Connector orchestration]
  C --> X[Accounting providers]
  C --> B[Bank-data provider / CDR]
  C --> P[Payroll providers]
  C --> S[POS providers]
  A --> T[ATO SBR adapter]
  T --> E[ATO EVTE — test only until authorised]
  T -.->|Production only after all ATO gates| PR[ATO production services]
  A -.->|Restricted; do not send sensitive data until approved| AI[AI processing service]
  D --> BK[(Backup / disaster recovery)]
  L --> M[Security monitoring / alerting]
```

## 2. Actual architecture evidence still required

For each component, attach a current configuration export, provider attestation, contract or test record. A design diagram alone is not evidence.

| Component | Required as-built evidence | Current state |
|---|---|---|
| Web application and API | Actual hosting provider, account, region, deployment environment, network boundary | Unverified |
| Database | Cloud account, region, encryption, backup and access configuration | Unverified |
| File/object storage | Bucket/container region, encryption, lifecycle and public access controls | Unverified |
| Backups and disaster recovery | Region, replication, retention, restore test, operator access | Unverified |
| Audit and security logs | Provider, region, retention period, integrity protection and access controls | Unverified |
| Observability / error tracking | Data captured, redaction, provider, processing region, support access | Unverified |
| AI inference | Actual endpoint/model, region, prompt/response data, retention/training terms | Critical: direct Anthropic API path exists in code when enabled; no Australian Bedrock implementation evidenced |
| Connector providers | Each provider's region, scope, subprocessors, data categories and contract | Per-provider verification required |
| ATO interface | EVTE endpoint, Product ID, machine credential and test/production separation | No production connection or authorisation evidenced |

## 3. Data categories and minimisation

| Data category | Examples | Classification | Handling rule |
|---|---|---|---|
| Business identity | ABN, legal name, entity status, business address | Confidential | Collect only for verification and the relevant workflow |
| User identity and authority | Name, email, role, MFA and authorisation evidence | Personal / confidential | Individual accounts; least privilege; auditable changes |
| Tax and activity statement data | GST, PAYGW, BAS labels, periods, lodgment response | Restricted | Encrypt, tenant-isolate, audit and retain per applicable requirements |
| Payroll and employee data | Employee identifiers, pay runs, withholding, super | Restricted | Avoid employee-level fields unless necessary; strict role and scope controls |
| Bank and payment data | Transactions, account references, payment mandates | Restricted | Use consented provider access; do not collect internet banking passwords |
| TFN data | TFN and identity matching data | Highly restricted | Dedicated key, masking, restricted access, no external AI transmission |
| Connector credentials | OAuth access/refresh tokens, API secrets | Secret | KMS/HSM-backed storage; never log or expose |
| Audit and telemetry | Actor, tenant, action, time, error, correlation ID | Confidential / may contain personal data | Redact payloads; restrict access; verify region and retention |

## 4. Privacy assessment questions

Before completing the ATO questionnaire, document:
- exact data controller/processor roles and the product's role for each customer;
- collection purpose and legal authority for each data category;
- whether the user is the business owner, employee, tax agent or another authorised representative;
- how business identity and authority are verified and periodically rechecked;
- data minimisation for each connector and ATO message;
- hosting, backup, support, telemetry and AI processing regions;
- overseas disclosures and APP 8 assessment where relevant;
- retention periods and deletion on account termination;
- customer access, correction, export and complaint handling;
- incident and Notifiable Data Breach assessment process.

## 5. AI processing control

The repository audit identified a direct first-party Anthropic API endpoint in the AI service. Do not transmit TFNs, tax returns, activity statements, payroll, bank data, identity documents or other restricted customer information to that endpoint.

Before enabling AI for any customer data:
1. choose an approved processing path and verify actual region;
2. confirm provider terms, retention, training use and subprocessors;
3. minimise or redact data before transmission;
4. obtain appropriate notice and consent/authority where required;
5. add request/response redaction and audit evidence;
6. test egress restrictions and fail-closed behaviour;
7. update the PIA, privacy notice, provider register and OSF evidence.

The AU Bedrock approach described in the hosting design decision is a design proposal only until code, AWS configuration, model-region availability and runtime telemetry prove it.

## 6. Sign-off

Product owner: ______________________

Privacy reviewer: ______________________

Security reviewer: ______________________

Date: ______________________

Do not sign until the actual architecture and all data flows have been verified.
