# Deployment Guide

**Document Version:** 1.1
**Last Updated:** 2026-02-07
**Classification:** Operations

---

## Overview

This guide provides instructions for deploying the ClearCompliance APGMS application to various environments.

## Prerequisites

- Docker 24.0+ and Docker Compose 2.0+
- Node.js 20+ (for local development)
- pnpm 8+ (package manager)
- PostgreSQL 15+ (if not using Docker)

---

## Quick Start (Docker)

### 1. Clone Repository

```bash
git clone https://github.com/your-org/clearcompliance.git
cd clearcompliance
```

### 2. Configure Environment

```bash
# Copy example environment files
cp .env.example .env
cp apps/api-gateway/.env.example apps/api-gateway/.env
cp apps/webapp/.env.example apps/webapp/.env
```

Edit `.env` with your configuration:

```bash
# Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/clearcompliance"

# Connector credential encryption (generate with: openssl rand -hex 32)
CONNECTOR_SECRET_KEY="your-64-char-hex-key"

# API Configuration
PORT=3000
NODE_ENV=production
```

### 3. Start Services

```bash
# Development mode
docker-compose -f docker-compose.dev.yml up -d

# Production mode
docker-compose up -d
```

### 4. Run Migrations

```bash
# Using Docker
docker-compose exec api-gateway pnpm prisma migrate deploy

# Or locally
pnpm prisma migrate deploy
```

### 5. Verify Deployment

```bash
# Check health endpoint
curl http://localhost:3000/health

# Expected response:
# {"status":"ok","timestamp":"2026-02-03T..."}
```

---

## Environment Configuration

### Required Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host:5432/db` |
| `CONNECTOR_SECRET_KEY` | 32-byte hex key for AES-256-GCM credential encryption | `64 hex characters` |
| `NODE_ENV` | Environment mode | `production` |
| `PORT` | API server port | `3000` |

### Optional Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `LOG_LEVEL` | Logging verbosity | `info` |
| `RATE_LIMIT_MAX` | Max requests per window | `100` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window | `60000` |
| `CORS_ORIGIN` | Allowed CORS origins (`false`, `true`, or URLs) | `false` (same-origin) |

### Webapp Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_URL` | API gateway URL | `http://localhost:3000` |
| `VITE_DEMO_MODE` | Show demo banner | `false` |

---

## Docker Deployment

