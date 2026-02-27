import { describe, it, expect, beforeEach } from 'vitest';
import { metricsRegistry, httpRequestsTotal, httpRequestDurationSeconds } from './metrics.js';

describe('Prometheus metrics', () => {
  beforeEach(async () => {
    metricsRegistry.resetMetrics();
  });

  it('should expose metrics in Prometheus exposition format', async () => {
    const output = await metricsRegistry.metrics();
    expect(output).toContain('# HELP');
    expect(output).toContain('# TYPE');
  });

  it('should track http_requests_total counter', async () => {
    httpRequestsTotal.inc({ method: 'GET', route: '/v1/periods', status_code: '200' });
    httpRequestsTotal.inc({ method: 'GET', route: '/v1/periods', status_code: '200' });
    httpRequestsTotal.inc({ method: 'POST', route: '/v1/periods', status_code: '201' });

    const output = await metricsRegistry.metrics();
    expect(output).toContain('http_requests_total');
    expect(output).toContain('method="GET"');
    expect(output).toContain('route="/v1/periods"');
  });

  it('should track http_request_duration_seconds histogram', async () => {
    httpRequestDurationSeconds.observe(
      { method: 'GET', route: '/v1/accounts', status_code: '200' },
      0.045,
    );

    const output = await metricsRegistry.metrics();
    expect(output).toContain('http_request_duration_seconds');
    expect(output).toContain('le="0.05"');
  });

  it('should include Node.js default metrics', async () => {
    const output = await metricsRegistry.metrics();
    expect(output).toContain('process_cpu');
    expect(output).toContain('nodejs_heap');
  });

  it('should set app label on all metrics', async () => {
    const output = await metricsRegistry.metrics();
    expect(output).toContain('app="clearcompliance-api"');
  });
});
