# Phase 1 - Identity

## Goal

Membangun sistem identitas pengguna.

---

# Scope

## Account

Features:

- Register
- Login
- Logout
- Password Reset
- Email Verification

---

## User Profile

Data:

- Name
- Avatar
- Bio
- Contact
- Preferences

---

## Authentication

Support:

- Email Password
- OAuth (future)
- SSO (future)

---

## Session

Manage:

- Access Token
- Refresh Token
- Device Session

---

# Backend

Implement:

- User Entity
- Auth Service
- Token Service
- Session Repository
- Auth API

---

# Frontend

Implement:

- Login Page
- Register Page
- Forgot Password
- Profile Page
- Auth Guard

---

# Security

Required:

- Password hashing
- Token expiration
- Rate limiting
- Session revoke

---

# Events

Emit:

- UserRegistered
- UserLoggedIn
- UserLoggedOut
- PasswordChanged

---

# Database

Tables:

```
users

sessions

profiles
```

---

# Output

User dapat:

- Membuat account.
- Login.
- Mengelola profile.
- Memiliki session aman.

---

# Success Criteria

- Authentication berjalan.
- Session aman.
- User identity tersedia untuk sistem lain.