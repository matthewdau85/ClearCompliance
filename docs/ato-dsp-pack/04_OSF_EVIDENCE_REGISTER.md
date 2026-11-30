# 04 — DSP Operational Security Framework evidence register

**Status:** Initial evidence plan only. No control is marked compliant solely because a policy or code file exists.  
**Owner:** Applicant / nominated security and privacy responsibilities to be assigned.  
**Review:** Complete against the current ATO DSP OSF questionnaire in Online services for DSPs.

## 1. Evidence status definitions

| Status | Meaning |
|---|---|
| NOT STARTED | No reliable implementation or evidence identified |
| DOCUMENTED ONLY | Policy/design exists but operation is not demonstrated |
| PARTIAL | Some implementation/evidence exists; gaps remain |
| IMPLEMENTED — UNVERIFIED | Code/configuration exists; independent or operational proof not yet captured |
| EVIDENCED | Implementation and current evidence verified against acceptance criteria |
| ATO SUBMITTED | Included in current OSF questionnaire/evidence submission |
| ATO ACCEPTED | DPO has expressly accepted the relevant evidence/control |
| NOT APPLICABLE — DPO CONFIRMATION REQUIRED | Proposed exclusion requiring reason and DPO agreement |

## 2. Mandatory control register

The ATO's current published DSP requirements include audit logging, authentication, certification/assessment, data hosting, encryption key management, encryption at rest, encryption in transit, entity validation, personnel security, security monitoring, supply chain and third-party add-ons.

| ID | ATO control | Evidence pack required | Acceptance criteria | Initial status |
|---|---|---|---|---|
| OSF-01 | Audit logging | Logging standard; event catalogue; sample redacted logs; retention configuration; access review; tamper-resistance design; export/restore test | Traceable user access/actions; privileged actions; at least 12 months retention for applicable categories; logs cannot be silently altered by ordinary users; secrets and taxpayer payloads are redacted | PARTIAL — repository has logging code/docs, but the recent audit identified sensitive logging and retention/evidence gaps |
| OSF-02 | Authentication | Architecture; MFA configuration screenshots; unique-user policy; session settings; test results; joiner/mover/leaver records | No shared logins; MFA for staff and end users where required; remember-me under 24 hours; no social-media MFA; staging/preview cannot trust caller-controlled identity headers | PARTIAL — recent audit identified non-production header-authentication risk; MFA evidence and operational controls require verification |
| OSF-03 | Certification / assessment | DPO-confirmed category; framework selection; independent certificate or signed self-assessment; scope; statement of applicability; remediation plan | Exact route required for confirmed category is met; scope covers product, environment and supply chain; findings are tracked and closed/accepted | NOT STARTED — category not confirmed; no independent certification evidenced |
| OSF-04 | Data hosting | Architecture/data-flow diagrams; provider contracts; region attestations; production configuration; backup/DR region evidence; support/telemetry access map | Onshore by default; all primary, backup, DR, support, logging, telemetry and AI processing locations identified; offshore exceptions approved/managed with DPO | PARTIAL — Sydney hosting is a design decision, not proof of deployed production configuration; AI and subprocessor data flows require closure |
| OSF-05 | Encryption key management | Key-management policy; key inventory; KMS/HSM configuration; access logs; rotation/revocation/recovery test; certificate/PKI inventory | Approved asymmetric/public-key, hashing and symmetric algorithms; separate purpose/environment keys; least privilege; tested rotation, revocation and recovery; no keys in source or logs | PARTIAL — code has encryption components; recent audit identified key separation/fallback/rotation concerns |
| OSF-06 | Encryption at rest | Cloud/database/storage configuration; backup encryption settings; evidence of encrypted volumes/objects/exports | Encryption covers databases, object storage, backups, queues, logs and exports as applicable; keys are protected separately | IMPLEMENTED — UNVERIFIED / PARTIAL — infrastructure design exists; deployed-state evidence required |
| OSF-07 | Encryption in transit | TLS scan; ingress/load-balancer configuration; service-to-service settings; certificate management; ATO endpoint tests | ATO-facing connections use TLS 1.3 minimum under current published ATO requirements; no downgrade; certificate validation works | DOCUMENTED ONLY — external verification and actual deployment evidence required |
| OSF-08 | Entity validation | Entity-validation design; ABN/ASIC lookup tests; business status checks; contact validation; authority evidence; exception and revalidation logs | Verify legitimate business and genuine need to use ATO APIs; distinguish entity existence from authority to act; prevent stale/revoked access | PARTIAL — validators exist; full workflow, evidence and authority lifecycle need verification |
| OSF-09 | Personnel security | Screening procedure; confidentiality agreements; role matrix; training records; privileged access approvals; offboarding evidence | Procedures cover employees and contractors; access is approved, reviewed and promptly revoked; training is recorded | DOCUMENTED ONLY / PARTIAL — policies exist but operational evidence and current staffing model need confirmation |
| OSF-10 | Security monitoring | Monitoring architecture; alert catalogue; SIEM/cloud logs; vulnerability reports; incident tickets; detection tests; on-call/escalation records | Network/infrastructure, application and transaction-layer monitoring; alerts actionable; response is tested; false positives and coverage reviewed | PARTIAL — monitoring code and workflows exist; deployed telemetry, response evidence and transaction monitoring need proof |
| OSF-11 | Supply chain | Current architecture and data-flow diagrams; supplier register; SBOM; contracts; regions; security assessments; shared-responsibility matrix | Every material provider and functional role in the data supply chain is identified; versions and changes are controlled; dependencies are monitored | PARTIAL — supplier list exists but has planned and stale entries; reconcile to actual services |
| OSF-12 | Third-party add-ons | Add-on inventory; security questionnaires; OAuth scopes; DPAs; privacy assessments; webhook controls; incident terms; review records | Reasonable due diligence before API integration; least privilege; tenant isolation; secure token storage; breach notice and revocation; periodic review | PARTIAL — connector framework exists; production provider due diligence and tenant-write review remain |

