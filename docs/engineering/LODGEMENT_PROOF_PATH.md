# Lodgement proof path (gap 6)

## Why the gap exists

There was no live lodgement history because the code could not have
produced one — every path that claimed a lodgement stopped inside the
database. Five root causes, all in `main` at `a0c0d34`:

1. **`lodgeAndPay` never transmitted anything.**
   `apps/api-gateway/src/services/basService.ts` flipped a DRAFT return
   to LODGED and then to PAID in a single local transaction, with no SBR
   call, no SIMULATION_MODE check, and no lodgement record of any kind.
   A LODGED row therefore proved only that someone clicked "lodge".
2. **The SBR service was never wired to lodgement.** `SbrSubmissionService`
   (`apps/api-gateway/src/services/sbrSubmissionService.ts`) could queue
   and "process" submissions, but nothing called it from `lodgeAndPay`.
   It was reachable only through the standalone `/sbr/queue/bas` route,
   which accepted any BAS return in any status.
3. **The payload builder silently transmitted zeros.** `buildBasPayload`
   read camelCase lookalikes that do not exist on `BasReturn`
   (`g3OtherGstFreeSalesCents`, `label1aGstOnSalesCents`,
   `w1GrossWagesCents`, `t4CalculatedAmountCents`,
   `label8aPaygiCents`, …). Every read fell back to `?? 0`, so G3, 1A,
   1B, W1–W5, T4, T9, F1, 7D, 5A/5B, 6A/6B and 8A would all have been
   zero in a transmitted payload. The old test encoded the same wrong
   names in its mock, so it passed while a real record produced a wrong
   lodgement.
4. **Simulated receipts were indistinguishable from real ones.** The
   sandbox `callSbrEndpoint` returned `SIMULATED-SBR-REF-*`, and
   `processSubmission` wrote it straight into
   `BasReturn.atoReferenceNumber` — the field every downstream reader
   treats as a real ATO reference. Worse, `pollSubmissionStatus`
   returned ACCEPTED unconditionally in simulation, so a delayed
   submission "resolved" by simulator fiat.
5. **No DSP registration, no EVTE/PVT, no whitelisting.** The
   organisation's `dspSoftwareId` is nullable and falls back to the
   literal `'PENDING_REGISTRATION'`; the live branch of
   `callSbrEndpoint` was a `throw new Error(...)` that the retry logic
   treated as transient — four futile retries, then dead-letter.
   `SIMULATION_MODE` (fail-closed, on by default) is the only reason
   none of this ever reached the ATO. The fence was correct; the proof
   was absent.

## What this PR changes

The lodgement path is now: **DRAFT → transmit via SBR → LODGED only on
acceptance → optional PAID.** Nothing else sets LODGED except the
manual portal path below.

- `SbrSubmissionService.buildBasPayload` reads the real Prisma column
  names; the test uses a real-shaped row and asserts every label.
  Mappings that are not a plain rename (W3 ← `w3AbnWithholdingCents`,
  W5 ← `w5VoluntaryAgreementCents`, 8A ← `t9InstalmentAmountCents`)
  are commented in the code and must be confirmed against the ATO SBR
  schema in EVTE.
- `BasService.lodgeAndPay` transmits first
  (`SbrSubmissionService.transmitBasLodgement`: build → queue
  idempotently → process) and flips to LODGED only on ACCEPTED, by
  atomic CAS on DRAFT, carrying the proof. A failed transmission leaves
  the BAS DRAFT, creates no payment entries, emits no `BAS_LODGED`
  event, and is audited on the BAS return. A retry after a crash
  replays the accepted submission instead of transmitting twice; a
  concurrent lodge that loses the CAS returns the lodged record for
  the same submission instead of double-paying.
- `SbrSubmission` now records, for every attempt: `simulated`,
  `payloadSha256` (canonical hash of the queued JSON payload),
  `transmittedXml` (the exact SBR2 XML for the attempt),
  `endpoint` (`'SIMULATION'` or the SBR endpoint URL), and
  `transmittedAt`. A simulated acceptance is marked simulated on the
  row, and its receipt is never written to `BasReturn.atoReferenceNumber`.
- `BasReturn` now records `lodgementSimulated`,
  `lodgementSubmissionId`, and `lodgementSource` (`'SBR'` |
  `'MANUAL_PORTAL'`). Rows lodged before this change have
  `lodgementSource` NULL — a local-only flip, not evidence of lodgement.
- Live-mode gates are permanent failures, not retries:
  `validatePayloadForTransmission` rejects a placeholder software ID
  or a missing ABN, and the unbuilt live endpoint throws
  `SbrNotAvailableError`, naming the missing prerequisites. Both land
  the submission as REJECTED with the reason on the audit trail.
