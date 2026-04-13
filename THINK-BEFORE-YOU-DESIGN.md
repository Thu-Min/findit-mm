# Think Before You Design

Every time you design a table, component, or system boundary — stop and ask these five questions.

You already know the answers. This framework makes sure you don't forget to ask.

---

## The Five Questions

### 1. IDENTITY — "How is this thing uniquely identified?"

What makes one record different from another? Every entity needs a primary key, but also think about **natural uniqueness** — an email is naturally unique for users, but a name isn't.

```
Reveals: id, unique constraints, natural keys
```

### 2. LIFECYCLE — "How is it created, changed, and removed?"

Nothing exists forever in the same state. When was it born? Can it change? How does it die? If you think "it can be deleted" — challenge yourself: should it be **soft-deleted** instead?

```
Reveals: created_at, updated_at, status fields, is_active, expires_at, soft-delete columns
```

### 3. OWNERSHIP — "Who does this belong to? Who can access it?"

Every piece of data has an owner or a relationship. But be careful — ask "does the owner always exist when this record is created?" If not, you might need an email instead of a user_id.

```
Reveals: foreign keys, role fields, relationship columns
```

### 4. VALIDATION — "How do I know this data is real and trustworthy?"

Data enters your system from the outside world. Users lie, forms get submitted incomplete, and bots exist. What fields prove this data is legitimate?

```
Reveals: verified flags, confirmation fields, constraints, the actual core data the table stores
```

### 5. FAILURE — "What happens when something goes wrong?"

The happy path is easy. The architect's job is to think about every other path. What if someone abuses this? What if it times out? What if it's reported as inappropriate?

```
Reveals: attempt counters, status enums, soft-delete, moderation flags, suspension fields
```

---

## How to use it

Before writing any schema, code, or design:

1. Write the entity name
2. Ask all five questions
3. List the fields each question reveals
4. Then — and only then — define the table

---

## Example: OTP Verification

| Question | Ask yourself | Fields revealed |
|---|---|---|
| Identity | How do I uniquely identify this OTP? | `id` (UUID) |
| Lifecycle | When created? When does it expire? When is it used? | `created_at`, `updated_at`, `status` (ACTIVE/USED/EXPIRED), `expires_at` |
| Ownership | Who does this OTP belong to? Do they exist yet? | `email` (not user_id — user may not exist yet) |
| Validation | What's the actual data? How do I check it? | `code` (the 6-digit OTP) |
| Failure | What if someone guesses wrong 10 times? | `attempts` (integer, freeze after limit) |

---

## The rule

> You don't need to memorize what fields a table needs. You need to memorize the five questions. The fields will reveal themselves.
