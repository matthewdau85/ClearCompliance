-- Extend AtoMonitorHash with monitoring metadata
ALTER TABLE "ato_monitor_hashes" ADD COLUMN "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ato_monitor_hashes" ADD COLUMN "last_response_ms" INTEGER;
ALTER TABLE "ato_monitor_hashes" ADD COLUMN "last_status_code" INTEGER;
ALTER TABLE "ato_monitor_hashes" ADD COLUMN "check_frequency" TEXT NOT NULL DEFAULT 'daily';
ALTER TABLE "ato_monitor_hashes" ADD COLUMN "enabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ato_monitor_hashes" ADD COLUMN "is_custom" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ato_monitor_hashes" ADD COLUMN "uptime_count" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ato_monitor_hashes" ADD COLUMN "downtime_count" INTEGER NOT NULL DEFAULT 0;

-- Create AtoMonitorEvent table for change history
CREATE TABLE "ato_monitor_events" (
    "id" TEXT NOT NULL,
    "monitor_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "status_code" INTEGER,
    "response_ms" INTEGER,
    "previous_hash" TEXT,
    "new_hash" TEXT,
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ato_monitor_events_pkey" PRIMARY KEY ("id")
);

-- Index for efficient event queries
CREATE INDEX "ato_monitor_events_monitor_id_created_at_idx" ON "ato_monitor_events"("monitor_id", "created_at");

-- Foreign key
ALTER TABLE "ato_monitor_events" ADD CONSTRAINT "ato_monitor_events_monitor_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "ato_monitor_hashes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
