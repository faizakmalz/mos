# Product Terminology

> Version: 1.0
> Status: Draft
> Last Updated: 2026-08-02

---

# Purpose

Dokumen ini mendefinisikan istilah resmi yang digunakan dalam ManagementOS.

Tujuan utama dokumen ini adalah menciptakan bahasa yang konsisten antara:

- Product Team
- Engineering Team
- Design Team
- AI Agent
- Documentation
- API
- Database

Satu konsep harus memiliki satu istilah resmi.

---

# General Terminology

---

# Workspace

## Definition

Workspace adalah ruang kerja utama tempat sebuah organisasi atau kelompok menggunakan ManagementOS.

Workspace merupakan boundary utama untuk:

- data isolation,
- subscription,
- billing,
- configuration,
- members,
- organization settings.

---

## Example

Sebuah perusahaan dapat memiliki:

```
Workspace:
ChannelQ
```

Dengan seluruh data:

- anggota,
- project,
- team,
- dashboard,
- workflow.

---

## Rules

- Satu user dapat memiliki akses ke beberapa workspace.
- Data antar workspace harus terisolasi.
- Workspace memiliki konfigurasi sendiri.

---

# Organization

## Definition

Organization adalah representasi struktur bisnis atau kelompok yang menggunakan Workspace.

Organization mendefinisikan bagaimana manusia, unit, dan pekerjaan diatur.

---

## Example

Company:

```
Organization

├── Engineering
├── Marketing
└── Finance
```

University:

```
Organization

├── Faculty
├── Department
└── Laboratory
```

---

## Rules

Organization tidak boleh diasumsikan memiliki struktur tertentu.

Tidak semua organization memiliki:

- department,
- division,
- position,
- hierarchy yang sama.

---

# Unit

## Definition

Unit adalah komponen struktural dalam sebuah Organization.

Unit digunakan untuk membangun hierarchy organisasi secara fleksibel.

---

## Example

Company:

```
Organization

Engineering Unit

Backend Unit

Frontend Unit
```

NGO:

```
Organization

Program Unit

Volunteer Unit
```

---

## Rules

Unit dapat memiliki parent-child relationship.

Contoh:

```
Engineering

└── Backend

    └── API Team
```

---

# Team

## Definition

Team adalah kelompok anggota yang bekerja bersama untuk tujuan tertentu.

Team dapat berada di dalam Unit maupun Project.

---

## Example

```
Engineering Unit

└── Backend Team
```

---

## Rules

Team tidak selalu sama dengan Unit.

Unit merepresentasikan struktur organisasi.

Team merepresentasikan kelompok kerja.

---

# Member

## Definition

Member adalah identitas seseorang yang memiliki akses terhadap Workspace.

Member dapat memiliki:

- role,
- permission,
- assignment,
- relationship dengan organization unit.

---

## Example

```
Member

John Doe

Role:
Engineering Manager
```

---

# Role

## Definition

Role adalah kumpulan tanggung jawab dan izin yang diberikan kepada Member.

Role menentukan apa yang dapat dilakukan seseorang.

---

## Example

Default role:

```
Owner

Admin

Manager

Member

Guest
```

---

## Rules

Role harus configurable.

Organization dapat membuat custom role.

---

# Permission

## Definition

Permission adalah aturan granular yang menentukan kemampuan melakukan suatu aksi.

---

## Example

```
Project

view

create

edit

delete

approve
```

---

## Rules

Permission tidak boleh hanya berbasis role.

Sistem harus mendukung:

Role Based Access Control

dan

Attribute Based Access Control.

---

# Project

## Definition

Project adalah aktivitas terstruktur yang memiliki tujuan, waktu, dan hasil tertentu.

---

## Example

```
Project

Website Redesign

Goal:

Launch new website
```

---

## Relationship

Project dapat memiliki:

- Member
- Team
- Task
- Goal
- Milestone
- Activity

---

# Task

## Definition

Task adalah unit pekerjaan terkecil yang dapat diberikan kepada seseorang atau kelompok.

---

## Example

```
Task

Create Login API

Assignee:

Backend Developer
```

---

## Relationship

Task dapat memiliki:

- Project
- Parent Task
- Assignee
- Dependency
- Activity
- Comment

---

# Assignment

## Definition

Assignment adalah hubungan antara seseorang dengan pekerjaan atau tanggung jawab tertentu.

