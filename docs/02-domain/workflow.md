# Workflow Domain

Version: 1.0

## Purpose

Mengatur lifecycle suatu entity melalui state yang dapat dikonfigurasi.

---

## Responsibilities

- State management
- Transition rules
- Approval flow

---

## Core Data

- workspace_id
- entity_type
- name
- states[]
- transitions[]

---

## Rules

- Workflow configurable.
- Mendukung banyak workflow per entity.
- Transition dapat memiliki validation.

---

## Example

```
Draft

↓

Review

↓

Approved

↓

Completed
```

---

## Events

- WorkflowCreated
- StateChanged
- TransitionRejected

---

## API

- CRUD
- Change State
- Validate Transition

---

## Future

- Visual Builder
- Conditional Branch
- Parallel Flow