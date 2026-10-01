# Activity Domain

Version: 1.0

## Purpose

Audit trail seluruh perubahan dalam Workspace.

---

## Responsibilities

- Timeline
- Audit
- Notification source
- AI context

---

## Core Data

- workspace_id
- actor_id?
- entity_type
- entity_id
- event
- payload
- created_at

---

## Relationships

Belongs To

- Workspace

References

- Any Entity

---

## Rules

- Immutable.
- Tidak boleh diubah.
- Tidak boleh dihapus (soft retention policy).

---

## Events

Semua event sistem menghasilkan Activity.

Examples

- TaskCompleted
- MemberInvited
- ProjectArchived

---

## API

- Timeline
- Filter
- Search

---

## Future

- Event Replay
- Audit Export
- Compliance Log