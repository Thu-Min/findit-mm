# FindIt MM — System Architecture

This document is the architectural blueprint for FindIt MM. All implementation work — whether by human or AI agent — must follow these decisions. If a decision needs to change, update this document first.

---

## 1. System Context

FindIt MM is a trust-focused local services discovery platform for Myanmar. The system serves three actors through three separate frontends, backed by a single API.

### Actors

| Actor | Interface | What they do |
|---|---|---|
| Regular User | Mobile App (Expo) | Browse businesses, read/write reviews, report content |
| Business Owner | Business Dashboard (Next.js) | Manage listing, view metrics, respond to reviews |
| Admin | Admin Dashboard (Next.js) | Moderate content, manage platform data, approve claims |

### External Dependencies

| Dependency | Purpose |
|---|---|
| PostgreSQL | Primary data store |
| Email Service (e.g., SendGrid) | Send OTP codes for authentication |
| File Storage (e.g., S3, Cloudflare R2) | Business photos (TBD for MVP) |

### System Diagram

```
                         ┌──────────────────────────────────────┐
                         │                                      │
   Regular User ────────>│  Mobile App (Expo + React Native)    │
                         │          │                           │
                         │          ▼                           │
   Business Owner ──────>│  Business Dashboard (Next.js)        │
                         │          │                           │
                         │          ▼                           │
   Admin ──────────────> │  Admin Dashboard (Next.js)           │
                         │          │                           │
                         │          ▼                           │
                         │  ┌──────────────┐                    │
                         │  │  NestJS API  │───── Email Service │
                         │  └──────┬───────┘───── PostgreSQL    │
                         │         └───────────── File Storage  │
                         └──────────────────────────────────────┘
```

---

## 2. Quality Attributes

Ranked by priority. Every architectural trade-off should favor higher-ranked attributes.

| Priority | Attribute | What it means |
|---|---|---|
| #1 | **Security** | Auth is solid. Roles are enforced. No data leaks between roles. Defense in depth. |
| #2 | **Data Integrity** | Reviews are immutable. One review per user per business. Every moderation action is auditable. |
| #3 | Performance | Acceptable for MVP. Optimize in Phase 2 when real traffic exists. |

---

## 3. Major Components

### The Rule: API is the single gateway

No frontend ever touches the database, email service, or file storage directly. Everything flows through the NestJS API. This gives one place to enforce security, data integrity, and audit logging.

### Component Responsibilities

**Mobile App (Expo + React Native)**
- Browse businesses by township and category
- Search businesses by service
- Read and write reviews
- Report inappropriate content
- User authentication (login/register)
- Does NOT: moderate content, access analytics, talk to database

**Business Dashboard (Next.js)**
- View own business metrics and reviews
- Respond to reviews
- Edit business profile (hours, photos, contact)
- Submit and track business claims
- Does NOT: delete reviews, access other businesses' data, moderate content

**Admin Dashboard (Next.js)**
- Moderate flagged reviews and listings
- Approve/reject business claims
- Manage platform data (cities, townships, categories, services)
- View audit log
- Invite new admins
- Does NOT: write reviews, edit business profiles on behalf of owners

**NestJS API**
- Authenticate and authorize every request
- Enforce all data integrity rules
- Serve as the single gateway to the database
- Delegate to email service and file storage
- Log all admin actions to audit log
- Does NOT: render any UI, store files directly

### Layered Architecture

```
Controllers (separate per role)    ← what fields to expose, role-specific
        │
        ▼
Services (shared)                  ← business logic + data access
        │
        ▼
Database                           ← one source of truth
```

Controllers are separate per route group. Services are shared. This prevents logic duplication while maintaining clean role separation.

---

## 4. Communication Patterns

### Pragmatic REST

Endpoints are designed around **what the frontend needs** (use-case-based), not around database entities. Each endpoint maps to a screen or user action.

**Why:**
- Myanmar mobile networks are unreliable — minimize round trips
- Three separate frontends — keep data assembly in the API, not duplicated across clients
- AI agents build frontends — "call one endpoint, render response" is simpler than assembling from multiple endpoints

