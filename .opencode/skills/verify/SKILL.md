---
name: verify
description: Run the full verification pipeline for ManagementOS before declaring any work complete. Use this after editing code, before committing, or when asked to confirm a change works.
license: MIT
compatibility: opencode
metadata:
  project: managementos
  workflow: verification
---

## What I do

I run the repo's own quality gates and report exactly what passed or failed.

## Steps

Run from the **repo root** (`C:\fz\project\MOSApp`). Never `cd` into a workspace to
run turbo — turbo only resolves the graph from the root.

1. `npm run typecheck` — **hard gate.** If this fails, stop and fix. Never claim
   success while typecheck is red.
2. `npm run lint`
3. `npm run test:unit`
4. Then the relevant e2e suites, depending on what changed:
   - `npm run test:e2e:api` — API behaviour
   - `npm run test:e2e:permissions` — **required** if you touched roles,
     permissions, guards, or anything RBAC-related
   - `npm run test:e2e:security` — **required** if you touched auth, JWT,
     throttling, or input validation
   - `npm run test:e2e:ui` — required if you touched `apps/web`
5. If TypeORM entities changed: `npm run db:migrate:generate`, then review the
   generated migration file before running it.

## When to use me

- After any non-trivial edit
- Before committing
- Before reporting a task as complete

## Rules

- Report failures verbatim; do not summarise away an error.
- If an e2e suite cannot run because its service is down, say so explicitly
  rather than implying it passed.
- Do not disable or weaken a test to make the pipeline green.