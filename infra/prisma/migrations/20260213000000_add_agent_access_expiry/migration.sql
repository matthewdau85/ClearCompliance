-- Add optional expiry date to agent client access records
ALTER TABLE "agent_client_access" ADD COLUMN "expiresAt" TIMESTAMPTZ;

-- Index for efficient expiry queries
CREATE INDEX "agent_client_access_expiresAt_idx" ON "agent_client_access"("expiresAt");
