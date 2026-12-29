import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Inject,
  forwardRef,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, In } from 'typeorm'
import { v4 as uuidv4 } from 'uuid'
import { MemberEntity } from './entities/member.entity'
import { RoleEntity } from './entities/role.entity'
import { MemberRoleEntity } from './entities/member-role.entity'
import { InvitationEntity } from './entities/invitation.entity'
import { WorkspaceMemberEntity } from '../workspace/entities/workspace-member.entity'
import type { InviteMemberDto } from './dto/invite-member.dto'
import type { UpdateMemberDto } from './dto/update-member.dto'
import type { CreateRoleDto } from './dto/create-role.dto'
import { ActivityService } from '../activity/activity.service'
import { MailService } from '../mail/mail.service'
import {
  OWNER_ROLE_PERMISSIONS,
  ADMIN_ROLE_PERMISSIONS,
  MEMBER_ROLE_PERMISSIONS,
  VIEWER_ROLE_PERMISSIONS,
} from '../../common/auth/permissions.constants'

@Injectable()
export class MemberService {
  constructor(
    @InjectRepository(MemberEntity)
    private readonly memberRepo: Repository<MemberEntity>,
    @InjectRepository(RoleEntity)
    private readonly roleRepo: Repository<RoleEntity>,
    @InjectRepository(MemberRoleEntity)
    private readonly memberRoleRepo: Repository<MemberRoleEntity>,
    @InjectRepository(InvitationEntity)
    private readonly invitationRepo: Repository<InvitationEntity>,
    @InjectRepository(WorkspaceMemberEntity)
    private readonly workspaceMemberRepo: Repository<WorkspaceMemberEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
    private readonly mailService: MailService,
  ) {}

  // ─── Workspace bootstrap helpers (used by WorkspaceService.create) ─────────

  /**
   * Creates: 1) the Member record (profile → workspace link) and
   *          2) the 4 default system roles (Owner/Admin/Member/Viewer).
   * Called exactly once per workspace — on initial workspace creation.
   * Returns the new member.id so caller can assign Owner role.
   */
  async bootstrapWorkspaceMemberAndRoles(
    workspaceId: string,
    ownerProfileId: string,
  ): Promise<{ memberId: string; defaultRoles: RoleEntity[] }> {
    // 1) Create Member row linking the owner's user profile to this workspace
    const member = this.memberRepo.create({
      workspaceId,
      profileId: ownerProfileId,
      status: 'active',
      createdBy: ownerProfileId,
    })
    const savedMember = await this.memberRepo.save(member)

    // 2) Create the 4 default system roles
    const defaults: Array<{ name: string; description: string; permissions: string[]; isSystem: boolean }> = [
      { name: 'Owner', description: 'Full workspace access', permissions: OWNER_ROLE_PERMISSIONS, isSystem: true },
      { name: 'Admin', description: 'Administer workspace content', permissions: ADMIN_ROLE_PERMISSIONS, isSystem: true },
      { name: 'Member', description: 'Standard team member', permissions: MEMBER_ROLE_PERMISSIONS, isSystem: true },
      { name: 'Viewer', description: 'Read-only access', permissions: VIEWER_ROLE_PERMISSIONS, isSystem: true },
    ]
    const defaultRoles: RoleEntity[] = []
    for (const def of defaults) {
      const role = this.roleRepo.create({
        workspaceId,
        createdBy: ownerProfileId,
        name: def.name,
        description: def.description,
        permissions: def.permissions,
        isSystem: def.isSystem,
      })
      defaultRoles.push(await this.roleRepo.save(role))
    }

    return { memberId: savedMember.id, defaultRoles }
  }

  /**
   * Assigns a role to a member WITHOUT logging an activity event or checking
   * for existence again (used internally by bootstrap — we already know
   * member + role are valid and there's no prior assignment).
   */
  async assignRoleSilent(memberId: string, roleId: string, workspaceId: string): Promise<void> {
    const assignment = this.memberRoleRepo.create({
      workspaceId,
      memberId,
      roleId,
    })
    await this.memberRoleRepo.save(assignment)
  }

  // ─── Invitations ───────────────────────────────────────────────────────────

