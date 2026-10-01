# Team Domain

Version: 1.0

## Purpose

Kelompok kerja untuk menjalankan project atau fungsi tertentu.

---

## Responsibilities

- Team management
- Member grouping
- Resource ownership
- Work assignment

---

## Core Data

- workspace_id
- organization_id?
- name
- code?
- lead_member_id?
- description?
- status

Status:

- Active
- Archived

---

## Relationships

Belongs To

- Workspace
- Organization (optional)

Has Many

- Members
- Projects
- Goals

---

## Rules

- organization_id nullable.
- Member dapat berada di banyak Team.
- Team dapat mengerjakan banyak Project.
- Team dapat memiliki Lead.
- Team tidak memiliki permission sendiri.

---

## Permissions

Managed via:

- Workspace Role
- Permission Engine

---

## Events

- TeamCreated
- TeamUpdated
- TeamArchived
- MemberAdded
- MemberRemoved
- TeamLeadChanged

---

## API

- CRUD
- Add Member
- Remove Member
- Assign Lead
- List Members

---

## Future

- Team Template
- Cross Workspace Team
- Dynamic Team