# Database

## Principles

- PostgreSQL
- Normalized
- FK enforced
- Indexed
- Transactional

---

## Conventions

- UUID PK
- snake_case
- created_at
- updated_at
- deleted_at

---

## Multi Tenant

Seluruh tabel domain wajib memiliki `workspace_id`.