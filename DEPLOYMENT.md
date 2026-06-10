# FindIt MM — Deployment Plan

This is the actionable plan for the deployment sketched in ARCHITECTURE.md §11. Executing it should be mechanical: each phase has a checklist and the exact artifacts (workflow YAML, compose file, Caddyfile) to commit or place on the server.

Target topology, per the spec:

```
api.finditm.com       → NestJS API           (container, port 3000)
admin.finditm.com     → Admin Dashboard      (container, port 3001)
business.finditm.com  → Business Dashboard   (container, port 3002)

One EC2 t3.small runs all three containers + Caddy. RDS runs Postgres 16.
Mobile app ships separately via Expo EAS.
```

Decisions this plan makes that the spec left open:

- **Caddy** over Nginx — automatic HTTPS removes certbot from the runbook.
- **`compose.prod.yml` is standalone**, not an overlay merged with `docker-compose.yml`. The dev compose file publishes app ports to the host and bundles a Postgres container; port mappings cannot be removed by an overlay merge, and production must not run its own Postgres. A separate file is simpler and safer.
- **Migrations run as a one-shot compose service** using the API image, *before* the new API container starts. This requires a small Dockerfile addition (Phase 3) because the current runtime image carries `drizzle-kit` in `node_modules` but not `drizzle.config.ts` or the migrations folder.
- **Logs go to Docker's `json-file` driver with rotation**, not files on disk (ARCHITECTURE.md §13 predates the containerized runtime).

---

## Phase 1 — CI (GitHub Actions)

No `.github/` exists today. Create `.github/workflows/ci.yml` with three jobs sharing the pnpm store cache and a Turbo cache:

| Job | Runs | Needs |
|---|---|---|
| `lint-typecheck` | `turbo run lint typecheck` | — |
| `test` | unit tests + API integration tests against a Postgres 16 service container | — |
| `build` | `turbo run build` for all apps | — |

Triggers: every pull request, and pushes to `main`. Jobs are independent and run in parallel.

### Checklist

- [ ] Add `lint` and `typecheck` scripts to `apps/api`, `apps/admin`, and `apps/business` — the `turbo.json` tasks exist, but today only `apps/mobile` defines `typecheck` and no app defines `lint`. Until then the job is a near no-op and real type checking happens in `build` (nest/next run tsc).
- [ ] Commit `.github/workflows/ci.yml` (below).
- [ ] Branch-protect `main`: require all three CI jobs green before merge.
- [ ] Verify a PR run completes in under ~10 minutes; tune Turbo cache keys if not.

### `.github/workflows/ci.yml`

```yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

env:
  TURBO_TELEMETRY_DISABLED: "1"
  NEXT_TELEMETRY_DISABLED: "1"

jobs:
  lint-typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4 # reads the pinned version from packageManager
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - uses: actions/cache@v4
        with:
          path: .turbo
          key: turbo-lint-${{ runner.os }}-${{ github.sha }}
          restore-keys: turbo-lint-${{ runner.os }}-
      - run: pnpm turbo run lint typecheck --cache-dir=.turbo

  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_USER: finditmm
          POSTGRES_PASSWORD: finditmm
          POSTGRES_DB: finditmm_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U finditmm -d finditmm_test"
          --health-interval 5s
          --health-timeout 5s
          --health-retries 10
    env:
      # drizzle-kit migrate reads DATABASE_URL; the integration suite reads
      # DATABASE_URL_TEST (ARCHITECTURE.md §10). Both point at the service container.
      DATABASE_URL: postgresql://finditmm:finditmm@localhost:5432/finditmm_test
      DATABASE_URL_TEST: postgresql://finditmm:finditmm@localhost:5432/finditmm_test
      JWT_SECRET: ci-only-jwt-secret
      JWT_REFRESH_SECRET: ci-only-jwt-refresh-secret
      NODE_ENV: test
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - uses: actions/cache@v4
        with:
          path: .turbo
          key: turbo-test-${{ runner.os }}-${{ github.sha }}
          restore-keys: turbo-test-${{ runner.os }}-
      - name: Migrate test database
        run: pnpm --filter @findit-mm/api db:migrate
      - name: Unit tests
        run: pnpm turbo run test --cache-dir=.turbo
      - name: Integration tests
        run: pnpm --filter @findit-mm/api test:e2e

  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - uses: actions/cache@v4
        with:
          path: .turbo
          key: turbo-build-${{ runner.os }}-${{ github.sha }}
          restore-keys: turbo-build-${{ runner.os }}-
      - run: pnpm turbo run build --cache-dir=.turbo
```

