---
name: db-migration
description: Create, run, and safely revert TypeORM 0.3.x migrations for ManagementOS. Use when adding or changing an entity, column, index, or constraint, or when the user mentions schema changes or "migration".
license: MIT
compatibility: opencode
metadata:
  project: managementos
  stack: typeorm
---

## What I do

I change the Postgres schema the only way this repo allows: by generating a
migration and running it.

## Steps

Run from the repo root.

1. Edit the entity under `apps/api/src/**\/*.entity.ts`.
2. Generate the migration:
   ```bash
   npm run db:migrate:generate
   ```
   (wraps `typeorm migration:generate -d src/database/data-source.ts`)
3. **Read the generated file.** TypeORM often emits a destructive or ambiguous
   operation when it cannot infer intent. Fix the SQL by hand if needed.
4. Apply it:
   ```bash
   npm run db:migrate
   ```
5. Verify with `npm run db:migrate:revert` + re-apply if you need confidence the
   down path works.

## Rules

- **Never hand-edit the DB schema.** No raw `ALTER TABLE`, no `psql` DDL. The
  migration history is the source of truth.
- Never edit an already-applied migration file. Write a new one.
- Adding a non-nullable column to a populated table requires a default or a
  three-step add/backfill/alter.
- Renaming: prefer add-new + backfill + drop-old over `RENAME`, so the change is
  reversible.
- Add an index for any column you filter or join on.
- Seed data changes go through `npm run db:seed`, not the migration.

## When to use me

- New entity, or new column/index/constraint on an existing entity
- Schema drift between environments
- The user asks to "add a field" that must persist

## After finishing

Load the `verify` skill.