# Phase 5 - Workflow

## Goal

Membuat lifecycle pekerjaan dapat dikonfigurasi sesuai kebutuhan organisasi.

---

# Concept

Workflow adalah aturan perubahan state.

```
Entity

↓

Workflow

↓

State Transition
```

---

# Scope

## Workflow Builder

Features:

- Create Workflow
- Define States
- Define Transition
- Assign Workflow

---

## State

Contoh:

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

## Transition

Setiap perubahan state dapat memiliki:

- Permission requirement
- Validation
- Action

---

# Supported Entity

Initial:

- Project
- Task

Future:

- Goal
- Document
- Approval
- Custom Entity

---

# Backend

Implement:

- Workflow Engine
- State Manager
- Transition Validator

---

# Database

Tables:

```
workflows

workflow_states

workflow_transitions

entity_workflows
```

---

# Events

Emit:

- WorkflowCreated
- StateChanged
- TransitionFailed

---

# Automation Integration

Workflow dapat memicu:

- Notification
- Task Creation
- Assignment
- Webhook

Example:

```
Task Completed

↓

Send Notification

↓

Create Review Task
```

---

# Frontend

Implement:

- Workflow Settings
- State Editor
- Transition Editor
- Status Selector

---

# Permission

Transition dapat dibatasi:

Example:

```
In Review

↓

Approved

Only Manager
```

---

# Business Value

Organisasi dapat:

- Membuat SOP digital.
- Menyesuaikan proses kerja.
- Mengurangi ketergantungan Excel/manual approval.

---

# Success Criteria

- Workflow dapat dibuat.
- Entity dapat menggunakan workflow.
- Perubahan status tervalidasi.