# ClearCompliance Makefile
# Common operations for development and deployment

.PHONY: help install dev demo test build clean docker-up docker-down migrate seed

# Default target
help:
	@echo "ClearCompliance - Available Commands"
	@echo ""
	@echo "Development:"
	@echo "  make demo        - One-command demo launch (API + webapp + seed)"
	@echo "  make install     - Install dependencies"
	@echo "  make dev         - Start development server (API only)"
	@echo "  make dev-db      - Start development database (Docker)"
	@echo "  make test        - Run all tests"
	@echo "  make typecheck   - Run TypeScript type checking"
	@echo "  make build       - Build all packages"
	@echo ""
	@echo "Database:"
	@echo "  make migrate     - Run database migrations"
	@echo "  make seed        - Seed demo data"
	@echo "  make db-reset    - Reset database (drop + migrate + seed)"
	@echo ""
	@echo "Docker:"
	@echo "  make docker-up   - Start all services with Docker"
	@echo "  make docker-down - Stop all Docker services"
	@echo "  make docker-logs - View Docker logs"
	@echo "  make docker-build - Build Docker images"
	@echo ""
	@echo "Cleanup:"
	@echo "  make clean       - Clean build artifacts"
	@echo "  make clean-all   - Clean everything including node_modules"

# =============================================================================
# Development
# =============================================================================

install:
	pnpm install

dev:
	pnpm dev

demo:
	./scripts/demo-up.sh

demo-skip-seed:
	./scripts/demo-up.sh --skip-seed

dev-webapp:
	cd apps/webapp && pnpm dev

dev-db:
	docker-compose -f docker-compose.dev.yml up -d

test:
	pnpm test

test-e2e:
	pnpm test:e2e

typecheck:
	pnpm typecheck

build:
	pnpm -r build

build-webapp:
	cd apps/webapp && pnpm build

# =============================================================================
# Database
# =============================================================================

migrate:
	pnpm prisma:migrate

migrate-deploy:
	pnpm exec prisma migrate deploy --schema=infra/prisma/schema.prisma

seed:
	pnpm demo:seed

db-reset:
	pnpm exec prisma migrate reset --schema=infra/prisma/schema.prisma --force
	pnpm demo:seed

prisma-generate:
	pnpm prisma:generate

prisma-studio:
	pnpm exec prisma studio --schema=infra/prisma/schema.prisma

# =============================================================================
# Docker
# =============================================================================

docker-up:
	docker-compose up -d

docker-down:
	docker-compose down

docker-logs:
	docker-compose logs -f

docker-build:
	docker-compose build

docker-rebuild:
	docker-compose build --no-cache

docker-migrate:
	docker-compose --profile migrate up migrate

# Development database only
docker-db-up:
	docker-compose -f docker-compose.dev.yml up -d

docker-db-down:
	docker-compose -f docker-compose.dev.yml down

# =============================================================================
# Cleanup
# =============================================================================

clean:
	rm -rf apps/api-gateway/dist
	rm -rf apps/webapp/dist
	rm -rf packages/shared/dist

clean-all: clean
	rm -rf node_modules
	rm -rf apps/api-gateway/node_modules
	rm -rf apps/webapp/node_modules
	rm -rf packages/shared/node_modules

# =============================================================================
# Evidence
# =============================================================================

evidence-verify:
	pnpm evidence:verify

# =============================================================================
# Utilities
# =============================================================================

generate-key:
	@node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

lint:
	pnpm -r lint

format:
	pnpm -r format
