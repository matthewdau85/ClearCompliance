-- Phase 5: PayTo Webhooks + Ingest Fixes
-- Adds UNCLASSIFIED to LedgerEntryType for proper transaction categorization

ALTER TYPE "LedgerEntryType" ADD VALUE 'UNCLASSIFIED';
