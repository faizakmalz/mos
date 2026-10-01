# Organization Domain

Version: 1.0
Status: Draft

---

# Purpose

Organization merepresentasikan struktur bisnis atau institusi yang beroperasi di dalam sebuah Workspace.

Domain ini menjadi fondasi untuk membangun hierarki organisasi yang fleksibel tanpa mengasumsikan bentuk organisasi tertentu.

---

# Responsibilities

- Menyimpan struktur organisasi.
- Mengelola unit organisasi.
- Menjadi induk bagi Team.
- Menjadi referensi Member.
- Mendukung berbagai tipe organisasi.

---

# Core Concepts

Organization memiliki:

- Name
- Code
- Description
- Type
- Parent Organization (optional)
- Status

Organization Type bersifat configurable.

Examples:

- Company
- Startup
- School
- University
- Foundation
- Government
- Community
- NGO

---

# Relationships

Workspace

└── Organization

    ├── Organization (Child)

    ├── Team

    ├── Member

    └── Project

Organization dapat memiliki struktur bertingkat (hierarchical).

---

# Lifecycle

Created

↓

Active

↓

Archived

↓

Deleted

---

# Business Rules

- Organization berada di dalam satu Workspace.
- Organization dapat memiliki parent.
- Organization dapat memiliki banyak child.
- Organization dapat memiliki banyak Team.
- Organization tidak wajib memiliki hierarchy.

---

# Permissions

Owner

- Full Access

Admin

- Manage Organization

Manager

- Manage Assigned Organization

Member

- Read Access (sesuai permission)

---

# Events

OrganizationCreated

OrganizationUpdated

OrganizationArchived

OrganizationDeleted

OrganizationMoved

---

# API Scope

- CRUD Organization
- Organization Hierarchy
- Organization Tree
- Move Organization
- Archive Organization

---

# Configuration

Organization dapat dikonfigurasi:

- Type
- Metadata
- Hierarchy Rules
- Display Settings

---

# Future Expansion

- Multiple Organization Templates
- Matrix Organization
- Multi-country Organization
- Legal Entity Mapping
- Cost Center
- Business Unit

---

# Success Metrics

- Active Organizations
- Organization Growth
- Organization Depth
- Team Distribution

---

# Dependencies

Required

- Workspace
- Permission Engine

Optional

- Analytics
- AI
- Workflow

---

# Notes

Organization adalah representasi struktur bisnis.

Team adalah representasi kelompok kerja.

Keduanya memiliki tujuan yang berbeda dan tidak boleh disamakan.