# Coding Conventions

Version: 1.0

## Purpose

Standar penulisan kode agar seluruh codebase konsisten.

---

# General Rules

- Prefer readability over cleverness.
- Avoid premature optimization.
- Keep functions small.
- Remove duplicated logic.
- Use explicit naming.

---

# Backend Convention

## Layer

```
Controller

↓

Service

↓

Repository

↓

Database
```

---

## Controller

Allowed:

- Request parsing
- Authentication check
- Response mapping

Avoid:

- Business logic
- Database query
- Complex validation

---

## Service

Contains:

- Business rules
- Transaction flow
- Domain validation
- Event publishing

---

## Repository

Contains:

- Query
- Persistence
- Database mapping

Avoid:

- Business decision
- Permission logic

---

# Entity Convention

Entity:

- Singular name
- Represents business object
- Contains invariant

Example:

```
Project
Task
Member
```

---

# Database Convention

Table:

snake_case plural

Example:

```
projects
project_tasks
workspace_members
```

Column:

snake_case

Example:

```
created_at
workspace_id
```

---

# API Convention

Endpoint:

```
/api/v1/resource
```

Example:

```
GET    /projects
POST   /projects
GET    /projects/:id
PATCH  /projects/:id
DELETE /projects/:id
```

---

# Response

Success:

```
{
 success: true,
 data: {}
}
```

Error:

```
{
 success: false,
 message: "",
 errors: []
}
```

---

# Frontend Convention

## Component

PascalCase

Example:

```
ProjectCard.tsx
TaskList.tsx
```

---

## Hook

Prefix:

```
use
```

Example:

```
useProject()
useTaskMutation()
```

---

## State

Server State:

React Query

Global State:

Zustand

Local State:

React State

---

# Folder Convention

Feature based.

Example:

```
features/

project/

components/

hooks/

services/

types/
```

---

# TypeScript

Rules:

- Strict mode.
- Avoid any.
- Prefer interface/type.
- Shared type centralized.

---

# Function

Prefer:

```
function createProject()
```

Avoid:

```
function doProcess()
```

Names harus menjelaskan action.

---

# Async

Always handle:

- Loading
- Error
- Success

---

# Testing

Required:

- Business logic
- Critical flow
- Permission
- Payment
- Data mutation

---

# Comments

Write comments for:

- Why

Avoid comments explaining:

- What code already says.

---

# Import

Order:

1. External package
2. Internal module
3. Relative file
4. Type import

---

# Refactoring Rule

Before adding code:

Check:

- Existing pattern
- Existing utility
- Existing component
- Existing service