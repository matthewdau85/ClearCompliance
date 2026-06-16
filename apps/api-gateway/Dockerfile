# Build stage
FROM node:20-alpine AS builder

# Install OpenSSL (required by Prisma for engine detection during migrations)
RUN apk add --no-cache openssl

# Install pnpm
RUN corepack enable && for i in 1 2 3 4 5; do corepack prepare pnpm@9.15.9 --activate && break || { echo "corepack attempt $i failed; retrying in 5s"; sleep 5; }; done

WORKDIR /app

# Copy package files, npm config, and root tsconfig (extended by api-gateway and shared)
COPY .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY apps/api-gateway/package.json ./apps/api-gateway/
COPY packages/shared/package.json ./packages/shared/
COPY packages/connectors/package.json ./packages/connectors/
COPY packages/plugins/package.json ./packages/plugins/
COPY infra/prisma/schema.prisma ./infra/prisma/

# Install dependencies (cache pnpm store between builds)
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# Copy source code
COPY apps/api-gateway/ ./apps/api-gateway/
COPY packages/shared/ ./packages/shared/
COPY packages/connectors/ ./packages/connectors/
COPY packages/plugins/ ./packages/plugins/
COPY infra/prisma/ ./infra/prisma/

# Generate Prisma client
RUN pnpm exec prisma generate --schema=infra/prisma/schema.prisma

# Collect generated Prisma client for runner stage
RUN cp -r node_modules/.pnpm/@prisma+client@*/node_modules/.prisma /prisma-generated

# Cap Node's heap so the TypeScript build doesn't OOM on small build hosts
# (e.g. an Oracle Always-Free 6 GB ARM VM building api + webapp in parallel).
ENV NODE_OPTIONS=--max-old-space-size=3072

# Build all packages (tsc -b follows project references transitively)
WORKDIR /app/apps/api-gateway
RUN pnpm build

# Rewrite workspace package exports for production runtime (source .ts -> compiled .js)
RUN node -e " \
  const fs = require('fs'); \
  ['packages/shared', 'packages/connectors', 'packages/plugins'].forEach(pkg => { \
    const p = JSON.parse(fs.readFileSync('/app/' + pkg + '/package.json', 'utf8')); \
    p.exports = { '.': './dist/index.js' }; \
    p.main = './dist/index.js'; \
    p.types = './dist/index.d.ts'; \
    fs.writeFileSync('/app/' + pkg + '/package.json', JSON.stringify(p, null, 2)); \
  });"

# Production stage
FROM node:20-alpine AS runner

# Install OpenSSL (required by Prisma query engine for platform detection)
RUN apk add --no-cache openssl

# Security: Add non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nodejs

# Install pnpm (reuse builder's cached download to avoid network fetch)
COPY --from=builder /root/.cache/node/corepack /root/.cache/node/corepack
RUN corepack enable && for i in 1 2 3 4 5; do corepack prepare pnpm@9.15.9 --activate && break || { echo "corepack attempt $i failed; retrying in 5s"; sleep 5; }; done

WORKDIR /app

# Copy package files for production install (use builder's rewritten package.json for workspace pkgs)
COPY .npmrc pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --from=builder /app/package.json ./
COPY --from=builder /app/apps/api-gateway/package.json ./apps/api-gateway/
COPY --from=builder /app/packages/shared/package.json ./packages/shared/
COPY --from=builder /app/packages/connectors/package.json ./packages/connectors/
COPY --from=builder /app/packages/plugins/package.json ./packages/plugins/

# Install production dependencies only (cache pnpm store between builds)
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --prod --ignore-scripts

# Inject generated Prisma client into the correct pnpm store location
COPY --from=builder /prisma-generated /tmp/prisma-generated
RUN PRISMA_DIR=$(node -e "const path=require('path');const p=path.dirname(require.resolve('@prisma/client/package.json'));console.log(path.resolve(p,'..','..', '.prisma'))") && \
    mkdir -p "$PRISMA_DIR" && \
    cp -r /tmp/prisma-generated/* "$PRISMA_DIR/" && \
    rm -rf /tmp/prisma-generated

# Copy built artifacts
COPY --from=builder /app/apps/api-gateway/dist ./apps/api-gateway/dist
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/connectors/dist ./packages/connectors/dist
COPY --from=builder /app/packages/plugins/dist ./packages/plugins/dist
COPY --from=builder /app/infra/prisma/schema.prisma ./infra/prisma/

# Security: Set ownership to non-root user
RUN chown -R nodejs:nodejs /app

# Set environment
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

# Security: Run as non-root user
USER nodejs

EXPOSE 3000

WORKDIR /app/apps/api-gateway

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/health || exit 1

CMD ["node", "dist/server.js"]
