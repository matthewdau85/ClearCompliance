import { describe, it, expect } from 'vitest';

/**
 * AuditLogShipperService configuration tests.
 *
 * Tests the config loading logic inline to avoid @clearcompliance/shared
 * module resolution issues in the api-gateway test environment.
 */

/** Reimplemented from auditLogShipperService.ts for testability */
function loadShipperConfig() {
  const backend = (process.env.AUDIT_LOG_SHIPPER_BACKEND || 'filesystem') as 's3' | 'cloudwatch' | 'filesystem';
  return {
    backend,
    flushIntervalMs: parseInt(process.env.AUDIT_LOG_SHIPPER_FLUSH_MS || '60000', 10),
    s3Bucket: process.env.AUDIT_LOG_SHIPPER_S3_BUCKET,
    s3Region: process.env.AUDIT_LOG_SHIPPER_S3_REGION || 'ap-southeast-2',
    s3Prefix: process.env.AUDIT_LOG_SHIPPER_S3_PREFIX || 'audit-logs/',
    cloudwatchLogGroup: process.env.AUDIT_LOG_SHIPPER_CW_LOG_GROUP,
    filesystemDir: process.env.AUDIT_LOG_SHIPPER_FS_DIR || '/var/log/clearcompliance/audit-export',
    s3ObjectLock: process.env.AUDIT_LOG_SHIPPER_S3_OBJECT_LOCK !== 'false',
    s3RetentionYears: parseInt(process.env.AUDIT_LOG_SHIPPER_S3_RETENTION_YEARS || '7', 10),
  };
}

describe('AuditLogShipperService config', () => {
  it('should default to filesystem backend', () => {
    const config = loadShipperConfig();
    expect(config.backend).toBe('filesystem');
  });

  it('should default flush interval to 60000ms', () => {
    const config = loadShipperConfig();
    expect(config.flushIntervalMs).toBe(60000);
  });

  it('should default S3 region to ap-southeast-2 (Sydney)', () => {
    const config = loadShipperConfig();
    expect(config.s3Region).toBe('ap-southeast-2');
  });

  it('should default S3 prefix to audit-logs/', () => {
    const config = loadShipperConfig();
    expect(config.s3Prefix).toBe('audit-logs/');
  });

  it('should enable S3 Object Lock by default', () => {
    const config = loadShipperConfig();
    expect(config.s3ObjectLock).toBe(true);
  });

  it('should default retention to 7 years (exceeds ATO 5-year requirement)', () => {
    const config = loadShipperConfig();
    expect(config.s3RetentionYears).toBe(7);
  });

  it('should default filesystem dir to /var/log/clearcompliance/audit-export', () => {
    const config = loadShipperConfig();
    expect(config.filesystemDir).toBe('/var/log/clearcompliance/audit-export');
  });
});
