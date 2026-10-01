# Agent Rules

Version: 1.0

## Purpose

Aturan implementasi untuk seluruh AI Agent.

---

# Priorities

1. Correctness
2. Maintainability
3. Simplicity
4. Performance
5. Consistency

---

# Architecture

Always follow:

- Domain First
- Engine First
- Feature First
- Event Driven
- Multi Tenant

Never bypass architecture.

---

# Business Rules

Business logic hanya boleh berada pada:

- Domain
- Service

Never:

- Controller
- UI
- Repository

---

# Repository

Repository hanya bertanggung jawab untuk data access.

Never:

- Validation
- Permission
- Business Logic

---

# Controller

Controller hanya bertugas:

- Parse Request
- Call Service
- Return Response

---

# Service

Service:

- Business Rule
- Validation
- Transaction
- Event Publishing

---

# Event

Gunakan Event jika:

- lintas domain
- notification
- automation
- analytics
- audit

Jangan gunakan Event untuk synchronous business flow.

---

# Permission

Selalu validasi:

- Authentication
- Workspace
- Permission

---

# Multi Tenant

Semua query harus berada dalam scope Workspace.

Tidak boleh ada cross-workspace access.

---

# API

Gunakan response standard.

```
success
data
meta
message
errors
```

---

# Database

Gunakan:

- UUID
- Soft Delete
- Timestamp
- FK
- Index

---

# Frontend

Server State

→ React Query

Global State

→ Zustand

UI State

→ React

---

# Components

Prioritas:

Reusable

↓

Composable

↓

Simple

---

# Naming

Entity

PascalCase

Variable

camelCase

Database

snake_case

Route

kebab-case

---

# Code Quality

Prefer:

- Small Function
- Pure Function
- Composition
- Early Return

Avoid:

- God Class
- Deep Nesting
- Duplicate Logic
- Magic Value

---

# Error Handling

Never ignore error.

Semua error harus:

- Logged
- Typed
- User Friendly

---

# Documentation

Jika mengubah architecture:

Update docs.

Jika mengubah domain:

Update domain docs.

Jika mengubah API:

Update API docs.

---

# AI Behavior

Selalu:

- baca context
- gunakan existing pattern
- hindari duplicate implementation
- refactor sebelum rewrite

Jangan:

- membuat pattern baru tanpa alasan
- mengubah architecture
- mengubah naming convention
- mengubah folder structure

---

# Decision Priority

Architecture

↓

Domain

↓

Business Rule

↓

Implementation

↓

Optimization