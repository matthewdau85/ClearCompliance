-- Sprint 1: Change PeriodSnapshot.periodId foreign key from CASCADE to RESTRICT
-- This prevents accidental deletion of periods that have snapshots (sealed periods)

ALTER TABLE "period_snapshots" DROP CONSTRAINT "period_snapshots_periodId_fkey";
ALTER TABLE "period_snapshots" ADD CONSTRAINT "period_snapshots_periodId_fkey"
  FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
