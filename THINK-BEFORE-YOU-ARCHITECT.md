# Think Before You Architect

Before designing any system, work through these eight layers in order. Each layer narrows the decision space for the next. Never jump to project structure before understanding the problem.

---

## The Eight Layers

### Layer 1: System Context — "What's inside and what's outside?"

Draw a box around your entire system. Everything outside that box is an actor or dependency.

Ask:
- **Who** uses the system? (human actors — list every distinct role)
- **What** do they use to interact? (mobile app, web, CLI, API)
- **What external systems** does your system depend on? (databases, email services, payment gateways, storage)
- **Every arrow is a risk.** If that external thing goes down, what breaks?

```
Output: System context diagram — actors, interfaces, external dependencies
```

---

### Layer 2: Quality Attributes — "What must the system be good at?"

You can't optimize for everything. Pick your top two and make them explicit.

Common attributes:
| Attribute | Question it answers |
|---|---|
| Security | Can attackers break in? Can roles leak across boundaries? |
| Data Integrity | Can data become inconsistent, lost, or corrupted? |
| Performance | Can the system handle the expected load fast enough? |
| Availability | Can users access the system when they need it? |
| Auditability | Can you prove who did what, and when? |
| Scalability | Can the system grow without being rewritten? |

Ask:
- **What kills you?** (not what annoys you — what destroys the product)
- **What can wait?** (acceptable to be "good enough" for MVP)

```
Principle: Optimize for what kills you, not what annoys you.
Output: Ranked list of quality attributes — top 2 drive every trade-off
```

---

### Layer 3: Major Components — "What are the big pieces and what do they do?"

List every major component. For each one, define what it **does** and what it **does NOT** do.

Ask:
- What is this component's **single responsibility**?
- If I remove this component, **what breaks**?
- Are there two components that could be **one**? Should they be?
- Are there components that should be **separate** for security, scale, or team reasons?

```
Principle: Every component has one clear job. Unclear responsibilities become bugs.
Output: Component list with does/does-not table for each
```

---

### Layer 4: Communication Patterns — "How do the pieces talk?"

Decide how your components exchange data.

Options to evaluate:
| Pattern | Good for | Bad for |
|---|---|---|
| REST | Simple CRUD, caching, wide tooling | Real-time, complex nested data |
| GraphQL | Flexible queries, multiple frontends | Simple apps, added complexity |
| Pragmatic REST | Use-case endpoints, mobile-friendly | API reusability across unknown consumers |
| WebSockets | Real-time updates, live data | Stateless systems, battery-conscious mobile |

Ask:
- **What are the network conditions?** (fast broadband vs slow mobile)
- **How many round trips** does a screen need? (fewer = better for mobile)
- **Does anything need real-time?** Name the specific scenario. If you can't — you don't need it.
- **Who builds the frontends?** (simpler patterns = fewer bugs for AI agents or junior devs)

```
Principle: If "refresh the page" is good enough, you don't need real-time.
Output: Communication pattern choice with justification
```

---

### Layer 5: Data Architecture — "What exists in this system?"

Identify every entity — every "thing" the system needs to represent.

Ask:
- **What real-world things** does the system model? (people, places, actions, events)
- **How are they related?** (one-to-many, many-to-many)
- **What are the integrity rules?** (unique constraints, immutability, required relationships)
- **Who defines the data?** (admin-managed lists vs user-generated content)

```
Principle: Each actor sees the data that supports their decision, not all the data that exists.
Output: Entity list, relationship map, integrity rules
```

---

### Layer 6: Auth & Authorization — "Who can do what?"

Separate identity (auth) from permissions (authorization). They're different systems.

Ask:
- **How do users prove identity?** (password, OTP, OAuth, SSO)
- **What are the roles?** (as few as possible — is something a role or a relationship?)
- **How are permissions enforced?** (guards, middleware, at what layer?)
- **How does the first privileged user get created?** (seed script, secret route, invitation chain)
- **Defense in depth:** if the frontend is bypassed, does the API still reject unauthorized access?

```
Principle: Business ownership is a relationship, not a role. Keep roles minimal.
Output: Auth flow, role definitions, guard strategy, first-admin plan
```

---

### Layer 7: API Design Strategy — "How are endpoints organized?"

Choose how to structure your API surface.

Options to evaluate:
| Style | Strength | Weakness |
|---|---|---|
| Resource-based (CRUD) | Predictable, reusable | Multiple round trips per screen |
| Use-case-based (action) | One call per screen, mobile-friendly | More endpoints, coupled to UI |
| Hybrid | Balanced | Inconsistent conventions |

Ask:
- **Who are the API consumers?** (mobile, web, third parties)
- **Are the consumers on slow networks?** (minimize round trips)
- **Do different consumers need different data?** (separate route groups vs shared)
- Can you **defend this choice** with constraints, not preferences?

```
Principle: An architect defends every decision with constraints, not "I like it."
Output: Endpoint map organized by route group and use case
```

---

### Layer 8: Project Structure — "Where does the code live?"

Map your components to folders, packages, and deployment units.

Ask:
- **Can each app be deployed independently?**
- **What's shared?** (types, utilities — extract into packages)
- **Does the folder structure mirror the architecture?** (if you have three route groups, you should have three module folders)
- **Can a new developer (or AI agent) find where to work** just by reading the folder names?

```
Principle: Folder structure should make the architecture obvious.
Output: Monorepo layout, shared packages, tech stack table
```

---

## The Rules

1. **Work top-down.** Don't pick a folder structure before understanding the problem.
2. **Every decision needs a "why."** If you can't defend it, you haven't decided — you've guessed.
3. **Optimize for what kills you.** Not what annoys you.
4. **Leave out what isn't needed.** The best architects are known for what they exclude.
5. **Challenge every answer** — including your own. If it doesn't survive pushback, it's not ready.
