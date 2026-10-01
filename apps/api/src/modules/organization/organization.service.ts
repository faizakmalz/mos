import { Injectable, NotFoundException, Inject, forwardRef, BadRequestException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { OrganizationEntity } from './entities/organization.entity'
import type { CreateOrganizationDto } from './dto/create-organization.dto'
import type { UpdateOrganizationDto } from './dto/update-organization.dto'
import { ActivityService } from '../activity/activity.service'

@Injectable()
export class OrganizationService {
  constructor(
    @InjectRepository(OrganizationEntity)
    private readonly orgRepo: Repository<OrganizationEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
  ) {}

  private async validateParent(parentId: string | undefined | null, workspaceId: string, selfId?: string) {
    if (!parentId) return
    const parent = await this.orgRepo.findOne({ where: { id: parentId, workspaceId } })
    if (!parent) {
      throw new BadRequestException(`Parent organization ${parentId} does not exist in this workspace`)
    }
    if (selfId && parentId === selfId) {
      throw new BadRequestException('An organization cannot be its own parent')
    }
  }

  async create(workspaceId: string, userId: string, dto: CreateOrganizationDto): Promise<OrganizationEntity> {
    await this.validateParent(dto.parentId, workspaceId)

    const org = this.orgRepo.create({
      workspaceId,
      createdBy: userId,
      name: dto.name,
      code: dto.code ?? null,
      description: dto.description ?? null,
      type: dto.type ?? 'company',
      parentId: dto.parentId ?? null,
    })
    await this.orgRepo.save(org)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'organization',
      entityId: org.id,
      event: 'organization.created',
      payload: { name: org.name },
    })

    return org
  }

  async findAll(workspaceId: string): Promise<OrganizationEntity[]> {
    return this.orgRepo.find({
      where: { workspaceId, status: 'active' },
      order: { name: 'ASC' },
    })
  }

  async findOne(id: string, workspaceId: string): Promise<OrganizationEntity> {
    const org = await this.orgRepo.findOne({ where: { id, workspaceId } })
    if (!org) throw new NotFoundException('Organization not found')
    return org
  }

  async update(id: string, workspaceId: string, userId: string, dto: UpdateOrganizationDto): Promise<OrganizationEntity> {
    const org = await this.findOne(id, workspaceId)
    if (dto.parentId !== undefined) {
      await this.validateParent(dto.parentId, workspaceId, id)
    }
    Object.assign(org, { ...(dto as object), updatedBy: userId })
    await this.orgRepo.save(org)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'organization',
      entityId: org.id,
      event: 'organization.updated',
      payload: dto,
    })

    return org
  }

  async archive(id: string, workspaceId: string, userId: string): Promise<OrganizationEntity> {
    const org = await this.findOne(id, workspaceId)
    org.status = 'archived'
    org.updatedBy = userId
    await this.orgRepo.save(org)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'organization',
      entityId: org.id,
      event: 'organization.archived',
    })

    return org
  }

  async getTree(workspaceId: string) {
    const all = await this.findAll(workspaceId)
    const map = new Map<string, OrganizationEntity & { children: OrganizationEntity[] }>()

    for (const org of all) {
      map.set(org.id, { ...org, children: [] })
    }

    const roots: (OrganizationEntity & { children: OrganizationEntity[] })[] = []
    for (const org of map.values()) {
      if (org.parentId && map.has(org.parentId)) {
        map.get(org.parentId)!.children.push(org)
      } else {
        roots.push(org)
      }
    }

    return roots
  }
}