  async invite(workspaceId: string, invitedById: string, dto: InviteMemberDto) {
    // Validate roleId if provided
    if (dto.roleId) {
      const role = await this.roleRepo.findOne({
        where: { id: dto.roleId, workspaceId },
      })
      if (!role) {
        throw new BadRequestException(`Role ${dto.roleId} does not exist in this workspace`)
      }
    }

    const token = uuidv4().replace(/-/g, '')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

    const invitation = this.invitationRepo.create({
      workspaceId,
      createdBy: invitedById,
      email: dto.email,
      roleId: dto.roleId ?? null,
      token,
      expiresAt,
      invitedById,
    })
    await this.invitationRepo.save(invitation)

    await this.activityService.log({
      workspaceId,
      actorId: invitedById,
      entityType: 'member',
      entityId: invitation.id,
      event: 'member.invited',
      payload: { email: dto.email },
    })

    const inviteLink = `${process.env.APP_URL ?? 'http://localhost:3000'}/invite/${token}`

    // Send the invitation email (graceful if mail is not configured)
    const [workspace, inviterName] = await Promise.all([
      this.memberRepo.query(
        `SELECT name FROM workspaces WHERE id = $1 AND deleted_at IS NULL`,
        [workspaceId],
      ),
      this.memberRepo.query(
        `SELECT p.name AS name FROM profiles p WHERE p.user_id = $1`,
        [invitedById],
      ),
    ])
    const workspaceName = (workspace as any[])[0]?.name ?? 'the workspace'
    const name = (inviterName as any[])[0]?.name ?? 'A team member'
    await this.mailService.sendInvitationEmail({
      to: dto.email,
      workspaceName,
      inviterName: name,
      inviteLink,
    })

    return { invitation, inviteLink }
  }

  async acceptInvitation(token: string, userId: string) {
    const invitation = await this.invitationRepo.findOne({ where: { token } })
    if (!invitation) throw new NotFoundException('Invitation not found')
    if (invitation.acceptedAt) throw new BadRequestException('Invitation already accepted')
    if (new Date() > invitation.expiresAt) throw new BadRequestException('Invitation expired')

    const existingMember = await this.memberRepo.findOne({
      where: { workspaceId: invitation.workspaceId, profileId: userId, status: 'active' },
    })

    let savedMember: MemberEntity
    if (existingMember) {
      savedMember = existingMember
    } else {
      const member = this.memberRepo.create({
        workspaceId: invitation.workspaceId,
        profileId: userId,
        status: 'active',
        createdBy: invitation.invitedById,
      })
      savedMember = await this.memberRepo.save(member)

      // Assign role: either the invited roleId, or default to 'Member' role
      const assignedRole = invitation.roleId
        ? await this.roleRepo.findOne({
            where: { id: invitation.roleId, workspaceId: invitation.workspaceId },
          })
        : await this.roleRepo.findOne({
            where: { workspaceId: invitation.workspaceId, name: 'Member' },
          })

      if (assignedRole) {
        const memberRole = this.memberRoleRepo.create({
          workspaceId: invitation.workspaceId,
          memberId: savedMember.id,
          roleId: assignedRole.id,
        })
        await this.memberRoleRepo.save(memberRole)
      }

      // Keep workspace_members in sync so WorkspaceService.findAll/isMember sees invited users
      const existingWsMember = await this.workspaceMemberRepo.findOne({
        where: { workspaceId: invitation.workspaceId, userId },
      })
      if (!existingWsMember) {
        const wsRole = assignedRole?.name?.toLowerCase() === 'admin' ? 'admin' : 'member'
        await this.workspaceMemberRepo.save(
          this.workspaceMemberRepo.create({
            workspaceId: invitation.workspaceId,
            userId,
            status: 'active',
            role: wsRole,
          }),
        )
      }
    }

    invitation.acceptedAt = new Date()
    await this.invitationRepo.save(invitation)

    await this.activityService.log({
      workspaceId: invitation.workspaceId,
      actorId: userId,
      entityType: 'member',
      entityId: savedMember.id,
      event: 'member.joined',
    })

    return savedMember
  }

