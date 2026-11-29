-- Certificates must not claim a 100% quiz score for a course with no
-- quiz: averageQuizScore becomes nullable. NULL means "no lesson in
-- this course had a quiz", so the UI shows "No quiz — read only"
-- instead of a fabricated score. Existing rows keep their stored value;
-- already-issued certificates are not rewritten by this migration.
ALTER TABLE "learn_certificates" ALTER COLUMN "averageQuizScore" DROP NOT NULL;
