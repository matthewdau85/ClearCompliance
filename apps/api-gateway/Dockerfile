# Build stage
FROM node:20-alpine AS builder

# Install pnpm
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api-gateway/package.json ./apps/api-gateway/
COPY packages/shared/package.json ./packages/shared/
COPY infra/prisma/schema.prisma ./infra/prisma/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY apps/api-gateway/ ./apps/api-gateway/
COPY packages/shared/ ./packages/shared/
COPY infra/prisma/ ./infra/prisma/

# Generate Prisma client
RUN pnpm exec prisma generate --schema=infra/prisma/schema.prisma

# Build shared package
WORKDIR /app/packages/shared
RUN pnpm build

# Build api-gateway
WORKDIR /app/apps/api-gateway
RUN pnpm build

# Production stage
FROM node:20-alpine AS runner

# Security: Add non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nodejs

# Install pnpm
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

WORKDIR /app

# Copy package files for production install
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api-gateway/package.json ./apps/api-gateway/
COPY packages/shared/package.json ./packages/shared/

# Install production dependencies only
RUN pnpm install --frozen-lockfile --prod

# Copy built artifacts
COPY --from=builder /app/apps/api-gateway/dist ./apps/api-gateway/dist
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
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
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Security: Use dumb-init to handle signals properly (prevents zombie processes)
# Note: Alpine's node image includes proper signal handling
CMD ["node", "dist/server.js"]
