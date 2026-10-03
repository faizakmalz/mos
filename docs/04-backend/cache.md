STATUS: NOT IMPLEMENTED - design notes only.
This document is a design sketch, not a description of working code.
There is no implementation in this repository: REDIS_URL is defined in .env.example
but no Redis client is constructed anywhere. See docs/07-implementation-plan/
codebase-audit-and-roadmap.md section 4.

# Cache

## Purpose

Reduce latency.

---

## Cache

- Session
- Permission
- Search
- Dashboard
- Analytics

---

## Rules

- TTL required
- Event invalidation
- Never source of truth