# Event Driven

## Purpose

Komunikasi antar Domain melalui Event.

---

## Rules

- Domain tidak memanggil Domain lain secara langsung.
- Event immutable.
- Event asynchronous jika memungkinkan.

---

## Flow

```
Domain

↓

Event

↓

Engine

↓

Subscriber
```

---

## Examples

- TaskCompleted
- MemberInvited
- GoalCompleted