### No Real-Time for MVP

Pull-to-refresh is sufficient. No feature in MVP requires WebSockets. Real-time adds connection management, auth complexity, and battery drain on mobile — with no user-facing benefit at this stage.

---

## 5. Data Architecture

### Entities

```
City              — geographic grouping (Yangon, Mandalay)
Township          — area within a city (Hlaing, Insein)
Category          — broad business type (Salon, Clinic, Repair Shop)
Service           — specific offering (Thai massage, Haircut, Screen repair)
User              — a person with an account
Business          — a service provider listing
Review            — user's experience (stars + text)
Report            — flag on inappropriate content (review or business)
BusinessClaim     — request from user to own a business listing
AuditLog          — record of every admin action
```

### Relationships

```
City ──has many──> Township
Township ──has many──> Business
Business <──many-to-many──> Category     (junction table: business_categories)
Business <──many-to-many──> Service      (junction table: business_services)
User ──writes──> Review ──for──> Business
User ──submits──> Report ──about──> Review or Business
User ──submits──> BusinessClaim ──for──> Business
Admin action ──creates──> AuditLog
```

### Services Are Admin-Managed

Services are a predefined list maintained by admins. Business owners select from the list — they cannot create freeform services. This protects data integrity and search consistency.

### Database Schema

14 tables total. Each table was designed using the five-question framework (Identity, Lifecycle, Ownership, Validation, Failure).

#### User

```
User
├── id                    (UUID, primary key)
├── name                  (string, required)
├── email                 (string, unique, required, immutable)
├── phone_number          (string, nullable — for future secondary auth)
├── profile_picture_url   (string, nullable)
├── email_verified        (boolean, default false)
├── role                  (enum: USER, ADMIN — default USER)
├── is_active             (boolean, default true — false = suspended)
├── created_at            (timestamp)
└── updated_at            (timestamp)
```

#### OTP Verification

Temporary table for email OTP codes. Uses `email` instead of `user_id` because the user record may not exist yet (first-time registration).

```
OtpVerification
├── id              (UUID, primary key)
├── email           (string, required)
├── code            (string, required — 6-digit OTP)
├── status          (enum: ACTIVE, USED, EXPIRED — default ACTIVE)
├── attempts        (integer, default 0 — freeze after limit)
├── expires_at      (timestamp)
├── created_at      (timestamp)
└── updated_at      (timestamp)
```

#### City

```
City
├── id              (UUID, primary key)
├── name            (string, required, unique)
├── created_at      (timestamp)
└── updated_at      (timestamp)
```

#### Township

```
Township
├── id              (UUID, primary key)
├── name            (string, required)
├── city_id         (FK → City, required)
├── created_at      (timestamp)
├── updated_at      (timestamp)
└── UNIQUE(name, city_id)
```

#### Category

```
Category
├── id              (UUID, primary key)
├── name            (string, required, unique)
├── created_at      (timestamp)
└── updated_at      (timestamp)
```

#### Service

```
Service
├── id              (UUID, primary key)
├── name            (string, required, unique)
├── created_at      (timestamp)
└── updated_at      (timestamp)
```

#### Business

```
Business
├── id                    (UUID, primary key)
├── name                  (string, required)
├── description           (text, nullable)
├── email                 (string, nullable)
├── phone                 (string, nullable)
├── address               (string, required)
├── profile_picture_url   (string, nullable)
├── township_id           (FK → Township, required)
├── status                (enum: ACTIVE, SUSPENDED, REMOVED — default ACTIVE)
├── is_verified           (boolean, default false — admin marks as legitimate)
├── average_rating        (decimal, default 0 — intentional denormalization)
├── review_count          (integer, default 0 — intentional denormalization)
├── created_at            (timestamp)
├── updated_at            (timestamp)
└── removed_at            (timestamp, nullable)
```

`average_rating` and `review_count` are intentionally denormalized for read performance. They must be updated whenever a review is created or hidden.

#### Junction Tables

```
business_categories
├── business_id     (FK → Business)
├── category_id     (FK → Category)
└── PRIMARY KEY(business_id, category_id)

business_services
├── business_id     (FK → Business)
├── service_id      (FK → Service)
└── PRIMARY KEY(business_id, service_id)
```