  async getMyPendingInvitations(userId: string) {
    const userRows = (await this.memberRepo.query(
      `SELECT email FROM users WHERE id = $1 LIMIT 1`,
      [userId],
    )) as Array<{ email?: string }>
    const email = userRows[0]?.email
    if (!email) return []

    const rows = (await this.invitationRepo.query(
      `SELECT
         i.id,
         i.token,
         i.email,
         i.workspace_id AS "workspaceId",
         w.name AS "workspaceName",
         w.slug AS "workspaceSlug",
         i.role_id AS "roleId",
         r.name AS "roleName",
         i.expires_at AS "expiresAt",
         i.created_at AS "createdAt"
       FROM invitations i
       INNER JOIN workspaces w ON w.id = i.workspace_id AND w.deleted_at IS NULL
       LEFT JOIN roles r ON r.id = i.role_id AND r.deleted_at IS NULL
       WHERE LOWER(i.email) = LOWER($1)
         AND i.accepted_at IS NULL
         AND i.expires_at > NOW()
         AND i.deleted_at IS NULL
       ORDER BY i.created_at DESC`,
      [email],
    )) as Array<Record<string, unknown>>

    return rows
  }

  async getWorkspaceInvitations(workspaceId: string) {
    const rows = (await this.invitationRepo.query(
      `SELECT
         i.id,
         i.token,
         i.email,
         i.role_id AS "roleId",
         r.name AS "roleName",
         i.expires_at AS "expiresAt",
         i.created_at AS "createdAt"
       FROM invitations i
       LEFT JOIN roles r ON r.id = i.role_id AND r.deleted_at IS NULL
       WHERE i.workspace_id = $1
         AND i.accepted_at IS NULL
         AND i.expires_at > NOW()
         AND i.deleted_at IS NULL
       ORDER BY i.created_at DESC`,
      [workspaceId],
    )) as Array<{
      id: string
      token: string
      email: string
      roleId: string | null
      roleName: string | null
      expiresAt: Date
      createdAt: Date
    }>

    const appUrl = process.env.APP_URL ?? 'http://localhost:3000'
    return rows.map((row) => ({
      ...row,
      inviteLink: `${appUrl}/invite/${row.token}`,
    }))
  }

  // ─── Members ───────────────────────────────────────────────────────────────

  async getMembers(workspaceId: string): Promise<Array<MemberEntity & Record<string, unknown>>> {
    const members = await this.memberRepo.find({ where: { workspaceId } })
    if (!members.length) return []

    const memberIds = members.map((m) => m.id)
    const profileIds = Array.from(new Set(members.map((m) => m.profileId)))

    const [profileRows, roleRows, teamRows] = await Promise.all([
      this.memberRepo.query(
        `SELECT u.id AS user_id,
                u.email AS email,
                p.name AS name,
                p.avatar_url AS avatar_url
         FROM users u
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE u.id = ANY($1)`,
        [profileIds],
      ),
      this.memberRepo.query(
        `SELECT mr.member_id, r.id AS role_id, r.name AS role_name, r.is_system AS is_system
         FROM member_roles mr
         INNER JOIN roles r ON r.id = mr.role_id AND r.deleted_at IS NULL
         WHERE mr.member_id = ANY($1)
           AND mr.workspace_id = $2
           AND mr.deleted_at IS NULL`,
        [memberIds, workspaceId],
      ),
      this.memberRepo.query(
        `SELECT tm.member_id, t.id AS team_id, t.name AS team_name
         FROM team_members tm
         INNER JOIN teams t ON t.id = tm.team_id AND t.deleted_at IS NULL AND t.status = 'active'
         WHERE tm.member_id = ANY($1)
           AND tm.workspace_id = $2
           AND tm.deleted_at IS NULL`,
        [memberIds, workspaceId],
      ),
    ])

    const profileMap = new Map<
      string,
      { name: string; email: string; avatarUrl: string | null }
    >()
    for (const r of profileRows as Array<{
      user_id: string
      email?: string | null
      name?: string | null
      avatar_url?: string | null
    }>) {
      profileMap.set(r.user_id, {
        name: r.name ?? r.email ?? 'Member',
        email: r.email ?? '',
        avatarUrl: r.avatar_url ?? null,
      })
    }

    const rolesByMember = new Map<string, Array<{ id: string; name: string; isSystem: boolean }>>()
    for (const r of roleRows as Array<{
      member_id: string
      role_id: string
      role_name: string
      is_system: boolean
    }>) {
      const list = rolesByMember.get(r.member_id) ?? []
      list.push({ id: r.role_id, name: r.role_name, isSystem: Boolean(r.is_system) })
      rolesByMember.set(r.member_id, list)
    }

    const teamsByMember = new Map<string, Array<{ id: string; name: string }>>()
    for (const r of teamRows as Array<{
      member_id: string
      team_id: string
      team_name: string
    }>) {
      const list = teamsByMember.get(r.member_id) ?? []
      list.push({ id: r.team_id, name: r.team_name })
      teamsByMember.set(r.member_id, list)
    }

    return members.map((m) => {
      const assignedRoles = rolesByMember.get(m.id) ?? []
      const assignedTeams = teamsByMember.get(m.id) ?? []
      return {
        ...m,
        profile: profileMap.get(m.profileId) ?? {
          name: 'Member',
          email: '',
          avatarUrl: null,
        },
        roleIds: assignedRoles.map((r) => r.id),
        roles: assignedRoles,
        teamIds: assignedTeams.map((t) => t.id),
        teams: assignedTeams,
      }
    })
  }

