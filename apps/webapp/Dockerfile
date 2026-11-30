# Build stage
FROM node:26-alpine AS builder

# Install pnpm
RUN corepack enable && for i in 1 2 3 4 5; do corepack prepare pnpm@9.15.9 --activate && break || { echo "corepack attempt $i failed; retrying in 5s"; sleep 5; }; done

WORKDIR /app

# Copy package files, npm config, and root tsconfig (extended by shared)
COPY .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY apps/webapp/package.json ./apps/webapp/
COPY packages/shared/package.json ./packages/shared/
# Include remaining workspace package.json files for pnpm lockfile compatibility
COPY apps/api-gateway/package.json ./apps/api-gateway/
COPY packages/connectors/package.json ./packages/connectors/
COPY packages/plugins/package.json ./packages/plugins/

# Install dependencies (cache pnpm store between builds)
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# Copy source code (only webapp and shared needed)
COPY apps/webapp/ ./apps/webapp/
COPY packages/shared/ ./packages/shared/

# Cap Node's heap so the build doesn't OOM on small (e.g. 6 GB) build hosts.
ENV NODE_OPTIONS=--max-old-space-size=3072

# Build shared package
WORKDIR /app/packages/shared
RUN pnpm build

# Build webapp
WORKDIR /app/apps/webapp

# Build argument for API URL
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL

RUN pnpm build

# Production stage - nginx
FROM nginx:alpine AS runner

# Copy nginx config
COPY apps/webapp/nginx.conf /etc/nginx/conf.d/default.conf

# Copy built assets
COPY --from=builder /app/apps/webapp/dist /usr/share/nginx/html

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:80/ || exit 1

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
