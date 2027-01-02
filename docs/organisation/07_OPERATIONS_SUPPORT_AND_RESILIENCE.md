# Operations, support, incidents and resilience

| Control                   | Value                                                                         |
| ------------------------- | ----------------------------------------------------------------------------- |
| Document ID               | CC-ORG-007                                                                    |
| Version                   | 1.0                                                                           |
| Prepared                  | 11 December 2026 (AEST)                                                       |
| Status                    | Operational draft; review-ready, not adopted or externally approved           |
| Classification            | Internal                                                                      |
| Accountable role          | Operations lead; founder covers coordination until a role-holder is appointed |
| Approval / effective date | Pending; no approval or effective date is implied                             |
| Next review               | 11 January 2027, or material change sooner                                    |

## Service posture

The current proof is not a supported production service. No uptime, support-hours, recovery-time or recovery-point commitment has been adopted. Proposed targets must be reconciled with staffing, supplier limits and rehearsals before they appear in a contract.

## Operating cycle

| Cadence            | Owner action                                                                    | Record            |
| ------------------ | ------------------------------------------------------------------------------- | ----------------- |
| During active work | Inspect current checks, security alerts and blocked work                        | Recovery queue    |
| Weekly             | Review risks, costs, access changes and source freshness                        | Management report |
| Monthly            | Reconcile accounts, supplier needs, restore exercise plan and policy exceptions | Review record     |
| Before release     | Revalidate environment, recovery, contacts and release gates                    | Go/no-go record   |

## Incident procedure

1. Record the time, observed facts, affected scope and responder; distinguish suspicion from confirmed impact.
2. Contain the affected capability without destroying evidence. Avoid broad shutdowns that lose logs or worsen recovery.
3. Preserve a restricted incident record and determine data, customer, supplier and contractual impact.
4. Obtain privacy/legal advice on applicable reporting and notification; record the decision and authority.
5. Communicate confirmed facts, current limitations and next update to authorised recipients.
6. Restore from a verified state, validate isolation/correctness, then review causes and corrective actions.

Use the existing [incident plan](../governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md) as a working reference, subject to current contacts and applicability review. OAIC response guidance is in the source register; this handbook does not determine whether a legal notification duty is triggered.

## Continuity and exit

Before real-data use, name a backup responder, demonstrate access recovery, test backup restoration and document how users obtain their records. Recovery objectives remain unverified until tested. On suspension or closure, stop new commitments, preserve required records, explain export/deletion limits and obtain approval for any irreversible action.

## Complaints and support

Acknowledge within an adopted service window; record issue, requested outcome, sensitivity and owner. Escalate security, privacy, tax-outcome and money concerns immediately to the relevant qualified reviewer. Do not promise a legal remedy, refund or technical recovery before checking authority and facts.
