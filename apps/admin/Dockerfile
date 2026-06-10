# syntax=docker/dockerfile:1.7
# Build context is the monorepo root.
# Build: docker build -f apps/admin/Dockerfile -t findit-mm-admin .

ARG NODE_VERSION=22-alpine

# 1. Prune
FROM node:${NODE_VERSION} AS pruner
RUN apk add --no-cache libc6-compat && corepack enable
WORKDIR /app
COPY . .
RUN pnpm dlx turbo@2.9.11 prune @findit-mm/admin --docker

# 2. Install
FROM node:${NODE_VERSION} AS installer
RUN apk add --no-cache libc6-compat && corepack enable
WORKDIR /app
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile

# 3. Build
FROM node:${NODE_VERSION} AS builder
RUN apk add --no-cache libc6-compat && corepack enable
WORKDIR /app
COPY --from=installer /app/ .
COPY --from=pruner /app/out/full/ .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm turbo run build --filter=@findit-mm/admin

# 4. Runtime — Next.js standalone output
FROM node:${NODE_VERSION} AS runner
RUN apk add --no-cache libc6-compat tini
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs
# Standalone output is rooted at the monorepo root; server.js is at apps/admin/server.js
COPY --from=builder --chown=nextjs:nodejs /app/apps/admin/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/admin/public ./apps/admin/public
USER nextjs
EXPOSE 3001
ENV PORT=3001
ENV HOSTNAME=0.0.0.0
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "apps/admin/server.js"]
