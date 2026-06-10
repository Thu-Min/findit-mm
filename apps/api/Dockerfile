# syntax=docker/dockerfile:1.7
# Build context is the monorepo root.
# Build: docker build -f apps/api/Dockerfile -t findit-mm-api .

ARG NODE_VERSION=22-alpine

# 1. Prune the monorepo to only what @findit-mm/api needs
FROM node:${NODE_VERSION} AS pruner
RUN apk add --no-cache libc6-compat && corepack enable
WORKDIR /app
COPY . .
RUN pnpm dlx turbo@2.9.11 prune @findit-mm/api --docker

# 2. Install deps using the pruned lockfile
FROM node:${NODE_VERSION} AS installer
RUN apk add --no-cache libc6-compat python3 make g++ && corepack enable
WORKDIR /app
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile

# 3. Build the API
FROM node:${NODE_VERSION} AS builder
RUN apk add --no-cache libc6-compat && corepack enable
WORKDIR /app
COPY --from=installer /app/ .
COPY --from=pruner /app/out/full/ .
RUN pnpm turbo run build --filter=@findit-mm/api

# 4. Minimal runtime
FROM node:${NODE_VERSION} AS runner
RUN apk add --no-cache libc6-compat tini
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S nodejs && adduser -S nestjs -G nodejs
COPY --from=builder --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/package.json ./apps/api/package.json
USER nestjs
EXPOSE 3000
ENV PORT=3000
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "apps/api/dist/main"]