## 3. Evidence pack folder structure

Maintain a separate restricted evidence repository or encrypted evidence store. Do not put secrets or live customer data in the source repository.

Suggested structure:

```
ATO-DSP-Evidence/
  00-Index-and-Approvals/
  01-Governance-and-Risk/
  02-Audit-Logging/
  03-Authentication-and-Access/
  04-Certification-and-Assessment/
  05-Hosting-and-Residency/
  06-Key-Management/
  07-Encryption-at-Rest/
  08-Encryption-in-Transit/
  09-Entity-Validation/
  10-Personnel-Security/
  11-Security-Monitoring/
  12-Supply-Chain/
  13-Third-Party-Add-ons/
  14-Testing-and-Penetration/
  15-Incidents-and-Exercises/
  16-Change-and-Release/
  17-ATO-Submissions-and-Responses/
```

Each evidence item must have: ID, title, owner, date captured, system/environment, version or commit SHA, redaction status, expiry/review date, related control IDs, and verification method.

## 4. Required policy and evidence inventory

Existing repository files may be reused only after verifying they are current, accurate, approved by the real owner and operationally followed.

| Evidence item | Existing repository candidate | Required validation before use |
|---|---|---|
| Information security policy | `docs/governance/information-security-policy.md` | Correct legal applicant, real approval, scope and review date |
| Access control / RBAC | `docs/security/auth-model.md`, `docs/security/permissions.md` | Runtime behaviour, MFA, shared-login blocking, staging/preview configuration |
| Incident and breach response | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` | Actual contacts, escalation, notification decisions, tested tabletop |
| Privacy impact assessment | `docs/compliance/privacy-impact-assessment.md` | Actual data flows, AI processors, overseas disclosures, retention, consent |
| Data handling and retention | `docs/compliance/DATA_HANDLING_POLICY.md`, `docs/governance/data-retention-policy.md` | Actual retention configuration and deletion/backup lifecycle |
| Key management | `docs/security/key-rotation.md`, `docs/security/CRYPTO_CANONICALIZATION.md` | Current code, KMS/HSM configuration, no insecure fallback, rotation evidence |
| Hosting and sovereignty | `docs/compliance/AU_HOSTING_DESIGN_DECISION.md`, `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` | Actual deployed regions and all processors, including backups and telemetry |
| Personnel security | `docs/governance/personnel-security-policy.md` | Actual screening, confidentiality, training and offboarding records |
| Supply chain | `docs/compliance/sub-processor-list.md`, `docs/security/SBOM.md` | Remove stale planned vendors or clearly label them; verify contracts and versions |
| Security testing | `docs/security/pentest-engagement.md`, `docs/security/pentest-results-template.md` | Qualified independent assessor, signed report, retest evidence |
| Supplier assessment | `docs/governance/supplier-security-assessments.md` | Completed assessment for each live provider |
| Change management | Git workflow / CI workflows | Actual approvals, change records, emergency change and rollback tests |

## 5. Evidence quality rules

- Evidence must be current and scoped to the actual product and deployment.
- Redact secrets and unnecessary personal information while preserving the control detail the ATO needs.
- Use synthetic data for examples and test logs.
- Record test environment, software version, commit SHA, date, tester and outcome.
- A failed test must remain visible in the evidence register with a remediation record; do not delete it to create a clean pack.
- A policy must not say “implemented” when it only describes an intended future process.
- A control is not ATO accepted until the DPO confirms acceptance.

## 6. OSF questionnaire preparation sequence

1. Obtain the current questionnaire version from Online services for DSPs.
2. Confirm product category and scope with the DPO.
3. Copy the questionnaire control-by-control into a controlled working copy.
4. Map each question to one or more OSF IDs above.
5. For every answer, cite evidence file IDs and state actual implementation status.
6. Record exceptions, compensating controls, known gaps and remediation dates honestly.
7. Obtain internal technical, privacy and executive sign-off.
8. Submit via Online services for DSPs.
9. Preserve the submitted version, attachments, timestamp and DPO correspondence.
10. Track all DPO questions and re-submissions to closure.

Official sources:
- https://softwaredevelopers.ato.gov.au/operational_framework/meeting-requirements
- https://softwaredevelopers.ato.gov.au/RequirementsforDSPs
