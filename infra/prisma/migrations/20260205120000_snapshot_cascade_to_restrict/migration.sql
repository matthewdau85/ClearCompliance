-- Sprint 1: Change PeriodSnapshot.periodId foreign key from CASCADE to RESTRICT
-- This prevents accidental deletion of periods that have snapshots (sealed periods)

DO $guard$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'period_snapshots_periodId_fkey'
      AND conrelid = 'period_snapshots'::regclass
  ) THEN
    ALTER TABLE "period_snapshots" DROP CONSTRAINT "period_snapshots_periodId_fkey";
  END IF;
END
$guard$;

DO $guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'period_snapshots_periodId_fkey'
      AND conrelid = 'period_snapshots'::regclass
  ) THEN
    ALTER TABLE "period_snapshots" ADD CONSTRAINT "period_snapshots_periodId_fkey"
      FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END
$guard$;
