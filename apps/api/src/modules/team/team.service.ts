import { Injectable, NotFoundException, ConflictException, BadRequestException, Inject, forwardRef } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { TeamEntity } from './entities/team.entity'
import { TeamMemberEntity } from './entities/team-member.entity'
import type { CreateTeamDto } from './dto/create-team.dto'
import type { UpdateTeamDto } from './dto/update-team.dto'
import type { AddTeamMemberDto } from './dto/add-team-member.dto'
import { ActivityService } from '../activity/activity.service'
import { MemberService } from '../member/member.service'
import { OrganizationService } from '../organization/organization.service'

@Injectable()
export class TeamService {
  constructor(
    @InjectRepository(TeamEntity)
    private readonly teamRepo: Repository<TeamEntity>,
    @InjectRepository(TeamMemberEntity)
    private readonly teamMemberRepo: Repository<TeamMemberEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
    @Inject(forwardRef(() => MemberService))
    private readonly memberService: MemberService,
    @Inject(forwardRef(() => OrganizationService))
    private readonly organizationService: OrganizationService,
  ) {}

  async create(workspaceId: string, userId: string, dto: CreateTeamDto): Promise<TeamEntity> {
    if (dto.leadMemberId) {
      await this.memberService
        .validateMemberExists(dto.leadMemberId, workspaceId)
        .catch(() => {
          throw new BadRequestException(
            `Lead member ${dto.leadMemberId} does not exist in this workspace`,
          )
        })
    }
    if (dto.organizationId) {
      await this.organizationService
        .findOne(dto.organizationId, workspaceId)
        .catch(() => {
          throw new BadRequestException(
            `Organization ${dto.organizationId} does not exist in this workspace`,
          )
        })
    }
    if (dto.parentId) {
      await this.findOne(dto.parentId, workspaceId).catch(() => {
        throw new BadRequestException(`Parent division ${dto.parentId} does not exist in this workspace`)
      })
    }

    const team = this.teamRepo.create({
      workspaceId,
      createdBy: userId,
      name: dto.name,
      code: dto.code ?? null,
      organizationId: dto.organizationId ?? null,
      parentId: dto.parentId ?? null,
      leadMemberId: dto.leadMemberId ?? null,
      description: dto.description ?? null,
    })
    await this.teamRepo.save(team)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'team',
      entityId: team.id,
      event: 'team.created',
      payload: { name: team.name },
    })

    return team
  }

  async findAll(workspaceId: string): Promise<TeamEntity[]> {
    return this.teamRepo.find({
      where: { workspaceId, status: 'active' },
      order: { name: 'ASC' },
    })
  }

  async findOne(id: string, workspaceId: string): Promise<TeamEntity> {
    const team = await this.teamRepo.findOne({ where: { id, workspaceId } })
    if (!team) throw new NotFoundException('Team not found')
    return team
  }

  async update(id: string, workspaceId: string, userId: string, dto: UpdateTeamDto): Promise<TeamEntity> {
    const team = await this.findOne(id, workspaceId)
    if (dto.leadMemberId) {
      await this.memberService
        .validateMemberExists(dto.leadMemberId, workspaceId)
        .catch(() => {
          throw new BadRequestException(
            `Lead member ${dto.leadMemberId} does not exist in this workspace`,
          )
        })
    }
    if (dto.organizationId) {
      await this.organizationService
        .findOne(dto.organizationId, workspaceId)
        .catch(() => {
          throw new BadRequestException(
            `Organization ${dto.organizationId} does not exist in this workspace`,
          )
        })
    }
    if (dto.parentId) {
      if (dto.parentId === id) {
        throw new BadRequestException('A division cannot be its own parent')
      }
      await this.findOne(dto.parentId, workspaceId).catch(() => {
        throw new BadRequestException(`Parent division ${dto.parentId} does not exist in this workspace`)
      })
    }
    Object.assign(team, { ...(dto as object), updatedBy: userId })
    await this.teamRepo.save(team)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'team',
      entityId: team.id,
      event: 'team.updated',
      payload: dto,
    })

    return team
  }

  async archive(id: string, workspaceId: string, userId: string): Promise<TeamEntity> {
    const team = await this.findOne(id, workspaceId)
    team.status = 'archived'
    team.updatedBy = userId
    await this.teamRepo.save(team)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'team',
      entityId: team.id,
      event: 'team.archived',
    })

    return team
  }

  async addMember(teamId: string, workspaceId: string, userId: string, dto: AddTeamMemberDto): Promise<TeamMemberEntity> {
    const team = await this.findOne(teamId, workspaceId)
    await this.memberService.validateMemberExists(dto.memberId, workspaceId)

    const existing = await this.teamMemberRepo.findOne({
      where: { teamId, memberId: dto.memberId, workspaceId },
    })
    if (existing) throw new ConflictException('Member already in team')

    // Alignment: if the team belongs to an organization and the member has no
    // organization yet, assign the member to the team's organization so the
    // member ↔ team ↔ organization hierarchy stays consistent.
    if (team.organizationId) {
      const member = await this.memberService.getMember(dto.memberId, workspaceId)
      if (!member.organizationId) {
        await this.memberService.updateMember(dto.memberId, workspaceId, userId, {
          organizationId: team.organizationId,
        })
      }
    }

    const member = this.teamMemberRepo.create({
      workspaceId,
      teamId,
      memberId: dto.memberId,
    })
    await this.teamMemberRepo.save(member)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'team',
      entityId: teamId,
      event: 'team.member_added',
      payload: { memberId: dto.memberId },
    })

    return member
  }

  async removeMember(teamId: string, memberId: string, workspaceId: string, userId: string): Promise<void> {
    const member = await this.teamMemberRepo.findOne({
      where: { teamId, memberId, workspaceId },
    })
    if (!member) throw new NotFoundException('Team member not found')
    await this.teamMemberRepo.remove(member)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'team',
      entityId: teamId,
      event: 'team.member_removed',
      payload: { memberId },
    })
  }

  async getMembers(teamId: string, workspaceId: string): Promise<TeamMemberEntity[]> {
    return this.teamMemberRepo.find({ where: { teamId, workspaceId } })
  }
}
