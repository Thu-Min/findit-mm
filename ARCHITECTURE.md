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

### Data Integrity Rules

These rules are non-negotiable. They must be enforced at both the API layer and the database layer (constraints).

| Rule | Enforcement |
|---|---|
| One review per user per business | Unique constraint on (user_id, business_id) |
| Reviews cannot be deleted by business owners | No delete endpoint exists in `/api/business/*` |
| Reviews hidden only by admin (soft-delete) | `hidden_at` + `hidden_by` fields, requires AuditLog entry |
| One active claim per business | Unique constraint on business_id where status = pending or approved |
| Business claim requires admin approval | Status flow: pending → approved/rejected, only admin can transition |
| Every admin action creates AuditLog entry | Service layer enforces — no admin mutation without log |
| Business belongs to one or more categories | Junction table, at least one required |
| Business offers one or more services | Junction table |
| Business belongs to exactly one township | Foreign key, NOT NULL |
| Township belongs to exactly one city | Foreign key, NOT NULL |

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
| Access Token | 15–30 minutes | Sent with every API request |
| Refresh Token | 7–30 days | Used to get new access token when expired |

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
