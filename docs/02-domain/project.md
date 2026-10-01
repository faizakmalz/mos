# Project Domain

Version: 1.0

## Purpose

Container utama untuk mengelola pekerjaan.

---

## Responsibilities

- Project lifecycle
- Resource ownership
- Progress tracking
- Collaboration

---

## Core Data

- workspace_id
- team_id?
- name
- code?
- description?
- status
- priority
- start_date?
- due_date?
- owner_member_id?

Status

- Draft
- Planned
- Active
- On Hold
- Completed
- Archived
- Cancelled

Priority

- Low
- Medium
- High
- Critical

---

## Relationships

Belongs To

- Workspace
- Team?

Has Many

- Tasks
- Goals
- Members
- Activities
- Documents
- Milestones

---

## Rules

- Minimal memiliki Owner.
- Member dapat berasal dari banyak Team.
- Progress dihitung dari Task.
- Status Completed mengunci perubahan mayor.

---

## Progress Formula

Completed Tasks / Total Tasks

---

## Events

- ProjectCreated
- ProjectStarted
- ProjectCompleted
- ProjectArchived
- MemberAssigned

---

## API

- CRUD
- Archive
- Assign Member
- Change Status
- List

---

## Future

- Project Template
- Portfolio
- Budget
- Risk Management