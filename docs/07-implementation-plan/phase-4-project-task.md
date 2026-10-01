# Phase 4 - Project & Task

## Goal

Membangun sistem eksekusi pekerjaan organisasi.

---

# Scope

## Project Management

Features:

- Create Project
- Assign Team
- Assign Member
- Track Progress
- Project Status

---

## Project Status

```
Draft

↓

Planned

↓

Active

↓

Completed

↓

Archived
```

---

## Project Ownership

Project memiliki:

- Owner
- Team
- Members

---

## Task Management

Features:

- Create Task
- Assign Task
- Update Status
- Add Comment
- Track Activity

---

## Task Status

Default:

```
Backlog

↓

Todo

↓

In Progress

↓

Review

↓

Done
```

---

# Relationships

```
Workspace

↓

Project

↓

Task

↓

Activity
```

---

# Backend

Implement:

- Project Module
- Task Module
- Assignment Service
- Progress Service

---

# Database

Tables:

```
projects

project_members

tasks

task_assignees

comments
```

---

# Progress Calculation

Project progress:

```
completed_task / total_task
```

Future:

- Weighted progress
- Milestone progress

---

# Events

Emit:

- ProjectCreated
- ProjectStarted
- ProjectCompleted
- TaskCreated
- TaskAssigned
- TaskCompleted

---

# Frontend

Implement:

## Project

- Project List
- Project Detail
- Project Overview

## Task

- Task Board
- Task Detail
- Assignment UI

---

# Permission

Rules:

Owner:

- Full access

Manager:

- Manage assigned project

Member:

- Update assigned task

---

# Business Value

Owner dapat:

- Melihat pekerjaan berjalan.
- Mengetahui progress.
- Melihat siapa mengerjakan apa.
- Mengidentifikasi hambatan.

---

# Success Criteria

- Organisasi dapat menjalankan project.
- Task dapat dilacak.
- Progress dapat dimonitor.