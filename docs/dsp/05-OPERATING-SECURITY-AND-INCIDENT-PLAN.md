# DSP Operating Security and Incident Plan — Aegis

**Status:** Working policy template. It becomes an operating control only after the applicant adopts it, implements the controls, fills actual provider/region/contact details and tests it.

## 1. Accountability

The sole-trader applicant is accountable for DSP obligations unless and until named personnel or contractors are formally appointed. Do not list fictitious CISO, Privacy Officer, Security Operations or support teams. Record actual responsibilities and any outsourced service providers.

## 2. Access and authentication

- Individual accounts only; shared credentials are prohibited.
- MFA for all in-scope users and staff in a DSP-controlled cloud product.
- MFA must not be bypassable by tenant administrators or support staff.
- Remember-me/session persistence must remain below the ATO limit of 24 hours.
- Privileged access is least privilege, separately approved and audited.
- Joiner/mover/leaver actions are recorded; access is revoked promptly on termination or role change.
- Recovery and support workflows must not bypass MFA or identity proofing.

## 3. Data handling and privacy

Classify tax, payroll, accounting, business identity, bank, personal and TFN information as restricted. Collect only what is necessary. Document purpose, lawful basis, access, retention, deletion, disclosure and hosting location. Do not send tax, payroll, bank, identity or TFN data to external AI providers unless the specific processor, purpose, location, contractual terms and disclosure are approved and accurately disclosed.

## 4. Cryptography and secrets

- Enforce TLS 1.3 for ATO-facing traffic.
- Encrypt databases, object storage, backups, queues, exports and logs at rest.
- Use separate keys for TFN encryption, connector tokens and application signing/encryption.
- Production keys are stored in a managed KMS/HSM or equivalent protected service, never in source control or frontend code.
- Document generation, access, rotation, revocation, recovery and destruction.
- Never use default, predictable or shared fallback secrets.
- Redact tokens, passwords, TFNs, bank data and sensitive payloads from logs and telemetry.

## 5. Audit logs

Capture user and service access, authentication and authorisation outcomes, privilege changes, consent/authority changes, connector lifecycle, data export, ATO transaction events and administrative actions. Each event should identify the actor, tenant, role, time, action, target, result, source/session and correlation ID. Protect logs against alteration and deletion. Retain at least 12 months, and provide redacted samples and retention evidence when requested.

## 6. Hosting and supply chain

Maintain an up-to-date register of all hosting, backup, disaster recovery, observability, email, identity, AI, payment, connector, CI/CD and support providers. Record service, purpose, data categories, region, subprocessors, security evidence, contract, incident notice and exit/deletion terms. DSP-controlled data hosting must be onshore by default; seek DPO direction before relying on offshore hosting or offshore backups/support/processing.

## 7. Security monitoring

Monitor infrastructure, application and transaction layers. Alert on unusual authentication, privilege changes, cross-tenant denials, bulk exports, anomalous ATO transactions, connector token misuse, webhook failures and suspicious administrative activity. Keep alert ownership, triage steps, escalation and response evidence.

## 8. Incident response

For a suspected security incident:
1. protect people and contain the affected service/account/credential;
2. preserve logs, timestamps, images and relevant evidence;
3. revoke or rotate affected credentials using the approved runbook;
4. assess data, tenants, systems, ATO services and third parties affected;
5. involve relevant provider/security contacts and the applicant's legal/privacy advisers where needed;
6. determine notification obligations and timing under applicable law, contract and ATO requirements;
7. notify the ATO/DPO where required by the applicable terms and instructions;
8. restore from verified clean state;
9. record root cause, impact, remediation and lessons;
10. test that corrective actions work.

Do not invent a fixed ATO incident notification deadline: verify the current DSP terms and DPO directions applicable to the product.

## 9. Change and annual review

Review controls at least annually and after material changes to service scope, APIs, hosting regions, providers, data volume, authentication, AI processing, architecture or security incidents. Record review date, approver, findings, treatment and evidence. Re-submit updated information to the DPO where required.

## 10. Exercise record

Before OSF submission, conduct a tabletop exercise covering account compromise, connector token theft, cross-tenant exposure, cloud provider outage and suspected ATO data disclosure. Record participants, scenario, decisions, notification assessment, gaps, owners and retest.
