import Fastify from 'fastify';
import cors from '@fastify/cors';
import compress from '@fastify/compress';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { loadConfigOrExit } from '@clearcompliance/shared';

import prismaPlugin from './plugins/prisma';
import { authMiddleware } from './middleware/auth';
import { idempotencyMiddleware } from './middleware/idempotency';
import { requestIdMiddleware } from './middleware/requestId';
import { errorHandler } from './middleware/errorHandler';
import { securityHeadersMiddleware } from './middleware/securityHeaders';
import { rateLimitMiddleware, stopRateLimitCleanup } from './middleware/rateLimit';
import { tenantContextMiddleware } from './middleware/tenantContext';
import { requestLoggerMiddleware } from './middleware/requestLogger';
import { periodsRoutes } from './routes/periods';
import { accountsRoutes } from './routes/accounts';
import { ledgersRoutes } from './routes/ledgers';
import { connectorRoutes } from './routes/connectors';
import { auditRoutes } from './routes/audit';
import { evidenceRoutes } from './routes/evidence';
import { regulatorTokenRoutes } from './routes/regulatorTokens';
import { regulatorRoutes } from './routes/regulator';
import { taxRoutes } from './routes/tax';
import { allocationRoutes } from './routes/allocations';
import { reconciliationRoutes } from './routes/reconciliation';
import { actionsRoutes } from './routes/actions';
import { searchRoutes } from './routes/search';
import { obligationsRoutes } from './routes/obligations';
import { alertsRoutes } from './routes/alerts';
import { incidentsRoutes } from './routes/incidents';
import { basRoutes } from './routes/bas';
import { learnRoutes } from './routes/learn';
import { aiRoutes } from './routes/ai';
import { demoRoutes } from './routes/demo';
import { authRoutes } from './routes/auth';
import { orgSettingsRoutes } from './routes/orgSettings';
import { parseCorsOrigin } from './utils/cors';
import { SchedulerService } from './services/schedulerService';

// Load and validate configuration (fail-fast on invalid config)
const config = loadConfigOrExit();

async function main() {
  const app = Fastify({
    logger: { level: config.server.logLevel },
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
        version: '1.1.0',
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
        { name: 'bas', description: 'BAS preparation, lodgement & auto-payment' },
        { name: 'learn', description: 'ClearLearn education module' },
        { name: 'ai', description: 'AI-powered compliance features' },
        { name: 'actions', description: 'Next compliance actions' },
        { name: 'demo', description: 'Demo data management' },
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

  app.addHook('preHandler', requestIdMiddleware);
  app.addHook('preHandler', rateLimitMiddleware);
  app.addHook('preHandler', authMiddleware);
  app.addHook('preHandler', tenantContextMiddleware);
  app.addHook('preHandler', idempotencyMiddleware);
  app.addHook('onSend', securityHeadersMiddleware);
  app.addHook('onResponse', requestLoggerMiddleware);

  // Start background scheduler after Prisma is ready
  let scheduler: SchedulerService | undefined;
  app.addHook('onReady', async () => {
    scheduler = new SchedulerService(app.prisma);
    scheduler.createDefaultTasks();
    scheduler.start();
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
    },
    { prefix: '/v1' },
  );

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

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