#### Review

Reviews are immutable. Users cannot edit or delete their own reviews. Only admins can hide reviews.

```
Review
├── id              (UUID, primary key)
├── user_id         (FK → User, required)
├── business_id     (FK → Business, required)
├── rating          (integer, 1-5, required)
├── text            (string, required)
├── image_url       (string, nullable)
├── status          (enum: ACTIVE, HIDDEN — default ACTIVE)
├── hidden_by       (FK → User, nullable — the admin who hid it)
├── hidden_at       (timestamp, nullable)
├── created_at      (timestamp)
├── updated_at      (timestamp)
└── UNIQUE(user_id, business_id)
```

#### Business Owner Response

One response per review. Business owner can edit their response. Admin can hide inappropriate responses.

```
BusinessOwnerResponse
├── id              (UUID, primary key)
├── review_id       (FK → Review, required, unique)
├── user_id         (FK → User, required — the business owner)
├── text            (string, required)
├── status          (enum: ACTIVE, HIDDEN — default ACTIVE)
├── hidden_by       (FK → User, nullable)
├── hidden_at       (timestamp, nullable)
├── created_at      (timestamp)
└── updated_at      (timestamp)
```

#### Report

Uses polymorphic relationship (`target_type` + `target_id`) instead of nullable foreign keys to avoid ambiguous states.

```
Report
├── id              (UUID, primary key)
├── user_id         (FK → User, required — who reported)
├── target_type     (enum: BUSINESS, REVIEW)
├── target_id       (UUID, required — id of the reported thing)
├── reason          (enum: SPAM, INAPPROPRIATE, FAKE, OTHER)
├── description     (text, nullable — optional detail from reporter)
├── status          (enum: PENDING, REVIEWED, RESOLVED, DISMISSED — default PENDING)
├── reviewed_by     (FK → User, nullable — the admin)
├── reviewed_at     (timestamp, nullable)
├── resolved_at     (timestamp, nullable)
├── created_at      (timestamp)
└── updated_at      (timestamp)
```

#### Business Claim

```
BusinessClaim
├── id                (UUID, primary key)
├── user_id           (FK → User, required — who is claiming)
├── business_id       (FK → Business, required)
├── evidence_text     (text, required — "I am the owner because...")
├── evidence_url      (string, nullable — photo proof)
├── status            (enum: PENDING, APPROVED, REJECTED — default PENDING)
├── reviewed_by       (FK → User, nullable — the admin)
├── reviewed_at       (timestamp, nullable)
├── rejection_reason  (text, nullable)
├── created_at        (timestamp)
├── updated_at        (timestamp)
└── UNIQUE(business_id) WHERE status IN (PENDING, APPROVED)
```

#### Audit Log

Append-only. No updates, no deletes. This table is immutable by design.

```
AuditLog
├── id              (UUID, primary key)
├── actor_id        (FK → User, required — the admin)
├── action          (string, required — e.g. "CLAIM_APPROVED", "REVIEW_HIDDEN")
├── target_type     (enum: BUSINESS, REVIEW, REPORT, CLAIM, USER, SERVICE, CATEGORY, CITY, TOWNSHIP)
├── target_id       (UUID, required)
├── details         (JSON, nullable — extra context)
└── created_at      (timestamp)
```

No `updated_at`. No soft-delete. Append-only.

#### Refresh Token

Stores hashed refresh tokens for stateful JWT refresh with rotation and revocation.

```
RefreshToken
├── id              (UUID, primary key)
├── user_id         (FK → User, required)
├── token_hash      (string, required — SHA-256 of the raw refresh token)
├── expires_at      (timestamp, required)
├── revoked_at      (timestamp, nullable — set on rotation or logout)
├── replaced_by     (UUID, nullable — next token after rotation, for detection of reuse)
├── created_at      (timestamp)
└── INDEX(user_id), INDEX(token_hash)
```

### Normalization Strategy

