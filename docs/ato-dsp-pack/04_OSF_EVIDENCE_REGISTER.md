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

## 5A. Repository evidence audit — 30 November 2026

The following source documents and code were checked against the current security audit. They are useful working material but must not be represented as current operating evidence without the additional proof below.

| Existing artefact | What it actually proves | Submission treatment |
|---|---|---|
| docs/compliance/AU_HOSTING_DESIGN_DECISION.md | Draft design decision; it explicitly makes no code, configuration or live-infrastructure change. Sydney AWS is a target architecture, not deployed-region evidence. | Do not claim Australian hosting until live compute, database, object storage, backups, DR, telemetry, support and subprocessor regions are evidenced. |
| docs/compliance/sub-processor-list.md | Historical provider inventory last verified 24 February 2026; some services were planned and some contracts were marked “To be executed”. | Revalidate every actually engaged provider, contract, data category, primary/backup/support region, subprocessor and deletion term. |
| docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md | Historical data-flow assessment including planned overseas providers and an earlier Anthropic US processing path. | Not current residency evidence; reconcile against live accounts, code, telemetry and provider contracts. |
| apps/api-gateway/src/services/aiService.ts | A direct Anthropic Messages API endpoint exists in the code path when AI is enabled. A default-off feature flag does not prove production is disabled. | Critical privacy/sovereignty gate: block restricted taxpayer, TFN, payroll, bank and identity data from the endpoint until approved processing region, terms and controls are verified; prove production egress is disabled or remediated. |
| docs/compliance/privacy-impact-assessment.md | PIA dated 6 February 2026. Some APP controls are marked “Implemented” while Privacy Officer, Security Lead, Legal and Executive approvals remain pending. | Draft only. Update actual data flows, AI, hosting, processors, disclosures and retention; obtain approval from real accountable people. |
| docs/governance/information-security-policy.md | Policy with pending approval fields and roles such as CISO/Executive that may not be formally appointed for the sole-trader applicant. | Policy draft only. Assign actual owner(s), record role conflicts/compensating review and obtain dated approval. |
| docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md | Incident plan exists, but signatures and a completed tabletop exercise were not evidenced. | Partial. Confirm real contacts, notification decision tree, escalation and exercise results. |
| docs/governance/cryptographic-controls-policy.md | Describes KMS/Secrets Manager and key-management architecture. It does not prove live keys, regions, access policy, rotation or data-store coverage. | Design/policy evidence only until actual cloud configuration and key lifecycle tests are attached. |
| docs/governance/personnel-security-policy.md | Personnel policy exists with pending review/approval fields. | Partial. Record actual personnel/contractors, screening, confidentiality, training, access reviews and offboarding. |
| docs/governance/security-architecture.md | Contains broad RLS/tenant-isolation and MFA “PASS” claims. The 30 November technical audit identified fail-open RLS policies and unresolved authentication/tenant-isolation weaknesses. | Contradicted by current technical findings. Do not submit PASS claims until current code, real PostgreSQL tests and deployed configuration support them. |
| docs/compliance/SOC2_READINESS_ASSESSMENT.md | Records MFA as available but not enforced for all users, monitoring dashboards pending, PIA sign-off pending and penetration testing pending. | Gap evidence, not certification. Update only after implementation and independent verification. |
| docs/compliance/PROVIDER_CERTIFICATION_READINESS.md | Internal provider-specific PASS assertions; no current independent provider approval or production connection was established by this review. | Do not use PASS as proof. Verify each provider sandbox, partner approval, contract, production access and monitoring. |
| GitHub Actions remediation runs | Current remediation checks are marked failed but the GitHub API returned no step detail or log URL for the latest runs. Test execution is therefore not evidenced. | Do not claim CI passed. Restore accessible runner/check execution and retain successful run URLs before merging code PRs. |

### Corrective evidence decisions

1. Australian AWS/Sydney hosting remains a target design until the live environment and every backup, support, telemetry and subprocessor path are verified.
2. Do not send restricted customer/taxpayer data to the direct Anthropic API path. Do not rely on a feature flag alone; prove production configuration and outbound network restrictions.
3. The current security architecture's RLS claims are superseded by the fail-open RLS findings. The fail-closed activation plan remains blocked until all tenant query paths are scoped and real PostgreSQL cross-tenant tests pass.
4. Do not represent a CISO, Privacy Officer, Executive Leadership or other role as appointed unless the person is actually appointed and the role can be evidenced.
5. Code, policy, design and CI configuration are not proof of operational controls. Evidence must identify environment, date, version/commit, owner and verification method.

## 5B. Live supplier, hosting and data-location worksheet

Complete this register from live provider accounts, signed contracts, cloud configuration and provider attestations. Do not infer an Australian region from the provider's head office or a design document.

| Provider/service | Purpose | Data categories | Primary region | Backup/DR region | Support access region | Subprocessors | Contract/security evidence | Verified date |
|---|---|---|---|---|---|---|---|---|
| Cloud application hosting | API and web app | | | | | | | |
| Database | Customer/business records | | | | | | | |
| Object/file storage | Evidence files and exports | | | | | | | |
| Backup/disaster recovery | Recovery copies | | | | | | | |
| Email/notifications | User and operational email | | | | | | | |
| Identity/authentication | Login and MFA | | | | | | | |
| Observability/error tracking | Logs and telemetry | | | | | | | |
| AI inference/model provider | AI-assisted workflows | | | | | | | |
| Payment provider | Payments/settlements | | | | | | | |
| Accounting providers | External accounting data | | | | | | | |
| Bank-data/CDR provider | Bank transaction data | | | | | | | |
| Payroll providers | Payroll data | | | | | | | |
| CI/CD/source control | Code, build artefacts and secrets | | | | | | | |
| Customer support tooling | Tickets and diagnostics | | | | | | | |

For every provider, also record whether data is stored, processed, transmitted or remotely accessible; encryption at rest/in transit; retention and deletion after termination; incident notification; use for model training/analytics; and whether offshore staff or subprocessors can access the data.

If any ATO-relevant data or operational access is offshore:
1. identify provider, country, data categories and purpose;
2. document necessity and alternatives;
3. assess privacy, security and contractual safeguards;
4. include backup, DR, support, telemetry, AI and subprocessors;
5. obtain DPO direction on whether an exception or additional approval is required;
6. retain the written decision and conditions.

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
