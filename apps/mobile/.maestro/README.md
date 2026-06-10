# Maestro E2E Tests

End-to-end UI tests for the FindIt MM mobile app. These tests drive a real simulator/device, simulating actual user interactions.

> **Status:** all four flows are written against the real screen code (selectors taken from `app/login.tsx`, `app/(app)/index.tsx`, `app/(app)/business/[id]/*`, `src/components/*`) but have **not yet been executed** — no simulator was available when they were authored. Expect to validate them once with `maestro studio` and adjust selectors if a platform renders text differently.

## What tests live here

Per our testing strategy (ARCHITECTURE.md §10), Maestro covers the mobile-representable parts of the 3 critical user journeys, plus a smoke test:

| Flow | Covers on mobile | Deferred to API integration suite |
| --- | --- | --- |
| `00-smoke.yaml` | App launches, login screen renders | — |
| `01-search-and-review.yaml` | Full journey: OTP login → search → business detail → write 5★ review → review visible | — |
| `02-claim-business.yaml` | Business public profile (the thing being claimed) renders completely. The mobile app has **no claim UI** — claiming is dashboard-only. | Claim submission (business dashboard), admin approval, ownership/verification transitions |
| `03-moderate-review.yaml` | User reports a review via ReportForm and sees the confirmation | Admin hides the review, review disappears from public API responses |

## Prerequisites

1. **API running with seeded data** — the flows assert against the deterministic seed dataset (PRNG seed 1968):
   ```bash
   pnpm --filter api db:seed     # or: cd apps/api && pnpm db:seed
   pnpm dev:api
   ```
   The simulator must be able to reach the API: check `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` (use your LAN IP for a physical device, `http://localhost:3000` for the iOS simulator).
2. **Maestro CLI** — `brew install mobile-dev-inc/tap/maestro`
3. **iOS Simulator or Android Emulator** running, with either:
   - a **development build** installed (`appId: com.finditm.app`) — what the flows assume, or
   - **Expo Go** — see the adaptation note below.
4. **Postgres access** for the OTP-pinning helper (see next section): either `psql "$DATABASE_URL"` locally or `docker compose exec postgres psql -U finditmm -d finditmm` for the compose stack.

## The OTP problem (and the `MAESTRO_OTP` convention)

Login is email + 6-digit OTP. **The API has no test-OTP backdoor**: `OtpService.createOtp()` (apps/api/src/modules/auth/otp.service.ts) stores a random code, and in dev the "email" is only logged to the API console — which Maestro cannot read.

Convention used by all journey flows:

- Each flow types `${MAESTRO_OTP}` into the code field (defaults are defined in each flow's `env:` block; `-e` flags on the CLI override them).
- Pre-seeding an OTP row does **not** work: tapping "Send code" expires every ACTIVE row for that email before inserting a fresh random one.
- So while the flow runs, a helper loop **pins** the ACTIVE OTP row for the test email to the known code:

```bash
#!/usr/bin/env bash
# run-flow-with-otp.sh <flow-file> <email>
FLOW="$1"
EMAIL="$2"
OTP="123456"
PSQL='psql "$DATABASE_URL"'   # or: docker compose exec -T postgres psql -U finditmm -d finditmm

( for _ in $(seq 1 180); do
    eval $PSQL -c "\"UPDATE otp_verifications SET code='${OTP}' WHERE email='${EMAIL}' AND status='ACTIVE';\"" >/dev/null 2>&1
    sleep 1
  done ) &
PIN_PID=$!

maestro test "$FLOW" -e MAESTRO_EMAIL="$EMAIL" -e MAESTRO_OTP="$OTP"
STATUS=$?
kill $PIN_PID 2>/dev/null
exit $STATUS
```

The flows also insert a short `waitForAnimationToEnd` pause between typing the code and tapping "Verify & continue" so the pin loop has time to stamp the freshly created row.

Users are created on first OTP verification with `emailVerified: true`, so the test accounts can post reviews immediately. Default emails (one per flow, so their reviews never collide):

- `01` → `maestro.user@example.com`
- `02` → `maestro.owner@example.com`
- `03` → `maestro.moderator@example.com`

## Running

```bash
# Single flow (save the OTP helper snippet above as run-flow-with-otp.sh first)
./run-flow-with-otp.sh apps/mobile/.maestro/01-search-and-review.yaml maestro.user@example.com

# Or directly, if you manage the OTP pinning yourself
maestro test apps/mobile/.maestro/01-search-and-review.yaml \
  -e MAESTRO_EMAIL=maestro.user@example.com -e MAESTRO_OTP=123456

# Smoke test needs no OTP
maestro test apps/mobile/.maestro/00-smoke.yaml

# Interactive selector debugging
maestro studio
```

`maestro test .maestro/` (whole directory) works only if the OTP pin loop covers every flow's email — pin all three emails, or run flows one at a time.

### Re-runs

Two server-side rules block naive re-runs with the same email:

- a user can review a given business only **once** (`REVIEW_ALREADY_EXISTS`),
- repeat reports are rate-limited (HTTP 429).

Either pass a fresh `-e MAESTRO_EMAIL=...` per run, or clean up between runs:

```sql
DELETE FROM reports  WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'maestro.%@example.com');
DELETE FROM reviews  WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'maestro.%@example.com');
DELETE FROM otp_verifications WHERE email LIKE 'maestro.%@example.com';
DELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'maestro.%@example.com');
DELETE FROM users    WHERE email LIKE 'maestro.%@example.com';
```

(Note: deleting a review leaves the business's denormalized `average_rating`/`review_count` stale until the next aggregate update — harmless for these flows, which never assert exact rating numbers.)

### Expo Go vs development build

The flows assume a development/EAS build (`appId: com.finditm.app`, `launchApp` with `clearState: true` to guarantee a logged-out start). For Expo Go:

1. Replace the `launchApp` block with `- openLink: exp://127.0.0.1:8081`.
2. Remove `clearState` (it would wipe Expo Go itself) and make sure the app is signed out first (Profile → Sign out).

## Selector strategy

The app defines **no `testID` props**, so the flows use visible text from the actual screen code:

- screen titles from `app/(app)/_layout.tsx` ("Find a business", "Report review", …),
- field placeholders ("you@example.com", "123456", "Search by service or business name", "What was the experience like?"),
- button labels ("Send code", "Verify & continue", "Post review", "Submit report", "Report this review"),
- native alert title/buttons ("Review posted", "Report submitted", "OK").

Seeded business names are deterministic but generated, so flows search for `House` (guaranteed by the Restaurant/Tailoring name suffixes in `apps/api/src/database/seed.ts`) and tap the first match with the regex `.+ House.*` — which can never match the search input's own text. Star ratings are tapped via the `★` text elements `below: "Your rating"` (index 4 = 5 stars).

If you add `testID`s to the screens later, prefer them over text selectors here.

## Writing tests

Tests are YAML files. Common commands:

```yaml
appId: com.finditm.app
---
- launchApp
- tapOn: "Search"
- inputText: "Thai massage"
- assertVisible: "Serenity Spa"
- scrollUntilVisible:
    element:
      text: "Reviews"
    direction: DOWN
- takeScreenshot: screenshot-name
```

See [Maestro docs](https://docs.maestro.dev/) for the full command reference.