- **Normalize by default** — store each fact once, in one place
- **Denormalize only for proven read performance needs** — `average_rating` and `review_count` on Business table
- **Junction tables for many-to-many** — `business_categories`, `business_services`

### Data Integrity Rules

These rules are non-negotiable. They must be enforced at both the API layer and the database layer (constraints).

| Rule | Enforcement |
|---|---|
| One review per user per business | Unique constraint on (user_id, business_id) |
| Reviews cannot be deleted by business owners | No delete endpoint exists in `/api/business/*` |
| Reviews are immutable | No edit endpoint for reviews. Users cannot modify after submission. |
| Reviews hidden only by admin (soft-delete) | `hidden_at` + `hidden_by` fields, requires AuditLog entry |
| One active claim per business | Unique constraint on business_id where status = pending or approved |
| Business claim requires admin approval | Status flow: pending → approved/rejected, only admin can transition |
| Every admin action creates AuditLog entry | Service layer enforces — no admin mutation without log |
| AuditLog is append-only | No update or delete endpoints. No `updated_at` column. |
| Business belongs to one or more categories | Junction table, at least one required |
| Business offers one or more services | Junction table |
| Business belongs to exactly one township | Foreign key, NOT NULL |
| Township belongs to exactly one city | Foreign key, NOT NULL |
| OTP attempts are limited | `attempts` counter, freeze after 5 wrong guesses |
| OTP expires after 10 minutes | `expires_at` timestamp |
| OTP request rate limited | Max 3 OTP requests per 15 minutes per email |
| Business owner cannot review own business | Service layer checks approved BusinessClaim before review creation |
| Refresh token rotation on use | Every refresh issues a new token, old one revoked |
| Refresh token reuse detection | If a revoked token is used, all tokens for that user are revoked (potential theft) |
| Only email-verified users can post reviews | API-level check on `user.email_verified` |

---

## 6. Auth & Authorization

### Authentication

**Method:** Email OTP → JWT

```
User enters email
  → API sends 6-digit code via email service
  → User enters code
  → API verifies → issues access token + refresh token
```

| Token | Lifetime | Purpose |
|---|---|---|
| Access Token | 15 minutes | Sent with every API request. Stateless JWT, verified by signature. |
| Refresh Token | 30 days | Used to get new access token. DB-backed (hashed), rotated on every use. |

**Refresh token rotation:** Every refresh issues a new token and marks the old one as revoked. If a revoked token is used, all tokens for that user are revoked — this detects potential token theft.

**Token Storage:**

| Client | Storage | Why |
|---|---|---|
| Mobile App | Secure device storage (Keychain / Keystore) | Native secure storage available |
| Web Dashboards | HTTP-only cookies | Prevents XSS from stealing tokens |

### Authorization

**Roles:** Only two real roles exist in the system.

| Role | Stored on |
|---|---|
| USER | User record |
| ADMIN | User record |

**Business ownership is a relationship, not a role.** A user who has an approved BusinessClaim can access the business dashboard for that specific business. They remain a regular user — they can still search, browse, and write reviews for other businesses.

### API Guards

```
/api/user/*       → Guard: ValidToken
/api/business/*   → Guard: ValidToken + BusinessOwnership (user owns this business)
/api/admin/*      → Guard: ValidToken + AdminRole
```

### First Admin

Created via **database seed script** during deployment. No registration endpoint for admins exists. Subsequent admins are invited by existing admins through the Admin Dashboard — every invite is logged in AuditLog.

### Rate Limiting

Uses `@nestjs/throttler` for abuse prevention:

| Endpoint group | Limit |
|---|---|
| Global default | 100 requests per minute per IP |
| `POST /auth/request-otp` | 3 requests per 15 minutes per email |
| `POST /reports` | 10 reports per hour per user |
| `POST /businesses/:id/report` | 1 report per business per user per hour |
| `POST /reviews/:id/report` | 1 report per review per user per hour |

### OTP Parameters

| Parameter | Value |
|---|---|
| Code length | 6 digits |
| Lifetime | 10 minutes |
| Max wrong attempts | 5 (then OTP frozen, must request new) |
| Max requests per email | 3 per 15 minutes |

---

