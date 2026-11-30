# Regulator and DSP gates — TPB/ASIC/AUSTRAC/OAIC + ATO/DSP

## Why this exists

Four regulators and the ATO each ask a different question, and
confusing them is how a product breaks the law politely. This PR is
the code half of each answer: the record and the gate, with the
external proof named as external in every case.

## What is in this PR (stakeholders 9, 10)

Regulators (stakeholder 9):

- `packages/shared/src/regulators/tpbVerification.ts` — the TPB
  registration gate. The register check itself is EXTERNAL (a human
  looks the number up on the TPB register); the code enforces
  everything around it: no verification record, expired validity, or
  revoked status fails closed. The number gets only a shape sanity
  check — the register decides whether it is real.
- `packages/shared/src/regulators/licenceGates.ts` — AFSL / AML / DSP
  fence. In simulation every licensed action runs as SIMULATED.
  Outside simulation, moving money needs AFSL + AUSTRAC AML/CTF
  program; SBR lodgement needs DSP production onboarding. Flags
  default to false and cannot be set by this module.
- `packages/shared/src/regulators/privacyConsent.ts` — APP 8 consent:
  per recipient-country, withdrawable, withdrawal immediate. A
  transfer without a live consent covering every data kind is refused.
- `packages/shared/src/regulators/auditTrail.ts` — the regulator
  export: entries in order, chain verification recomputed exactly as
  `AuditLogService` wrote the hashes, redactions and exclusions
  stated by the caller. A broken chain exports as broken and names
  the entry.

ATO/DSP (stakeholder 10):

- `packages/shared/src/sbr/evtePvtReadiness.ts` — the EVTE/PVT
  checklist. READY only when all five items pass (DSP onboarding,
  M2M credential, whitelisting, EVTE, PVT) ON THE SAME merged
  CI-green commit: a pass on other code does not count.
  `assertDspReady` throws `DspNotReadyError` — a permanent
  prerequisite failure, never retried (matching
  `SbrSubmissionService`'s `SbrNotAvailableError`).
- `packages/shared/src/sbr/lodgementAuditTrail.ts` — append-only,
  hash-chained trail over lodgement ATTEMPTS, including simulated and
  refused ones, so the record shows what did not happen as well as
  what did. Simulated entries must carry a simulated id.
- `packages/shared/src/sbr/atoCalculatorScenario.ts` — the runner for
  ATO-calculator-verifiable scenarios (extends PR #127's scenario 11
  pattern without duplicating it): expected values are human-read from
  the ATO calculator, actuals from ClearCompliance, compared field by
  field in cents. One cent wrong is a MISMATCH; a field on one side
  only is NOT_COMPARED, never a silent pass.

## Coordination

Gap 6 (SBR) owns the transmitter (`SbrSubmissionService`); this PR
does not touch it — it is the readiness gate and the trail around it.

## What remains EXTERNAL

- ATO: passed PVT/EVTE on merged CI-green code (needs DSP onboarding,
  M2M credential, whitelisting — an ATO process, not code).
- Regulators: four written legal opinions (TPB, ASIC/AFSL, AUSTRAC
  AML/CTF, OAIC/APP 8). Code records the gates; opinions decide them.
- The TPB register checks and the APP 8 consent collection themselves.

## Tests

`packages/shared/src/regulators/regulators.test.ts`,
`packages/shared/src/sbr/sbr.test.ts` — run with
`pnpm --filter @clearcompliance/shared test`.