- `pollSubmissionStatus` no longer fabricates ACCEPTED in simulation:
  a delayed submission stays `STILL_DELAYED` until a real poll exists;
  in live mode a poll attempt is recorded as `POLL_FAILED`.
- `POST /bas/:id/record-manual-lodgement` is the only non-SBR path to
  LODGED: DRAFT → LODGED with the reference number from the ATO
  Business Portal. Simulated references are refused there and in
  `confirmAtoLodgment`.
- `POST /sbr/queue/bas` now requires a DRAFT return (404/400 otherwise).

## What LODGED means now

| `lodgementSource` | `lodgementSimulated` | Meaning |
|---|---|---|
| `NULL` | — | Lodged before the proof path existed. Local-only flip. **Not evidence of an ATO lodgement.** |
| `'SBR'` | `false` | ATO accepted the transmission. `atoReferenceNumber` is real; the submission row holds the receipt, payload hash and transmitted XML. |
| `'SBR'` | `true` | The sandbox simulator accepted it. No ATO contact happened. The simulated receipt is on the `SbrSubmission` row only. |
| `'MANUAL_PORTAL'` | `false` | Lodged by the user via the ATO Business Portal; `atoReferenceNumber` is the portal reference. |

## How to read lodgement proof

```sql
-- Proof for one BAS return:
SELECT id, status, simulated, endpoint, transmittedAt, payloadSha256,
       atoReceiptId, atoReferenceNumber, lastError
FROM sbr_submissions WHERE sourceEntityId = '<basReturnId>';

-- Returns whose LODGED status is not evidence of anything:
SELECT id FROM bas_returns WHERE status = 'LODGED' AND lodgementSource IS NULL;

-- Simulated lodgements (must never be reported as ATO lodgements):
SELECT id FROM bas_returns WHERE status = 'LODGED' AND lodgementSimulated = true;
```

## ATO-calculator-verifiable scenario

The test scenario in `sbrSubmissionService.test.ts` (and the matching
XML test in `sbrXmlService.test.ts`) uses figures that can be re-entered
in the ATO's BAS calculator independently of this codebase — quarterly
Oct–Dec 2025: G1 $110,000.00 → 1A $10,000.00; G10 $11,000.00 +
G11 $22,000.00 → 1B $3,000.00; GST payable $7,000.00; W1 $50,000.00,
W2/W4 $12,500.00; T1 $200,000.00 at 8.00% → T4/T9/8A $16,000.00;
Label 9 $35,500.00. The tests assert the payload labels and the
serialised XML amounts match those figures exactly.

## What still needs the outside world (cannot be closed in code)

- **ATO DSP registration** — apply, receive a real software ID, store
  it on the organisation (`dspSoftwareId`, today nullable /
  `PENDING_REGISTRATION`). Until then the live-mode gate rejects every
  transmission, by design.
- **myID / RAM machine credential** — obtain and store via the existing
  M2M credential endpoints; the live `callSbrEndpoint` must load it,
  sign the XML, and POST to the SBR endpoint (the skeleton is commented
  in the code; the HTTP call, response parsing and receipt handling are
  still to be written against the real gateway).
- **EVTE** (External Vendor Testing Environment) — run the full message
  set against the ATO's test environment, including the payload
  mappings flagged above (W3, W5, 8A, 5B/6B debit-vs-credit semantics)
  and the SBR2 XML namespaces/element names in `SbrXmlService`.
- **PVT** (Production Verification Testing) — the ATO-witnessed run
  that proves the production path end to end.
- **Whitelisting** of the production software ID by the ATO.
- **A real poll/callback path** — `pollSubmissionStatus` and the ATO
  callback handling for delayed submissions are stubs until the above
  exist.

## What still blocks A+ after this work

- No live lodgement has ever happened, so there is still zero
  production proof — only a proof-shaped trail and a simulator. A+
  needs a real EVTE/PVT run and a first production lodgement.
- The XML element/namespace set in `SbrXmlService` is the team's
  reconstruction, not an ATO-validated schema; EVTE may change it.
- `confirmAtoLodgment` still rejects when a reference is already
  recorded, so after a real SBR lodgement with auto-pay off, paying
  needs a same-reference confirmation path (follow-up, not in this PR).
- The webapp does not yet surface `lodgementSimulated` /
  `lodgementSource`; until it does, a user can still read a simulated
  LODGED as a real one in the UI. The working-paper PDF's lodgement
  wording should be re-checked against the new proof fields.
- This PR is based on `main`, which has no client-approval flow
  (DRAFT → LODGED). Unmerged PR #128 adds APPROVED; if it merges
  first, `lodgeAndPay`'s gate needs a small rebase (DRAFT → APPROVED).
