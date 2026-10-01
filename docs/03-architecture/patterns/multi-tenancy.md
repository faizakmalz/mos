# Multi Tenancy

## Isolation

Semua entity wajib memiliki `workspace_id`.

---

## Rules

- Tidak ada cross-workspace query.
- Permission selalu dievaluasi dalam Workspace.
- Cache dan Search mengikuti Workspace.

---

## Goal

Data isolation tanpa database per tenant.