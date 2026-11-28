// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import Fastify from 'fastify';
import cors from '@fastify/cors';
import compress from '@fastify/compress';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import * as Sentry from '@sentry/node';
import { loadConfigOrExit } from '@clearcompliance/shared';

import prismaPlugin from './plugins/prisma.js';
import servicesPlugin from './plugins/services.js';
import { authMiddleware, trackActivity } from './middleware/auth.js';
import { idempotencyMiddleware } from './middleware/idempotency.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { errorHandler } from './middleware/errorHandler.js';
import { securityHeadersMiddleware } from './middleware/securityHeaders.js';
import { rateLimitMiddleware, stopRateLimitCleanup } from './middleware/rateLimit.js';
import { tenantContextMiddleware } from './middleware/tenantContext.js';
import { requestLoggerMiddleware, getRequestLog } from './middleware/requestLogger.js';
import { periodsRoutes } from './routes/periods.js';
import { accountsRoutes } from './routes/accounts.js';
import { ledgersRoutes } from './routes/ledgers.js';
import { connectorRoutes } from './routes/connectors.js';
import { auditRoutes } from './routes/audit.js';
import { evidenceRoutes } from './routes/evidence.js';
import { regulatorTokenRoutes } from './routes/regulatorTokens.js';
import { regulatorRoutes } from './routes/regulator.js';
import { taxRoutes } from './routes/tax.js';
import { allocationRoutes } from './routes/allocations.js';
import { reconciliationRoutes } from './routes/reconciliation.js';
import { actionsRoutes } from './routes/actions.js';
import { searchRoutes } from './routes/search.js';
import { obligationsRoutes } from './routes/obligations.js';
import { alertsRoutes } from './routes/alerts.js';
import { incidentsRoutes } from './routes/incidents.js';
import { basRoutes } from './routes/bas/index.js';
import { learnRoutes } from './routes/learn.js';
import { aiRoutes } from './routes/ai.js';
import { demoRoutes } from './routes/demo.js';
import { authRoutes } from './routes/auth.js';
import { orgSettingsRoutes } from './routes/orgSettings.js';
import { organisationsRoutes } from './routes/organisations.js';
import { agentClientRoutes } from './routes/agentClients.js';
import { paytoRoutes } from './routes/payto.js';
import { trustAccountsRoutes } from './routes/trustAccounts.js';
import { ingestSweepRoutes } from './routes/ingestSweep.js';
import { mfaRoutes } from './routes/mfa.js';
import { outboundPaymentRoutes } from './routes/outboundPayments.js';
import { billingRoutes } from './routes/billing.js';
import { stripeWebhookRoutes } from './routes/stripeWebhook.js';
import { teamRoutes } from './routes/team.js';
import { atoMonitorRoutes } from './routes/atoMonitor.js';
import { sbrRoutes } from './routes/sbr.js';
import { slaRoutes } from './routes/sla.js';
import { ssoRoutes } from './routes/sso.js';
import { stpRoutes } from './routes/stp.js';
import { userPreferencesRoutes } from './routes/userPreferences.js';
import { syncStatusRoutes } from './routes/syncStatus.js';
import { parseCorsOrigin } from './utils/cors.js';
import { SchedulerService } from './services/schedulerService.js';
import { createLogger } from './utils/logger.js';
import { LOG_REDACT_PATHS, LOG_REDACT_CENSOR } from './utils/logRedaction.js';
import { validateEncryptionKey } from '@clearcompliance/shared';

// Load and validate configuration (fail-fast on invalid config)
const config = loadConfigOrExit();

// Fail-fast: EVIDENCE_SIGNING_KEY is mandatory in production
if (config.nodeEnv === 'production' && !process.env.EVIDENCE_SIGNING_KEY) {
  console.error(
    'FATAL: EVIDENCE_SIGNING_KEY is required in production. ' +
      'Generate a key pair with generateSigningKeyPair() from @clearcompliance/shared.',
  );
  process.exit(1);
}

// Fail-fast: JWT_SECRET is mandatory in production (header fallback is disabled)
if (config.nodeEnv === 'production' && !config.security.jwtSecret) {
  console.error(
    'FATAL: JWT_SECRET is required in production. ' +
      'Header-based authentication is disabled in production — only JWT Bearer tokens are accepted. ' +
      'Generate with: openssl rand -base64 48',
  );
  process.exit(1);
}

