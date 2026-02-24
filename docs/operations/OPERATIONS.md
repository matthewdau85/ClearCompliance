# Operations Guide

> **Last verified:** 24 February 2026 | **Codebase:** v1.37.0 | **Status:** Content verified

This guide covers deployment, monitoring, and maintenance of ClearCompliance.

## Quick Reference

| Task | Command (pnpm) | Command (make) |
|------|----------------|----------------|
| Start dev database | `docker run ...` | `make docker-db-up` |
| Run migrations | `pnpm prisma:migrate` | `make migrate` |
| Start API server | `pnpm dev` | `make dev` |
| Start webapp | `pnpm dev:webapp` | `make dev-webapp` |
| Run tests | `pnpm test` | `make test` |
| Build all | `pnpm build` | `make build` |
| Health check | `pnpm health` | — |

## Development Setup

### Prerequisites

- Node.js 20+
- pnpm 9.15+
- Docker and Docker Compose
- PostgreSQL 15+ (or use Docker)

### First-Time Setup

```bash
# Clone and install
git clone <repository>
cd ClearCompliance
pnpm install

# Generate Prisma client
pnpm prisma:generate

# Start database
docker-compose -f docker-compose.dev.yml up -d

# Run migrations
pnpm prisma:migrate

# Seed demo data
pnpm demo:seed

# Start development servers
pnpm dev            # API on port 3000
pnpm dev:webapp     # Webapp on port 5173
```

### Environment Configuration

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env

# Generate encryption key
pnpm generate-key
# Copy the output to CONNECTOR_SECRET_KEY in your .env
```

## Docker Deployment

### Build and Run

```bash
# Build all images
docker-compose build

# Start all services
docker-compose up -d

# Run database migrations
docker-compose --profile migrate up migrate

# View logs
docker-compose logs -f
```

### Services

| Service | Port | Health Check |
|---------|------|--------------|
| API Gateway | 3000 | GET /health |
| Webapp | 80 | GET /health |
| PostgreSQL | 5432 | pg_isready |

### Scaling

```bash
# Scale API instances
docker-compose up -d --scale api=3
```

## Database Management

### Migrations

```bash
# Create new migration
pnpm prisma:migrate

# Deploy migrations (production)
pnpm prisma:deploy

# Reset database (dev only!)
pnpm exec prisma migrate reset --schema=infra/prisma/schema.prisma --force
```

### Prisma Studio

```bash
# Open database GUI
pnpm prisma:studio
```

### Backup

```bash
# Backup database
docker exec clearcompliance-db pg_dump -U clearcompliance clearcompliance > backup.sql

# Restore database
docker exec -i clearcompliance-db psql -U clearcompliance clearcompliance < backup.sql
```

## Monitoring

### Health Checks

```bash
# Check all services
pnpm health

# API health endpoint
curl http://localhost:3000/health
```

### Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f api

# API server logs (dev)
pnpm dev  # Logs to console
```

### Metrics

The API exposes basic metrics at `/health`:
- Service status
- Database connectivity
- Request latency (via response headers)

## Troubleshooting

### Common Issues

**Database connection failed**
```bash
# Check database is running
docker-compose ps

# Check connection string
echo $DATABASE_URL

# Test connection
pnpm exec prisma db pull --schema=infra/prisma/schema.prisma
```

**Prisma client outdated**
```bash
# Regenerate client
pnpm prisma:generate
```

**Port already in use**
```bash
# Find process using port
lsof -i :3000

# Kill process
kill -9 <PID>
```

**Docker build fails**
```bash
# Clean and rebuild
docker-compose down -v
docker-compose build --no-cache
docker-compose up -d
```

### Debug Mode

```bash
# Enable debug logging
LOG_LEVEL=debug pnpm dev

# Enable Prisma query logging
DEBUG="prisma:*" pnpm dev
```

## Security

### Encryption Keys

Generate secure encryption keys:
```bash
pnpm generate-key
```

Never commit keys to version control.

### Environment Variables

Required for production:
- `DATABASE_URL` - PostgreSQL connection string
- `CONNECTOR_SECRET_KEY` - 32-byte hex encryption key
- `NODE_ENV=production`

### Rate Limiting

Default limits:
- 100 requests/minute per IP
- 10 requests/minute for sensitive endpoints

Configure via environment:
```bash
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW=60000
```

## Maintenance

### Cleanup

```bash
# Clean build artifacts
make clean

# Clean everything including node_modules
make clean-all

# Remove Docker volumes
docker-compose down -v
```

### Updates

```bash
# Update dependencies
pnpm update

# Regenerate Prisma client after update
pnpm prisma:generate
```

### Evidence Verification

```bash
# Verify an evidence pack
pnpm evidence:verify path/to/evidence-pack.json
```

## Production Checklist

Before deploying to production:

- [ ] Set `NODE_ENV=production`
- [ ] Configure secure `DATABASE_URL`
- [ ] Generate and set `CONNECTOR_SECRET_KEY`
- [ ] Enable HTTPS via reverse proxy
- [ ] Configure rate limiting
- [ ] Set up log aggregation
- [ ] Configure database backups
- [ ] Set up health check monitoring
- [ ] Review and test all endpoints
