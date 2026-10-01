# Goal Domain

Version: 1.0

## Purpose

Target yang ingin dicapai oleh individu, Team, Project, atau Organization.

---

## Responsibilities

- Goal management
- Progress tracking
- Alignment

---

## Core Data

- workspace_id
- owner_type
- owner_id
- title
- description?
- target?
- current?
- status
- due_date?

Status

- Draft
- Active
- Completed
- Cancelled

---

## Relationships

Belongs To

- Workspace

Owned By

- Organization
- Team
- Project
- Member

---

## Rules

- Goal memiliki satu Owner.
- Progress dapat dihitung manual atau otomatis.
- Goal dapat memiliki child goal.

---

## Events

- GoalCreated
- GoalUpdated
- GoalCompleted

---

## API

- CRUD
- Update Progress
- Complete

---

## Future

- OKR
- KPI Mapping
- Goal Dependency