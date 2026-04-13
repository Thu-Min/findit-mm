# Think Before You Choose

Every architectural decision is a trade-off. There is no "best" option — only the best option **for your constraints**. This framework helps you make and defend trade-off decisions.

---

## The Problem

Developers pick options because they "feel right" or because they've used them before.

Architects pick options because the **constraints demand it**.

The difference: an architect can explain **why** to anyone — a teammate, a CTO, or a future version of themselves reading the code two years later.

---

## The Framework: C.O.S.T.

Before choosing between options, evaluate each through four lenses:

### C — Constraints

What are the hard limits you cannot change?

Examples:
- Team size and skill level
- Network conditions (slow mobile vs fast broadband)
- Budget and timeline
- Regulatory requirements
- Existing systems you must integrate with

> A choice that ignores constraints will fail no matter how elegant it is.

### O — Outcomes

What does each option give you? Map each option to your **quality attributes** (from Layer 2).

| Option | Security | Data Integrity | Performance | Simplicity |
|---|---|---|---|---|
| Option A | High | Medium | Low | High |
| Option B | Medium | High | High | Low |

If your top priority is Security, the table makes the answer obvious.

> A choice that doesn't serve your top quality attributes is a distraction.

### S — Sacrifice

What does each option cost you? Every "yes" is a "no" to something else. Make the sacrifice explicit.

Ask:
- What am I giving up?
- What becomes harder later?
- What new problems does this create?

Example from FindIt MM:
> "Separate dashboards for admin and business owners."
> - **Gives us:** Clean security separation
> - **Costs us:** Two codebases to maintain, more deployment work
> - **Accepted because:** Security is #1 priority, and AI agents handle the extra code

> A choice without a named sacrifice is a choice you haven't fully understood.

### T — Time Horizon

When does this decision matter?

- **Now:** Does it slow down MVP?
- **6 months:** Does it create tech debt that blocks the next feature?
- **2 years:** Does it survive 100x more users?

Not every decision needs to be future-proof. Some decisions are **cheap to change later** (UI framework, CSS approach). Others are **expensive to change later** (database schema, auth strategy, API contract).

Invest thinking time proportionally:
```
Cheap to change  → pick fast, move on
Expensive to change → think deeply, challenge hard
```

> A choice that optimizes for 2 years from now at the cost of shipping today is as wrong as a choice that ignores next month.

---

## How to apply C.O.S.T.

When you face a decision with multiple options:

### Step 1: Name the options clearly
Don't compare vague ideas. Write concrete options.

```
Bad:  "Should we use GraphQL?"
Good: "Option A: REST with use-case endpoints. Option B: GraphQL with role-based resolvers."
```

### Step 2: Run C.O.S.T. on each

| Lens | Option A | Option B |
|---|---|---|
| **Constraints** | Simple, AI agents build fast | Team must learn GraphQL schema design |
| **Outcomes** | Fewer round trips on mobile | Frontend flexibility for all 3 clients |
| **Sacrifice** | More endpoints to maintain | More complex backend, harder caching |
| **Time Horizon** | Cheap to add GraphQL later | Expensive to rip out if wrong |

### Step 3: Make the call and write the "why"

> "We chose Option A (pragmatic REST) because our primary constraint is Myanmar mobile networks (minimize round trips), our frontends are separate (GraphQL's flexibility is less valuable), and AI agents build REST faster. We sacrifice API reusability but accept this because we have no third-party consumers in MVP."

That's a defensible decision. Anyone reading it — today or two years from now — understands the reasoning.

---

## Trade-off Patterns You'll See Repeatedly

### Security vs. Speed
> "Separate dashboards are slower to build but prevent role leakage."
> Ask: What's the cost of a security breach vs. the cost of building two apps?

### Simplicity vs. Flexibility
> "Predefined service list is rigid but keeps data clean."
> Ask: How often will the rigid approach block real users?

### Consistency vs. Performance
> "One API for all frontends is consistent but returns unnecessary data to mobile."
> Ask: Can you solve this with different response shapes, or do you need separate endpoints?

### Build Now vs. Build Later
> "Adding city entity is cheap now, painful to retrofit."
> vs.
> "Real-time WebSockets adds complexity with no MVP feature needing it."
> Ask: Is this cheap to add now, or cheap to add later? That determines the answer.

### Duplication vs. Coupling
> "Shared service layer reduces duplication but couples route groups."
> vs.
> "Separate controllers per role duplicate some logic but are fully independent."
> Ask: If I change one, should the other automatically change too? If yes → share. If no → duplicate.

---

## The Rules

1. **No option is free.** Every choice costs something. Name the cost.
2. **Constraints beat preferences.** "I like GraphQL" is not a reason. "Our mobile users need minimal payloads" is.
3. **Write the why.** If you can't write one paragraph explaining your choice, you haven't decided.
4. **Revisit when constraints change.** A decision made for 100 users may not hold for 100,000. That's not a mistake — that's evolution.
5. **The worst decision is an unexamined one.** A "wrong" choice with clear reasoning can be corrected. A "right" choice with no reasoning can't be defended or evolved.
