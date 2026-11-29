-- Content freshness for ClearLearn: record when each course was last
-- reviewed against ATO guidance and which tax year its figures apply
-- to, so the UI can show "Reviewed … · Applies to 2025-26" and stale
-- content is visible instead of silently trusted. Existing courses are
-- backfilled by refreshSeededContent (POST /learn/seed), not here.
ALTER TABLE "learn_courses" ADD COLUMN "reviewedAt" TIMESTAMPTZ(6);
ALTER TABLE "learn_courses" ADD COLUMN "appliesToTaxYear" TEXT;
