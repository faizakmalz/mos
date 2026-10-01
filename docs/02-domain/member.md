# Member Domain

Version: 1.0

## Purpose

Representasi pengguna dalam Workspace.

---

## Responsibilities

- Identity dalam Workspace.
- Workspace membership.
- Team membership.
- Role assignment.
- Project participation.

---

## Core Data

- profile_id
- workspace_id
- organization_id?
- team_ids[]
- role_ids[]
- status

Status:

- Invited
- Active
- Suspended
- Archived

---

## Relationships

Belongs To

- Workspace

Optional

- Organization

Has Many

- Teams
- Projects
- Tasks
- Goals
- Activities

---

## Lifecycle

Invited

↓

Active

↓

Suspended

↓

Archived

---

## Rules

- Satu profile dapat bergabung ke banyak Workspace.
- Satu Workspace hanya memiliki satu Member untuk setiap profile.
- Member dapat berada di banyak Team.
- Member dapat memiliki banyak Role.
- Member tidak boleh mengakses data Workspace lain.

---

## Permissions

- Berdasarkan Role.
- Dapat dioverride Permission Engine.

---

## Events

- MemberInvited
- MemberJoined
- MemberUpdated
- MemberSuspended
- MemberRemoved

---

## API

- Invite
- Join
- Update
- Remove
- Search
- List

---

## Future

- External Member
- Temporary Member
- Service Account
- Bot Member