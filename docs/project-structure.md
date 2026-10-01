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

├── web/
├── api/
├── mobile/
└── worker/
```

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

├── ui/
├── types/
├── config/
├── utils/
└── sdk/
```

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