Maestro E2E flows are **not** in CI for MVP — they need a simulator. They run locally before release (see go-live checklist).

---

## Phase 2 — Infrastructure Provisioning (AWS)

One region close to Myanmar: `ap-southeast-1` (Singapore).

### EC2 runbook

- [ ] Launch **t3.small**, Ubuntu 24.04 LTS, 30 GB gp3 root volume.
- [ ] Security group `finditmm-app`:

| Direction | Port | Source | Why |
|---|---|---|---|
| Inbound | 80 | 0.0.0.0/0 | HTTP → Caddy (redirects to HTTPS, serves ACME challenges) |
| Inbound | 443 | 0.0.0.0/0 (TCP + UDP) | HTTPS (UDP for HTTP/3) |
| Inbound | 22 | your IP / office CIDR only | SSH + CD deploys |
| Outbound | all | 0.0.0.0/0 | pulls from GHCR, RDS, Resend |

- [ ] Allocate an **Elastic IP** and associate it with the instance.
- [ ] Install Docker Engine + Compose plugin (`https://docs.docker.com/engine/install/ubuntu/`), add the deploy user to the `docker` group.
- [ ] Create `/opt/findit-mm/` to hold `compose.prod.yml`, `Caddyfile`, and the env file.
- [ ] Create a dedicated SSH keypair for CI deploys; put the public key in `~/.ssh/authorized_keys`, the private key in the GitHub repo secret `DEPLOY_SSH_KEY`.
- [ ] `docker login ghcr.io` on the server with a read-only classic PAT (`read:packages`), stored only on the server.

### RDS runbook

- [ ] Create **db.t3.micro**, PostgreSQL 16, 20 GB gp3, single-AZ (MVP), automated backups 7 days, deletion protection ON, **not publicly accessible**.
- [ ] Security group `finditmm-db`: inbound 5432 **from the `finditmm-app` security group only**. No other rules.
- [ ] Initial database `finditmm`, master user `finditmm`, generated password → goes in the server env file (Phase 3).
- [ ] Note the endpoint hostname for `DATABASE_URL`.

### DNS

- [ ] A records, TTL 300, all pointing at the Elastic IP:
  - `api.finditm.com`
  - `admin.finditm.com`
  - `business.finditm.com`
- [ ] Verify resolution before first `docker compose up` — Caddy needs working DNS to obtain certificates.

---

## Phase 3 — Production Runtime (compose.prod.yml)

Production runs four containers: `api`, `admin`, `business`, `caddy`. **No Postgres container** — `DATABASE_URL` points at RDS. Images are pulled from GHCR, never built on the server.

### Dockerfile prerequisite (one-time change)

The API runtime image already contains `drizzle-kit` (dev dependencies are installed in the `installer` stage and `node_modules` is copied wholesale), but **not** the drizzle config or migration files, so migrations cannot run from the image as built today. Add to the `runner` stage of `apps/api/Dockerfile`:

```dockerfile
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/drizzle.config.ts ./apps/api/drizzle.config.ts
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/src/database/migrations ./apps/api/src/database/migrations
```

(`drizzle-kit migrate` needs only the config, the `out` folder, and `DATABASE_URL` — the schema source path in the config is only read by `generate`.) Note the runner image has no `pnpm` (corepack is not enabled there), so the migration command invokes the binary directly: `node_modules/.bin/drizzle-kit migrate`.

### Checklist

- [ ] Apply the Dockerfile addition above.
- [ ] Place `/opt/findit-mm/compose.prod.yml` (below) and `/opt/findit-mm/.env.api` on the server; `chmod 600 .env.api`.
- [ ] First start: `docker compose -f compose.prod.yml run --rm migrate`, then `docker compose -f compose.prod.yml up -d`.
- [ ] Verify from a laptop: `curl https://api.finditm.com/api/health` returns `{"status":"ok","database":"connected"}`.

### `/opt/findit-mm/.env.api` (chmod 600)

```bash
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://finditmm:<rds-password>@<rds-endpoint>:5432/finditmm
JWT_SECRET=<openssl rand -base64 48>
JWT_REFRESH_SECRET=<openssl rand -base64 48>
RESEND_API_KEY=<re_live_key>
EMAIL_FROM=noreply@finditm.com
CORS_ORIGINS=https://admin.finditm.com,https://business.finditm.com
```

### `/opt/findit-mm/compose.prod.yml`

