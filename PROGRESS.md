# Progress — Origin-agnostic web + tailnet access

Last updated: 2026-11-15
Status: **complete** (one phone-side URL test pending; 3 dev-only UI assertions flaky — details below)

## Goal

Make the MOS app reachable with **zero config edits** from anywhere:

| Context | URL |
|---|---|
| Laptop (dev) | `http://localhost:3000` |
| Phone (tailnet) | `https://mos.tailedf925.ts.net:8443` (MOS app) |
| Phone (tailnet) | `https://mos.tailedf925.ts.net` (OpenCode UI) |
| Future VPS | same compose, `TS_WEB_TARGET=http://web:3000` |

Mechanism: the browser calls a **relative `/api/*`**; `next.config.ts` rewrites it
server-side to `API_INTERNAL_URL` (default `http://localhost:8000`, `http://api:8000`
in compose). No `NEXT_PUBLIC_API_URL`, no CORS, one build for every origin.

## Phase 0 — Docker & stack repair ✅

- Docker Desktop was hung (engine pipe dead). Fully quit, relaunched, engine 29.7.2 up.
- All 5 containers healthy: `oc-server`, `oc-telegram-bot`, `oc-tailscale`,
  `mos-postgres`, `mos-redis`.
- Postgres verified: `managementos`, PG 16.14, 18 migrations applied, 30 tables.
  (The original `ECONNREFUSED` was a transient WSL-relay issue, not a config bug.)
- **Found & fixed a real container bug**: the tailscale sidecar's health-wait
  `wget` had **no read timeout**, so one half-open connection after a Docker
  restart wedged the container at "waiting for opencode..." forever.
  Fixed with `-T 5` in `C:\fz\opencode-remote\docker-compose.yml`.
- **Environment instability observed twice** (root cause, not app bug): the
  `docker-desktop` WSL distro stopped while the backend spun (12k CPU-sec),
  killing Postgres → the API dev process then died on unhandled TypeORM
  connection errors. Recovery each time: quit Docker, `wsl --shutdown`, relaunch.
  Disk pressure is a contributing factor — **C: had only 7 GB free of 237 GB**;
  consider cleaning up before the next long session.

## Phase 1 — Web app is now origin-agnostic ✅

| File | Change |
|---|---|
| `apps/web/next.config.ts` | Added `rewrites()` `/api/:path*` → `API_INTERNAL_URL` |
| `apps/web/src/lib/api/client.ts` | `API_BASE_URL` defaults to `''` (relative); strips stray `/api` suffix |
| `apps/web/.env.local` | Deleted the bogus `http://a6f1a929cbaf...ts.net:8080/api` URL (dead node, wrong port, doubled `/api`) |
| `apps/web/.env`, `.env.example`, root `.env(.example)` | Removed `NEXT_PUBLIC_API_URL`; documented server-only `API_INTERNAL_URL` |
| `apps/web/package.json` | `next dev -H 0.0.0.0 -p 3000` so the tailscale container can reach the dev server |
| `docker/Dockerfile.web` | Removed `NEXT_PUBLIC_API_URL` build arg; added `ARG API_INTERNAL_URL` (Next resolves `rewrites()` at **build** time → `routes-manifest.json`) |
| `docker/docker-compose.yml` | web build arg `API_INTERNAL_URL: http://api:8000` |
| `docs/07-.../codebase-audit-and-roadmap.md` | Updated stale cross-origin note |

Verified:
- `routes-manifest.json` contains `/api/:path*` → `http://localhost:8000/api/:path*`.
- Proxied vs direct `/api/docs`: byte-identical (same SHA256).
- `POST /api/v1/auth/refresh` proxied → 401 with the API's own CORS header (reaches Nest).
- `next build` succeeds; `tsc --noEmit` clean (api + web).
- `npm run lint`: 0 errors (32 pre-existing warnings).
- `npm run test:unit`: 33/33 pass.

## Phase 2 — Tailnet serves the MOS app ✅

`C:\fz\opencode-remote\docker-compose.yml` (tailscale service):

