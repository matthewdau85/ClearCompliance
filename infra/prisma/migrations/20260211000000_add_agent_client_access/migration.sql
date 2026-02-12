-- Agent-Client Access: Multi-Org Support for Tax Agents
-- This migration adds support for tax agents/accountants to manage multiple client organisations

-- Add AGENT role to Role enum
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'AGENT';

-- Create OrganisationType enum
CREATE TYPE "OrganisationType" AS ENUM ('CUSTOMER', 'AGENT');

-- Add organisationType to organisations table
ALTER TABLE "organisations" ADD COLUMN "organisationType" "OrganisationType" NOT NULL DEFAULT 'CUSTOMER';
ALTER TABLE "organisations" ADD COLUMN "abn" TEXT;
ALTER TABLE "organisations" ADD COLUMN "acn" TEXT;

-- Create agent_client_access table for many-to-many relationships
CREATE TABLE "agent_client_access" (
    "id" TEXT NOT NULL,
    "agentOrganisationId" TEXT NOT NULL,
    "clientOrganisationId" TEXT NOT NULL,
    "accessLevel" TEXT NOT NULL DEFAULT 'FULL',
    "grantedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grantedByUserId" TEXT,
    "revokedAt" TIMESTAMPTZ,
    "revokedByUserId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "agent_client_access_pkey" PRIMARY KEY ("id")
);

-- Add foreign keys
ALTER TABLE "agent_client_access" ADD CONSTRAINT "agent_client_access_agentOrganisationId_fkey"
    FOREIGN KEY ("agentOrganisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "agent_client_access" ADD CONSTRAINT "agent_client_access_clientOrganisationId_fkey"
    FOREIGN KEY ("clientOrganisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Add unique constraint to prevent duplicate agent-client relationships
CREATE UNIQUE INDEX "agent_client_unique" ON "agent_client_access"("agentOrganisationId", "clientOrganisationId");

-- Add indexes for querying
CREATE INDEX "agent_client_access_agentOrganisationId_revokedAt_idx" ON "agent_client_access"("agentOrganisationId", "revokedAt");
CREATE INDEX "agent_client_access_clientOrganisationId_revokedAt_idx" ON "agent_client_access"("clientOrganisationId", "revokedAt");

-- Add index on organisationType for filtering
CREATE INDEX "organisations_organisationType_idx" ON "organisations"("organisationType");

-- Comments
COMMENT ON TYPE "OrganisationType" IS 'Distinguishes between customer businesses and tax agent practices';
COMMENT ON TABLE "agent_client_access" IS 'Many-to-many relationship allowing tax agents to access multiple client organisations';
COMMENT ON COLUMN "agent_client_access"."accessLevel" IS 'FULL = read+write, READ_ONLY = read only, LIMITED = specific permissions';