## 7. API Design

### Route Groups

Three separate route groups with no cross-access. Each group has its own set of controllers.

### Mobile App — `/api/user/`

```
POST /auth/request-otp                        → start login
POST /auth/verify-otp                         → verify code, receive tokens
POST /auth/refresh                            → refresh access token

GET  /search?city=&township=&category=&q=     → search results
GET  /businesses/:id/detail                   → full detail (info + reviews + services)
GET  /businesses/:id/reviews?page=&limit=     → paginated reviews
POST /businesses/:id/review                   → write a review
POST /businesses/:id/report                   → report a business
POST /reviews/:id/report                      → report a review

GET  /profile                                 → own profile
PATCH /profile                                → update own profile

GET  /townships?city=                         → list townships for a city
GET  /categories                              → list all categories
```

### Business Dashboard — `/api/business/`

```
GET  /my-businesses                           → list businesses I own
GET  /businesses/:id/dashboard                → metrics, reviews, response rates
POST /businesses/:id/update                   → edit listing info
POST /reviews/:id/respond                     → reply to a review
POST /claims                                  → submit a business claim
GET  /claims/status                           → check my claim status

GET  /profile                                 → own profile
PATCH /profile                                → update own profile
```

### Admin Dashboard — `/api/admin/`

```
GET  /moderation/queue                        → pending reports and claims
POST /moderation/reports/:id/resolve          → approve/reject report
POST /moderation/claims/:id/resolve           → approve/reject claim
POST /moderation/reviews/:id/hide             → soft-delete a review

GET  /businesses                              → all businesses with filters
POST /businesses                              → create a new business listing
POST /businesses/:id/update                   → edit any listing

POST /services                                → add to predefined service list
POST /categories                              → add a new category
POST /cities                                  → add a new city
POST /townships                               → add a new township

GET  /audit-log                               → view all admin actions
POST /admins/invite                           → invite new admin
```

---

## 8. Project Structure

### Monorepo with pnpm

```
findit-mm/
├── apps/
│   ├── api/                    → NestJS backend
│   │   └── src/
│   │       ├── modules/
│   │       │   ├── auth/               → OTP, JWT, token refresh
│   │       │   ├── user/               → /api/user/* controllers
│   │       │   ├── business/           → /api/business/* controllers
│   │       │   ├── admin/              → /api/admin/* controllers
│   │       │   └── shared/             → shared services
│   │       │       ├── business.service.ts
│   │       │       ├── review.service.ts
│   │       │       ├── report.service.ts
│   │       │       └── audit-log.service.ts
│   │       ├── guards/                 → ValidToken, AdminRole, BusinessOwnership
│   │       ├── database/               → Drizzle schema, migrations, seed script
│   │       └── main.ts
│   │
│   ├── admin/                  → Admin Dashboard (Next.js)
│   ├── business/               → Business Dashboard (Next.js)
│   └── mobile/                 → User-facing app (Expo + React Native)
│
├── packages/
│   └── types/                  → Shared TypeScript types
│       ├── api/
│       │   ├── user.ts                 → request/response types for /api/user/*
│       │   ├── business.ts             → request/response types for /api/business/*
│       │   └── admin.ts               → request/response types for /api/admin/*
│       └── entities/
│           ├── business.ts             → Business, Category, Service types
│           ├── review.ts               → Review, Report types
│           └── user.ts                 → User types
│
├── pnpm-workspace.yaml
├── package.json
├── tsconfig.base.json          → shared TypeScript config
├── ARCHITECTURE.md             → this document
└── PRFAQ.md
```

### Key Structural Decisions

- **Each app is independently deployable.** Deploying the API does not require redeploying dashboards.
- **`packages/types` is the shared contract.** API response shapes are defined here and imported by both the API and frontends. Prevents type mismatches.
- **Database lives inside `apps/api`.** Only the API touches the database — enforces the single gateway rule.
- **Guards are separate from modules.** They're cross-cutting concerns used by multiple route groups.
- **Modules mirror route groups.** `modules/user/` handles `/api/user/*`, `modules/admin/` handles `/api/admin/*`, etc. Clean boundaries for development.