### Production Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: clearcompliance
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5

  api-gateway:
    build:
      context: .
      dockerfile: apps/api-gateway/Dockerfile
    environment:
      DATABASE_URL: postgresql://postgres:${POSTGRES_PASSWORD}@postgres:5432/clearcompliance
      CONNECTOR_SECRET_KEY: ${CONNECTOR_SECRET_KEY}
      NODE_ENV: production
      PORT: 3000
    ports:
      - "3000:3000"
    depends_on:
      postgres:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  webapp:
    build:
      context: .
      dockerfile: apps/webapp/Dockerfile
      args:
        VITE_API_URL: ${VITE_API_URL:-http://localhost:3000}
    ports:
      - "80:80"
    depends_on:
      - api-gateway

volumes:
  postgres_data:
```

### Build and Deploy

```bash
# Build images
docker-compose build

# Start services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

---

## Kubernetes Deployment

### Prerequisites

- Kubernetes cluster 1.25+
- kubectl configured
- Helm 3+ (optional)

### Deployment Manifests

#### Namespace

```yaml
# k8s/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: clearcompliance
```

#### ConfigMap

```yaml
# k8s/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: clearcompliance-config
  namespace: clearcompliance
data:
  NODE_ENV: "production"
  PORT: "3000"
  LOG_LEVEL: "info"
```

#### Secret

```yaml
# k8s/secret.yaml
apiVersion: v1
kind: Secret
metadata:
  name: clearcompliance-secrets
  namespace: clearcompliance
type: Opaque
stringData:
  DATABASE_URL: "postgresql://user:pass@postgres:5432/clearcompliance"
  CONNECTOR_SECRET_KEY: "your-64-char-hex-key"
```

#### API Gateway Deployment

```yaml
# k8s/api-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-gateway
  namespace: clearcompliance
spec:
  replicas: 2
  selector:
    matchLabels:
      app: api-gateway
  template:
    metadata:
      labels:
        app: api-gateway
    spec:
      containers:
        - name: api-gateway
          image: clearcompliance/api-gateway:latest
          ports:
            - containerPort: 3000
          envFrom:
            - configMapRef:
                name: clearcompliance-config
            - secretRef:
                name: clearcompliance-secrets
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 30
            periodSeconds: 10
          readinessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 5
            periodSeconds: 5
          resources:
            requests:
              memory: "256Mi"
              cpu: "250m"
            limits:
              memory: "512Mi"
              cpu: "500m"
```

#### Service

```yaml
# k8s/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: api-gateway
  namespace: clearcompliance
spec:
  selector:
    app: api-gateway
  ports:
    - port: 80
      targetPort: 3000
  type: ClusterIP
```

#### Ingress

```yaml
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: clearcompliance-ingress
  namespace: clearcompliance
  annotations:
    kubernetes.io/ingress.class: nginx
    cert-manager.io/cluster-issuer: letsencrypt-prod
spec:
  tls:
    - hosts:
        - api.clearcompliance.example.com
      secretName: clearcompliance-tls
  rules:
    - host: api.clearcompliance.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: api-gateway
                port:
                  number: 80
```

### Deploy to Kubernetes

```bash
# Apply manifests
kubectl apply -f k8s/

# Check deployment status
kubectl get pods -n clearcompliance

# View logs
kubectl logs -f deployment/api-gateway -n clearcompliance
```

---

## Cloud Deployments

### AWS (ECS/Fargate)

1. Create ECR repositories
2. Push Docker images
3. Create ECS cluster
4. Configure task definitions
5. Create services with ALB

### Google Cloud (Cloud Run)

```bash
# Build and push
gcloud builds submit --tag gcr.io/PROJECT_ID/api-gateway

# Deploy
gcloud run deploy api-gateway \
  --image gcr.io/PROJECT_ID/api-gateway \
  --platform managed \
  --region us-central1 \
  --set-env-vars "NODE_ENV=production"
```

### Azure (Container Apps)

```bash
# Create container app
az containerapp create \
  --name api-gateway \
  --resource-group clearcompliance-rg \
  --image clearcompliance.azurecr.io/api-gateway:latest \
  --target-port 3000 \
  --ingress external
```

---

## Database Migrations

### Running Migrations

```bash
# Generate migration from schema changes
pnpm prisma migrate dev --name migration_name

# Apply migrations to production
pnpm prisma migrate deploy

# Reset database (development only)
pnpm prisma migrate reset
```

### Migration Best Practices

1. Always backup before migrating
2. Test migrations on staging first
3. Use transactions for data migrations
4. Keep migrations small and focused

---

## Health Checks

### API Health Endpoint

```
GET /health

Response:
{
  "status": "ok",
  "timestamp": "2026-02-03T12:00:00.000Z",
  "version": "0.2.5"
}
```

### Database Health

```bash
# Check database connectivity
curl http://localhost:3000/health/db
```

### Full System Check

```bash
# Run health check script
./scripts/health-check.ts
```

---

## SSL/TLS Configuration

### Using Let's Encrypt (Docker)

```yaml
# docker-compose.yml with Traefik
services:
  traefik:
    image: traefik:v2.10
    command:
      - "--certificatesresolvers.letsencrypt.acme.email=admin@example.com"
      - "--certificatesresolvers.letsencrypt.acme.storage=/letsencrypt/acme.json"
      - "--certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint=web"
    volumes:
      - letsencrypt:/letsencrypt
```

### Using Custom Certificates

```bash
# Mount certificates
volumes:
  - ./certs/server.crt:/etc/ssl/certs/server.crt
  - ./certs/server.key:/etc/ssl/private/server.key
```

---

## Monitoring

### Prometheus Metrics

The API exposes metrics at `/metrics`:

```
# HELP http_requests_total Total HTTP requests
# TYPE http_requests_total counter
http_requests_total{method="GET",path="/api/periods",status="200"} 1234
```

### Logging

Logs are output in JSON format:

```json
{
  "level": "info",
  "time": "2026-02-03T12:00:00.000Z",
  "requestId": "req-123",
  "msg": "Request completed",
  "method": "GET",
  "path": "/api/periods",
  "statusCode": 200,
  "duration": 45
}
```

---

## Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| Database connection refused | Check DATABASE_URL and postgres container |
| Encryption key error | Ensure CONNECTOR_SECRET_KEY is 64 hex characters |
| CORS errors | Configure CORS_ORIGIN environment variable |
| 502 Bad Gateway | Check api-gateway container health |

### Debug Mode

```bash
# Enable debug logging
LOG_LEVEL=debug docker-compose up

# Check container logs
docker-compose logs -f api-gateway
```

### Database Issues

```bash
# Connect to database
docker-compose exec postgres psql -U postgres -d clearcompliance

# Check migrations
pnpm prisma migrate status
```

---

## Rollback Procedures

### Application Rollback

```bash
# Docker: revert to previous image
docker-compose down
docker tag clearcompliance/api-gateway:previous clearcompliance/api-gateway:latest
docker-compose up -d

# Kubernetes: rollback deployment
kubectl rollout undo deployment/api-gateway -n clearcompliance
```

### Database Rollback

```bash
# Restore from backup (see BACKUP_RESTORE_RUNBOOK.md)
./restore-database.sh /backups/postgres/backup_YYYYMMDD.dump
```

---

## Security Checklist

- [ ] HTTPS enabled with valid certificate
- [ ] Environment variables secured (not in code)
- [ ] Database credentials rotated
- [ ] Encryption key securely stored
- [ ] Rate limiting configured
- [ ] CORS properly restricted
- [ ] Health endpoints not exposing sensitive data
- [ ] Logs not containing secrets