  async getMember(id: string, workspaceId: string): Promise<MemberEntity> {
    const member = await this.memberRepo.findOne({ where: { id, workspaceId } })
    if (!member) throw new NotFoundException('Member not found')
    return member
  }

  async getMemberDetail(id: string, workspaceId: string) {
    const member = await this.getMember(id, workspaceId)

    const detailMap = await this.getMembersDetail([id], workspaceId)
    const detail = detailMap.get(id)

    const [teamsRows, orgRows, roleRows, taskRows] = await Promise.all([
      this.memberRepo.query(
        `SELECT t.id, t.name, t.organization_id AS "organizationId"
         FROM team_members tm
         JOIN teams t ON t.id = tm.team_id
         WHERE tm.member_id = $1 AND tm.workspace_id = $2 AND t.deleted_at IS NULL`,
        [id, workspaceId],
      ),
      member.organizationId
        ? this.memberRepo.query(
            `SELECT id, name, type, parent_id AS "parentId" FROM organizations
             WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NULL`,
            [member.organizationId, workspaceId],
          )
        : Promise.resolve([]),
      this.memberRoleRepo.find({ where: { memberId: id, workspaceId } }),
      this.memberRepo.query(
        `SELECT t.id, t.title, t.status, t.priority, t.project_id AS "projectId",
                t.due_date AS "dueDate", t.updated_at AS "updatedAt",
                p.name AS "projectName"
         FROM tasks t
         LEFT JOIN projects p ON p.id = t.project_id
         WHERE (t.assignee_id = $1 OR t.reviewer_id = $1)
           AND t.workspace_id = $2 AND t.deleted_at IS NULL
         ORDER BY t.updated_at DESC`,
        [id, workspaceId],
      ),
    ])

    const roleIds = roleRows.map((mr: any) => mr.roleId)
    let roles: RoleEntity[] = []
    if (roleIds.length) {
      roles = await this.roleRepo.findBy({ id: In(roleIds), workspaceId })
    }

    return {
      ...member,
      profile: detail ? { name: detail.name, avatarUrl: detail.avatarUrl } : null,
      teams: teamsRows,
      organization: (orgRows as any[])[0] ?? null,
      roles,
      tasks: taskRows,
    }
  }

