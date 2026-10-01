import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { ActivityEntity } from './entities/activity.entity'

export interface LogActivityData {
  workspaceId: string
  actorId?: string
  entityType: string
  entityId: string
  event: string
  payload?: Record<string, unknown> | object
}

export interface PaginationOptions {
  page?: number
  limit?: number
}

@Injectable()
export class ActivityService {
  constructor(
    @InjectRepository(ActivityEntity)
    private readonly activityRepo: Repository<ActivityEntity>,
  ) {}

  async log(data: LogActivityData): Promise<ActivityEntity> {
    const activity = this.activityRepo.create({
      workspaceId: data.workspaceId,
      actorId: data.actorId ?? null,
      entityType: data.entityType,
      entityId: data.entityId,
      event: data.event,
      payload: data.payload ?? null,
    })
    return this.activityRepo.save(activity)
  }

  async findByEntity(
    workspaceId: string,
    entityType: string,
    entityId: string,
    pagination: PaginationOptions = {},
  ) {
    const page = this.normalizePage(pagination.page)
    const limit = this.normalizeLimit(pagination.limit)
    const skip = (page - 1) * limit

    const qb = this.activityRepo
      .createQueryBuilder('a')
      .where('a.workspace_id = :workspaceId', { workspaceId })
      .orderBy('a.created_at', 'DESC')

    if (entityType === 'project') {
      // Include the project's own events plus events from its tasks (which also
      // covers task comments, since those are logged as entityType 'task').
      qb.andWhere(
        `(a.entity_type = 'project' AND a.entity_id = :projectId)
         OR (a.entity_type = 'task' AND a.entity_id IN (
           SELECT id FROM tasks WHERE project_id = :projectId AND deleted_at IS NULL
         ))`,
        { projectId: entityId },
      )
    } else {
      qb.andWhere('a.entity_type = :entityType AND a.entity_id = :entityId', {
        entityType,
        entityId,
      })
    }

    const [items, total] = await qb
      .skip(skip)
      .take(limit)
      .getManyAndCount()

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) }
  }

  async findByWorkspace(workspaceId: string, pagination: PaginationOptions = {}) {
    const page = this.normalizePage(pagination.page)
    const limit = this.normalizeLimit(pagination.limit)
    const skip = (page - 1) * limit

    // Annotate each activity row with the project it belongs to (project-level
    // events map directly; task events map through the task's project).
    const qb = this.activityRepo
      .createQueryBuilder('a')
      .select('a.*')
      .addSelect('COALESCE(p1.id, p2.id)', 'projectId')
      .addSelect('COALESCE(p1.name, p2.name)', 'projectName')
      .leftJoin('projects', 'p1', 'a.entity_type = \'project\' AND p1.id = a.entity_id')
      .leftJoin('tasks', 't', 'a.entity_type = \'task\' AND t.id = a.entity_id')
      .leftJoin('projects', 'p2', 'p2.id = t.project_id')
      .where('a.workspace_id = :workspaceId', { workspaceId })
      .orderBy('a.created_at', 'DESC')

    const countQb = this.activityRepo
      .createQueryBuilder('a')
      .where('a.workspace_id = :workspaceId', { workspaceId })

    const raw = await qb.skip(skip).take(limit).getRawMany()
    const total = await countQb.getCount()

    const items = raw.map((r) => ({
      id: r.id,
      workspaceId: r.workspace_id,
      actorId: r.actor_id ?? null,
      entityType: r.entity_type,
      entityId: r.entity_id,
      event: r.event,
      payload: r.payload ?? null,
      createdAt: r.created_at,
      updatedAt: r.updated_at ?? null,
      projectId: r.projectId ?? null,
      projectName: r.projectName ?? null,
    }))

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) }
  }

  private normalizePage(page?: number): number {
    const n = Number(page)
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1
  }

  private normalizeLimit(limit?: number): number {
    const n = Number(limit)
    if (!Number.isFinite(n) || n < 1) return 20
    return Math.min(Math.floor(n), 100)
  }
}
