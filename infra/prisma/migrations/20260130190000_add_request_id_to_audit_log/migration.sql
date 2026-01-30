-- Phase F: Add requestId for request correlation/tracing
ALTER TABLE "audit_logs" ADD COLUMN "requestId" TEXT;

-- Index for querying audit logs by request ID
CREATE INDEX "audit_logs_requestId_idx" ON "audit_logs"("requestId");