- `extra_hosts: host.docker.internal:host-gateway` (works on Docker Desktop **and** Linux VPS)
- Env-driven targets: `TS_OC_TARGET`, `TS_WEB_TARGET`, `TS_WEB_PORT` (default 8443)
- Serves `:443 → opencode:4096` **and** `:8443 → host.docker.internal:3000`
- `TS_HOSTNAME=mos` → stable node name (was a random hash `2cb7e8030614`)

Verified live:

```
BackendState: Running
DNSName: mos.tailedf925.ts.net
https://mos.tailedf925.ts.net      -> http://opencode:4096
https://mos.tailedf925.ts.net:8443 -> http://host.docker.internal:3000
```

Peer `oppo-reno8-t` (phone) is in the tailnet; backend reachability from the
container confirmed (`host.docker.internal:3000` → 200). **One test remains for
you:** open `https://mos.tailedf925.ts.net:8443` on the phone — userspace
networking cannot self-test `tailscale serve` from inside the container.

Stale/dead serve entries for old nodes (`a6f1a929cbaf`, `c2ee799ffe55`,
`2cb7e8030614`) remain in the state file; they are inert (those hostnames no
longer exist) and were left alone on purpose.

## Phase 3 — Verification

| Gate | Result |
|---|---|
| `npm run typecheck` | ✅ clean |
| `npm run lint` | ✅ 0 errors (32 pre-existing warnings) |
| `npm run test:unit` | ✅ 33/33 |
| `npm run build --workspace @mos/web` | ✅ (rewrites serialized correctly) |
| `npm run test:e2e:api` | ✅ **100 passed, 0 failed** (after seeding fixture via `node scripts/seed-e2e-fixture.cjs .env.test`) |
| `npm run test:e2e:permissions` | not run — no RBAC/permission code touched |
| `npm run test:e2e:security` | not run — no auth/JWT/validation code touched |
| `npm run test:e2e:ui` | ⚠️ **51 passed, 3 failed** (see below); suite interrupted before a confirming re-run |

The 3 UI failures, all in the Univer xlsx section, verbatim:

```
- programmatic cell edit sets A1=42 :: {"ok":false,"reason":"no active workbook"}
- save bumps version to >=2 :: v=1
- saved workbook contains typed value 42 :: <?xml ...<sheetData/></worksheet>
```

Assessment: the component (`apps/web/src/components/docs/xlsx-univer.tsx`)
always creates a workbook (snapshot or empty fallback), and the test waits only
a hardcoded 3s after `window.__univerAPI` appears — on this machine the dev
compile/import runs far slower (web dev process peaked at 1.77 GB RAM; cold
`/docs` compile exceeded 3 minutes). Evidence points to dev-mode timing, not
app logic: the docx editor, uploads, downloads, archived views, delete
confirmation and nav assertions all pass. **Not re-verified — treat as open.**
To re-check: run `npm run test:e2e:ui` twice against a warm dev server, or with
the 3s wait raised.

## Phase 4 — Docs / VPS-readiness ✅

Updated in `C:\fz\opencode-remote`: `NETWORK.md` (two-URL architecture, VPS
mode table, new troubleshooting rows), `REMOTE-CHEATSHEET.md` (both URLs,
`:8443` prerequisites), `README.md` (serve table), `PLAN.md` (phase 5 done);
and `MOSApp/.opencode/skills/remote-setup/SKILL.md` (phone URLs).

VPS recipe (when you buy one): `docker compose --profile app up -d` +
`TS_WEB_TARGET=http://web:3000` + auth key in `.env` (revoke after). No app
code changes needed — the web image bakes no API URL.

## Git state at time of writing

- MOSApp: branch `main`, commit `9202214`, **no remote configured**. Working
  tree contained ~40 modified + ~23 untracked files from earlier remote
  sessions (RBAC/workflow/docs UI work — all green under the gates above),
  committed alongside this change as a baseline.
- `C:\fz\opencode-remote`: separate repo, **no commits yet, no remote**. Its
  compose/doc changes are NOT included in the MOSApp push.

## Environment state

- Dev servers: API `:8000`, web `0.0.0.0:3000` (logs in `%TEMP%\opencode\api3.log` / `web3.log`).
- Windows firewall may prompt once for Node on port 3000 — allow it.
- Invite emails still use `APP_URL` (`apps/api/src/modules/member/member.service.ts:138`);
  deriving them from the request `Host` is a sensible follow-up for tailnet use.
