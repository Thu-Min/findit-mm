# FindIt MM

FindIt MM is a trust-focused local services discovery platform for Myanmar. People currently find services (mobile repair, clinics, salons, home services) through Facebook and word-of-mouth — systems vulnerable to fake reviews and misinformation. FindIt MM combines verified user reviews, township-based discovery, transparent moderation, and immutable feedback (businesses cannot delete reviews) so users can answer the question that actually matters: *"Which service can I trust?"* See [PRFAQ.md](./PRFAQ.md) for the full product narrative and [ARCHITECTURE.md](./ARCHITECTURE.md) for the system spec.

## Monorepo Layout

pnpm workspace + Turborepo. Three frontends, one API gateway, shared packages.

| Path | What it is | Port |
|---|---|---|
| `apps/api` | NestJS 11 + Drizzle ORM + PostgreSQL — the single gateway to the database | 3000 |
| `apps/admin` | Admin Dashboard (Next.js) — moderation, platform data, audit log | 3001 |
| `apps/business` | Business Dashboard (Next.js) — listing management, review responses, claims | 3002 |
| `apps/mobile` | User-facing app (Expo + React Native + expo-router) | 8081 (Metro) |
| `packages/types` | Shared request/response and entity types — the API contract | — |
| `packages/ui` | Shared UI primitives for the two dashboards | — |

## Prerequisites

- **Node 22** (the Docker images and `@types/node` are pinned to 22)
- **pnpm 9+** — the repo pins `pnpm@10.12.1` via the `packageManager` field, so `corepack enable` gets you the exact version
- **Docker** (with Compose v2) — for local Postgres and the container verification flow
- Mobile only: **Xcode iOS Simulator or Android Emulator**, and **Maestro** for E2E tests (`brew install mobile-dev-inc/tap/maestro`)

## Local Setup

Run these in order from the repo root.

```bash
# 1. Install dependencies
pnpm install

# 2. Start Postgres
docker compose up -d postgres
```

> **Note:** `docker-compose.yml` does **not** expose the Postgres port to the host by
> default — containers reach it at `postgres:5432` on the compose network, but your
> host-run API cannot. Uncomment the `ports: ["55432:5432"]` lines under the
> `postgres` service first (or run your own local Postgres on 5432 and adjust
> `DATABASE_URL` accordingly). Credentials are `finditmm` / `finditmm`, database `finditmm`.

```bash
# 3. Create .env files from the examples
cp apps/api/.env.example apps/api/.env
cp apps/admin/.env.example apps/admin/.env
cp apps/business/.env.example apps/business/.env
cp apps/mobile/.env.example apps/mobile/.env

# In apps/api/.env, point DATABASE_URL at the compose Postgres:
#   DATABASE_URL=postgresql://finditmm:finditmm@localhost:55432/finditmm

# 4. Run migrations (drizzle-kit reads apps/api/.env automatically)
pnpm db:migrate

# 5. Seed baseline data — first admin, cities, townships, categories, services
#    (the seed script reads the shell env, not .env, so pass DATABASE_URL inline)
DATABASE_URL=postgresql://finditmm:finditmm@localhost:55432/finditmm pnpm db:seed

# 6. Start everything (or pick individual apps)
pnpm dev              # all apps via turbo
pnpm dev:api          # API            → http://localhost:3000
pnpm dev:admin        # Admin          → http://localhost:3001
pnpm dev:business     # Business       → http://localhost:3002
pnpm dev:mobile       # Expo dev server
```

## Logging In Locally

Auth is email OTP (no passwords). When `RESEND_API_KEY` is **unset** — the default in `.env.example` — no email is sent; instead the API logs the OTP to its console:

```
WARN [EmailService] [DEV EMAIL] To: admin@finditm.com | Subject: Your FindIt MM verification code
WARN [EmailService] [DEV EMAIL BODY] Your FindIt MM verification code is: 123456. ...
```

Dev login flow:

1. Open a dashboard (or the mobile app) and enter an email — the seed creates `admin@finditm.com` with the `ADMIN` role.
2. Watch the API console for the `[DEV EMAIL]` line and copy the 6-digit code.
3. Enter the code. You're in.

OTP rules: 6 digits, expires in 10 minutes, frozen after 5 wrong attempts, max 3 requests per email per 15 minutes.

## Mobile Development

```bash
pnpm dev:mobile        # runs `expo start` — press i for iOS Simulator, a for Android
```

The app requires `EXPO_PUBLIC_API_URL` (it throws at startup if missing — set it in `apps/mobile/.env`). `http://localhost:3000` works for the iOS Simulator; use `http://10.0.2.2:3000` for the Android Emulator, or your machine's LAN IP for a physical device.

## Testing

```bash
pnpm test                                    # unit tests (turbo, all apps)
pnpm --filter @findit-mm/api test:e2e        # API integration tests
pnpm --filter @findit-mm/mobile test:smoke   # Maestro smoke test (simulator must be running)
pnpm --filter @findit-mm/mobile test:e2e     # all Maestro flows
```

Integration tests run against a separate database. Create it once and set `DATABASE_URL_TEST` in `apps/api/.env`:

```bash
docker compose exec postgres createdb -U finditmm finditmm_test
```

Maestro flows and conventions live in [`apps/mobile/.maestro/README.md`](./apps/mobile/.maestro/README.md).

## Docker Compose Verification

Builds and runs the three Dockerized apps + Postgres exactly as they'd run in production (multi-stage `turbo prune` builds, Next.js standalone output):

```bash
docker compose build
docker compose up -d
curl http://localhost:3000/api/health    # → { "status": "ok", "database": "connected" }
curl http://localhost:3001/healthz       # → { "status": "ok" }
curl http://localhost:3002/healthz       # → { "status": "ok" }
```

The health endpoints pass on an empty database, but data endpoints need the schema: with the Postgres port exposed (see setup note above), run `pnpm db:migrate` and `pnpm db:seed` against `localhost:55432` as in Local Setup, then exercise the apps. Tear down with `docker compose down` (add `-v` to drop the data volume).

## Further Reading

- [ARCHITECTURE.md](./ARCHITECTURE.md) — the spec. Read it before writing code; it wins all arguments.
- [DEPLOYMENT.md](./DEPLOYMENT.md) — the CI/CD and production deployment plan (AWS EC2 + RDS, Caddy, GHCR, EAS).
- [PRFAQ.md](./PRFAQ.md) — product scope, MVP boundaries, and what we deliberately do not build.