### Tech Stack

| Component | Technology |
|---|---|
| API | NestJS + TypeScript |
| Database | PostgreSQL |
| ORM | Drizzle |
| Admin Dashboard | Next.js + TypeScript |
| Business Dashboard | Next.js + TypeScript |
| Mobile App | Expo + React Native + TypeScript |
| Package Manager | pnpm |
| Shared Types | TypeScript package |

---

## 9. Error Handling

### Error Response Shape

Every error from the API uses the same structure:

```json
{
  "statusCode": 401,
  "error": "UNAUTHORIZED",
  "message": "Invalid or expired access token"
}
```

- `statusCode` — HTTP status code
- `error` — machine-readable code (frontends switch on this for translations)
- `message` — human-readable explanation (for debugging, not for user display)

### Error Categories

| Category | Status Code | Cause |
|---|---|---|
| Validation | 400 | Client sent bad data |
| Authentication | 401 | Not logged in or token expired |
| Authorization | 403 | Logged in but not allowed |
| Not Found | 404 | Resource doesn't exist |
| Conflict | 409 | Business rule violation |
| Rate Limit | 429 | Too many requests |
| Server Error | 500 | Internal failure |
| Unavailable | 503 | Database or critical service is down |

### Error Handling Layers

```
Request → Guards (401, 403) → Controllers (400) → Services (404, 409) → Database
                                                                          │
                                              Constraint violation caught by service → 409

Anything uncaught → Global Exception Filter → 500
```

Each layer handles its own errors. The Global Exception Filter catches everything that slips through.

### Security Rule

Never expose stack traces, table names, file paths, or library versions to the client. The Global Exception Filter logs the full error internally and returns a generic response to the client.

### Error Codes

**Auth:**
`INVALID_OTP`, `OTP_EXPIRED`, `OTP_MAX_ATTEMPTS`, `TOKEN_EXPIRED`, `TOKEN_INVALID`, `REFRESH_TOKEN_EXPIRED`

**Authorization:**
`UNAUTHORIZED`, `FORBIDDEN`, `NOT_BUSINESS_OWNER`, `EMAIL_NOT_VERIFIED`

**Business Rules:**
`REVIEW_ALREADY_EXISTS`, `BUSINESS_NOT_FOUND`, `CLAIM_ALREADY_EXISTS`, `BUSINESS_SUSPENDED`

**Validation:**
`VALIDATION_FAILED`, `INVALID_RATING`

**System:**
`SYSTEM_MAINTENANCE` (503 — database or critical service is down, frontends show maintenance screen)

---

## 10. Testing Strategy

### What to Test

