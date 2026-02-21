# Documentation Gap Analysis

**System:** ClearCompliance APGMS
**Date:** 18 February 2026
**Branch:** `dev`
**Assessor:** Claude Opus 4.6

---

## Executive Summary

The ClearCompliance platform has 40+ policy, governance, and compliance documents covering security, privacy, architecture, and operations. However, 9 specific documents are missing, and 9 strategic angles have not been formally assessed. The gaps are almost entirely in the **commercial and operational** domains rather than technical.

---

## Part 1 — Missing Documents

| # | Document | Description | Priority | Blocker For |
|---|----------|-------------|----------|-------------|
| 1 | **TFN Data Handling Policy** | APP 9 requires a formal policy documenting why TFNs are not stored and what boolean flags are used instead. The system correctly avoids storing TFNs but the *policy* isn't formalised. | **High** | DSP application |
| 2 | **Data Processing Agreement (DPA)** | Template contract for enterprise customers who require a DPA before signing. Standard requirement for B2B SaaS handling financial data. | Medium | Enterprise sales |
| 3 | **Sub-Processor List** | Lists all third parties who touch customer data: AWS (hosting), Basiq (CDR bank feeds), Anthropic (AI features — anonymised only). GDPR requires it; Australian enterprise buyers expect it. | Medium | Enterprise sales |
| 4 | **Penetration Test Report** | `pentest-engagement.md` exists as a template but no actual penetration test has been performed. Required for SOC 2 Type II, ISO 27001 certification, and enterprise procurement. | **High** | Pre-launch, certifications |
| 5 | **Business Continuity Test Results** | DR/BCP plan is documented but has never been exercised. Evidence of a tabletop exercise or failover drill is needed for compliance. | Medium | ISO 27001 (clause 8.5) |
| 6 | **Cookie / Tracking Policy** | The webapp currently uses no tracking cookies, but a formal statement is needed for Privacy Act compliance and to satisfy enterprise security questionnaires. | Low | Website compliance |
| 7 | **Accessibility Statement (WCAG)** | The codebase has good ARIA attributes, semantic HTML, and keyboard navigation. A formal WCAG 2.1 AA conformance statement would strengthen the compliance position. | Low | Government contracts |
| 8 | **SLA / Service Level Agreement** | Uptime commitment (e.g., 99.9%), response time targets, support tiers, and escalation paths for cloud-hosted customers. | Medium | Pre-launch, pricing |
| 9 | **API Documentation (OpenAPI / Swagger)** | ~190 HTTP endpoints with no machine-readable API specification. Needed for developer integrations, partner onboarding, and ATO DSP certification. | **High** | DSP application, integrations |

### Priority Summary

- **High (3):** TFN Policy, Penetration Test, API Documentation
- **Medium (4):** DPA, Sub-Processor List, BCP Test Results, SLA
- **Low (2):** Cookie Policy, Accessibility Statement

---

## Part 2 — Uncovered Strategic Angles

These are areas where the platform has no formal assessment, document, or strategy.

| # | Angle | Current State | What's Needed |
|---|-------|---------------|---------------|
| 1 | **Go-to-Market / Distribution** | No acquisition strategy, pricing model validation, or channel partner plan documented | GTM strategy doc covering: target segments, pricing tiers, distribution channels, partnership model (BAS agents, accountants) |
| 2 | **Competitor Feature Comparison** | No structured analysis vs competitors | Feature matrix comparing ClearCompliance against LodgeiT, Rounded, Tax Tally, Class Super, and generic accounting tools |
| 3 | **Scalability / Load Testing** | Only benchmark is a 69-request soak test (v1.8.1) with 1-69ms latency | Load test at 1,000+ concurrent users; document connection pooling, cache behaviour, and horizontal scaling limits |
| 4 | **Disaster Recovery Drill** | DR plan exists (`docs/governance/disaster-recovery.md`) but never exercised | Execute a tabletop exercise; document recovery time, data integrity verification, and lessons learned |
| 5 | **User Testing / Usability Study** | Zero real users have used the system — every assessment identifies this as the #1 gap | Recruit 5-10 beta users (BAS agents, sole traders); capture task-completion rates, NPS, and friction points |
| 6 | **Internationalisation** | Hardcoded to Australia (ATO, ABN, GST, PAYG, Super) | Assessment of effort to expand to NZ (IRD/GST), UK (HMRC/VAT), or other markets; identify hardcoded locale assumptions |
| 7 | **Accessibility Audit (Third-Party)** | Good ARIA coverage in code; no formal audit | Engage a WCAG 2.1 AA auditor or run automated tools (axe-core, Lighthouse) and document results |
| 8 | **Insurance / Liability** | No Professional Indemnity or Cyber Insurance assessment | Required for DSP registration; assess PI cover requirements, cyber insurance needs, and directors' liability |
| 9 | **Support / Operations Runbook** | Key rotation runbook exists; no customer support playbook | Customer support playbook with: triage process, escalation matrix, on-call procedures, common issue resolution scripts |