// Fail-fast: connector/TFN encryption key must be present, valid, and NOT the committed dev default.
const DEV_DEFAULT_ENCRYPTION_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
if (config.nodeEnv === 'production') {
  const connectorKey = process.env.CONNECTOR_SECRET_KEY;
  if (!validateEncryptionKey(connectorKey)) {
    console.error(
      'FATAL: CONNECTOR_SECRET_KEY is required in production and must be a 64-character hex (32-byte) key. ' +
        "Generate with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
    );
    process.exit(1);
  }
  // This key encrypts connector OAuth secrets and (via fallback) employee TFNs — the
  // committed default from .env.example must never reach production.
  const tfnKey = process.env.TFN_ENCRYPTION_KEY ?? connectorKey;
  if (connectorKey === DEV_DEFAULT_ENCRYPTION_KEY || tfnKey === DEV_DEFAULT_ENCRYPTION_KEY) {
    console.error(
      'FATAL: a committed default encryption key is in use in production ' +
        '(CONNECTOR_SECRET_KEY / TFN_ENCRYPTION_KEY). Rotate to a freshly generated 32-byte key before deploying.',
    );
    process.exit(1);
  }
  if (process.env.TFN_ENCRYPTION_KEY && !validateEncryptionKey(process.env.TFN_ENCRYPTION_KEY)) {
    console.error('FATAL: TFN_ENCRYPTION_KEY must be a 64-character hex (32-byte) key.');
    process.exit(1);
  }
}

// Startup warning: fallback auth mode
if (config.nodeEnv !== 'production' && !config.security.jwtSecret) {
  console.warn(
    'WARNING: JWT_SECRET not configured. Header-based fallback auth is active. ' +
      'This is acceptable for development but MUST NOT be used in production.',
  );
}

// Log the legal-fence posture at startup. SIMULATION_MODE is the technical
// embodiment of the trial's legal fence: when ON (the default), the service
// layer hard-blocks real outbound payments, PayTo initiation, money-moving
// sweep transfers, and live ATO/SBR lodgment. Make its state unmistakable in
// the logs so an operator can never be unsure whether real money can move.
if (config.features.simulationMode) {
  console.log(
    '\n' +
      '='.repeat(60) +
      '\nSIMULATION_MODE: ON — real money movement and live ATO lodgment are\n' +
      'BLOCKED at the service layer. Buffer math, periods and evidence run\n' +
      'normally. This is the required posture for the fenced trial.\n' +
      '='.repeat(60) +
      '\n',
  );
} else {
  console.warn(
    '\n' +
      '!'.repeat(60) +
      '\nSIMULATION_MODE: OFF — REAL outbound payments, PayTo initiation and\n' +
      'live ATO/SBR lodgment are ENABLED. Only run this once the regulatory\n' +
      'track (AFSL/payments partner, AUSTRAC, ATO DSP, TPB) has cleared.\n' +
      '!'.repeat(60) +
      '\n',
  );
}
console.log(
  `AI assistant surface: ${config.features.aiEnabled ? 'ENABLED' : 'DISABLED (trial default)'}`,
);

// Initialize Sentry error monitoring (only if DSN is configured)
const sentryDsn = process.env.SENTRY_DSN;
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    environment: config.nodeEnv,
    tracesSampleRate: config.nodeEnv === 'production' ? 0.1 : 1.0,
    beforeSend(event: Sentry.ErrorEvent) {
      // Scrub sensitive data from error reports
      if (event.request?.headers) {
        delete event.request.headers['authorization'];
        delete event.request.headers['cookie'];
      }
      return event;
    },
  });
}

