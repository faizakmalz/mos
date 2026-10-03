# Project Structure

Version: 1.0

## Purpose

Standar struktur repository ManagementOS.

---

# Root Structure

```
management-os/

├── apps/
├── packages/
├── docs/
├── database/
├── scripts/
├── docker/
├── .github/
└── README.md
```

---

# Apps

Berisi aplikasi utama.

```
apps/
│
├── web/     Next.js 15 (App Router), React 19, Tailwind — port 3000
└── api/     NestJS 10, TypeORM, PostgreSQL — port 8000
```

> **Only `web/` and `api/` exist.** Earlier revisions of this document also listed
> `apps/mobile/` and `apps/worker/`; neither has ever been implemented, and no
> such directories are present in the repository.

---

# Packages

Berisi kode yang dipakai bersama oleh kedua aplikasi.

```
packages/
│
├── types/   Shared TypeScript types (cross-app contracts)
└── config/  Shared TS / ESLint configuration
```

> **Only `types/` and `config/` exist.** Earlier revisions also listed
> `packages/ui/`, `packages/utils/` and `packages/sdk/`; none of them exist.
> Shared UI components live in `apps/web/src/components`, and shared utilities in
> `apps/web/src/lib` or `apps/api/src/common`.

---

# Web Application

```
apps/web/

src/

├── app/
├── features/
├── components/
├── hooks/
├── lib/
├── services/
├── stores/
├── types/
└── utils/
```

---

# API Application

```
apps/api/

src/

├── modules/
├── common/
├── config/
├── database/
├── events/
├── jobs/
├── middleware/
└── main
```

---

# Backend Module

Feature based.

Example:

```
modules/

project/

├── controller
├── service
├── repository
├── entity
├── dto
├── events
└── tests
```

---

# Packages

Shared code.

```
packages/

├── types/     Shared TypeScript types
└── config/    Shared TS / ESLint configuration
```

> `ui/`, `utils/` and `sdk/` were removed from this list: they do not exist in the
> repository. See the Packages section near the top of this document.

---

# Documentation

```
docs/

├── business/
├── domain/
├── architecture/
├── backend/
├── frontend/
└── decisions/
```

---

# Database

```
database/

├── migrations/
├── seeds/
└── schema/
```

---

# Testing

Location:

Unit:

```
*.spec.ts
```

Integration:

```
tests/
```

E2E:

```
e2e/
```

---

# Naming

Folders:

```
kebab-case
```

Files:

```
camelCase / kebab-case
```

Components:

```
PascalCase
```

---

# Import Rules

Allowed:

```
package
↓

absolute internal path
↓

relative path
```

Avoid deep relative import.

---

# Dependency Rules

Allowed:

```
Feature

↓

Shared

↓

Core
```

Avoid:

```
Feature A

↓

Feature B
```

---

# Architecture Rule

Folder structure harus mengikuti:

Domain

↓

Module

↓

Feature

↓

Implementation