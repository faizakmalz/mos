# Phase 6 - Dashboard

## Goal

Memberikan insight operasional untuk owner, manager, dan team.

---

# Concept

Dashboard mengambil data dari:

```
Project

+

Task

+

Member

+

Activity

+

Goal

↓

Insight
```

---

# Scope

## Workspace Dashboard

Untuk owner.

Metrics:

- Total Project
- Active Task
- Team Activity
- Completion Rate
- Organization Health

---

## Team Dashboard

Untuk manager.

Metrics:

- Team Progress
- Member Workload
- Task Status
- Blocked Work

---

## Personal Dashboard

Untuk employee.

Metrics:

- Assigned Task
- Deadline
- Progress
- Activity

---

# Widget System

Dashboard menggunakan widget.

Example:

```
Dashboard

├── Project Progress
├── Task Overview
├── Member Activity
└── Performance Chart
```

---

# Backend

Implement:

- Dashboard Service
- Metrics Service
- Aggregation Query

---

# Database

Tables:

```
dashboards

dashboard_widgets

saved_filters
```

---

# Metrics

Initial:

```
Task Completion Rate

Project Progress

Active Members

Overdue Tasks

Activity Count
```

---

# Frontend

Implement:

- Dashboard Builder
- Widget Layout
- Chart Components
- Filter System

---

# Permission

Dashboard mengikuti:

- Workspace Role
- Team Scope
- Data Permission

---

# Performance

Required:

- Aggregated query
- Cache metrics
- Background calculation

---

# Events

Consume:

- TaskCompleted
- ProjectUpdated
- MemberActivity

---

# Business Value

Owner dapat:

- Melihat kondisi organisasi.
- Mengetahui bottleneck.
- Mengukur produktivitas.
- Membuat keputusan berdasarkan data.

---

# Success Criteria

- Dashboard tersedia.
- Data realtime/near realtime.
- Role-based visibility berjalan.