/**
 * Audit Log Shipper Service (Security Finding #2)
 *
 * Ships audit events to an external append-only store for tamper-proof replication.
 * Supports AWS S3 with Object Lock (WORM compliance) and CloudWatch Logs.
 *
 * Design:
 * - Batches audit events and ships every 60 seconds (or on flush)
 * - Each batch is a JSONL file keyed by date/org/batch-id
 * - Includes chain hashes for cross-verification against the primary DB
 * - Configurable via AUDIT_LOG_SHIPPER_BACKEND (s3 | cloudwatch | filesystem)
 *
 * This service provides the "external copy" required by SOC 2 CC7.2
 * and addresses the superuser tampering vector identified in the security audit.
 */

import type { PrismaClient } from '@prisma/client';
import { createWriteStream, mkdirSync, existsSync } from 'fs';
import { join } from 'path';
import { sha256 } from '@clearcompliance/shared';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('audit-log-shipper');

export interface ShipperConfig {
  /** Backend: 's3', 'cloudwatch', or 'filesystem' (default for dev/testing) */
  backend: 's3' | 'cloudwatch' | 'filesystem';
  /** Flush interval in milliseconds (default: 60000 = 1 minute) */
  flushIntervalMs: number;
  /** S3 bucket name (required for s3 backend) */
  s3Bucket?: string;
  /** S3 region (required for s3 backend) */
  s3Region?: string;
  /** S3 prefix (optional, default: 'audit-logs/') */
  s3Prefix?: string;
  /** CloudWatch log group (required for cloudwatch backend) */
  cloudwatchLogGroup?: string;
  /** Filesystem output directory (required for filesystem backend) */
  filesystemDir?: string;
  /** Enable S3 Object Lock (WORM compliance) */
  s3ObjectLock?: boolean;
  /** Object Lock retention period in years (default: 7) */
  s3RetentionYears?: number;
}

export interface ShippedBatch {
  batchId: string;
  eventCount: number;
  firstEventId: string;
  lastEventId: string;
  firstHash: string;
  lastHash: string;
  shippedAt: Date;
  backend: string;
  /** SHA-256 of the JSONL content for integrity verification */
  contentHash: string;
}

interface AuditEvent {
  id: string;
  organisationId: string;
  entityType: string;
  entityId: string;
  action: string;
  actorUserId: string | null;
  requestId: string | null;
  previousHash: string | null;
  currentHash: string;
  changes: string | null;
  metadata: unknown;
  createdAt: Date;
}

/**
 * Load shipper configuration from environment variables.
 */