  async updateMember(id: string, workspaceId: string, userId: string, dto: UpdateMemberDto): Promise<MemberEntity> {
    const member = await this.getMember(id, workspaceId)
    Object.assign(member, { ...(dto as object), updatedBy: userId })
    await this.memberRepo.save(member)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'member',
      entityId: member.id,
      event: 'member.updated',
      payload: dto,
    })

    return member
  }

  async suspendMember(id: string, workspaceId: string, userId: string): Promise<MemberEntity> {
    const member = await this.getMember(id, workspaceId)
    member.status = 'suspended'
    member.updatedBy = userId
    await this.memberRepo.save(member)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'member',
      entityId: member.id,
      event: 'member.suspended',
    })

    return member
  }

  async removeMember(id: string, workspaceId: string, userId: string): Promise<void> {
    const member = await this.getMember(id, workspaceId)
    member.status = 'archived'
    member.updatedBy = userId
    await this.memberRepo.save(member)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'member',
      entityId: member.id,
      event: 'member.removed',
    })
  }

  // ─── Roles ─────────────────────────────────────────────────────────────────

  async getRoles(workspaceId: string): Promise<RoleEntity[]> {
    return this.roleRepo.find({ where: { workspaceId } })
  }

  async createRole(workspaceId: string, userId: string, dto: CreateRoleDto): Promise<RoleEntity> {
    const role = this.roleRepo.create({
      workspaceId,
      createdBy: userId,
      name: dto.name,
      description: dto.description ?? null,
      permissions: dto.permissions ?? [],
    })
    await this.roleRepo.save(role)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'role',
      entityId: role.id,
      event: 'role.created',
      payload: { name: role.name },
    })

    return role
  }

  async assignRole(memberId: string, roleId: string, workspaceId: string, userId: string): Promise<MemberRoleEntity> {
    const member = await this.getMember(memberId, workspaceId)

    // Validate role exists in this workspace
    const role = await this.roleRepo.findOne({ where: { id: roleId, workspaceId } })
    if (!role) throw new BadRequestException(`Role ${roleId} does not exist in this workspace`)

    const existing = await this.memberRoleRepo.findOne({ where: { memberId, roleId, workspaceId } })
    if (existing) throw new ConflictException('Role already assigned to member')

    const memberRole = this.memberRoleRepo.create({ workspaceId, memberId, roleId })
    await this.memberRoleRepo.save(memberRole)
    await this.syncWorkspaceMemberAdminFlag(member.profileId, memberId, workspaceId)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'member',
      entityId: memberId,
      event: 'member.role_assigned',
      payload: { roleId },
    })

    return memberRole
  }

  async updateRole(roleId: string, workspaceId: string, userId: string, dto: Partial<{ name: string; description: string; permissions: string[] }>): Promise<RoleEntity> {
    const role = await this.roleRepo.findOne({ where: { id: roleId, workspaceId } })
    if (!role) throw new NotFoundException('Role not found')
    if (role.isSystem) {
      // Allow permission updates on system roles but not rename/delete
      if (dto.name !== undefined || dto.description !== undefined) {
        // Only allow updating permissions on system roles
        if (dto.permissions !== undefined) {
          role.permissions = dto.permissions
          role.updatedBy = userId
          await this.roleRepo.save(role)
          await this.activityService.log({
            workspaceId,
            actorId: userId,
            entityType: 'role',
            entityId: role.id,
            event: 'role.updated',
            payload: { permissions: dto.permissions },
          })
        }
        return role
      }
    }
    Object.assign(role, { ...dto, updatedBy: userId })
    await this.roleRepo.save(role)
    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'role',
      entityId: role.id,
      event: 'role.updated',
      payload: dto,
    })
    return role
  }

  async deleteRole(roleId: string, workspaceId: string, userId: string): Promise<void> {
    const role = await this.roleRepo.findOne({ where: { id: roleId, workspaceId } })
    if (!role) throw new NotFoundException('Role not found')
    if (role.isSystem) throw new BadRequestException('Cannot delete system roles')

    // Unassign all members from this role
    await this.memberRoleRepo.delete({ roleId, workspaceId })

    await this.roleRepo.softRemove(role)
    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'role',
      entityId: role.id,
      event: 'role.deleted',
      payload: { name: role.name },
    })
  }

  // ─── Auth / RBAC helpers (used by MemberContextGuard) ───────────────────────

  async findMemberByProfile(profileId: string, workspaceId: string): Promise<MemberEntity | null> {
    return this.memberRepo.findOne({
      where: { profileId, workspaceId, status: 'active' },
    })
  }

  async getMemberPermissions(memberId: string, workspaceId: string): Promise<string[]> {
    // Use raw SQL to reliably aggregate permissions across all assigned roles
    const rows = await this.memberRoleRepo.query(
      `SELECT r.permissions AS permissions
       FROM member_roles mr
       JOIN roles r ON r.id = mr.role_id
       WHERE mr.member_id = $1
         AND mr.workspace_id = $2
         AND mr.deleted_at IS NULL
         AND r.deleted_at IS NULL`,
      [memberId, workspaceId],
    )

    const set = new Set<string>()
    for (const row of rows as Array<{ permissions?: unknown }>) {
      const perm = row.permissions
      // Postgres returns jsonb as parsed object/array already
      if (Array.isArray(perm)) {
        for (const p of perm) {
          if (typeof p === 'string') set.add(p)
        }
      } else if (typeof perm === 'string') {
        try {
          const parsed = JSON.parse(perm)
          if (Array.isArray(parsed)) {
            for (const p of parsed) {
              if (typeof p === 'string') set.add(p)
            }
          }
        } catch {
          // ignore parse errors
        }
      }
    }
    return Array.from(set)
  }

  /**
   * Batch-load member records joined with their profile (name, avatar).
   * Used to enrich task assignee/reviewer references with display details.
   * Returns a Map<memberId, { id, profileId, name, avatarUrl }>.
   */
  async getMembersDetail(
    memberIds: Array<string | null | undefined>,
    workspaceId: string,
  ): Promise<Map<string, { id: string; profileId: string; name: string | null; avatarUrl: string | null }>> {
    const ids = Array.from(new Set(memberIds.filter((x): x is string => !!x)))
    if (!ids.length) return new Map()

    const rows = await this.memberRepo.query(
      `SELECT m.id AS member_id,
              m.profile_id AS profile_id,
              p.name AS name,
              p.avatar_url AS avatar_url
       FROM members m
       LEFT JOIN profiles p ON p.user_id = m.profile_id
       WHERE m.id = ANY($1) AND m.workspace_id = $2 AND m.deleted_at IS NULL`,
      [ids, workspaceId],
    )

    const map = new Map<string, { id: string; profileId: string; name: string | null; avatarUrl: string | null }>()
    for (const row of rows as Array<{
      member_id: string
      profile_id: string
      name: string | null
      avatar_url: string | null
    }>) {
      map.set(row.member_id, {
        id: row.member_id,
        profileId: row.profile_id,
        name: row.name,
        avatarUrl: row.avatar_url,
      })
    }
    return map
  }

  async validateMemberExists(memberId: string, workspaceId: string): Promise<MemberEntity> {
    const member = await this.memberRepo.findOne({ where: { id: memberId, workspaceId } })
    if (!member) throw new BadRequestException(`Member ${memberId} does not exist in this workspace`)
    return member
  }

  async getMemberRoles(memberId: string, workspaceId: string): Promise<RoleEntity[]> {
    await this.getMember(memberId, workspaceId)

    const assignments = await this.memberRoleRepo.find({
      where: { memberId, workspaceId },
    })
    const roleIds = assignments.map((mr) => mr.roleId)
    if (!roleIds.length) return []

    return this.roleRepo.findBy({ id: In(roleIds), workspaceId })
  }

  async getMembersByRoleId(roleId: string, workspaceId: string): Promise<string[]> {
    const rows = await this.memberRoleRepo.query(
      `SELECT mr.member_id
       FROM member_roles mr
       INNER JOIN members m ON m.id = mr.member_id
       WHERE mr.role_id = $1
         AND mr.workspace_id = $2
         AND mr.deleted_at IS NULL
         AND m.deleted_at IS NULL
         AND m.status = 'active'`,
      [roleId, workspaceId],
    )
    return (rows as Array<{ member_id: string }>).map((r) => r.member_id)
  }

  private async syncWorkspaceMemberAdminFlag(
    profileId: string,
    memberId: string,
    workspaceId: string,
  ): Promise<void> {
    const wsMember = await this.workspaceMemberRepo.findOne({
      where: { workspaceId, userId: profileId },
    })
    if (!wsMember || wsMember.role === 'owner') return
    const roles = await this.getMemberRoles(memberId, workspaceId)
    const isAdmin = roles.some(
      (r) =>
        r.name.toLowerCase() === 'admin' ||
        (Array.isArray(r.permissions) && r.permissions.includes('workspace.settings')),
    )
    const nextRole = isAdmin ? 'admin' : 'member'
    if (wsMember.role !== nextRole) {
      wsMember.role = nextRole
      await this.workspaceMemberRepo.save(wsMember)
    }
  }

  async unassignRole(memberId: string, roleId: string, workspaceId: string, userId: string): Promise<void> {
    const member = await this.getMember(memberId, workspaceId)

    const assignment = await this.memberRoleRepo.findOne({
      where: { memberId, roleId, workspaceId },
    })
    if (!assignment) throw new NotFoundException('Role assignment not found')

    await this.memberRoleRepo.remove(assignment)
    await this.syncWorkspaceMemberAdminFlag(member.profileId, memberId, workspaceId)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'member',
      entityId: memberId,
      event: 'member.role_unassigned',
      payload: { roleId },
    })
  }
}