---

## Part 3 — Existing Documentation Inventory

For reference, the platform currently has these document categories covered:

| Category | Count | Key Documents |
|----------|-------|---------------|
| Privacy & Data | 6 | Privacy Policy (PP-001), PIA, Data Handling Policy, Customer Data Segregation |
| Governance | 12 | InfoSec Policy, Incident Response, Breach Notification, DR/BCP, Change Mgmt |
| Security | 8 | Auth Model, Permissions, Threat Model, Essential Eight, Crypto Spec |
| Compliance | 8 | DSPANZ SSAM, DSP OSF Mapping, ISO 27001 Gap, SOC 2 TSC, Statutory Refs |
| Legal | 3 | Legal Requirements Guide, Terms of Use (TOU-001), Patent Specification |
| ADRs | 9 | Credential Storage, Audit Integrity, Evidence Verification, Demo Seed, etc. |
| Assessments | 20 | Comprehensive, Hostile Stress Test, Panel Review, Specialist, UX, Stakeholder, etc. |
| Operations | 5+ | AWS Deployment, Quickstart, Distribution, Transition Guide |
| Demo | 4 | Demo Guide, Demo Script, Stress/Edge Cases, ADR-0009 |

**Total: 75+ documents**

---

## Recommended Action Plan

### Before Launch (Priority Order)

1. **Write TFN Data Handling Policy** — 1-2 pages; reference existing Privacy Policy and SECURITY_PRIVACY_LEGAL_ASSESSMENT.md Section 9
2. **Generate OpenAPI spec** — Can be auto-generated from Fastify route schemas; attach to DSP application
3. **Commission penetration test** — Engage accredited CREST/CHECK assessor; 2-4 week engagement
4. **Draft SLA** — Based on AWS architecture (multi-AZ RDS, ECS auto-scaling); target 99.9% uptime
5. **Create Sub-Processor List** — Simple table: AWS (Sydney), Basiq (CDR), Anthropic (AI, no PII)

### Before Enterprise Sales

6. **Draft DPA template** — Based on Australian Privacy Act + optional GDPR provisions
7. **Run DR tabletop exercise** — Use existing DR/BCP plan; document results
8. **Assess PI/Cyber Insurance** — Required for DSP; quote from specialist insurer

### When Resources Allow

9. **Cookie/Tracking Policy** — Brief statement (no cookies currently used)
10. **WCAG statement** — Run Lighthouse/axe-core; document conformance level
11. **GTM strategy** — Market positioning, pricing, distribution
12. **Competitor analysis** — Feature matrix vs top 5 competitors
13. **Beta user testing** — Recruit and test with 5-10 real users
14. **Load testing** — Scale beyond soak test to realistic concurrent load

---

## Conclusion

The platform's **technical documentation is comprehensive** — security, architecture, compliance, governance, and operations are well-covered with 75+ documents. The gaps fall into three categories:

1. **Regulatory prerequisites** (TFN policy, pen test, OpenAPI spec) — required for DSP registration
2. **Commercial readiness** (DPA, SLA, sub-processor list) — required for enterprise sales
3. **Strategic positioning** (GTM, competitors, user testing) — required for market entry

None of the gaps are architectural or code-level issues. They are operational and commercial documents that can be produced in parallel with development work.
