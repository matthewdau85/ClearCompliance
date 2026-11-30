-- LinkedBankAccount: replaces plaintext Organisation.trustAccountBSB /
-- trustAccountNumber / trustAccountName (kept for now as deprecated
-- read-only columns; see 03-prisma-linked-bank-account.patch — they are
-- removed in a follow-up migration once all orgs have migrated).
-- Full BSB/account numbers are stored ONLY as AES-256-GCM blobs
-- (encrypted_bsb / encrypted_account_number); reads expose masked_last4.
CREATE TYPE "BankVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'FAILED', 'EXPIRED');
CREATE TYPE "BankVerificationMethod" AS ENUM ('STATEMENT', 'MICRO_DEPOSIT', 'BASIQ_CDR', 'MANUAL');
CREATE TYPE "LinkedBankAccountPurpose" AS ENUM ('TRUST', 'OPERATING', 'TAX_PAYMENT');
CREATE TYPE "LinkedBankAccountStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'CLOSED');

CREATE TABLE "linked_bank_accounts" (
  "id" TEXT NOT NULL,
  "organisation_id" TEXT NOT NULL,
  "bank_name" TEXT NOT NULL,
  "encrypted_bsb" TEXT NOT NULL,
  "encrypted_account_number" TEXT NOT NULL,
  "masked_last4" TEXT NOT NULL,
  "holder_legal_name" TEXT NOT NULL,
  "purpose" "LinkedBankAccountPurpose" NOT NULL,
  "verification_status" "BankVerificationStatus" NOT NULL DEFAULT 'PENDING',
  "verification_method" "BankVerificationMethod",
  "verified_at" TIMESTAMPTZ,
  "verification_notes" TEXT,
  "basiq_account_id" TEXT,
  "status" "LinkedBankAccountStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "linked_bank_accounts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "linked_bank_accounts_organisation_id_idx" ON "linked_bank_accounts" ("organisation_id");
CREATE INDEX "linked_bank_accounts_organisation_id_status_idx" ON "linked_bank_accounts" ("organisation_id", "status");
CREATE INDEX "linked_bank_accounts_organisation_id_purpose_idx" ON "linked_bank_accounts" ("organisation_id", "purpose");

-- Trust funding evidence: the funding ledger entry carries the evidence
-- reference that proves money moved. It is stored in
-- LedgerEntry.metadata (existing TEXT column, JSON) by the funding
-- service — no schema change is needed for it, so none is made here.
-- No raw bank detail is ever stored in metadata, only
-- { type, reference, verifiedAt }.