Test what kills you — Security (#1) and Data Integrity (#2).

**Unit Tests (most tests):**
- Guards — test both allow and reject cases for every guard
- Services — test every business rule is enforced and what happens when violated

**Integration Tests (selective):**
- Auth flow — OTP → token → protected endpoint
- Database constraints — prove unique constraints reject bad data
- Admin actions — prove every mutation creates an AuditLog entry

**E2E Tests (3 critical journeys):**
1. User searches → finds business → writes review
2. Business owner claims listing → admin approves
3. Admin hides review → review no longer visible to users

E2E tests are written in **Maestro** (YAML) — lives in `apps/mobile/.maestro/`. Maestro drives real simulators/devices for the mobile app. API-only E2E scenarios (where no UI is needed) use Jest integration tests.

### What NOT to Test in MVP

- Frontend components (UI changes too frequently, tests break constantly)
- Controllers (NestJS validation pipes handle input — only test if customized)
- Styling and layout
- External service internals (mock email service, don't test SendGrid)

### Test Database

Integration tests run against a separate local PostgreSQL database named `finditmm_test`. The test DB is created manually once, migrations run before the test suite, and each test cleans up its own data. `DATABASE_URL_TEST` in `.env` points to it.

### When Tests Run

CI pipeline (GitHub Actions) on every push. No pre-commit hooks — keeps AI agent workflow unblocked.

### Testing Rules for AI Agents

1. Every guard must have unit tests — test both allow and reject
2. Every business rule in a service must have a unit test
3. Integration tests for data integrity constraints
4. No tests for trivial getters/setters
5. Test the sad path more than the happy path

---

## 11. Deployment

### Infrastructure

```
┌─────────────────────────────────────────┐
│              AWS                         │
│                                         │
│   ┌──────────┐       ┌──────────────┐   │
│   │   EC2     │       │    RDS       │   │
│   │ (t3.small)│       │  PostgreSQL  │   │
│   │          │       │  (db.t3.micro)│   │
│   │ - API    │──────>│  (managed)   │   │
│   │ - Admin  │       └──────────────┘   │
│   │ - Biz    │                          │
│   └──────────┘                          │
└─────────────────────────────────────────┘
```

**EC2 (one instance)** — runs NestJS API + both Next.js dashboards behind a reverse proxy.

**RDS (managed PostgreSQL)** — AWS handles backups, patches, failover. Data is the most valuable asset — don't self-manage it.

### Reverse Proxy Routing (Nginx/Caddy)

```
api.finditm.com       → NestJS API (port 3000)
admin.finditm.com     → Admin Dashboard (port 3001)
business.finditm.com  → Business Dashboard (port 3002)
```

### CI/CD Pipeline

```
Push to GitHub → GitHub Actions
    ├── Run unit tests
    ├── Run integration tests (test DB)
    ├── Build all apps
    └── (all pass) → SSH deploy to EC2 → restart services
```

### Mobile App Deployment

Separate pipeline: Expo EAS → builds → submits to Google Play / Apple App Store.

### Estimated Cost

| Service | Monthly |
|---|---|
| EC2 t3.small | ~$15-18 |
| RDS db.t3.micro | ~$15-20 |
| Data transfer | ~$2-5 |
| **Total** | **~$35-45** |

---

## 12. Environment & Configuration

### Rules

1. **Never commit .env files.** Add to `.gitignore`.
2. **Always commit `.env.example`** with placeholder values — this is the documentation.
3. **Each app has its own .env.** The API has the most secrets; frontends mostly need the API URL.
4. **Crash on missing vars.** The API must validate all required environment variables at startup and refuse to start if any are missing.

### Required Variables

```
# apps/api/.env.example
DATABASE_URL=postgresql://user:password@host:5432/finditmm
JWT_SECRET=your-secret-key-here
JWT_REFRESH_SECRET=your-refresh-secret-key-here
RESEND_API_KEY=your-resend-api-key
EMAIL_FROM=noreply@finditm.com
FILE_STORAGE_BUCKET=your-s3-bucket
FILE_STORAGE_REGION=ap-southeast-1
NODE_ENV=development

# apps/admin/.env.example
NEXT_PUBLIC_API_URL=http://localhost:3000

# apps/business/.env.example
NEXT_PUBLIC_API_URL=http://localhost:3000

# apps/mobile/.env.example
API_URL=http://localhost:3000
```

---

## 13. Logging & Observability

### Application Logs

The API logs to files on the EC2 server:
- Every request (method, path, status code, response time)
- Every error (with stack trace — internal only, never sent to client)
- Every auth failure (potential attack indicator)
- Every admin action (mirrors AuditLog table)

### Health Check

```
GET /api/health → { "status": "ok", "database": "connected" }
```

Monitored by a free uptime service (e.g., UptimeRobot) that pings every minute and alerts on downtime.

### Error Alerting

Manual log review for MVP. No external error tracking service.

---

## Instructions for AI Agents

When implementing features in this project:

1. **Read this document first.** Understand the boundaries before writing code.
2. **Respect route group separation.** Never expose admin data through `/api/user/*` endpoints.
3. **Enforce data integrity at both layers.** Database constraints AND API validation.
4. **Log every admin action.** No admin mutation without an AuditLog entry.
5. **Keep frontends thin.** Data assembly happens in the API, not the client.
6. **Use shared services.** Controllers call shared services — don't duplicate business logic across route groups.
7. **Follow the type contract.** Import request/response types from `packages/types`.
8. **Don't add what isn't needed.** If a feature doesn't increase trust or reduce friction, don't build it.