```yaml
# Production runtime. Standalone — do NOT merge with the repo's docker-compose.yml.
# Deploy:   IMAGE_TAG=<git-sha> docker compose -f compose.prod.yml pull
#           IMAGE_TAG=<git-sha> docker compose -f compose.prod.yml run --rm migrate
#           IMAGE_TAG=<git-sha> docker compose -f compose.prod.yml up -d

x-logging: &logging
  logging:
    driver: json-file
    options:
      max-size: "10m"
      max-file: "5"

services:
  api:
    image: ghcr.io/<org>/findit-mm-api:${IMAGE_TAG:-latest}
    env_file: /opt/findit-mm/.env.api
    restart: unless-stopped
    <<: *logging
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/health"]
      interval: 10s
      timeout: 5s
      retries: 5

  # One-shot migration runner. Same image as the API; never starts with `up`.
  migrate:
    image: ghcr.io/<org>/findit-mm-api:${IMAGE_TAG:-latest}
    env_file: /opt/findit-mm/.env.api
    profiles: ["tools"]
    working_dir: /app/apps/api
    command: ["node_modules/.bin/drizzle-kit", "migrate"]
    restart: "no"

  admin:
    image: ghcr.io/<org>/findit-mm-admin:${IMAGE_TAG:-latest}
    environment:
      NODE_ENV: production
      PORT: "3001"
      HOSTNAME: 0.0.0.0
      # Consumed server-side (BFF proxy) — internal compose-network URL, not the public one.
      NEXT_PUBLIC_API_URL: http://api:3000
    restart: unless-stopped
    <<: *logging
    depends_on:
      api:
        condition: service_healthy

  business:
    image: ghcr.io/<org>/findit-mm-business:${IMAGE_TAG:-latest}
    environment:
      NODE_ENV: production
      PORT: "3002"
      HOSTNAME: 0.0.0.0
      NEXT_PUBLIC_API_URL: http://api:3000
    restart: unless-stopped
    <<: *logging
    depends_on:
      api:
        condition: service_healthy

  caddy:
    image: caddy:2-alpine
    ports:
      - "80:80"
      - "443:443"
      - "443:443/udp"
    volumes:
      - /opt/findit-mm/Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
      - caddy-config:/config
    restart: unless-stopped
    <<: *logging
    depends_on:
      - api
      - admin
      - business

volumes:
  caddy-data:
  caddy-config:
```

Only Caddy publishes host ports. The app containers are reachable solely on the compose network — the dev compose file's `3000–3002` host mappings deliberately do not exist here.

---

## Phase 4 — Reverse Proxy (Caddy)

Caddy terminates TLS for all three subdomains with automatic Let's Encrypt certificates. Active health checks take a backend out of rotation (and surface failures in Caddy's logs) if it stops answering.

### `/opt/findit-mm/Caddyfile`

```caddy
{
	email ops@finditm.com
}

api.finditm.com {
	encode gzip
	reverse_proxy api:3000 {
		health_uri /api/health
		health_interval 30s
	}
}

admin.finditm.com {
	encode gzip
	reverse_proxy admin:3001 {
		health_uri /healthz
		health_interval 30s
	}
}

business.finditm.com {
	encode gzip
	reverse_proxy business:3002 {
		health_uri /healthz
		health_interval 30s
	}
}
```

### Checklist

- [ ] Place the Caddyfile, `docker compose -f compose.prod.yml up -d caddy`.
- [ ] Confirm certificates issued: `docker compose -f compose.prod.yml logs caddy | grep -i "certificate obtained"`.
- [ ] `curl -I https://api.finditm.com/api/health` → 200 over HTTPS; `curl -I http://api.finditm.com/...` → 308 redirect to HTTPS.

---

## Phase 5 — CD (build, push, deploy, rollback)

Create `.github/workflows/deploy.yml`. On push to `main` (after CI passes via branch protection), it builds the three images, pushes them to GHCR tagged with the git SHA and `latest`, then deploys over SSH: pull → migrate → `up -d` → smoke check. `workflow_dispatch` with an `image_tag` input doubles as the rollback lever.

### Checklist

- [ ] Repo secrets: `DEPLOY_SSH_KEY` (private key from Phase 2), `DEPLOY_HOST` (Elastic IP), `DEPLOY_USER`.
- [ ] Commit `.github/workflows/deploy.yml` (below).
- [ ] Run one manual deploy via `workflow_dispatch` and verify smoke checks pass.
- [ ] Rehearse the rollback procedure once before go-live.

### `.github/workflows/deploy.yml`

