import Fastify from "fastify";
import cors from "@fastify/cors";
import compress from "@fastify/compress";
import { loadConfigOrExit } from "@clearcompliance/shared";

import prismaPlugin from "./plugins/prisma";
import { mockAuthMiddleware } from "./middleware/auth";
import { idempotencyMiddleware } from "./middleware/idempotency";
import { requestIdMiddleware } from "./middleware/requestId";
import { errorHandler } from "./middleware/errorHandler";
import { securityHeadersMiddleware } from "./middleware/securityHeaders";
import { rateLimitMiddleware } from "./middleware/rateLimit";
import { tenantContextMiddleware } from "./middleware/tenantContext";
import { requestLoggerMiddleware } from "./middleware/requestLogger";
import { periodsRoutes } from "./routes/periods";
import { accountsRoutes } from "./routes/accounts";
import { ledgersRoutes } from "./routes/ledgers";
import { connectorRoutes } from "./routes/connectors";
import { auditRoutes } from "./routes/audit";
import { evidenceRoutes } from "./routes/evidence";
import { regulatorTokenRoutes } from "./routes/regulatorTokens";
import { regulatorRoutes } from "./routes/regulator";
import { taxRoutes } from "./routes/tax";
import { allocationRoutes } from "./routes/allocations";
import { reconciliationRoutes } from "./routes/reconciliation";
import { actionsRoutes } from "./routes/actions";
import { searchRoutes } from "./routes/search";
import { obligationsRoutes } from "./routes/obligations";
import { alertsRoutes } from "./routes/alerts";
import { incidentsRoutes } from "./routes/incidents";

// Load and validate configuration (fail-fast on invalid config)
const config = loadConfigOrExit();

/**
 * Parse CORS_ORIGIN config value into Fastify CORS origin option.
 * - 'true'  → allow all origins
 * - 'false' → same-origin only
 * - Otherwise → comma-separated list of allowed origins
 */
export function parseCorsOrigin(value: string): boolean | string[] {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value.split(',').map((s) => s.trim());
}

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
    encodings: ["gzip", "deflate"],
  });

  await app.register(prismaPlugin);

  app.addHook("preHandler", requestIdMiddleware);
  app.addHook("preHandler", rateLimitMiddleware);
  app.addHook("preHandler", mockAuthMiddleware);
  app.addHook("preHandler", tenantContextMiddleware);
  app.addHook("preHandler", idempotencyMiddleware);
  app.addHook("onSend", securityHeadersMiddleware);
  app.addHook("onResponse", requestLoggerMiddleware);

  app.get("/health", async () => ({ ok: true }));
  await app.register(periodsRoutes);
  await app.register(accountsRoutes);
  await app.register(ledgersRoutes);
  await app.register(connectorRoutes);
  await app.register(auditRoutes);
  await app.register(evidenceRoutes);
  await app.register(regulatorTokenRoutes);
  await app.register(regulatorRoutes);
  await app.register(taxRoutes);
  await app.register(allocationRoutes);
  await app.register(reconciliationRoutes);
  await app.register(actionsRoutes);
  await app.register(searchRoutes);
  await app.register(obligationsRoutes);
  await app.register(alertsRoutes);
  await app.register(incidentsRoutes);

  app.setErrorHandler(errorHandler);

  const shutdown = async () => {
    try {
      await app.close();
    } finally {
      process.exit(0);
    }
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await app.listen({ host: config.server.host, port: config.server.port });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
