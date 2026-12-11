# ClearCompliance — Project Status

**Last updated:** 30 November 2026  
**Project:** 02 ClearCompliance  
**Repository:** https://github.com/matthewdau85/ClearCompliance

## Current stage

<badge>OPEN</badge> Security baseline and ATO DSP preparation.

## Active workstreams

1. **Security audit/remediation:** PRs #177–#180 remain open and must be rechecked against current CI before merge. PR #181 (ATO DSP pack) has been merged into this documentation branch, not into `main`; PR #179 is the current umbrella documentation PR. No production deployment or ATO connection is authorised.
2. **CI baseline:** PR #178 is not considered complete until all required jobs pass. Do not weaken checks to obtain a green result.
3. **Connector tenant isolation:** PR #180 contains targeted tenant-scoped connector write changes; verify CI and tests before merge.
4. **ATO DSP application pack:** 15-document pack is now in this branch under `docs/ato-dsp-pack/` after PR #181 was merged here. The pack is not submitted to the ATO and does not evidence ATO approval.
5. **Applicant identity:** Proposed applicant is Matthew Donovan as sole trader under ABN 88 530 452 016; verify current ABR details and ClearCompliance business-name registration before portal submission.
6. **Prior ATO reference:** DSPPT-53522 was under The Elite Vending Bros Pty Ltd and is historical. DPO advised on 26 November 2026 that portal access should work if a new registration ticket is raised.

## Current ATO gate

Next external action: raise the new registration ticket at:
https://developer.sbr.gov.au/portal/servicedesk/customer/portal/1/create/18

Ask the DPO to confirm the new sole-trader entity path, link DSPPT-53522 as historical context, determine product scope/category and confirm service-specific technical/testing requirements.

## Current readiness position

The repository's 15-document Markdown pack is the current source of truth; any earlier Word companion must be regenerated before use because it predates later evidence-audit additions.

- No ATO production connectivity evidenced.
- No EVTE/conformance results evidenced.
- No OSF questionnaire acceptance evidenced.
- No PVT or production whitelisting evidenced.
- No ATO Product Register listing evidenced.
- Recent repository security audit identified material open security/evidence gaps, including fail-open RLS, incomplete MFA evidence, unverified hosting/subprocessors, unsigned PIA and direct Anthropic US API code path when enabled.
- Latest GitHub Actions runs are marked failed but returned no step details/log URLs; CI execution is not verified and remains a merge blocker.
- Existing legacy “Compliant/Done” claims are not accepted as current evidence without revalidation.

## Guardrails

- Do not merge until CI and required review are complete.
- Do not deploy production, change live secrets, run destructive migrations or activate live connectors without explicit approval.
- Do not send real taxpayer data to external AI providers until data flow, region, contractual and privacy controls are verified.
- Do not claim ATO approval, endorsement, certification, conformance or production access without written evidence.

## Source of truth

- ATO DSP pack: `docs/ato-dsp-pack/README.md` (15 documents; current)
- Security audit: PR #177 and associated audit document
- CI remediation: PR #178
- Connector tenant-scope remediation: PR #180
