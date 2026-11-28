-- Lodgement proof path (gap 6): record what was transmitted, where, and
-- whether it was real, so a LODGED status can be traced to an ATO
-- acknowledgement (or honestly labelled simulated / manual / pre-proof).
-- No live lodgement exists yet: these columns are the evidence trail the
-- EVTE/PVT run will fill with real receipts. See
-- docs/engineering/LODGEMENT_PROOF_PATH.md.

ALTER TABLE "sbr_submissions" ADD COLUMN "simulated" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "sbr_submissions" ADD COLUMN "payloadSha256" TEXT;
ALTER TABLE "sbr_submissions" ADD COLUMN "transmittedXml" TEXT;
ALTER TABLE "sbr_submissions" ADD COLUMN "endpoint" TEXT;
ALTER TABLE "sbr_submissions" ADD COLUMN "transmittedAt" TIMESTAMPTZ(6);

ALTER TABLE "bas_returns" ADD COLUMN "lodgementSimulated" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "bas_returns" ADD COLUMN "lodgementSubmissionId" TEXT;
ALTER TABLE "bas_returns" ADD COLUMN "lodgementSource" TEXT;
