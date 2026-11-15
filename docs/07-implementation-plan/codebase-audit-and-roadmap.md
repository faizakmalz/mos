# Codebase Audit & Improvement Roadmap

**Date:** 2026-10-01
**Scope:** Full review of `apps/api`, `apps/web`, `packages/`, `scripts/`, `docs/`, infra
**Trigger:** Notes & Docs feature verification + user-reported 403 / silent-failure bugs
**Status:** Phase A (P0 data-loss & crash fixes) implemented and verified

---

## 1. Executive Summary

ManagementOS is a multi-tenant organizational intelligence platform. The **Notes** and **Docs**
modules are feature-complete on paper (CRUD, three scopes, pin/archive, upload/download,
versioning) but shipped with **silent data-loss bugs** and a **missing runtime dependency**.

The most serious findings:

| Severity | Finding |
|---|---|
| 🔴 Critical | **No git repository exists.** All work is unversioned and unrecoverable |
| 🔴 Critical | **Live R2 credentials hardcoded** in `scripts/list-r2.cjs` |
| 🔴 Critical | **Note body edits were silently discarded** (ref-based debounce never fired) |
| 🔴 Critical | **`fflate` missing from `apps/api` deps** → every blank-xlsx create returns 500 |
| 🟠 High | **Workspace endpoints have no permission checks** — any authenticated user can read any workspace |
| 🟠 High | **`MemberContextGuard` fails open** with empty permissions |
| 🟠 High | Upload with no file returns **500 instead of 400** |
| 🟡 Medium | Zero unit tests; `npm test` always green via `--passWithNoTests` |
| 🟡 Medium | `ErrorState` component built but never rendered anywhere |

**Verification status after Phase A:** API typecheck ✅ · Web typecheck ✅ · `nest build` ✅ ·
`next build` ✅ · API E2E **48/48** ✅ · Permission E2E **11/11** ✅ · UI E2E pending clean re-run.

---

## 2. Application Overview

### Stack

| App | Technology | Port | Purpose |
|---|---|---|---|
| `apps/api` | NestJS 10, TypeORM, PostgreSQL 16, Redis 7 | 8000 | REST API, Swagger at `/api/docs` |
| `apps/web` | Next.js 15 (App Router), React 19, TanStack Query 5, Tailwind | 3000 | Frontend |
| `packages/types` | Shared TypeScript types | — | Cross-app contracts |
| `packages/config` | Shared config | — | TS/ESLint presets |

Monorepo uses **npm workspaces + Turbo**. Infra via `docker/` (Postgres, Redis, pgAdmin).

### Domain Model

```
Workspace (tenant boundary)
├── Members ── Roles (RBAC, permissions snapshotted per workspace)
├── Organizations / Teams
├── Projects
│   └── Tasks (kanban) ── Comments
├── Goals
├── Workflows (state lifecycles)
├── Timeline Events
├── Activity Log (append-only)
├── Dashboard Metrics
├── AI (chat / summaries / insights)
├── Notes   ← newer module
└── Docs    ← newer module
```

---

## 3. Architecture Essentials

### 3.1 Guard chain (all global, `app.module.ts:73-76`)

Every request passes through these in order:

```
TenantMiddleware      → resolves req.workspaceId from header | /workspaces/:uuid | ?workspaceId=
JwtAuthGuard          → validates Bearer token → req.user
WorkspaceGuard        → 400 "Workspace context is required" if req.workspaceId missing
MemberContextGuard    → loads member, flattens role perms → req.userPermissions
PermissionsGuard      → 403 "Insufficient permissions" if @RequirePermissions unmet
```

> **Gotcha:** Roles are **snapshotted per workspace** into `roles.permissions` (JSONB).
> Editing `apps/api/src/common/auth/permissions.constants.ts` does **NOT** affect existing
> database rows — a migration or manual `UPDATE` is required.

### 3.2 Storage abstraction (`apps/api/src/common/storage/`)

