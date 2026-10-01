# Entities

## Purpose

Representasi data utama sistem.

---

## Rules

- Setiap entity memiliki `id`.
- Setiap entity memiliki `workspace_id` (kecuali global).
- Gunakan UUID.
- Soft delete default.
- Timestamp wajib.

---

## Common Fields

- id
- workspace_id
- created_at
- updated_at
- deleted_at
- created_by?
- updated_by?

---

## Naming

- Singular
- snake_case (DB)
- PascalCase (Code)