```yaml
name: Deploy

on:
  push:
    branches: [main]
  workflow_dispatch:
    inputs:
      image_tag:
        description: "Existing image tag to deploy (rollback). Empty = build HEAD."
        required: false

concurrency:
  group: deploy-production
  cancel-in-progress: false

permissions:
  contents: read
  packages: write

jobs:
  build-push:
    if: ${{ github.event.inputs.image_tag == '' || github.event_name == 'push' }}
    runs-on: ubuntu-latest
    strategy:
      matrix:
        app: [api, admin, business]
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          context: .
          file: apps/${{ matrix.app }}/Dockerfile
          push: true
          tags: |
            ghcr.io/${{ github.repository_owner }}/findit-mm-${{ matrix.app }}:${{ github.sha }}
            ghcr.io/${{ github.repository_owner }}/findit-mm-${{ matrix.app }}:latest
          cache-from: type=gha,scope=${{ matrix.app }}
          cache-to: type=gha,scope=${{ matrix.app }},mode=max

  deploy:
    runs-on: ubuntu-latest
    needs: [build-push]
    if: ${{ always() && (needs.build-push.result == 'success' || needs.build-push.result == 'skipped') }}
    steps:
      - name: Deploy over SSH
        uses: appleboy/ssh-action@v1
        env:
          IMAGE_TAG: ${{ github.event.inputs.image_tag || github.sha }}
        with:
          host: ${{ secrets.DEPLOY_HOST }}
          username: ${{ secrets.DEPLOY_USER }}
          key: ${{ secrets.DEPLOY_SSH_KEY }}
          envs: IMAGE_TAG
          script: |
            set -euo pipefail
            cd /opt/findit-mm
            export IMAGE_TAG
            docker compose -f compose.prod.yml pull
            docker compose -f compose.prod.yml run --rm migrate
            docker compose -f compose.prod.yml up -d
            sleep 10
            curl -fsS https://api.finditm.com/api/health
            curl -fsS https://admin.finditm.com/healthz
            curl -fsS https://business.finditm.com/healthz
            docker image prune -f
```

Migrations run **before** `up -d` swaps the API container, so a new API never starts against an old schema. The brief window where the old API runs against a newly migrated schema is acceptable for MVP if migrations stay additive (add columns/tables first, drop in a later release).

### Rollback procedure (manual)

1. Find the last good SHA: `gh run list --workflow=Deploy` or the GHCR package page.
2. Actions → Deploy → **Run workflow** → set `image_tag` to that SHA. The build job is skipped; the deploy job re-pins all three services to the old images.
3. If the bad release included a migration, roll **forward** with a corrective migration instead — drizzle-kit has no automatic down-migrations, and the AuditLog/data-integrity rules (ARCHITECTURE.md §5) make destructive reversals unacceptable.
4. Verify the three smoke URLs.

---

## Phase 6 — Mobile (Expo EAS)

`apps/mobile` has no `eas.json` today; `app.json` already defines `com.finditm.app` for both stores. The API URL is baked into the JS bundle at build time from `EXPO_PUBLIC_API_URL`, so each profile pins it explicitly.

### Checklist

- [ ] `npm i -g eas-cli && eas login` (Expo account), `eas init` to link the project ID into `app.json`.
- [ ] Commit `apps/mobile/eas.json` (below).
- [ ] Apple Developer Program ($99/yr) + App Store Connect app for `com.finditm.app`.
- [ ] Google Play Console ($25 one-time) + app for `com.finditm.app`; create a service-account JSON for `eas submit`.
- [ ] Store assets (blockers for submission):
  - [ ] App icon 1024×1024 PNG, no alpha (iOS requirement)
  - [ ] Android adaptive icon (foreground layer + background color)
  - [ ] Splash screen image
  - [ ] Screenshots: iPhone 6.9" and 6.5" (App Store); phone + 7"/10" tablet, plus 1024×500 feature graphic (Play Store)
  - [ ] Privacy policy URL (required by both stores) — host at `https://finditm.com/privacy`
  - [ ] Store listing copy (short + full description), App Privacy / Data safety declarations (account email collected)
- [ ] Build + submit:

```bash
cd apps/mobile
eas build --profile preview --platform all      # internal QA against production API
eas build --profile production --platform all
eas submit --platform ios --latest
eas submit --platform android --latest          # lands on the internal track first
```

- [ ] Run the Maestro suite (`pnpm --filter @findit-mm/mobile test:e2e`) against the preview build before submitting.

### `apps/mobile/eas.json`

