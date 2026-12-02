# Regulatory assurance recovery (CC-01)

Status: proposed; not a release certification.

Historical source: APGMS-Final specs/ato/ato-ruleset.v1.json (blob c9c7b46737b3ea28c559e8c3b035b04f047fec7f), schema blob cc55a81e7c3949ca8b731ba838ce400c8965f226, and docs/runbooks/ato-rules-maintenance.md.

Do not import historical rates or classifications. Residential rent, financial services and exports mappings are suspect; BAS dates and PAYGW rounding need authoritative verification. Historical coverage ends 2026-06-30.

## Acceptance criteria
- Locate the current canonical tax engine and fixtures; do not introduce a parallel runtime rules store.
- Inventory supported scenarios and map each to authoritative ATO material and applicable effective dates.
- Require nonempty data, provenance, content digest, review and approval; reject placeholders and ambiguous overlapping versions for the same scenario.
- Validate calculation results against independent authoritative examples, including boundaries, rounding, exceptions and effective-date transitions.
- Fail closed for unsupported dates/scenarios; never silently use stale data.
- Separate schema validation from substantive tax correctness and release approval.
- Retain historical evidence and rollback capability without exposing taxpayer data.
- Confirm existing security, test and build gates and TASA/TPB boundaries before integration.

## Blocker
Historical paths do not exist at equivalent paths on ClearCompliance main. Connector searches for PAYGW, taxYear and effectiveFrom returned no results; this does not prove absence. Obtain tracked source paths from a local git ls-files inventory or repository tree before runtime changes.

## Local readiness
scripts/local_readiness.py and scripts/test_local_readiness.py are proposed additions on this branch. Run python scripts/test_local_readiness.py first. Then python scripts/local_readiness.py --output <private-directory-outside-repo>. Neither command certifies ATO compliance. Logs may contain sensitive data; keep private and review before sharing. Tests and Windows execution not yet verified.