A factory picks the implementation at boot:
- `S3StorageService` when `R2_BUCKET` + `R2_ACCESS_KEY_ID` + `R2_SECRET_ACCESS_KEY` are set
- otherwise `LocalStorageService`

Currently configured against **Cloudflare R2**, bucket `corsic-master`.

### 3.3 Notes vs Docs data model

| | Notes | Docs |
|---|---|---|
| Storage | JSONB `content` only | JSONB `content` **+ binary in object storage** |
| Editor | TipTap | TipTap (docx) / Univer (xlsx) |
| Versioning | none | `version` counter, increments on `saveFile` |
| Download | n/a | `GET /docs/:id/download` |
| Save-back | n/a | `POST /docs/:id/file` |
| Import | n/a | **mammoth** converts uploaded `.docx` → HTML |
| Spreadsheets | n/a | **Univer 0.25**; built-in import/export requires an "Univer Server" we don't host → `apps/web/src/lib/xlsx-convert.ts` performs **SheetJS** conversion as the real path |

**Doc scopes:** `workspace` | `project` | `personal`. Personal rows carry `profileId = userId`
and are hard-isolated in `findOne` (403 on another user's personal doc).

---

## 4. Feature Status Matrix

| Area | Status | Notes |
|---|---|---|
| Auth (register/login/refresh/me/reset) | ✅ Complete | `forgotPassword` leaks reset token when `NODE_ENV !== production` |
| Workspace CRUD + settings | ⚠️ **Insecure** | All routes `@NoWorkspaceRequired()`, zero `@RequirePermissions`, no membership check |
| Members / Invites / Roles | ✅ Complete | Core of RBAC |
| Organizations | ⚠️ Partial | No `DELETE` (archive only), no pagination |
| Teams | ✅ Complete | — |
| Projects | ✅ Complete | — |
| Tasks (kanban) | ✅ Complete | No pagination |
| Comments | ⚠️ Buggy | Wrong permissions (see §6) |
| Goals | ✅ Complete | — |
| Workflows | ⚠️ Partial | No DELETE / create-state / create-transition endpoints |
| Timeline / Activity | ✅ Complete | Activity is append-only |
| Dashboard & metrics | ✅ Complete | Largest service (~590 lines) |
| AI | 🔴 Stub | No permission checks; silent mock without API key; ignores `OPENAI_MODEL` |
| **Notes** | ✅ Fixed this cycle | Autosave was broken |
| **Docs** | ✅ Fixed this cycle | Upload validation + editor hardening |
| Mail | ⚠️ By-design stub | Silent no-op + log without `RESEND_API_KEY` |
| Cache / Queue / Search / Realtime / Cron | ❌ Documented only | `docs/04-backend/{cache,jobs,search,event}.md`; **zero implementation**. `REDIS_URL` set but no Redis client |

---

## 5. Bugs Fixed in This Cycle (Phase A)

| # | Bug | Impact | Fix |
|---|---|---|---|
| 1 | `fflate` imported by `doc.service.ts:312` but absent from `apps/api/package.json` | Every blank-xlsx create → **500** | Added `"fflate": "^0.8.2"` + install |
| 2 | `doc.controller.ts` used bare `FileInterceptor('file')`; `doc.service.ts` dereferenced `file.buffer` unguarded | Upload/save with no file → **500** not 400 | Added `docFileInterceptor()` (extension + MIME filter, 25 MB limit) and null guards in **both** controller and service |
| 3 | `note-editor-sheet.tsx` debounced `contentRef.current` — a mutable ref never triggers re-render | **All note body edits silently lost.** Also PATCHed `''` over title on mount | Rewrote as state-driven debounce (600 ms) with flush-on-close via `handleClose()` |
| 4 | Late-arriving `useNote` response overwrote the title being typed | Typed titles reverted to "Untitled note" | `titleDirty` ref — adopt server value only when not dirty; reset on `note?.id`. Same pattern applied to `doc-editor-sheet.tsx` |
| 5 | `saveCurrentWorkbook()` returned `null` on failure; `xlsx-editor.tsx:33` did `if (file) onSave(file)` | Save button did nothing, zero feedback | Function now **throws** a human-readable message; editor renders it in `p.text-destructive` |
| 6 | `xlsx-univer.tsx` reset `readyFlag = false` on unmount without settling pending `whenReady()` resolvers | Save promise could hang forever | Added `resetReady()` that settles waiters → fail fast instead of hang |
| 7 | `doc-editor-sheet.tsx` ran **mammoth on xlsx buffers** (effect deps `[id]`, read stale `doc?.content`) | Wasted work, silent failures, duplicate downloads | Gated to `docType === 'docx' && !docContent`, deps `[id, docType]`, conversion failure now surfaces an error |

### Files touched

```
apps/api/package.json                                  + fflate
apps/api/src/modules/docs/doc.controller.ts            + docFileInterceptor, null guards
apps/api/src/modules/docs/doc.service.ts               + upload/saveFile null guards
apps/web/src/components/notes/note-editor-sheet.tsx    ~ rewritten autosave
apps/web/src/components/docs/xlsx-univer.tsx           ~ save throws, resetReady
apps/web/src/components/docs/xlsx-editor.tsx           + error UI
apps/web/src/components/docs/doc-editor-sheet.tsx     ~ mammoth gating, titleDirty
scripts/e2e-ui-tests.js                                ~ rewritten (see §8)
```

---

## 6. Open Bugs (Prioritized)

### 🔴 P0/P1 — Security

1. **Workspace endpoints bypass authorization.** `workspace.controller.ts:27,38,46,54,67,75,88`
   are all `@NoWorkspaceRequired()` with **no `@RequirePermissions`** and no membership check.
   `GET /workspaces/:id`, `/:id/settings`, `/:id/members` accept any authenticated caller.
2. **`MemberContextGuard` fails open.** `member-context.guard.ts:72-96` — if the member lookup
   returns `null` *or throws*, it sets `permissions = []` and returns `true`. Paired with #1,
   non-members pass straight through.
3. **Comment permissions are wrong.**
   - `comment.controller.ts:43` — create requires `task.update` (should be `comment.create`)
   - `comment.controller.ts:69` — delete requires `comment.update` (should be `comment.delete`)
   - Result: `comment.delete` constant is dead code; editors without `task.update` cannot comment.
4. **AI routes have zero permission checks.** `ai.controller.ts:23,34,44,56,62` — any member with a
   guessed `X-Workspace-ID` can consume OpenAI quota. Also `memberId` params actually receive userId.

### 🟠 P1 — Data safety & correctness

5. **Doc soft-delete destroys the binary.** `doc.service.ts:228-237` calls `softRemove` on the row
   **and** `storage.delete()` on the object — unrecoverable despite the "soft" delete.
   Notes correctly do not do this.
6. **Downloads buffer the entire file in memory.** `doc.service.ts:272-281`. No streaming, no range
   requests, and `filename` is interpolated into `Content-Disposition` unescaped (header injection).
7. **No pagination anywhere.** `doc.service.ts:133-172`, `note.service.ts:88-126`,
   `task.service.ts:180` all use unbounded `getMany()` → OOM risk as workspaces grow.
8. **`togglePin` / `toggleArchive` coerce a missing body to `false`** — a malformed PATCH silently
   **unpins** or **unarchives** a document.
9. **`scope=workspace` silently drops project docs/notes** when `projectId` is omitted.
10. **`data-source.ts:18-28` uses CWD-dependent globs** — `node dist/main` from a different
    working directory breaks entity/migration discovery.
11. **`tenant.middleware.ts:75-82` public-route allowlist mismatches actual prefixes**
    (`/api/health` vs the versioned `/api/v1/health`), so health checks can 400.
12. **No file limits outside docs.** `multer` limits are applied only in the docs controller.

### 🟡 P2 — Frontend UX

13. **`ErrorState` component exists but is never imported.** Every docs/notes/dashboard page
    handles only `isLoading`; a failed query renders an empty state instead of an error.
14. **Pin/archive/delete are hover-only** (`opacity-0 group-hover:opacity-100` in
    `docs-list.tsx:60`, `notes-list.tsx:52`) — unreachable via touch or keyboard.
15. **No archived view.** All list queries hard-code `archived:false`, making archived items
    effectively unreachable (no restore path in the UI).
16. **Delete has no confirmation**, no optimistic update, no pending state.
17. **Personal Docs / Notes are orphan routes** — no sidebar link to `/docs/personal`
    or `/notes/personal`.
18. **`docx-viewer.tsx`** swallows render errors, has no loading state, no cleanup on buffer
    change, and hardcodes `bg-white` (breaks dark mode).
19. **Upload type detection is case-sensitive** — `docs-page.tsx:52` uses
    `file.name.endsWith('.xlsx')`, so `.XLSX`/`.xls`/`.doc` are misclassified as docx.
    No size/MIME validation and no error feedback on failure.
20. **401 refresh has no request queue** (`client.ts:116-135`) — parallel 401s race and replay
    with stale tokens.
21. **xlsx round-trip is lossy** — `xlsx-convert.ts` preserves only values and formulas;
    styles, merges, images and validations are dropped on save-back.
22. **Univer instance is module-global and recreated per buffer** — heavy, and two spreadsheets
    cannot coexist.

---

## 7. Unfinished Work

| Item | Detail |
|---|---|
| 🔴 **No git repository** | `.git` does not exist. `.github/workflows/ci.yml` expects `main`/`develop`. Highest risk item in this document |
| 🔴 **Live secrets in repo** | `scripts/list-r2.cjs` hardcodes R2 endpoint + access key + secret. Test password appears in ~14 scripts |
| **Zero unit tests** | No `*.spec.ts` anywhere. `jest --passWithNoTests` makes `npm test` always green. Web has no test runner |
| **`db:seed` is a no-op** | `package.json:17` targets `src/database/seeds/run.ts`; the directory doesn't exist and the runner body is commented out |
| **14 debug scripts** | `scripts/dbg-*.cjs` (Univer probes, xlsx probes, UI probes) all hardcode credentials + workspace UUIDs |
| **`.env.example` is wrong** | Documents `AWS_*`; code reads `R2_*`. Missing `API_VERSION`, `STORAGE_LOCAL_ROOT`, `REDIS_PORT`. `OPENAI_MODEL` documented but never read |
| **React 19 vs `@types/react` 18** | `apps/web/package.json:35-37` — guaranteed type conflicts |
| **Dead code** | `DocService.signedUrl()`, `DocService.updateFileViaSave()`, `note.service.assertProjectAccess()`, `LocalStorageService.getSignedUrl()` → nonexistent `/api/v1/files/*` |
| **Stale docs** | `docs/project-structure.md` describes `apps/mobile`, `apps/worker`, `packages/{ui,utils,sdk}` — none exist. `README.md` claims Next.js 14 / GPT-4o. `database/schema/README.md` omits notes, docs, timeline, comments |
| **Broken Dockerfiles** | `docker/Dockerfile.api|web` use `--filter=api/web` instead of `@mos/api`/`@mos/web`; web assumes `.next/standalone` but `output:'standalone'` isn't configured. Compose defines no api/web services |

---

## 8. Test Status

| Suite | Script | Result |
|---|---|---|
| API E2E | `scripts/e2e-api-tests.cjs` | ✅ **83 / 83** |
| Permission E2E | `scripts/e2e-permissions-tests.cjs` | ✅ **11 / 11** |
| Security E2E | `scripts/e2e-security-tests.cjs` | ✅ **17 / 17** (new — cross-tenant isolation) |
| UI E2E (Playwright) | `scripts/e2e-ui-tests.js` | ✅ **54 / 54** (green 2026-10-02, against a production build) |

All four suites read credentials and workspace IDs from `.env.test` via
`scripts/test-env.cjs` (template: `.env.test.example`). No secrets in scripts.

> **Run the UI suite against a production build, not `next dev`.** In dev the server
> grows past 1.9 GB and compiles routes on demand, which makes Playwright
> navigations time out unpredictably. Use `npm run build && npm run start` in
> `apps/web`, and `E2E_TIMEOUT_MS` to override the default 60 s timeout.

### UI suite rewrite (`scripts/e2e-ui-tests.js`)

Expanded from 18 to 33 assertions, adding:
- programmatic cell editing via `window.__univerAPI` (canvas coordinate clicks were unreliable headless)
- xlsx round-trip: edit → save → version bump → download → unzip → verify cell XML
- rich docx preview (heading + bold/italic)
- personal docs & notes scope isolation
- project-scoped upload + workspace isolation
- notes pin / unpin / archive lifecycle
- download-button presence

### Resolution of the previous UI failures (2026-10-02)

Suite is now **33/33 green**. Re-diagnosing the failures produced a different
conclusion than the earlier notes above:

- **xlsx `save v=1` — test bug, and the earlier diagnosis was incomplete.** The old
  note blamed selecting the doc by `createdAt` in the API assertions. The actual
  cause was earlier in the flow: the row locator
  `div.group` + `hasText: /e2e-sheet-\d+/` + `.first()` also matched rows left over
  from previous runs, so the browser **opened and saved an old document**. The save
  request went to a doc created 2026-08-23 while the assertions read the freshly
  uploaded one. Both the locator and the API-side selection now match the exact
  uploaded title.
- **`note content persisted server-side` — a REAL app bug, not a test bug.** The
  earlier note treated the content failures as `waitFor` timing. It was not: the
  typed text persisted but was **missing its final character**. `note-editor-sheet.tsx`
  held the pending draft in `useState` and closed over it in `flushContent`, so the
  debounce timer was scheduled during a render where `setContentDraft` had not yet
  applied — it always saved the content **one keystroke behind**, then cleared the
  state so the later close-flush was a no-op. Fixed by holding the draft in a ref,
  matching `doc-editor-sheet.tsx`. Any note/doc edited and closed within ~600 ms of
  the final keystroke silently lost that last character.
- `project page links to Docs tab`, `personal doc visible` — timing; resolved with
  proper `locator.waitFor()`.

---

## 9. Improvement Roadmap

### Phase 0 — Stop the bleeding *(~1 hour)* — ✅ **complete 2026-10-02**

1. ✅ `git init`, write `.gitignore`, make an initial commit (`35c6d35`).
2. ⚠️ **Rotate the R2 access keys.** — file deleted, **rotation still owed by an admin.**
3. ✅ Test credentials moved to `.env.test` via `scripts/test-env.cjs`.
4. ✅ 14 `dbg-*.cjs` probes deleted; surviving assertions already folded into the UI suite.
5. ✅ `playwright` added to `apps/web` devDependencies.
6. ✅ `.env.example` → `R2_*`; `@types/react` aligned to v19 (root `overrides` required).

**Also in this cycle:** API port moved 3001 → **8000** (frontend stays 3000). The
`next dev` API proxy was later **restored** in `next.config.ts`: the browser calls
a relative `/api/*` and Next rewrites it server-side to `API_INTERNAL_URL`, so the
app is origin-agnostic (localhost, tailnet, VPS) and no longer depends on CORS.

### Phase 1 — Security hardening *(~1 day)*

7. Add membership checks to `workspace.controller.ts` reads; remove blanket `@NoWorkspaceRequired()`.
8. Make `MemberContextGuard` **fail closed** (403) when a workspace is present but no member
   resolves — keep fail-open only for genuinely `@NoWorkspaceRequired()` routes.
9. Correct comment permissions → `comment.create` / `comment.delete`.
10. Add `@RequirePermissions` to all AI routes; surface a clear error when `OPENAI_API_KEY` is
    missing instead of a silent mock; actually read `OPENAI_MODEL`.

### Phase 1 — Security hardening *(~1 day)* — ✅ **complete 2026-10-02**

7. ✅ Workspace `:id` routes assert membership against the **path id**, not the ambient
   context. `@NoWorkspaceRequired()` retained only on create/list, where no workspace
   exists yet. See the header-vs-path note below — relying on the resolved context alone
   would still have allowed a cross-tenant read.
8. ✅ `MemberContextGuard` **fails closed**. A resolved workspace now requires an active
   member or the request is rejected (403). Genuine infrastructure faults raise 500
   rather than 403, so an outage is not misreported as "you lack permission".
9. ✅ Comment permissions corrected → `comment.create` / `comment.delete`.
10. ✅ `@RequirePermissions` on all AI routes; missing `OPENAI_API_KEY` now raises 503
    instead of persisting a fake reply; `OPENAI_MODEL` is read (default `gpt-4o-mini`).

**New: `scripts/e2e-security-tests.cjs` (17 assertions).** The existing suites run both
users inside one workspace and so never prove tenant isolation. This suite uses a
workspace user2 does not belong to. Verified non-vacuous: reverting the fixes makes 9 of
the 17 fail, including `GET /workspaces/:id` returning **200** to a non-member and
`POST /ai/chat` returning **201** — the old mock wrote "AI not configured" into the
database as though it were a genuine assistant reply.

**New: `scripts/sync-role-permissions.cjs`.** Role permissions are snapshotted per
workspace in `roles.permissions`, so editing `permissions.constants.ts` does nothing to
existing rows — the new `ai.*` permissions were absent across all 11 workspaces and
would have 403'd every member. This reconciles the built-in roles from the constants
(additive only, custom roles untouched) and is idempotent. Run via `npm run roles:sync`.
It also repaired pre-existing drift: some Viewer roles held 13 permissions where the
constants define 17.

### Phase 2 — Correctness & data safety *(~1 day)* — ✅ **complete 2026-10-02**

11. ✅ Doc soft-delete no longer deletes the stored object. Verified against live R2: the
    object is byte-identical after the row is soft-deleted. Purging orphans is left to a
    future retention job.
12. ✅ Downloads are **streamed** via a new `getStream()` on the storage abstraction
    (R2 and local), not buffered into memory. `Content-Disposition` is built by
    `contentDisposition()`, which strips control characters — the filename was
    previously interpolated raw, allowing CRLF header injection — and adds an RFC 5987
    `filename*` for non-ASCII names.
13. ✅ Pagination on **docs, notes and tasks**. Activity already had page/limit pagination
    (item 13 was partly already done). Bodies stay arrays so existing clients are
    unaffected; the window is reported via `X-Total-Count` / `X-Limit` / `X-Offset`, with
    default 100 and max 200 and untrusted values clamped.
14. ✅ Pin/archive require explicit booleans. **This turned out to be a live bug beyond the
    `{}`-coerced-to-`false` case originally described** — see the coercion note below.
15. ✅ Upload limits moved to `common/upload/upload-limits.ts`; routes inherit them by
    default and only supply their own content `fileFilter`.

### The implicit-conversion bug (wider than §6 #8)

The global `ValidationPipe` runs with `enableImplicitConversion`, and class-transformer
applies it from the reflected `design:type` **before** `@IsBoolean()` runs. A custom
`@Transform` cannot prevent it — verified by reproducing the conversion in isolation with
the metadata present. So any client sending a string boolean got the opposite action:

| Request | Old result |
|---|---|
| `{ pinned: "false" }` | **pinned** (`true`) |
| `{ pinned: 0 }` | unpinned |
| `{ isPinned: "false" }` on `PATCH /docs/:id` | **pinned** |

Fixed by validating the **raw** `req.body` (`requireBooleanBody` /
`assertBooleanFields`) instead of the already-coerced DTO. Applied to the pin/archive
routes and to `isPinned`/`isArchived` on the create and generic-update routes for both
docs and notes.

> **Still outstanding:** the same hazard affects `@IsBoolean()` fields in
> `create-workflow.dto.ts` and `update-workflow.dto.ts`, and any future boolean DTO.
> The systematic fix is to drop `enableImplicitConversion` and add explicit `@Type()`
> where coercion is genuinely wanted; that touches ~30 DTOs and was left out of
> Phase 2 deliberately rather than done blind.

11. Stop destroying the storage object on doc soft-delete.
12. Stream downloads instead of buffering; sanitize the `Content-Disposition` filename.
13. Add pagination (`limit`/`offset` or cursor) to docs, notes, tasks, activity.
14. Require explicit booleans on pin/archive; reject missing bodies with 400.
15. Apply `multer` limits globally rather than only in the docs controller.

### Phase 3 — Frontend completion *(~2 days)*

16. Render `ErrorState` on every docs/notes/dashboard query via an `isError` branch.
17. Replace hover-only actions with `focus-within:` + touch-visible; add delete confirmation.
18. Add an **Archived** view/toggle for docs and notes.
19. Add sidebar links for Personal Docs / Personal Notes.
20. Fix upload detection (case-insensitive, MIME + size validation, error feedback).
21. Add a request queue to the 401 refresh path in `client.ts`.
22. Fix `docx-viewer.tsx` error/loading/cleanup handling and theme-aware background.

### Phase 3 — Frontend completion *(~2 days)* — ✅ **complete 2026-10-02**

16. ✅ `ErrorState` now renders on docs, notes (incl. personal), and both dashboard queries.
    Previously a failed query fell through to the "no documents yet" empty state, which is
    indistinguishable from a genuinely empty workspace.
17. ✅ Row actions reachable by keyboard and on touch: `focus-within` plus permanently
    visible below `md`. Icon buttons gained `aria-label`s. Delete now confirms, with a
    pending state, and surfaces a delete failure instead of silently doing nothing.
18. ✅ **Archived view** toggle for docs, notes and personal notes. Archived items were
    previously unreachable — every query hard-coded `archived:false`, so the restore path
    could not be exercised from the UI at all.
19. ✅ Sidebar links to `/notes/personal` and `/docs/personal`, tied to the same
    module enable/disable flags. Active-state resolution moved to `bestMatchHref()`
    (longest match wins) because a plain `startsWith` highlighted both `/notes` and
    `/notes/personal` at once.
20. ✅ Upload validation moved to `lib/upload.ts`: **case-insensitive** extension check
    (was `endsWith('.xlsx')`), size limit, MIME check, and a visible error banner.
21. ✅ 401 refresh serialised behind a shared in-flight promise. Parallel 401s each
    started their own refresh, rotated the token twice, and replayed with stale tokens.
22. ✅ `docx-viewer.tsx` handles errors, shows a loading state, empties the container
    between buffers (renderAsync appends, so documents were stacking), cancels stale
    renders, and uses a theme-aware frame instead of a hardcoded `bg-white`.

> **Bug found and fixed while verifying item 20.** The stale E2E run against the
> pre-Phase-3 build proved an uppercase `.XLSX` was silently stored with type `docx` —
> the original case-sensitivity bug, now covered by a regression test. Verifying these
> changes by reverting them was worthwhile: it also confirmed the new assertions are not
> vacuous.

### Phase 4 — Test foundation *(~2 days)*

23. Write real `*.spec.ts` for `xlsx-convert` round-trip, TipTap serialize/deserialize,
    permission guards, and doc/note services.
24. ✅ Fix the doc-id selection bug in `e2e-ui-tests.js` and achieve a **green UI run** — 33/33.
25. Add `typecheck` + `lint` gates to CI; make CI fail when zero tests are collected.
26. Implement `database/seeds/run.ts`, deriving role permissions from `permissions.constants.ts`
    to prevent future drift.

### Phase 5 — Cleanup & documentation *(~1 day)* — ✅ **complete 2026-10-03**

27. ✅ Removed `DocService.signedUrl`, `DocService.updateFileViaSave`,
    `NoteService.assertProjectAccess`, and `getSignedUrl` from the storage
    abstraction. The local `getSignedUrl` returned a URL for `/api/v1/files/*`,
    a route that does not exist — it would have produced a broken link rather than
    an error.
28. ✅ README updated (Next.js 15 / React 19 / real AI model / port table /
    test commands). `docs/project-structure.md` no longer advertises
    `apps/mobile`, `apps/worker`, `packages/{ui,utils,sdk}` — none exist. The
    cache/jobs/search/event/realtime design notes are now explicitly marked
    **NOT IMPLEMENTED** rather than reading as descriptions of working code.
29. ✅ Dockerfiles and compose fixed. Three independent build breaks:
    `--filter=api|web` matched no workspace (names are `@mos/api`, `@mos/web`);
    `--frozen-lockfile` ran without `package-lock.json` copied; and the web image
    `COPY`-ed `.next/standalone`, which is never produced because
    `output: 'standalone'` is not set. Compose gained `api` and `web` services
    behind an `app` profile, with a named volume for local storage.

> The web image deliberately does **not** use standalone output; enabling
> `output: 'standalone'` would let it ship far smaller, at the cost of another
> full build to verify.

27. Remove dead code (`signedUrl`, `updateFileViaSave`, `assertProjectAccess`, `getSignedUrl`).
28. Rewrite `README.md` and `docs/project-structure.md`; either implement or explicitly mark
    `docs/04-backend/{cache,jobs,search,event}.md` and `docs/06-frontend/realtime` as future work.
29. Fix Dockerfiles and add api/web services to compose.

### Phase 6 — Optional depth *(only if needed)*

30. Host an **Univer Server** to replace the SheetJS fallback and resolve the lossy round-trip (§6 #21).
31. Replace `xlsx@0.18.5` (CVE history) and `docx-preview` (unmaintained); evaluate Univer licensing.

---

## 10. Operational Gotchas

Learned the hard way during this work — worth recording:

- **`next start` requires a prior `next build`.** A missing `.next/BUILD_ID` produces
  `Could not find a production build in the '.next' directory`.
- **Always set `workdir` when building.** An early `next build` silently ran from the repo root
  and reported `Couldn't find any 'pages' or 'app' directory`.
- **Kill stray `node` processes** before restarting servers; orphaned builds can hold port 3000
  and consume >700 MB.
- **Docker:** `docker start mos-postgres mos-redis` after a reboot.
- **PowerShell pitfalls:** `$pid` is reserved; nested `ConvertTo-Json` mangles arrays;
  `$1` collides with automatic variables; heredocs (`<<EOF`) are not supported — use the
  Write tool or `.cjs` files for anything non-trivial.
- **Univer API:** `workbook.save()` returns a snapshot; `getSnapshot()` is deprecated.
  `range.setValue(v)` works for programmatic cell edits. Facade import/export methods require
  an Univer Server and return `null` without one.

---

## 11. Definition of Done (suggested)

A feature is not done until:

- Backend: `@RequirePermissions` on every non-public route; membership verified in service layer
- Frontend: loading **and** error **and** empty states all handled; keyboard + touch reachable
- Tests: unit coverage for new logic; E2E covering the primary user flow
- Docs: `README.md` / `docs/` updated if behavior or structure changed
- Infra: no secrets in code; `.env.example` matches what the code actually reads

---

*Generated from a full codebase audit. See `docs/agent-rules.md` and
`docs/coding-conventions.md` for repository standards.*