```json
{
  "cli": {
    "version": ">= 13.0.0",
    "appVersionSource": "remote"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "env": {
        "EXPO_PUBLIC_API_URL": "http://192.168.1.10:3000"
      }
    },
    "preview": {
      "distribution": "internal",
      "env": {
        "EXPO_PUBLIC_API_URL": "https://api.finditm.com"
      }
    },
    "production": {
      "autoIncrement": true,
      "env": {
        "EXPO_PUBLIC_API_URL": "https://api.finditm.com"
      }
    }
  },
  "submit": {
    "production": {
      "ios": {
        "ascAppId": "<app-store-connect-app-id>"
      },
      "android": {
        "serviceAccountKeyPath": "./play-service-account.json",
        "track": "internal"
      }
    }
  }
}
```

(Adjust the `development` profile's LAN IP per developer machine; it is only for dev-client builds.)

---

## Phase 7 — Observability

Per ARCHITECTURE.md §13: uptime monitoring plus manual log review. No external error-tracking service for MVP.

### Checklist

- [ ] UptimeRobot (free tier), three HTTP monitors at 1-minute interval, alerting to ops email:
  - `https://api.finditm.com/api/health` — keyword monitor on `"database": "connected"` (the endpoint returns 200 with `"degraded"` when the DB is down, so a plain status check is not enough)
  - `https://admin.finditm.com/healthz`
  - `https://business.finditm.com/healthz`
- [ ] Logs: all containers log to stdout; `compose.prod.yml` already pins the `json-file` driver with `max-size: 10m`, `max-file: 5` per service (~50 MB cap per container). Caddy access logs cover request-level visibility for the dashboards.
- [ ] Manual review cadence:
  - After every deploy: `docker compose -f compose.prod.yml logs --since 15m api`
  - Weekly: `docker compose -f compose.prod.yml logs --since 168h api | grep -E "ERROR|WARN"` — pay attention to auth failures (potential attack indicator, §13) and 5xx from the global exception filter
  - Weekly: spot-check the AuditLog screen in the admin dashboard against expectations

---

## Estimated Cost

From ARCHITECTURE.md §11, with the additions this plan introduces:

| Service | Monthly |
|---|---|
| EC2 t3.small | ~$15–18 |
| RDS db.t3.micro | ~$15–20 |
| Data transfer | ~$2–5 |
| GHCR (private images) | $0 within free tier |
| Caddy / Let's Encrypt | $0 |
| UptimeRobot | $0 (free tier) |
| Resend | $0 (free tier, 3k emails/mo) |
| Expo EAS | $0 (free tier) — upgrade if build queue hurts |
| **Total** | **~$35–45** |

One-time: Apple Developer $99/yr, Google Play $25.

---

## Go-Live Checklist

- [ ] Phases 1–5 complete; one full deploy + one rollback rehearsal done.
- [ ] **DNS** — three A records resolve to the Elastic IP; certificates issued for all three subdomains.
- [ ] **Resend domain verification** — add the SPF/DKIM records Resend issues for `finditm.com`, verify, and confirm `noreply@finditm.com` delivers (send a real OTP). Until verified, production OTP emails will not send.
- [ ] **Migrate + seed production** — `docker compose -f compose.prod.yml run --rm migrate`, then seed via a one-off run of the API image is not possible (the seed script is TypeScript source, not in the image); run the seed from a workstation against RDS through an SSH tunnel: `ssh -L 5433:<rds-endpoint>:5432 <ec2>` then `DATABASE_URL=postgresql://finditmm:<pw>@localhost:5433/finditmm pnpm db:seed`.
- [ ] **First admin** — the seed creates `admin@finditm.com` (ARCHITECTURE.md §6: first admin via seed, never via registration). Confirm the mailbox exists and can receive OTP, then log in to the admin dashboard and invite real admin accounts (each invite is audit-logged).
- [ ] **Production data** — load the launch dataset (target: 100–300 seeded businesses in 2–3 Yangon townships, per PRFAQ §11).
- [ ] **Smoke checks** —
  - `curl https://api.finditm.com/api/health` → `{"status":"ok","database":"connected"}`
  - `curl https://admin.finditm.com/healthz` and `curl https://business.finditm.com/healthz` → `{"status":"ok"}`
  - Maestro smoke flow against a preview build pointed at production: `pnpm --filter @findit-mm/mobile test:smoke`
- [ ] **UptimeRobot** monitors green for 24h before announcing.
- [ ] App Store / Play Store submissions approved (Phase 6) — or web dashboards launch first and mobile follows.
