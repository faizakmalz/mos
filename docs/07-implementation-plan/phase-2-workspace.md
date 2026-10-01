# Phase 2 - Workspace

## Goal

Membangun tenant dan ruang kerja utama SaaS.

---

# Concept

Workspace adalah boundary utama data isolation.

```
User

↓

Workspace

↓

Organization Data
```

---

# Scope

## Workspace Management

Features:

- Create Workspace
- Update Workspace
- Delete Workspace
- Switch Workspace

---

## Workspace Profile

Data:

- Name
- Logo
- Description
- Industry
- Settings

---

## Membership

Relationship:

```
User

↓

Workspace Member
```

---

## Workspace Settings

Manage:

- Timezone
- Language
- Notification
- Security

---

# Backend

Implement:

- Workspace Entity
- Membership Entity
- Workspace Service
- Workspace Repository
- Tenant Middleware

---

# Database

Tables:

```
workspaces

workspace_members

workspace_settings
```

---

# Multi Tenant Rules

Required:

- Every request has workspace context.
- Every query filtered by workspace_id.
- No cross workspace access.
- Permission evaluated inside workspace.

---

# Events

Emit:

- WorkspaceCreated
- WorkspaceUpdated
- MemberJoined
- MemberRemoved

---

# Frontend

Implement:

- Workspace Creation Flow
- Workspace Selector
- Workspace Settings
- Member Preview

---

# Permission

Initial Roles:

```
Owner

Admin

Member
```

---

# Output

User dapat:

- Membuat workspace.
- Memiliki workspace.
- Berpindah workspace.
- Mengelola workspace.

---

# Success Criteria

- Multi tenant berjalan.
- Workspace isolation aman.
- Member relationship tersedia.