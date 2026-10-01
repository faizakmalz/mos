# Git Workflow

Version: 1.0

## Purpose

Standar kolaborasi development menggunakan Git.

---

# Branch Strategy

## Main Branch

```
main
```

Production ready.

---

## Development Branch

```
develop
```

Integration branch.

---

## Feature Branch

Format:

```
feature/<name>
```

Example:

```
feature/project-management
feature/task-comment
```

---

## Bug Fix

Format:

```
fix/<name>
```

Example:

```
fix/task-status-update
```

---

## Hotfix

Format:

```
hotfix/<name>
```

Untuk production issue.

---

# Commit Convention

Format:

```
type(scope): description
```

---

## Types

```
feat
fix
refactor
docs
test
chore
perf
```

---

## Examples

```
feat(project): add project creation flow

fix(task): resolve status transition bug

docs(domain): update task specification
```

---

# Commit Rules

- Satu commit satu tujuan.
- Hindari commit besar campuran.
- Gunakan bahasa konsisten.
- Jangan commit file sementara.

---

# Pull Request

Required:

- Description
- Related issue
- Testing result
- Screenshot (UI change)

---

# Review Checklist

Check:

- Architecture compliance
- Security
- Performance
- Tests
- Documentation

---

# Database Change

Jika mengubah schema:

Wajib:

- Migration file
- Update schema docs
- Update entity

---

# API Change

Jika mengubah API:

Wajib:

- Update API docs
- Backward compatibility check

---

# Release Flow

```
feature

↓

develop

↓

release

↓

main
```

---

# Rollback

Production issue:

```
main

↓

hotfix

↓

release
```

---

# AI Agent Rule

Sebelum membuat perubahan besar:

1. Inspect existing code.
2. Follow existing pattern.
3. Update documentation jika diperlukan.
4. Jangan rewrite tanpa alasan.