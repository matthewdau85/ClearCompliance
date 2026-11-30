# Iterative DSP Readiness Review — Seven Perspectives

**Review date:** 30 November 2026  
**Review mode:** Seven structured review lenses applied in this workspace. These are not seven independently recruited people, separate AI agents, ATO officials or external auditors. The ATO/government lens analyses published material only. Independent external review remains necessary where specified.

## Iteration 1 — identify the actual pathway and applicant

| Perspective | Finding | Resolution |
|---|---|---|
| ATO / government administration | DSP registration is through Online services for DSPs; EVTE, OSF questionnaire, PVT and production whitelisting are distinct gates. The old ticket used a different legal entity. | Master pack separates the sole-trader application from DSPPT-53522 and records the DPO's direction to raise a new ticket. |
| Security | Previous OSF mapping claimed compliance without current proof; tenant isolation and auth issues remain. | Old mapping marked superseded; new evidence register uses Verified/Partial/Gap/DPO decision and requires implementation plus evidence. |
| Privacy | External AI, hosting region, support access and subprocessors are not adequately evidenced. | Evidence register requires complete data-flow, region, AI processor and privacy evidence; no unapproved sensitive-data AI transfer. |
| Adversarial testing | Cross-tenant writes, weak header-auth environments, OAuth state/replay and unsafe cleanup paths are attack surfaces. | Separate remediation PRs address tenant-scoped connector writes and demo reset isolation; CI and negative tests remain release gates. |
| QA | ATO conformance must be traceable to versioned specifications, scenarios, exact build and reproducible test outputs. | EVTE/PVT plan specifies scenario IDs, commit, request/response, expected result, defects and retests. |
| Service design / workflow | Registration, OSF, EVTE and production release can be confused; users must not see a false “lodged” or “accepted” state. | Master pack and service matrix separate each gate and define explicit status semantics. |
| Product / compliance | Scope creep into STP, SuperStream, payments and agent services would complicate first registration. | Initial request scoped to Activity Statements/BAS only; other services require separate assessment and DPO confirmation. |

## Iteration 2 — challenge the proposed documents

### ATO/government lens
- Applicant legal identity must match ABR data for the intended ABN.
- Previous company request is not transferable by assumption; DPO must confirm if any material can be reused.
- Product/service control model, API risk rating, unique record volume and SSP/gateway status determine OSF category. Category is deliberately left pending.
- Product IDs for EVTE and production are distinct and restricted to their stated purposes.
- CAA and Software ID requirements apply only if the product uses the relevant cloud software authorisation path.

**Disposition:** addressed in the master pack, ticket draft, service scope matrix and checklist.

### Security and adversarial lens
- Do not submit stale “Compliant” ratings.
- CI green is necessary but not equivalent to OSF compliance.
- Production hosting, backups, monitoring, 12-month log retention, MFA, key custody and penetration-test evidence must be independently evidenced.
- Connector write operations and reset operations must be tenant-scoped and must preserve audit history.

**Disposition:** evidence register marks gaps; code remediation continues separately; external penetration test remains outstanding.

### Privacy lens
- Map all data copies, logs, backups, analytics, support and AI processing regions.
- Do not infer Australian data residency from a provider's marketing or from repository configuration.
- Use only minimum required scopes and data fields for each connector.

**Disposition:** evidence register and operating plan require provider/region map, privacy impact assessment and processor due diligence.

### QA and service design lens
- Use only the initial BAS scope until DPO confirms the exact service.
- Keep test and production credentials, Product IDs, URLs, data and status indicators separate.
- Do not infer ATO acceptance from transport success.
- Keep test evidence reproducible and version-bound.

**Disposition:** service matrix and EVTE/PVT plan include these controls.

## Remaining blockers — not waived by this review

1. Fresh ABR extract and sole-trader entity verification.
2. New DPO registration ticket and written confirmation of service scope/category.
3. Actual hosting, backup, telemetry and subprocessor regions.
4. Enforced MFA, unique accounts and session/remember-me configuration.
5. Tenant isolation/RLS closure and real PostgreSQL negative tests.
6. 12-month audit retention and tamper-protection evidence.
7. Key-management and encryption evidence.
8. Entity/authority validation implementation.
9. Personnel security and actual owner declarations.
10. Security monitoring and incident exercise evidence.
11. Third-party connector register and due diligence.
12. External penetration test and category-appropriate security certification/self-assessment.
13. ATO EVTE/conformance/PVT results and production whitelist.

## Review completion rule

No reviewer is “happy” while a blocker above remains unresolved. A finding can be closed only when there is an evidence reference, a test or authoritative document, a reviewer and date, and an explicit disposition. This review does not provide external assurance or ATO approval.
