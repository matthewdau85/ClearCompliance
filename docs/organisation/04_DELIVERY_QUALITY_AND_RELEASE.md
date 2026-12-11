# Delivery, quality and release handbook

| Control                   | Value                                                                          |
| ------------------------- | ------------------------------------------------------------------------------ |
| Document ID               | CC-ORG-004                                                                     |
| Version                   | 1.0                                                                            |
| Prepared                  | 11 December 2026 (AEST)                                                        |
| Status                    | Operational draft; review-ready, not adopted or externally approved            |
| Classification            | Internal                                                                       |
| Accountable role          | Engineering lead; founder covers coordination until a role-holder is appointed |
| Approval / effective date | Pending; no approval or effective date is implied                              |
| Next review               | 11 January 2027, or material change sooner                                     |

## Working process

Use recovery issue #183 as the coordination queue and #178 as the CI baseline workstream. Preserve source branches. At most three implementation workstreams are active under the existing recovery plan. The governance/documentation work is in draft #184, stacked on #178; verify its actual base before editing.

For every bounded change: inspect the current base and overlapping PRs; define acceptance and risk; implement on the owning branch; run focused checks; record results; obtain independent review; inspect required exact-head CI; then seek any required integration or release decision. Do not weaken checks to obtain green results.

## Evidence record

Capture issue/PR, base/head SHA, integration/merge SHA where tested, commands, environment, exit codes, passed/failed/skipped counts, test data origin, reviewer and unresolved findings. Synthetic merge checks and branch-head checks must be identified accurately. Earlier passes do not validate later commits.

## Release gate

| Gate               | Required proof                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| Correctness        | Current Test, Build and Security results plus relevant negative tests                                    |
| Review             | Independent review disposition; high-risk findings closed or explicitly accepted by the authorised owner |
| Identity and terms | Verified operator, IP authority and approved service documents                                           |
| Data/security      | Actual environment, access, retention, logging and supplier evidence                                     |
| Recovery           | Tested backup/restore, rollback and migration plan                                                       |
| Operations         | Named responder, monitoring, support limits and incident route                                           |
| Regulatory         | Service-specific professional review and any necessary external approvals                                |

Missing evidence means Hold. Feature completion and release approval are different records. No release is authorised by this handbook.

## Rollback and learning

Record the previous version and recovery command before deployment. Do not promise reversible data migration where it is destructive. Rehearse using synthetic data and preserve logs with secrets removed. After an incident or failed release, document trigger, impact, root cause, corrective owner and verification date. Assess whether the control, test or requirement must change.

Existing references: [engineering protocol](../governance/AI_ENGINEERING_PROTOCOL.md), [CI recovery record](../operations/CI_RECOVERY_2026-12-11.md), and [repository recovery register](../governance/REPOSITORY_CLEANUP.md).
