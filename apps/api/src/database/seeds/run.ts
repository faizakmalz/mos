/**
 * Role seed runner.
 *
 * Role permissions are stored per workspace in `roles.permissions` (JSONB).
 * Adding a permission to permissions.constants.ts therefore does nothing to
 * existing rows, and every route gated on the new permission starts returning
 * 403 for everyone until something reconciles the snapshot. That is exactly what
 * happened when `ai.*` was introduced.
 *
 * This runner is the reconciliation step, and it derives everything from
 * permissions.constants.ts so the two cannot drift:
 *
 *   - creates any of the four system roles a workspace is missing
 *   - adds permissions a system role is missing
 *   - never removes one, so grants added through the UI survive
 *   - leaves custom (non-system) roles alone
 *
 * Usage:
 *   npm run db:seed --workspace=@mos/api          # or: npm run db:seed
 *   npm run db:seed -- --dry-run
 */
import 'reflect-metadata'
import { AppDataSource } from '../data-source'
import {
  ADMIN_ROLE_PERMISSIONS,
  MEMBER_ROLE_PERMISSIONS,
  OWNER_ROLE_PERMISSIONS,
  PERMISSIONS,
  VIEWER_ROLE_PERMISSIONS,
} from '../../common/auth/permissions.constants'

interface SystemRoleDef {
  name: string
  description: string
  permissions: string[]
}

/**
 * Single source of truth for the four system roles.
 *
 * `member.service.bootstrapWorkspaceMemberAndRoles` builds the same list inline
 * for brand-new workspaces; both read from the constants, so a new permission
 * reaches both paths.
 */
export const SYSTEM_ROLES: SystemRoleDef[] = [
  { name: 'Owner', description: 'Full workspace access', permissions: OWNER_ROLE_PERMISSIONS },
  {
    name: 'Admin',
    description: 'Administer workspace content',
    permissions: ADMIN_ROLE_PERMISSIONS,
  },
  { name: 'Member', description: 'Standard team member', permissions: MEMBER_ROLE_PERMISSIONS },
  { name: 'Viewer', description: 'Read-only access', permissions: VIEWER_ROLE_PERMISSIONS },
]

const dryRun = process.argv.includes('--dry-run')

async function seed(): Promise<void> {
  const ds = await AppDataSource.initialize()
  console.log(`Connected to ${ds.options.database}\n`)

  try {
    const workspaces: Array<{ id: string; name: string }> = await ds.query(
      'SELECT id, name FROM workspaces WHERE deleted_at IS NULL',
    )

    if (!workspaces.length) {
      console.log('No workspaces found — nothing to seed.')
      return
    }

    let createdRoles = 0
    let updatedRoles = 0
    let totalAdded = 0

    for (const ws of workspaces) {
      const changes: string[] = []

      for (const def of SYSTEM_ROLES) {
        const existing: Array<{ id: string; permissions: string[] }> = await ds.query(
          'SELECT id, permissions FROM roles WHERE workspace_id = $1 AND name = $2 LIMIT 1',
          [ws.id, def.name],
        )

        if (!existing.length) {
          createdRoles++
          changes.push(`+${def.name}`)
          if (!dryRun) {
            await ds.query(
              `INSERT INTO roles (workspace_id, name, description, permissions, is_system, created_at, updated_at)
               VALUES ($1, $2, $3, $4::jsonb, true, NOW(), NOW())`,
              [ws.id, def.name, def.description, JSON.stringify(def.permissions)],
            )
          }
          continue
        }

        const current = Array.isArray(existing[0].permissions) ? existing[0].permissions : []
        const missing = def.permissions.filter((p) => !current.includes(p))
        if (!missing.length) continue

        updatedRoles++
        totalAdded += missing.length
        changes.push(`~${def.name} +${missing.length}`)
        if (!dryRun) {
          await ds.query('UPDATE roles SET permissions = $1::jsonb, updated_at = NOW() WHERE id = $2', [
            JSON.stringify(current.concat(missing)),
            existing[0].id,
          ])
        }
      }

      if (changes.length) {
        console.log(`  ${ws.name ?? ws.id}  ${changes.join('  ')}`)
      }
    }

    console.log(
      `\n${dryRun ? 'DRY RUN — nothing written. ' : ''}` +
        `${createdRoles} role(s) created, ${updatedRoles} updated (+${totalAdded} permissions).`,
    )
    console.log(`Known permissions per role derived from constants: ${Object.keys(PERMISSIONS).length} resources.`)
  } finally {
    await ds.destroy()
  }
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err instanceof Error ? err.message : err)
    process.exit(1)
  })