async function main() {
  const app = Fastify({
    logger: {
      level: config.server.logLevel,
      // Privacy/PII protection (audit fix H1): redact TFNs, passwords,
      // tokens and auth headers from all log records.
      redact: { paths: LOG_REDACT_PATHS, censor: LOG_REDACT_CENSOR },
    },
    // Security: Limit request body size to prevent DoS
    bodyLimit: 1048576, // 1MB max body size
    // Security: Disable request logging of sensitive data
    disableRequestLogging: false,
  });

  await app.register(cors, { origin: parseCorsOrigin(config.cors.origin) });

  // Enable response compression (gzip/brotli)
  await app.register(compress, {
    global: true,
    threshold: 1024, // Only compress responses > 1KB
    encodings: ['gzip', 'deflate'],
  });

  // OpenAPI spec generation (M1)
  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'ClearCompliance APGMS API',
        description: 'Tax obligations. Clearly handled. — Automated PAYGW & GST Management System',
        version: '1.4.0',
      },
      servers: [{ url: '/v1', description: 'API v1' }],
      tags: [
        { name: 'periods', description: 'Period lifecycle management' },
        { name: 'accounts', description: 'Chart of accounts' },
        { name: 'ledgers', description: 'Append-only ledger entries' },
        { name: 'tax', description: 'PAYGW, GST, Super calculations' },
        { name: 'allocations', description: 'Tax allocation engine' },
        { name: 'reconciliation', description: 'Expected vs actual reconciliation' },
        { name: 'evidence', description: 'Evidence pack generation & verification' },
        { name: 'obligations', description: 'Compliance obligation tracking' },
        { name: 'alerts', description: 'Compliance alerts' },
        { name: 'incidents', description: 'Security incidents' },
        { name: 'audit', description: 'Audit log queries' },
        { name: 'connectors', description: 'Data connector integrations' },
        { name: 'regulator', description: 'Regulator read-only access' },
        { name: 'search', description: 'Global search' },
        { name: 'bas', description: 'BAS preparation, lodgment & auto-payment' },
        { name: 'learn', description: 'ClearLearn education module' },
        { name: 'ai', description: 'AI-powered compliance features' },
        { name: 'actions', description: 'Next compliance actions' },
        { name: 'payto', description: 'PayTo agreements, payments & trust accounts' },
        { name: 'demo', description: 'Demo data management' },
        { name: 'billing', description: 'Subscription & billing' },
        { name: 'team', description: 'Team member management' },
        { name: 'stp', description: 'Single Touch Payroll Phase 2' },
        { name: 'super', description: 'Superannuation fund management' },
      ],
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
    },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  await app.register(prismaPlugin);
  await app.register(servicesPlugin);

  app.addHook('preHandler', requestIdMiddleware);
  app.addHook('preHandler', authMiddleware);
  app.addHook('preHandler', rateLimitMiddleware); // After auth so per-user keying works
  app.addHook('preHandler', tenantContextMiddleware);
  app.addHook('preHandler', idempotencyMiddleware);
  app.addHook('onSend', securityHeadersMiddleware);
  app.addHook('onResponse', requestLoggerMiddleware);
  app.addHook('onResponse', trackActivity);

  // Start background scheduler after Prisma is ready
  let scheduler: SchedulerService | undefined;
  app.addHook('onReady', async () => {
    // Persistent scheduler record (definitions, run history, missed-slot
    // detection). Wired before the scheduler so every run is recorded.
    // Guarded: if the tables are missing (migration not applied) or the
    // DB is unreachable, the in-memory scheduler keeps working alone.
    let persistent: import('./services/persistentSchedulerService.js').PersistentSchedulerService | undefined;
    try {
      const { PersistentSchedulerService } = await import(
        './services/persistentSchedulerService.js'
      );
      persistent = new PersistentSchedulerService(app.prisma);
    } catch (err) {
      app.log.warn({ err }, 'Persistent scheduler unavailable — continuing with in-memory scheduler only');
    }

    scheduler = new SchedulerService(app.prisma, {
      onTaskComplete: persistent
        ? async (result) => {
            try {
              await persistent!.recordRun(result);
            } catch (err) {
              app.log.warn({ err, taskId: result.taskId }, 'Failed to record scheduled job run');
            }
          }
        : undefined,
    });
    scheduler.createDefaultTasks();
    scheduler.start();

    if (persistent) {
      try {
        await persistent.syncDefinitions(scheduler.listTasks());
        const reconciled = await persistent.reconcileOnStart();
        if (reconciled.missed > 0) {
          app.log.warn(
            { ...reconciled },
            'Scheduler missed runs detected while process was down — flagged MISSED, not replayed',
          );
        }
      } catch (err) {
        app.log.warn({ err }, 'Persistent scheduler sync failed — continuing with in-memory scheduler only');
      }
    }

    // Register domain event subscribers (outbound payment automation)
    const { registerEventSubscribers } = await import('./events/subscribers.js');
    registerEventSubscribers(app.prisma);
  });

  // Clean up rate limiter timer and scheduler on shutdown
  app.addHook('onClose', async () => {
    stopRateLimitCleanup();
    scheduler?.stop();
  });

  app.get('/health', async () => ({ ok: true }));

  // Deep health check — verifies DB connectivity
  app.get('/health/ready', async (request, reply) => {
    try {
      await request.server.prisma.$queryRaw`SELECT 1`;
      return { ok: true, db: 'connected' };
    } catch {
      return reply.status(503).send({ ok: false, db: 'disconnected' });
    }
  });

  // Operational metrics endpoint
  app.get('/health/metrics', async () => {
    const log = getRequestLog(10000);
    const uptime = process.uptime();
    const mem = process.memoryUsage();
    const totalRequests = log.length;
    const errorCount = log.filter((e) => e.statusCode >= 500).length;
    const avgLatency =
      totalRequests > 0
        ? Math.round((log.reduce((sum, e) => sum + e.durationMs, 0) / totalRequests) * 100) / 100
        : 0;

    return {
      uptime: Math.round(uptime),
      totalRequests,
      errorCount,
      avgLatencyMs: avgLatency,
      memory: {
        heapUsedMB: Math.round((mem.heapUsed / 1048576) * 10) / 10,
        heapTotalMB: Math.round((mem.heapTotal / 1048576) * 10) / 10,
        rssMB: Math.round((mem.rss / 1048576) * 10) / 10,
      },
    };
  });

  // Detailed health check — for frontend diagnostics
  app.get('/health/detailed', async (request) => {
    const start = Date.now();
    let dbStatus: 'ok' | 'degraded' | 'down' = 'ok';
    let dbLatency = 0;

    try {
      const dbStart = Date.now();
      await request.server.prisma.$queryRaw`SELECT 1`;
      dbLatency = Date.now() - dbStart;
      if (dbLatency > 500) dbStatus = 'degraded';
    } catch {
      dbStatus = 'down';
      dbLatency = Date.now() - start;
    }

    return {
      api: 'ok',
      database: dbStatus,
      latency: { db: dbLatency },
      uptime: Math.round(process.uptime()),
    };
  });

  // API v1 routes — all business endpoints under /v1/ prefix (M2)
  await app.register(
    async function v1Routes(v1) {
      await v1.register(periodsRoutes);
      await v1.register(accountsRoutes);
      await v1.register(ledgersRoutes);
      await v1.register(connectorRoutes);
      await v1.register(auditRoutes);
      await v1.register(evidenceRoutes);
      await v1.register(regulatorTokenRoutes);
      await v1.register(regulatorRoutes);
      await v1.register(taxRoutes);
      await v1.register(allocationRoutes);
      await v1.register(reconciliationRoutes);
      await v1.register(actionsRoutes);
      await v1.register(searchRoutes);
      await v1.register(obligationsRoutes);
      await v1.register(alertsRoutes);
      await v1.register(incidentsRoutes);
      await v1.register(basRoutes);
      await v1.register(learnRoutes);
      await v1.register(aiRoutes);
      await v1.register(demoRoutes);
      await v1.register(authRoutes);
      await v1.register(orgSettingsRoutes);
      await v1.register(organisationsRoutes, { prefix: '/organisations' });
      await v1.register(agentClientRoutes, { prefix: '/organisations/clients' });
      await v1.register(paytoRoutes);
      await v1.register(trustAccountsRoutes);
      await v1.register(ingestSweepRoutes);
      await v1.register(mfaRoutes);
      await v1.register(outboundPaymentRoutes);
      await v1.register(billingRoutes);
      await v1.register(teamRoutes);
      await v1.register(atoMonitorRoutes);
      await v1.register(sbrRoutes);
      await v1.register(slaRoutes);
      await v1.register(ssoRoutes);
      await v1.register(stpRoutes);
      await v1.register(userPreferencesRoutes);
      await v1.register(syncStatusRoutes);
    },
    { prefix: '/v1' },
  );

  // Stripe webhook — registered outside /v1 and without JWT middleware.
  // Stripe requires the raw body for signature verification.
  await app.register(stripeWebhookRoutes);

  app.setErrorHandler(errorHandler);

  const shutdown = async () => {
    try {
      await app.close();
    } finally {
      process.exit(0);
    }
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ host: config.server.host, port: config.server.port });
}

const startupLogger = createLogger('server');
main().catch((err) => {
  startupLogger.error(err, 'Server startup failed');
  process.exit(1);
});