---

## Why Assignment Exists

ManagementOS tidak hanya membutuhkan "owner".

Satu aktivitas dapat memiliki beberapa hubungan:

Example:

```
Task

Owner:
Backend Lead

Assignee:
Developer A

Reviewer:
Developer B

Watcher:
Manager
```

---

# Goal

## Definition

Goal adalah target yang ingin dicapai oleh individu, team, atau organization.

---

## Example

```
Goal:

Increase customer retention

Target:

90%
```

---

# KPI

## Definition

Key Performance Indicator adalah metric yang digunakan untuk mengukur keberhasilan terhadap goal tertentu.

---

## Example

Goal:

Improve Support

KPI:

Average response time

Target:

< 2 hours
```

---

# Metric

## Definition

Metric adalah nilai terukur yang digunakan untuk analisis.

---

## Example

```
Completed Tasks

Active Users

Project Completion Rate
```

---

# Activity

## Definition

Activity adalah representasi kejadian yang terjadi di dalam sistem.

Activity merupakan salah satu konsep paling penting dalam ManagementOS.

---

## Example

```
User created task

Task completed

Meeting scheduled

Document updated

Member invited
```

---

## Purpose

Activity menjadi sumber:

- timeline,
- audit,
- analytics,
- notification,
- AI context.

---

# Event

## Definition

Event adalah perubahan keadaan yang dikirimkan oleh sistem untuk diproses oleh komponen lain.

---

## Example

```
TaskCompleted

MemberJoined

ProjectDelayed
```

---

# Workflow

## Definition

Workflow adalah aturan perjalanan sebuah entity dari satu kondisi ke kondisi lain.

---

## Example

Task:

```
Todo

↓

In Progress

↓

Review

↓

Done
```

---

# Automation

## Definition

Automation adalah proses otomatis yang berjalan berdasarkan trigger, kondisi, dan aksi.

---

## Structure

```
Trigger

↓

Condition

↓

Action
```

---

## Example

```
Task overdue

↓

Notify Manager

↓

Create Follow Up
```

---

# Dashboard

## Definition

Dashboard adalah kumpulan visualisasi yang menampilkan informasi organisasi.

Dashboard bukan sumber data.

Dashboard mengambil data dari domain lain.

---

# Insight

## Definition

Insight adalah informasi bermakna yang dihasilkan dari analisis data.

---

## Example

Raw Data:

```
20 overdue tasks
```

Insight:

```
Backend team memiliki risiko keterlambatan release.
```

---

# Health Score

## Definition

Health Score adalah representasi kondisi suatu entity berdasarkan beberapa metric.

---

## Example

```
Project Health

85%

Status:

Healthy
```

---

# AI Context

## Definition

AI Context adalah kumpulan informasi yang diberikan kepada AI agar memahami situasi organisasi.

---

## Example

AI Context:

```
Project

Members

Activities

Documents

Goals

Metrics
```

---

# Organization Intelligence

## Definition

Kemampuan sistem untuk memahami kondisi organisasi berdasarkan data yang tersedia.

---

## Formula

```
Data

↓

Context

↓

Insight

↓

Decision
```

---

# Domain

## Definition

Domain adalah area tanggung jawab bisnis dalam sistem.

---

## Example

```
Work Domain

Organization Domain

Intelligence Domain
```

---

# Engine

## Definition

Engine adalah kemampuan fundamental yang digunakan oleh berbagai domain.

---

## Example

```
Permission Engine

Workflow Engine

Activity Engine

AI Engine
```

---

# Module

## Definition

Module adalah implementasi kemampuan bisnis dalam suatu domain.

---

## Example

```
Project Module

Meeting Module

Performance Module
```

---

# Feature

## Definition

Feature adalah kemampuan spesifik yang digunakan oleh pengguna.

---

## Example

```
Create Project

Assign Task

Generate Report
```

---

# Relationship Hierarchy

Struktur konsep ManagementOS:

```
Platform

↓

Engine

↓

Domain

↓

Module

↓

Feature

↓

User Experience
```

---

# Final Rule

Jika sebuah konsep baru ditambahkan ke produk, konsep tersebut harus memiliki:

- definisi yang jelas,
- ownership domain,
- relationship,
- lifecycle,
- penggunaan yang konsisten.

Tidak boleh ada istilah baru yang dibuat tanpa memperbarui terminology ini.