export function loadShipperConfig(): ShipperConfig {
  const backend = (process.env.AUDIT_LOG_SHIPPER_BACKEND || 'filesystem') as ShipperConfig['backend'];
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

export class AuditLogShipperService {
  private buffer: AuditEvent[] = [];
  private flushTimer: NodeJS.Timeout | null = null;
  private lastShippedId: string | null = null;
  private batchCount = 0;
  private config: ShipperConfig;

  constructor(
    private readonly prisma: PrismaClient,
    config?: Partial<ShipperConfig>,
  ) {
    this.config = { ...loadShipperConfig(), ...config };
  }

  /**
   * Start the shipper — begins polling for new audit events and flushing batches.
   */
  start(): void {
    if (this.flushTimer) return;

    logger.info(
      { backend: this.config.backend, flushIntervalMs: this.config.flushIntervalMs },
      'Audit log shipper started',
    );

    this.flushTimer = setInterval(() => {
      this.pollAndFlush().catch((err) => {
        logger.error({ err }, 'Audit log shipper flush failed');
      });
    }, this.config.flushIntervalMs);
  }

  /**
   * Stop the shipper and flush any remaining events.
   */
  async stop(): Promise<void> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }

    // Final flush
    if (this.buffer.length > 0) {
      await this.flushBuffer();
    }

    logger.info('Audit log shipper stopped');
  }

  /**
   * Poll for new audit events since last shipped ID, then flush.
   */
  async pollAndFlush(): Promise<ShippedBatch | null> {
    // Fetch new events since last shipped
    const where: Record<string, unknown> = {};
    if (this.lastShippedId) {
      // Get the createdAt of the last shipped event to use as cursor
      const lastEvent = await this.prisma.auditLog.findUnique({
        where: { id: this.lastShippedId },
        select: { createdAt: true },
      });
      if (lastEvent) {
        where.createdAt = { gt: lastEvent.createdAt };
      }
    }

    const newEvents = await this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      take: 1000, // Batch size limit
    });

    if (newEvents.length === 0) return null;

    this.buffer.push(...newEvents);
    return this.flushBuffer();
  }

  /**
   * Flush buffered events to the configured backend.
   */
  private async flushBuffer(): Promise<ShippedBatch> {
    const events = [...this.buffer];
    this.buffer = [];
    this.batchCount++;

    const batchId = `batch-${Date.now()}-${this.batchCount}`;
    const jsonlContent = events.map((e) => JSON.stringify(e)).join('\n') + '\n';
    const contentHash = sha256(jsonlContent);

    // Ship to configured backend
    switch (this.config.backend) {
      case 's3':
        await this.shipToS3(batchId, jsonlContent);
        break;
      case 'cloudwatch':
        await this.shipToCloudWatch(events);
        break;
      case 'filesystem':
        this.shipToFilesystem(batchId, jsonlContent);
        break;
    }

    const lastEvent = events[events.length - 1];
    this.lastShippedId = lastEvent.id;

    const batch: ShippedBatch = {
      batchId,
      eventCount: events.length,
      firstEventId: events[0].id,
      lastEventId: lastEvent.id,
      firstHash: events[0].currentHash,
      lastHash: lastEvent.currentHash,
      shippedAt: new Date(),
      backend: this.config.backend,
      contentHash,
    };

    logger.info(
      {
        batchId: batch.batchId,
        eventCount: batch.eventCount,
        backend: batch.backend,
        contentHash: batch.contentHash,
      },
      'Audit log batch shipped',
    );

    return batch;
  }

  /**
   * Ship batch to AWS S3 with Object Lock support.
   *
   * Requires @aws-sdk/client-s3 to be installed.
   * In production, configure:
   * - AUDIT_LOG_SHIPPER_S3_BUCKET (required)
   * - AUDIT_LOG_SHIPPER_S3_REGION (default: ap-southeast-2)
   * - AUDIT_LOG_SHIPPER_S3_OBJECT_LOCK=true (enables WORM)
   * - AUDIT_LOG_SHIPPER_S3_RETENTION_YEARS=7
   */
  private async shipToS3(batchId: string, content: string): Promise<void> {
    if (!this.config.s3Bucket) {
      throw new Error('AUDIT_LOG_SHIPPER_S3_BUCKET is required for S3 backend');
    }

    // Dynamic import to avoid requiring AWS SDK as a hard dependency
    const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');

    const client = new S3Client({ region: this.config.s3Region });
    const date = new Date().toISOString().slice(0, 10);
    const key = `${this.config.s3Prefix}${date}/${batchId}.jsonl`;

    const params: Record<string, unknown> = {
      Bucket: this.config.s3Bucket,
      Key: key,
      Body: content,
      ContentType: 'application/x-ndjson',
      // SHA-256 checksum for server-side integrity verification
      ChecksumSHA256: Buffer.from(sha256(content), 'hex').toString('base64'),
    };

    // Enable Object Lock (WORM) if configured — prevents deletion for retention period
    if (this.config.s3ObjectLock) {
      const retainUntil = new Date();
      retainUntil.setFullYear(retainUntil.getFullYear() + (this.config.s3RetentionYears ?? 7));
      params.ObjectLockMode = 'GOVERNANCE';
      params.ObjectLockRetainUntilDate = retainUntil;
    }

    await client.send(new PutObjectCommand(params as any));
    logger.debug({ key, bucket: this.config.s3Bucket }, 'Shipped to S3');
  }

  /**
   * Ship events to CloudWatch Logs.
   *
   * Requires @aws-sdk/client-cloudwatch-logs to be installed.
   */
  private async shipToCloudWatch(events: AuditEvent[]): Promise<void> {
    if (!this.config.cloudwatchLogGroup) {
      throw new Error('AUDIT_LOG_SHIPPER_CW_LOG_GROUP is required for CloudWatch backend');
    }

    const { CloudWatchLogsClient, PutLogEventsCommand } = await import(
      '@aws-sdk/client-cloudwatch-logs'
    );

    const client = new CloudWatchLogsClient({ region: this.config.s3Region });
    const logStreamName = `audit-${new Date().toISOString().slice(0, 10)}`;

    await client.send(
      new PutLogEventsCommand({
        logGroupName: this.config.cloudwatchLogGroup,
        logStreamName,
        logEvents: events.map((e) => ({
          timestamp: e.createdAt.getTime(),
          message: JSON.stringify(e),
        })),
      }),
    );

    logger.debug({ logGroup: this.config.cloudwatchLogGroup, events: events.length }, 'Shipped to CloudWatch');
  }

  /**
   * Ship batch to local filesystem (development/testing fallback).
   * NOT suitable for production — use S3 or CloudWatch instead.
   */
  private shipToFilesystem(batchId: string, content: string): void {
    const dir = this.config.filesystemDir!;
    const dateDir = join(dir, new Date().toISOString().slice(0, 10));

    if (!existsSync(dateDir)) {
      mkdirSync(dateDir, { recursive: true });
    }

    const filePath = join(dateDir, `${batchId}.jsonl`);
    const stream = createWriteStream(filePath);
    stream.write(content);
    stream.end();

    logger.debug({ filePath }, 'Shipped to filesystem');
  }

  /**
   * Verify that shipped batches match the primary database.
   * Compares hash chains between local DB and shipped content.
   */
  async verifyShippedIntegrity(batchContent: string): Promise<{ valid: boolean; reason?: string }> {
    const lines = batchContent.trim().split('\n');
    for (const line of lines) {
      const event = JSON.parse(line) as AuditEvent;

      const dbEvent = await this.prisma.auditLog.findUnique({
        where: { id: event.id },
        select: { currentHash: true },
      });

      if (!dbEvent) {
        return { valid: false, reason: `Event ${event.id} not found in database` };
      }

      if (dbEvent.currentHash !== event.currentHash) {
        return {
          valid: false,
          reason: `Hash mismatch for event ${event.id}: shipped=${event.currentHash}, db=${dbEvent.currentHash}`,
        };
      }
    }

    return { valid: true };
  }
}
