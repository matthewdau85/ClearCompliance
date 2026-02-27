/**
 * Prometheus Metrics Middleware
 *
 * Exposes HTTP request metrics in Prometheus exposition format at /metrics.
 * Tracks request count, duration histogram, and Node.js process metrics.
 */

import { Registry, Counter, Histogram, collectDefaultMetrics } from 'prom-client';
import type { FastifyRequest, FastifyReply } from 'fastify';

export const metricsRegistry = new Registry();

metricsRegistry.setDefaultLabels({ app: 'clearcompliance-api' });

collectDefaultMetrics({ register: metricsRegistry });

export const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'] as const,
  registers: [metricsRegistry],
});

export const httpRequestDurationSeconds = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [metricsRegistry],
});

/**
 * Normalise a URL to a route pattern for metric labels.
 * Replaces UUIDs and numeric IDs with :id to prevent cardinality explosion.
 */
function normaliseRoute(url: string): string {
  return url
    .split('?')[0]
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id')
    .replace(/\/[0-9]+(?=\/|$)/g, '/:id');
}

/**
 * onResponse hook — records request metrics after each response.
 */
export async function metricsMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  // Skip metrics endpoint itself to avoid self-referential counting
  if (request.url === '/metrics') return;

  const route = normaliseRoute(request.url);
  const labels = {
    method: request.method,
    route,
    status_code: String(reply.statusCode),
  };

  httpRequestsTotal.inc(labels);

  const durationMs = reply.elapsedTime ?? 0;
  httpRequestDurationSeconds.observe(labels, durationMs / 1000);
}
