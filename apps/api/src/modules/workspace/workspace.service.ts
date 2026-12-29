import { Injectable, NotFoundException, ConflictException, Inject, forwardRef } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { WorkspaceEntity } from './entities/workspace.entity'
import { WorkspaceMemberEntity } from './entities/workspace-member.entity'
import { WorkspaceSettingsEntity } from './entities/workspace-settings.entity'
import type { CreateWorkspaceDto } from './dto/create-workspace.dto'
import type { UpdateWorkspaceDto } from './dto/update-workspace.dto'
import type { UpdateSettingsDto } from './dto/update-settings.dto'
import { MemberService } from '../member/member.service'
import { getPlanLimits } from '../../common/plans/plan-limits'

@Injectable()
export class WorkspaceService {
  constructor(
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepo: Repository<WorkspaceEntity>,
    @InjectRepository(WorkspaceMemberEntity)
    private readonly memberRepo: Repository<WorkspaceMemberEntity>,
    @InjectRepository(WorkspaceSettingsEntity)
    private readonly settingsRepo: Repository<WorkspaceSettingsEntity>,
    @Inject(forwardRef(() => MemberService))
    private readonly memberService: MemberService,
  ) {}

  async create(userId: string, dto: CreateWorkspaceDto): Promise<WorkspaceEntity> {
    const existing = await this.workspaceRepo.findOne({ where: { slug: dto.slug } })
    if (existing) throw new ConflictException('Workspace slug already taken')

    const workspace = this.workspaceRepo.create({
      name: dto.name,
      slug: dto.slug,
      industry: dto.industry ?? null,
      timezone: dto.timezone ?? 'Asia/Jakarta',
      locale: dto.locale ?? 'id',
      currency: 'IDR',
      description: dto.description ?? null,
    })
    await this.workspaceRepo.save(workspace)

    // Add creator as workspace_member (legacy table)
    const workspaceMember = this.memberRepo.create({
      workspaceId: workspace.id,
      userId,
      status: 'active',
      role: 'owner',
    })
    await this.memberRepo.save(workspaceMember)

    // Create member in 'members' table (for RBAC) + assign Owner role
    const { memberId, defaultRoles } = await this.memberService.bootstrapWorkspaceMemberAndRoles(
      workspace.id,
      userId,
    )
    const ownerRole = defaultRoles.find((r) => r.name === 'Owner')
    if (ownerRole && memberId) {
      await this.memberService.assignRoleSilent(memberId, ownerRole.id, workspace.id)
    }

    // Create default settings
    const settings = this.settingsRepo.create({
      workspaceId: workspace.id,
      timezone: dto.timezone ?? 'Asia/Jakarta',
      locale: dto.locale ?? 'id',
      currency: 'IDR',
    })
    await this.settingsRepo.save(settings)

    return workspace
  }

  async findAll(userId: string): Promise<WorkspaceEntity[]> {
    const memberships = await this.memberRepo.find({
      where: { userId, status: 'active' },
    })
    const workspaceIds = memberships.map((m) => m.workspaceId)
    if (!workspaceIds.length) return []

    return this.workspaceRepo
      .createQueryBuilder('w')
      .where('w.id IN (:...ids)', { ids: workspaceIds })
      .andWhere('w.deleted_at IS NULL')
      .getMany()
  }

  async findOne(id: string): Promise<WorkspaceEntity> {
    const workspace = await this.workspaceRepo.findOne({ where: { id } })
    if (!workspace) throw new NotFoundException('Workspace not found')
    return workspace
  }

  async update(id: string, _userId: string, dto: UpdateWorkspaceDto): Promise<WorkspaceEntity> {
    const workspace = await this.findOne(id)
    Object.assign(workspace, dto)
    return this.workspaceRepo.save(workspace)
  }

  async getSettings(workspaceId: string): Promise<WorkspaceSettingsEntity> {
    const settings = await this.settingsRepo.findOne({ where: { workspaceId } })
    if (!settings) throw new NotFoundException('Workspace settings not found')
    return settings
  }

  async updateSettings(workspaceId: string, dto: UpdateSettingsDto): Promise<WorkspaceSettingsEntity> {
    const settings = await this.getSettings(workspaceId)
    Object.assign(settings, dto)
    return this.settingsRepo.save(settings)
  }

  async getMembers(workspaceId: string) {
    return this.memberRepo
      .createQueryBuilder('wm')
      .where('wm.workspace_id = :workspaceId', { workspaceId })
      .getMany()
  }

  /** True if the user has an active membership in the workspace. */
  async isMember(workspaceId: string, userId: string): Promise<boolean> {
    const member = await this.memberRepo.findOne({
      where: { workspaceId, userId, status: 'active' },
    })
    return !!member
  }

  /** True if the user is an owner or admin of the workspace. */
  async canManage(workspaceId: string, userId: string): Promise<boolean> {
    const member = await this.memberRepo.findOne({
      where: { workspaceId, userId, status: 'active' },
    })
    return !!member && (member.role === 'owner' || member.role === 'admin')
  }

  async getUsage(workspaceId: string) {
    const workspace = await this.findOne(workspaceId)
    const limits = getPlanLimits(workspace.plan)

    const [activeMembers, projectCounts] = await Promise.all([
      this.memberRepo.count({ where: { workspaceId, status: 'active' } }),
      this.workspaceRepo.query(
        `SELECT COUNT(*)::int AS cnt FROM projects WHERE workspace_id = $1 AND deleted_at IS NULL AND status <> 'archived'`,
        [workspaceId],
      ),
    ])

    const activeProjects = Number((projectCounts as Array<{ cnt: number }>)[0]?.cnt ?? 0)
    return {
      plan: limits.plan,
      planLabel: limits.label,
      monthlyPriceIdr: limits.monthlyPriceIdr,
      usage: {
        activeMembers,
        activeProjects,
      },
      limits: {
        maxMembers: limits.maxMembers,
        maxActiveProjects: limits.maxActiveProjects,
        storageLimitGb: limits.storageLimitGb,
      },
    }
  }
}
