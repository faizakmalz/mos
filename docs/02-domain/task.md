# Task Domain

Version: 1.0

## Purpose

Unit pekerjaan terkecil dalam sistem.

---

## Responsibilities

- Work execution
- Assignment
- Progress
- Dependency

---

## Core Data

- workspace_id
- project_id
- parent_task_id?
- title
- description?
- status
- priority
- assignee_id?
- reviewer_id?
- start_date?
- due_date?

Status

- Backlog
- Todo
- In Progress
- Review
- Done
- Cancelled

Priority

- Low
- Medium
- High
- Critical

---

## Relationships

Belongs To

- Project
- Parent Task?

Has Many

- Comments
- Attachments
- Activities
- Subtasks

---

## Rules

- Subtask hanya memiliki satu Parent.
- Banyak Assignee dapat didukung di masa depan.
- Done bersifat final kecuali dibuka kembali.
- Dependency tidak boleh membentuk siklus.

---

## Events

- TaskCreated
- TaskAssigned
- TaskStarted
- TaskReviewed
- TaskCompleted
- TaskReopened

---

## API

- CRUD
- Assign
- Change Status
- Move
- Reorder

---

## Future

- Recurring Task
- Time Tracking
- Estimation
- SLA