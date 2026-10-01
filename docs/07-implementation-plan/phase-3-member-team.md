# Phase 3 - Member & Team

## Goal

Membangun struktur organisasi dalam Workspace.

---

# Scope

## Member Management

Features:

- Invite Member
- Accept Invitation
- Remove Member
- Update Member Profile
- Member Status

---

## Member Status

```
Invited

↓

Active

↓

Suspended

↓

Removed
```

---

## Team Management

Features:

- Create Team
- Update Team
- Archive Team
- Assign Member

---

## Team Structure

Example:

```
Workspace

├── Engineering Team
│
├── Marketing Team
│
└── Sales Team
```

---

# Roles

Initial:

```
Owner

Admin

Manager

Member
```

---

# Permission Integration

Member mendapatkan akses melalui:

```
Member

↓

Role

↓

Permission
```

---

# Backend

Implement:

- Member Entity
- Team Entity
- Role Assignment
- Invitation Service
- Team Service

---

# Database

Tables:

```
members

teams

team_members

roles

member_roles

invitations
```

---

# Events

Emit:

- MemberInvited
- MemberJoined
- MemberRemoved
- TeamCreated
- TeamUpdated
- RoleAssigned

---

# Frontend

Implement:

- Member List
- Invitation Flow
- Team Management
- Role Management

---

# Business Value

Owner dapat:

- Melihat siapa anggota organisasi.
- Membagi anggota berdasarkan fungsi.
- Mengatur akses.
- Membentuk struktur kerja.

---

# Success Criteria

- Organisasi dapat direpresentasikan.
- Member dapat bekerja dalam Team.
- Permission dasar berjalan.