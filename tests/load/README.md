# Load Testing

Performance and load testing suite using [k6](https://k6.io/).

## Prerequisites

Install k6:

```bash
# macOS
brew install k6

# Linux (Debian/Ubuntu)
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6

# Docker
docker pull grafana/k6
```

## Test Types

### Baseline Test (`baseline.js`)

Establishes baseline performance with minimal load (5 VUs, 2 minutes).

```bash
k6 run tests/load/baseline.js
```

### Load Test (`load-test.js`)

Sustained load with gradual ramp-up (up to 100 VUs, ~18 minutes).

```bash
k6 run tests/load/load-test.js
```

### Stress Test (`stress-test.js`)

Finds breaking point by increasing load to extreme levels (up to 400 VUs).

```bash
k6 run tests/load/stress-test.js
```

### Spike Test (`spike-test.js`)

Tests sudden traffic spikes and recovery (spikes to 500 VUs).

```bash
k6 run tests/load/spike-test.js
```

### Production Load Test (`production-load.js`)

Simulates production-scale traffic with 1000 VUs and realistic workload distribution
(80% reads, 20% writes). Includes weighted scenario selection across periods, ledger,
accounts, reconciliation, tax calculations, and dashboard endpoints.

```bash
# Default (header auth)
k6 run tests/load/production-load.js

# With JWT authentication
K6_AUTH_MODE=jwt k6 run tests/load/production-load.js

# Against production
K6_BASE_URL=https://api.clearcompliance.com.au K6_AUTH_MODE=jwt k6 run tests/load/production-load.js
```

**SLA Thresholds:**

| Metric | Target |
|--------|--------|
| p95 response time | < 500ms |
| p99 response time | < 2000ms |
| Error rate | < 0.5% |

## Authentication Modes

Load tests support two authentication modes, configured via the `K6_AUTH_MODE` environment variable:

### Header Mode (default)

Uses `X-Organisation-Id` and `X-User-Id` headers for authentication. This is the default
mode and works with the API gateway's dev/test header fallback.

```bash
k6 run tests/load/load-test.js
```

### JWT Mode

Uses Bearer token authentication with real JWT login flow. The auth helper
(`helpers/auth.js`) handles signup, login, and token caching/refresh automatically.

```bash
K6_AUTH_MODE=jwt k6 run tests/load/production-load.js
```

Additional JWT environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `K6_TEST_EMAIL` | `loadtest@example.com` | Test user email |
| `K6_TEST_PASSWORD` | `LoadTest123!` | Test user password |

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `K6_BASE_URL` | `http://localhost:3000` | API base URL |
| `K6_ORG_ID` | `demo_org_clearcompliance_v1` | Test organisation ID |
| `K6_USER_ID` | `demo_user_admin` | Test user ID |
| `K6_AUTH_MODE` | `header` | Auth mode: `header` or `jwt` |
| `K6_TEST_EMAIL` | `loadtest@example.com` | JWT test user email |
| `K6_TEST_PASSWORD` | `LoadTest123!` | JWT test user password |

### Examples

```bash
# Test against staging
K6_BASE_URL=https://staging.example.com k6 run tests/load/load-test.js

# Production load test with JWT auth
K6_AUTH_MODE=jwt K6_BASE_URL=https://api.clearcompliance.com.au k6 run tests/load/production-load.js

# Output JSON results
k6 run --out json=results/load-test.json tests/load/load-test.js

# Run with cloud output (requires k6 cloud account)
k6 cloud tests/load/load-test.js
```

## Performance Targets

| Metric | Target | Description |
|--------|--------|-------------|
| p50 | < 100ms | 50th percentile response time |
| p95 | < 500ms | 95th percentile response time |
| p99 | < 1000ms | 99th percentile response time |
| Error Rate | < 0.1% | Maximum acceptable error rate |
| Throughput | > 100 req/s | Minimum sustained throughput |

## Results

Test results are saved to `tests/load/results/`:

- `baseline-summary.json` - Baseline test results
- `load-test-summary.json` - Load test results
- `stress-test-summary.json` - Stress test results
- `spike-test-summary.json` - Spike test results
- `production-load-summary.json` - Production load test results

## Grafana Dashboard

For real-time monitoring during load tests, use k6 with Grafana:

```bash
# Start InfluxDB + Grafana
docker-compose -f docker-compose.monitoring.yml up -d

# Run k6 with InfluxDB output
k6 run --out influxdb=http://localhost:8086/k6 tests/load/load-test.js
```

## CI Integration

Load tests can be integrated into CI/CD:

```yaml
# .github/workflows/load-test.yml
- name: Run baseline test
  run: k6 run --quiet tests/load/baseline.js

- name: Check thresholds
  run: |
    if [ $? -ne 0 ]; then
      echo "Performance thresholds not met"
      exit 1
    fi
```
