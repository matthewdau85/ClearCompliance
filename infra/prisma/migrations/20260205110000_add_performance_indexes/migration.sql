-- Phase AA: Performance Optimization Indexes
-- Adds optimized indexes for common query patterns

-- ============================================================================
-- PERIODS TABLE INDEXES
-- ============================================================================

-- Composite index for period listing by org + status (common dashboard query)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_periods_org_status_start
    ON periods("organisationId", status, "startDate" DESC);

-- Index for finding periods by date range
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_periods_org_dates
    ON periods("organisationId", "startDate", "endDate");

-- Partial index for open periods only (frequently queried)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_periods_open_only
    ON periods("organisationId", "startDate" DESC)
    WHERE status = 'OPEN';

-- ============================================================================
-- LEDGER ENTRIES TABLE INDEXES
-- ============================================================================

-- Composite index for ledger queries by period (with entry type filter)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ledger_period_type_posted
    ON ledger_entries("periodId", "entryType", "postedAt" DESC);

-- Index for account balance calculations
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ledger_account_period
    ON ledger_entries("accountId", "periodId", "amountCents");

-- Index for organisation-wide ledger queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ledger_org_posted
    ON ledger_entries("organisationId", "postedAt" DESC);

-- Partial index for recent entries (last 90 days - adjust as needed)
-- Note: This requires periodic recreation or use of partitioning in production
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ledger_recent
    ON ledger_entries("organisationId", "periodId", "postedAt" DESC)
    WHERE "postedAt" > CURRENT_TIMESTAMP - INTERVAL '90 days';

-- ============================================================================
-- ACCOUNTS TABLE INDEXES
-- ============================================================================

-- Composite index for account lookups by type
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_accounts_org_type
    ON accounts("organisationId", "accountType");

-- Index for tax account queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_accounts_tax_designated
    ON accounts("organisationId", "isDesignatedTaxAccount")
    WHERE "isDesignatedTaxAccount" = true;

-- ============================================================================
-- AUDIT LOGS TABLE INDEXES
-- ============================================================================

-- Composite index for audit log queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_org_entity_created
    ON audit_logs("organisationId", "entityType", "createdAt" DESC);

-- Index for hash chain verification
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_previous_hash
    ON audit_logs("previousHash")
    WHERE "previousHash" IS NOT NULL;

-- ============================================================================
-- PERIOD SNAPSHOTS TABLE INDEXES
-- ============================================================================

-- Index for snapshot lookups
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_snapshots_period_created
    ON period_snapshots("periodId", "createdAt" DESC);

-- ============================================================================
-- CONNECTOR CREDENTIALS TABLE INDEXES
-- ============================================================================

-- Composite index for active credential lookups
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_credentials_org_type_active
    ON connector_credentials("organisationId", "connectorType", "isActive")
    WHERE "isActive" = true;

-- ============================================================================
-- REGULATOR TOKENS TABLE INDEXES
-- ============================================================================

-- Index for valid (non-revoked, non-expired) token lookups
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_regulator_tokens_valid
    ON regulator_tokens("organisationId", "expiresAt")
    WHERE "revokedAt" IS NULL;

-- ============================================================================
-- STATISTICS TARGETS
-- ============================================================================

-- Increase statistics target for frequently filtered columns
-- This improves query planner decisions for complex queries

ALTER TABLE periods ALTER COLUMN status SET STATISTICS 1000;
ALTER TABLE periods ALTER COLUMN "periodType" SET STATISTICS 1000;
ALTER TABLE ledger_entries ALTER COLUMN "entryType" SET STATISTICS 1000;
ALTER TABLE accounts ALTER COLUMN "accountType" SET STATISTICS 1000;
ALTER TABLE audit_logs ALTER COLUMN "entityType" SET STATISTICS 1000;

-- ============================================================================
-- ANALYZE TABLES
-- ============================================================================

-- Update statistics for query planner
ANALYZE periods;
ANALYZE ledger_entries;
ANALYZE accounts;
ANALYZE audit_logs;
ANALYZE period_snapshots;
ANALYZE connector_credentials;
ANALYZE regulator_tokens;
