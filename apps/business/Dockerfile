# syntax=docker/dockerfile:1.7
# Build context is the monorepo root.
# Build: docker build -f apps/business/Dockerfile -t findit-mm-business .

ARG NODE_VERSION=22-alpine

# 1. Prune
FROM node:${NODE_VERSION} AS pruner
RUN apk add --no-cache libc6-compat && corepack enable
WORKDIR /app
COPY . .
RUN pnpm dlx turbo@2.9.11 prune @findit-mm/business --docker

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
RUN pnpm turbo run build --filter=@findit-mm/business

# 4. Runtime — Next.js standalone output
FROM node:${NODE_VERSION} AS runner
RUN apk add --no-cache libc6-compat tini
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs
COPY --from=builder --chown=nextjs:nodejs /app/apps/business/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/business/.next/static ./apps/business/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/business/public ./apps/business/public
USER nextjs
EXPOSE 3002
ENV PORT=3002
ENV HOSTNAME=0.0.0.0
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "apps/business/server.js"]
