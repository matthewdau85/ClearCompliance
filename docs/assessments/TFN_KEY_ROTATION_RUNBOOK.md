# TFN Encryption Key Rotation Runbook

**Date:** 29 November 2026
**Scope:** `TFN_ENCRYPTION_KEY` / `TFN_ENCRYPTION_KEY_PREVIOUS` (AES-256-GCM, 32-byte hex).
**Status:** DRAFT PR only. No keys are rotated by this PR; no real secret values appear in this document or the PR. Rotation is a manual, human-approved operation.

## 1. Why two keys exist

- `TFN_ENCRYPTION_KEY` — the current key. All new TFN writes use it.
- `TFN_ENCRYPTION_KEY_PREVIOUS` — the immediately-previous key, set ONLY during a rotation window. Decrypt tries the current key first, then the previous key, so rows not yet re-encrypted still decrypt.
- `CONNECTOR_SECRET_KEY` is a SEPARATE key for connector credentials and is never a TFN key (the old fallback is removed — see the TFN key-split PR). Rotating one never requires rotating the other.

## 2. When to rotate

- On any suspected or confirmed compromise of the TFN key (treat as a data-breach incident first — see the incident-response plan; rotation does not replace breach notification duties).
- On staff/contractor departure of anyone who held the key.
- At most annually as hygiene, and never during a BAS lodgement window without a rollback plan.

## 3. Procedure (staging first, then production)

All steps are manual and human-approved. Do them on staging first, end to end, before touching production.

### Step 0 — Before you start

1. Confirm a current, tested database backup exists. Record its location and timestamp.
2. Confirm the plaintext-TFN situation: if draft PR #145 has been merged, the plaintext `tfn` column is gone and there is no plaintext fallback. If it has NOT been merged, plaintext rows still exist and `migrateOrgTFNs` is the only encrypt-then-drop tool — do NOT rotate until you know which state you are in.
3. Tell the trial agents / users the maintenance window (TFN reads during the window may briefly fail if a step is misapplied; writes must be paused — see step 3).

### Step 1 — Generate the new key (no real values in git, tickets, or chat)

On the operator's own machine (never in a shared doc):

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Record the new key ONLY in the secret store (AWS Secrets Manager in staging/production). Never paste it into GitHub, email, chat, or a ticket.

### Step 2 — Stage the rotation (dual-key window opens)

1. In the secret store / environment for the target environment, set:
   - `TFN_ENCRYPTION_KEY` = the NEW key
   - `TFN_ENCRYPTION_KEY_PREVIOUS` = the OLD key (the value `TFN_ENCRYPTION_KEY` held before this change)
2. Restart (or redeploy) the API so the new values are picked up.
3. Smoke-test: store a TFN for a synthetic employee, read it back, and read back a pre-existing employee's TFN (decrypts via the previous key). If either fails, STOP and roll back (step 5).

### Step 3 — Re-encrypt every TFN row under the new key

TFN rows are re-encrypted by decrypting with the dual-key window and writing with the current key. There is no bulk re-encryption endpoint today — this is a gap to close before the first real rotation (see §5). Until one exists, re-encrypt per organisation via the existing store path (decrypt + `storeEmployeeTFN` with the same TFN), or via a one-off, reviewed migration script run by the operator against a backup-restored copy first.

Verify after re-encryption, per organisation, that no row still needs the old key. A row needs the old key if it fails to decrypt with ONLY the current key. Check by temporarily unsetting `TFN_ENCRYPTION_KEY_PREVIOUS` on a staging copy and attempting a decrypt of every `tfnEncrypted` value; any failure is a row still on the old key. Do NOT do this check by deleting the previous key in production first.

### Step 4 — Close the window

1. Remove `TFN_ENCRYPTION_KEY_PREVIOUS` from the environment / secret store.
2. Restart / redeploy.
3. Smoke-test TFN store + retrieve again. Any row still encrypted under the old key is now undecryptable — that is why step 3 verification comes first.

### Step 5 — Rollback

- If step 2 smoke tests fail: restore the OLD key as `TFN_ENCRYPTION_KEY`, clear `TFN_ENCRYPTION_KEY_PREVIOUS`, restart. Rows were never re-encrypted, so nothing is lost.
- If step 3 fails part-way: rows already re-encrypted use the new key; rows not yet done still use the old key. Keep BOTH keys set (the dual-key window) and resume step 3 — do not remove the previous key.
- If step 4 was done too early (rows still on the old key): restore the old key as `TFN_ENCRYPTION_KEY_PREVIOUS` immediately and return to step 3. If the old key value is LOST, those rows are unrecoverable — this is why the old key is kept in the secret store (marked previous, not deleted) until step 3 verification passes.

## 4. What rotation does NOT do

- It does not re-encrypt the plaintext `tfn` column (that is PR #145's drop, irreversible, with its own pre-deploy checklist — run that checklist, not this runbook, for plaintext residuals).
- It does not rotate `CONNECTOR_SECRET_KEY`, `JWT_SECRET`, `EVIDENCE_SIGNING_KEY`, or `MFA_ENCRYPTION_KEY`. Each has its own procedure (or none yet — see §5).
- It does not rotate keys stored in backups. Old backups still contain TFNs encrypted under the old key; that is expected and is covered by backup access controls and retention, not by rotation.

## 5. Gaps this runbook does not close (flagged for a human)

- **No bulk re-encryption endpoint.** Step 3 today is per-employee or a one-off script. Before the first production rotation, build and test a reviewed bulk re-encryption job (per-org, idempotent, audit-logged, dry-run mode).
- **No key-version column on `employees`.** Connector credentials carry `keyVersion`; TFN rows do not, so "which rows are on the old key" can only be proven by trial-decrypt (step 3). Adding a `tfnKeyVersion` column would make step 3 a query instead of a procedure.
- **No rotation procedure yet** for `CONNECTOR_SECRET_KEY`, `JWT_SECRET` (note: `JWT_SECRET_PREVIOUS` already exists for JWT rotation — use it), `EVIDENCE_SIGNING_KEY` (rotating it invalidates verification of old evidence packs unless old public keys are retained — needs a key-registry decision first), or `MFA_ENCRYPTION_KEY` (rotating it invalidates all TOTP secrets — users would need to re-enrol).
- **Secret storage:** keys are env vars / Secrets Manager entries today. Envelope encryption via KMS (already in the staging Terraform) is the longer-term fix and is not done by this PR.
