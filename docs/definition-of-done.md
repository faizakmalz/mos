# Definition of Done

Version: 1.0

## Purpose

Checklist standar sebelum fitur dianggap selesai.

---

# Feature Requirement

Required:

- [ ] Requirement dipahami.
- [ ] Flow utama tersedia.
- [ ] Edge case dipertimbangkan.
- [ ] Acceptance criteria terpenuhi.

---

# Architecture

Required:

- [ ] Mengikuti domain.
- [ ] Mengikuti engine.
- [ ] Tidak bypass architecture.
- [ ] Tidak membuat duplicate logic.

---

# Backend

Required:

- [ ] Entity updated.
- [ ] Migration dibuat jika perlu.
- [ ] Repository tersedia.
- [ ] Service tersedia.
- [ ] Validation tersedia.
- [ ] Permission checked.

---

# API

Required:

- [ ] Endpoint mengikuti standard.
- [ ] Response consistent.
- [ ] Error handling tersedia.
- [ ] Documentation updated.

---

# Frontend

Required:

- [ ] Component reusable.
- [ ] Loading state.
- [ ] Error state.
- [ ] Empty state.
- [ ] Permission UI.
- [ ] Responsive.

---

# Database

Required:

- [ ] Migration tested.
- [ ] Index diperiksa.
- [ ] Relationship benar.
- [ ] Data isolation aman.

---

# Security

Required:

- [ ] Authentication checked.
- [ ] Authorization checked.
- [ ] Input validation.
- [ ] No sensitive data exposure.

---

# Testing

Required:

- [ ] Unit test.
- [ ] Integration test.
- [ ] Critical flow tested.

---

# Documentation

Update jika berubah:

- [ ] Domain docs.
- [ ] API docs.
- [ ] Architecture docs.
- [ ] Changelog.

---

# Performance

Check:

- [ ] Query efficient.
- [ ] No unnecessary request.
- [ ] No memory leak.
- [ ] Cache considered.

---

# Deployment

Before merge:

- [ ] Build berhasil.
- [ ] Migration aman.
- [ ] Environment variable tersedia.
- [ ] Rollback strategy ada.

---

# Final Review

Feature selesai jika:

```
Code

+

Test

+

Security

+

Documentation

+

Deployment Ready
```
