# FindIt MM – PR/FAQ (Working Document)

---

## Press Release (Internal – Future State)

### FOR INTERNAL USE ONLY

### FindIt MM Launches as Myanmar’s First Trust-Focused Local Services Platform

FindIt MM today launched a new platform designed to solve one of Myanmar’s most common daily problems: finding trustworthy local services.

From mobile repair shops to clinics and home services, people in Myanmar currently rely on Facebook and word-of-mouth — systems that lack transparency and are vulnerable to fake reviews and misinformation.

FindIt MM introduces a new approach by combining:

- Verified user reviews
- Township-based discovery
- Transparent moderation
- Business accountability

Users can now confidently discover services, evaluate real experiences, and contact providers directly — all within a structured and trustworthy environment.

Businesses benefit from:

- Free listings
- Reputation building through reviews
- Ability to respond to customer feedback

FindIt MM launches initially in selected Yangon townships, with plans to expand nationwide.

---

## FAQ (Working Backwards from Customer Needs)

---

### 1. Who is the customer?

Primary:

- People in Myanmar looking for local services

Secondary:

- Small to medium service providers

---

### 2. What is the customer problem?

Customers cannot reliably answer:

> “Which service can I trust?”

Current solutions:

- Facebook → biased, deletable reviews
- Word-of-mouth → limited and inconsistent
- Google → incomplete local data

Result:

- Wasted time
- Poor service experiences
- Low trust

---

### 3. What is the solution?

FindIt MM provides:

- Verified reviews (phone-based identity)
- Structured listings (category + township)
- Transparent moderation
- Immutable feedback (businesses cannot delete reviews)

---

### 4. What is the key insight?

The problem is not discovery — it is **trust**.

Therefore:

> FindIt MM is not a listing platform.
> It is a **trust platform for local services**.

---

### 5. What does the customer experience look like?

1. User selects township
2. Chooses category
3. Sees ranked list of services
4. Reads verified reviews
5. Contacts service
6. Returns to leave a review

---

### 6. Why will customers use this?

Because it answers:

> “Which service should I trust?”

Better than any existing platform.

---

### 7. Why will businesses join?

Because:

- They gain visibility
- They build reputation
- They cannot control reviews, but can respond

---

### 8. What are the key features (MVP)?

- Township-based browsing
- Category filtering
- Business listings
- Review system (1–5 stars + text)
- Email OTP authentication
- Claim business flow
- Admin moderation system

---

### 9. What will NOT be built (MVP)?

- Booking system
- Payments
- Chat system
- Advanced analytics
- AI features

---

### 10. How do we ensure trust?

- Email verification for reviewers
- One review per user per business
- Businesses cannot delete reviews
- Public moderation signals
- Reporting system

---

### 11. What is the MVP scope?

Geography:

- Yangon only

Coverage:

- 2–3 townships

Listings:

- 100–300 seeded businesses

---

### 12. How will we get supply (businesses)?

1. Manually seed listings
2. Allow users to add businesses
3. Allow businesses to claim listings

---

### 13. How will we get demand (users)?

- Share with local communities
- Target common service needs
- Encourage reviews after usage

---

### 14. What are the success metrics?

Primary:

- Number of reviews
- Review quality
- Business claim rate

Secondary:

- Daily active users
- Repeat usage

---

### 15. What assumptions are we testing?

- Users care about verified reviews
- Users will write reviews if friction is low
- Businesses will claim listings
- Township-based discovery matches behavior

---

### 16. What are the biggest risks?

- Fake reviews still happen
- Low user engagement
- Businesses ignore platform
- Empty marketplace problem

---

### 17. How do we mitigate risks?

- Strong identity verification
- Seed initial listings
- Simple UX
- Visible trust messaging

---

### 18. What is the long-term vision?

FindIt MM becomes:

- The default platform for local service discovery in Myanmar
- A trusted review ecosystem
- A reputation layer for businesses

---

## Execution Plan (For Builder + AI Agents)

---

### Phase 1: Foundation

Build:

- Backend API (NestJS + Postgres)
- Auth (OTP)
- Core entities (users, businesses, reviews)

---

### Phase 2: Core Product

Build:

- Search & filters
- Business detail page
- Review system
- Claim flow

---

### Phase 3: Trust Layer

Build:

- Moderation system
- Reporting system
- Admin dashboard

---

### Phase 4: Launch Preparation

- Seed businesses
- Test user flows
- Fix UX friction
- Deploy

---

## Instructions for AI Agents

When working on this project:

- Prioritize **trust over features**
- Avoid unnecessary complexity
- Keep UI simple and readable
- Always map features to real user problems
- Do not introduce features outside MVP scope
- Ensure all actions are auditable (especially moderation)

---

## Non-Goals

- Do not optimize for scale yet
- Do not over-engineer architecture
- Do not introduce microservices
- Do not build features without user validation

---

## Final Principle

> If a feature does not increase trust or reduce friction,
> it should not be built in MVP.

---
