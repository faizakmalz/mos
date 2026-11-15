# ManagementOS — Agent Guide

Turborepo monorepo. NestJS API + Next.js web app, Postgres via TypeORM, npm workspaces.

## Layout

| Path | What |
|---|---|
| `apps/api` | NestJS 10 API (`@mos/api`) |
| `apps/web` | Next.js 15 web app (`@mos/web`) |
| `packages/config` | Shared config + `tsconfig.base.json` (`@mos/config`) |
| `packages/types` | Shared TypeScript types (`@mos/types`) |
| `database/` | DB assets |
| `docker/` | Local service definitions |
| `scripts/` | Utility + e2e scripts (plain `.cjs`/`.js`) |

Always run turbo commands from the repo root. Never `cd` into a workspace to run
turbo — `turbo` resolves the graph from the root only.

## Commands

```bash
npm run dev                      # run all apps in dev mode
npm run build
npm run lint
npm run typecheck                # tsc --noEmit across workspaces
npm run test                     # turbo test
npm run test:unit                # per-workspace unit tests
npm run typecheck --workspaces --if-present

# End-to-end (need the relevant service running)
npm run test:e2e:api
npm run test:e2e:permissions
npm run test:e2e:security
npm run test:e2e:ui

# Database (TypeORM 0.3.x)
npm run db:migrate
npm run db:migrate:generate
npm run db:migrate:revert
npm run db:seed
npm run roles:sync               # re-sync role<->permission matrix

npm run format                   # prettier
```

## Stack facts

- Node >= 20, npm >= 10 (`packageManager: npm@10.9.4`). Do not introduce pnpm/yarn.
- API: NestJS 10, TypeORM 0.3.x, `pg`, `@nestjs/config`, `@nestjs/jwt` + `passport-jwt`,
  `@nestjs/throttler`, `@nestjs/swagger`, `class-validator` / `class-transformer`.
- Storage: Cloudflare R2 via `@aws-sdk/client-s3`. Email: Resend.
- Cache: Redis (`REDIS_URL`).
- Path aliases: `@mos/*` maps to `packages/*/src`. Use them; do not deep-relative
  import across `packages/`.

## Conventions

- **Never hand-edit the DB schema.** Generate a TypeORM migration, then run it.
- **API surface changes need Swagger decorators.** `@nestjs/swagger` is the contract.
- **Anything state-changing needs a DTO + validation.** Use `class-validator`.
- **Anything authenticated needs a guard and belongs in the permission matrix.**
  Role/permission definitions are synced from a source of truth via
  `npm run roles:sync` — do not hand-edit the generated mapping.
- **Secrets never enter git.** All config comes from `.env` (see `.env.example`).
- Prefer `AGENTS.md` and `.opencode/skills/` over ad-hoc instructions in prompts,
  so behavior is version controlled.

## Before declaring work done

Load the `verify` skill. Never report success while `npm run typecheck` fails.