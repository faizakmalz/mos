# ManagementOS

Organizational Intelligence Platform — built with NestJS + Next.js + PostgreSQL.

---

## Stack

| Layer | Technology |
|-------|-----------|
| Backend API | NestJS 10, TypeORM, PostgreSQL 16 |
| Frontend | Next.js 15 (App Router), React 19, Tailwind |
| State | Zustand (global), TanStack Query 5 (server) |
| Auth | JWT (access + refresh tokens), per-workspace RBAC |
| AI | OpenAI (`OPENAI_MODEL`, default `gpt-4o-mini`) |
| Storage | Cloudflare R2 / S3, with local-disk fallback |
| Infra | Docker, Docker Compose |

**Ports:** web `3000`, API `8000`, PostgreSQL `5432`, Redis `6379`.

---

## Prerequisites

- Node.js >= 20
- npm >= 10
- Docker Desktop (for PostgreSQL + Redis)

---

## Quick Start

### 1. Clone & install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
# Root level
cp .env.example .env

# API
cp apps/api/.env.example apps/api/.env

# Web
cp apps/web/.env.example apps/web/.env
```

Edit `apps/api/.env` — the defaults work with docker-compose as-is.

### 3. Start the database

```bash
docker compose -f docker/docker-compose.yml up -d
```

This starts:
- PostgreSQL on port **5432**
- Redis on port **6379**

Wait a few seconds for PostgreSQL to be ready, then check:
```bash
docker compose -f docker/docker-compose.yml ps
```

### 4. Run database migrations

```bash
cd apps/api
npm run db:migrate
```

This creates all tables: users, workspaces, members, projects, tasks, goals, workflows, activities, dashboards, AI tables.

### 5. Start the API

```bash
# In apps/api directory
npm run dev
```

API runs on: **http://localhost:8000**
Swagger docs: **http://localhost:8000/api/docs**

### 6. Start the Web app

```bash
# In a new terminal, from apps/web directory
npm run dev
```

Web app runs on: **http://localhost:3000**

---

## Full Development (from root, requires turbo)

```bash
# Install turbo globally (optional)
npm install -g turbo

# Start everything
npm run dev
```

---

## First Steps After Launch

1. Open **http://localhost:3000**
2. Click **Create an account** → register with your email
3. You'll be redirected to **Create your workspace** — fill in name and slug
4. You're now on the dashboard!

### Explore features:
- **Dashboard** — workspace metrics, activity feed, AI summary (needs OPENAI_API_KEY)
- **Projects** → create a project → open it → add tasks on the Kanban board
- **Members** → invite teammates via email link
- **Teams** → create teams and assign members
- **Goals** → define organizational objectives
- **Workflows** → configure custom state lifecycles
- **AI Assistant** → chat with the AI about your workspace (needs OPENAI_API_KEY)

---

## Enable AI Features

Add your OpenAI key to `apps/api/.env`:

```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

Then restart the API. AI features include:
- Weekly workspace summary on the dashboard
- Project health insights on each project page
- AI chat assistant on the AI page

---

## Database Management

```bash
# From apps/api/

# Run pending migrations
npm run db:migrate

# Revert last migration
npm run db:migrate:revert

# Generate migration from entity changes
npm run db:migrate:generate -- src/database/migrations/MyMigrationName

# Seed dev data
npm run db:seed
```

`db:seed` reconciles the four system roles (Owner / Admin / Member / Viewer)
against `permissions.constants.ts`. Role permissions are snapshotted per
workspace, so adding a permission to the constants does not update existing rows —
run this after any permission change, or AI/role-gated routes will 403 everyone.

### Role permissions drift
```bash
npm run roles:sync -- --dry-run   # preview
npm run roles:sync                # apply
```

### pgAdmin (optional UI)
```bash
docker compose -f docker/docker-compose.yml --profile tools up -d
# Open http://localhost:5050
# Email: admin@managementos.dev  Password: admin
```

---

## Testing

```bash
npm run typecheck        # tsc --noEmit across api + web
npm run test:unit        # jest (api) + vitest (web)
```

End-to-end suites need the API and a **production build** of the web app running.
Copy `.env.test.example` to `.env.test` and fill it in first.

```bash
npm run test:e2e:api           # 98 assertions
npm run test:e2e:permissions   # 11
npm run test:e2e:security      # 21 — cross-tenant isolation
npm run test:e2e:ui            # Playwright, run against `next start`
```

### Creating the test fixture automatically

The suites expect two users in a shared workspace, a project, and a second
workspace that only one of them belongs to. `npm run e2e:seed` creates all of it
against a running API and writes a ready-to-use env file, so a clean database
needs no manual setup:

```bash
npm run e2e:seed .env.test          # writes credentials + generated ids
npm run test:e2e:api
```

Point the suites at a different file with `TEST_ENV_FILE=path/to/env npm run test:e2e:api`.
Individual values in the real environment take precedence over the file.

> Run the UI suite against a production build, not `next dev`: the dev server
> grows past 1.9 GB and compiles routes on demand,
> which makes Playwright navigations time out unpredictably.
>
> It uses Playwright's bundled Chromium. Set `E2E_BROWSER_CHANNEL=msedge` to use
> Edge instead.

---

## API Documentation

Swagger UI is available at **http://localhost:8000/api/docs** in development mode.

All endpoints require `Authorization: Bearer <token>` except:
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/forgot-password`
- `POST /api/v1/auth/reset-password`
- `GET /api/health`

Workspace-scoped endpoints require the `X-Workspace-ID` header.

---

## Project Structure

```
management-os/
├── apps/
│   ├── api/          NestJS backend
│   │   └── src/
│   │       ├── modules/       Domain modules (auth, workspace, project, task, ...)
│   │       ├── common/        Shared (guards, middleware, interceptors, entities)
│   │       ├── config/        App/DB/JWT configuration
│   │       └── database/      TypeORM module + migrations
│   └── web/          Next.js frontend
│       └── src/
│           ├── app/           App Router pages
│           ├── components/    UI primitives + shared components
│           ├── hooks/         React Query hooks
│           ├── lib/           API clients, utilities
│           └── stores/        Zustand stores
├── packages/
│   ├── types/         Shared TypeScript types
│   └── config/        Shared configuration
├── database/
│   ├── migrations/    (auto-generated, in apps/api)
│   └── seeds/         Dev seed scripts
├── docker/
│   ├── docker-compose.yml
│   ├── Dockerfile.api
│   └── Dockerfile.web
└── docs/              Full product documentation
```

---

## Implemented Phases

| Phase | Domain | Status |
|-------|--------|--------|
| 0 | Foundation (monorepo, infra, DB) | ✅ |
| 1 | Identity (auth, users, sessions) | ✅ |
| 2 | Workspace (multi-tenant, settings) | ✅ |
| 3 | Organization, Teams, Members, Roles | ✅ |
| 4 | Projects, Tasks (kanban), Goals | ✅ |
| 5 | Workflow Engine (states, transitions) | ✅ |
| 6 | Dashboard & Analytics (metrics) | ✅ |
| 7 | AI (chat, summaries, insights) | ✅ |
