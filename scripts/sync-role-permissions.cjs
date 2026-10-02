/**
 * Reconciles the permissions snapshotted on the built-in roles against
 * `permissions.constants.ts`.
 *
 * Role permissions are stored per workspace in `roles.permissions` (JSONB). Editing
 * permissions.constants.ts does NOT change existing rows, so a new permission is
 * inert until this runs -- that is how the AI routes ended up unreachable for
 * every member when `ai.*` was introduced.
 *
 * Derived from the constants rather than hardcoded, so it cannot drift.
 *
 * Adds missing permissions only. It never removes one, so custom grants made
 * through the UI are preserved.
 *
 *   node scripts/sync-role-permissions.cjs            # all workspaces
 *   node scripts/sync-role-permissions.cjs --dry-run
 */
const path = require('path')
const { Client } = require('pg')
const {
  OWNER_ROLE_PERMISSIONS,
  ADMIN_ROLE_PERMISSIONS,
  MEMBER_ROLE_PERMISSIONS,
  VIEWER_ROLE_PERMISSIONS,
} = require(path.join(__dirname, '..', 'apps', 'api', 'src', 'common', 'auth', 'permissions.constants.ts'))

const BY_NAME = {
  Owner: OWNER_ROLE_PERMISSIONS,
  Admin: ADMIN_ROLE_PERMISSIONS,
  Member: MEMBER_ROLE_PERMISSIONS,
  Viewer: VIEWER_ROLE_PERMISSIONS,
}

const dryRun = process.argv.includes('--dry-run')

function connOpts() {
  const env = process.env
  return {
    host: env.DB_HOST || 'localhost',
    port: parseInt(env.DB_PORT || '5432', 10),
    user: env.DB_USERNAME || 'postgres',
    password: env.DB_PASSWORD || 'postgres',
    database: env.DB_DATABASE || 'managementos',
  }
}

;(async () => {
  const c = new Client(connOpts())
  await c.connect()

  const { rows } = await c.query('SELECT id, workspace_id, name, permissions FROM roles')
  let updated = 0
  let skipped = 0

  for (const row of rows) {
    const expected = BY_NAME[row.name]
    if (!expected) {
      skipped++
      continue // custom role -- leave untouched
    }
    const current = Array.isArray(row.permissions) ? row.permissions : []
    const missing = expected.filter((p) => !current.includes(p))
    if (!missing.length) continue

    const merged = current.concat(missing)
    updated++
    console.log(
      `${row.workspace_id.slice(0, 8)} ${row.name.padEnd(7)} +${missing.length} (${current.length} -> ${merged.length})`,
    )
    if (!dryRun) {
      await c.query('UPDATE roles SET permissions = $1::jsonb WHERE id = $2', [
        JSON.stringify(merged),
        row.id,
      ])
    }
  }

  console.log(
    `\n${dryRun ? 'DRY RUN: ' : ''}updated ${updated} role(s), skipped ${skipped} custom role(s)`,
  )
  await c.end()
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})