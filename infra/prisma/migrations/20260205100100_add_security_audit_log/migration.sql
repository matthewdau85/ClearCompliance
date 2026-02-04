-- Phase Z: Security Audit Logging
-- Tracks authentication events, authorization failures, and security-relevant activities
-- This is separate from the business AuditLog table for security monitoring purposes

-- ============================================================================
-- SECURITY AUDIT LOG TABLE
-- ============================================================================

CREATE TABLE security_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Event classification
    event_type VARCHAR(50) NOT NULL,  -- AUTH_SUCCESS, AUTH_FAILURE, AUTHZ_DENIED, RATE_LIMITED, etc.
    severity VARCHAR(20) NOT NULL DEFAULT 'INFO',  -- INFO, WARNING, ERROR, CRITICAL

    -- Actor information
    user_id VARCHAR(255),
    organisation_id VARCHAR(255),
    ip_address INET,
    user_agent TEXT,

    -- Request context
    request_id VARCHAR(255),
    endpoint VARCHAR(500),
    method VARCHAR(10),

    -- Event details
    message TEXT,
    details JSONB,  -- Structured event data (e.g., failed fields, resource accessed)

    -- Security metadata
    risk_score INT DEFAULT 0,  -- 0-100, higher = more suspicious
    blocked BOOLEAN DEFAULT FALSE,  -- Whether the request was blocked

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INDEXES FOR SECURITY ANALYSIS
-- ============================================================================

-- Query by event type and time (incident investigation)
CREATE INDEX idx_security_audit_event_type_created
    ON security_audit_log(event_type, created_at DESC);

-- Query by IP address (identify attack sources)
CREATE INDEX idx_security_audit_ip_address
    ON security_audit_log(ip_address);

-- Query by user (compromised account investigation)
CREATE INDEX idx_security_audit_user_id
    ON security_audit_log(user_id, created_at DESC);

-- Query by organisation
CREATE INDEX idx_security_audit_org_id
    ON security_audit_log(organisation_id, created_at DESC);

-- Query high severity events
CREATE INDEX idx_security_audit_severity
    ON security_audit_log(severity, created_at DESC)
    WHERE severity IN ('WARNING', 'ERROR', 'CRITICAL');

-- Query blocked requests
CREATE INDEX idx_security_audit_blocked
    ON security_audit_log(blocked, created_at DESC)
    WHERE blocked = TRUE;

-- Query by risk score (anomaly detection)
CREATE INDEX idx_security_audit_risk_score
    ON security_audit_log(risk_score DESC, created_at DESC)
    WHERE risk_score > 50;

-- Query by request ID (correlation)
CREATE INDEX idx_security_audit_request_id
    ON security_audit_log(request_id);

-- ============================================================================
-- PARTITIONING (for production - time-based partitioning)
-- ============================================================================
-- Note: In production, consider partitioning by created_at month for better
-- performance with large datasets. This would require:
-- 1. Create parent table as partitioned
-- 2. Create child tables for each month
-- 3. Automate partition creation

-- ============================================================================
-- EVENT TYPES REFERENCE (documentation)
-- ============================================================================
-- AUTH_SUCCESS       - Successful authentication
-- AUTH_FAILURE       - Failed authentication attempt
-- AUTH_LOCKOUT       - Account temporarily locked due to failed attempts
-- AUTHZ_DENIED       - Authorization denied (insufficient permissions)
-- RATE_LIMITED       - Request rate limited
-- SUSPICIOUS_REQUEST - Request flagged as potentially malicious
-- TOKEN_ISSUED       - New access/regulator token issued
-- TOKEN_REVOKED      - Token manually revoked
-- TOKEN_EXPIRED_USE  - Attempt to use expired token
-- CREDENTIAL_CHANGE  - Password/credential changed
-- ROLE_CHANGE        - User role modified
-- DATA_EXPORT        - Bulk data export performed
-- CONFIG_CHANGE      - Security-relevant configuration changed

-- ============================================================================
-- RETENTION POLICY (comment for reference)
-- ============================================================================
-- Recommended retention:
-- - CRITICAL/ERROR events: 7 years (compliance)
-- - WARNING events: 2 years
-- - INFO events: 90 days
--
-- Implement via scheduled job:
-- DELETE FROM security_audit_log
-- WHERE (severity = 'INFO' AND created_at < NOW() - INTERVAL '90 days')
--    OR (severity = 'WARNING' AND created_at < NOW() - INTERVAL '2 years')
--    OR (severity IN ('ERROR', 'CRITICAL') AND created_at < NOW() - INTERVAL '7 years');
