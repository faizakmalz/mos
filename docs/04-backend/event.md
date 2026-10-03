STATUS: NOT IMPLEMENTED - design notes only.
This document is a design sketch, not a description of working code.
There is no implementation in this repository: REDIS_URL is defined in .env.example
but no Redis client is constructed anywhere. See docs/07-implementation-plan/
codebase-audit-and-roadmap.md section 4.

# Events

## Purpose

Komunikasi antar Domain.

---

## Rules

- Immutable
- Past tense
- Domain-owned
- Async by default

---

## Naming

<Entity><Action>

Examples

- TaskCreated
- TaskCompleted
- MemberInvited

---

## Payload

- event_id
- workspace_id
- entity_id
- actor_id?
- occurred_at
- data