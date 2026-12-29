import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { GoalEntity } from './entities/goal.entity'
import type { CreateGoalDto } from './dto/create-goal.dto'
import type { UpdateGoalDto } from './dto/update-goal.dto'
import type { UpdateGoalProgressDto } from './dto/update-goal-progress.dto'
import { ActivityService } from '../activity/activity.service'

export interface GoalFilters {
  status?: string
  ownerType?: string
  ownerId?: string
}

export type GoalPaceHealth = 'completed' | 'on_track' | 'at_risk' | 'behind'

export interface GoalWithMetrics extends GoalEntity {
  actualPercent: number
  expectedPercent: number | null
  paceHealth: GoalPaceHealth
  sourceSummary: string
  childCount: number
}

const SOURCE_LABELS: Record<string, string> = {
  manual: 'Input manual',
  child_goals: 'Rollup sub-target',
  project_progress: 'Otomatis · Progres proyek',
  project_tasks_done: 'Otomatis · Tugas proyek selesai',
  project_billing: 'Otomatis · Termin penagihan RAB',
  team_projects_progress: 'Otomatis · Rata-rata progres proyek tim',
  tasks_completed: 'Otomatis · Tugas selesai',
}

export function computeGoalActualPercent(goal: Pick<GoalEntity, 'current' | 'target' | 'status'>): number {
  const target = goal.target !== null && goal.target !== undefined ? Number(goal.target) : 0
  const current = Number(goal.current ?? 0)
  if (target > 0) {
    return Math.min(100, Math.max(0, Math.round((current / target) * 100)))
  }
  return goal.status === 'completed' ? 100 : 0
}

export function computeGoalPace(
  goal: {
    createdAt: Date | string
    dueDate: Date | string | null
    status: string
    current: number
    target: number | null
  },
  now: Date = new Date(),
): { actualPercent: number; expectedPercent: number | null; paceHealth: GoalPaceHealth } {
  const actualPercent = computeGoalActualPercent(goal)
  if (goal.status === 'completed' || actualPercent >= 100) {
    return { actualPercent: 100, expectedPercent: goal.dueDate ? 100 : null, paceHealth: 'completed' }
  }
  if (!goal.dueDate) {
    return { actualPercent, expectedPercent: null, paceHealth: 'on_track' }
  }

  const due = goal.dueDate instanceof Date ? goal.dueDate : new Date(goal.dueDate)
  const start = goal.createdAt instanceof Date ? goal.createdAt : new Date(goal.createdAt)
  const dueMs = due.getTime()
  const nowMs = now.getTime()

  if (Number.isNaN(dueMs)) {
    return { actualPercent, expectedPercent: null, paceHealth: 'on_track' }
  }
  if (nowMs > dueMs) {
    return { actualPercent, expectedPercent: 100, paceHealth: 'behind' }
  }

  const startMs = Number.isNaN(start.getTime()) ? nowMs - 7 * 86_400_000 : start.getTime()
  const span = Math.max(dueMs - startMs, 86_400_000)
  const expectedPercent = Math.min(
    100,
    Math.max(0, Math.round(((nowMs - startMs) / span) * 100)),
  )

  const gap = expectedPercent - actualPercent
  const paceHealth: GoalPaceHealth =
    gap >= 20 ? 'behind' : gap > 8 ? 'at_risk' : 'on_track'

  return { actualPercent, expectedPercent, paceHealth }
}

@Injectable()
export class GoalService {
  constructor(
    @InjectRepository(GoalEntity)
    private readonly goalRepo: Repository<GoalEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
  ) {}

  async create(workspaceId: string, userId: string, dto: CreateGoalDto): Promise<GoalWithMetrics> {
    if (dto.parentGoalId) {
      const parent = await this.goalRepo.findOne({
        where: { id: dto.parentGoalId, workspaceId },
      })
      if (!parent) {
        throw new BadRequestException('Parent goal not found in this workspace')
      }
    }

    const metricSource = dto.metricSource ?? 'manual'
    const defaultTarget =
      dto.target !== undefined
        ? dto.target
        : metricSource === 'project_progress' ||
            metricSource === 'team_projects_progress' ||
            metricSource === 'child_goals'
          ? 100
          : null

    const goal = this.goalRepo.create({
      workspaceId,
      createdBy: userId,
      title: dto.title,
      description: dto.description ?? null,
      ownerType: dto.ownerType,
      ownerId: dto.ownerId,
      target: defaultTarget,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      parentGoalId: dto.parentGoalId ?? null,
      metricSource,
      status: metricSource !== 'manual' ? 'active' : 'draft',
    })
    await this.goalRepo.save(goal)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'goal',
      entityId: goal.id,
      event: 'goal.created',
      payload: { title: goal.title, metricSource },
    })

    await this.recalculateWorkspaceGoals(workspaceId)
    return this.findOne(goal.id, workspaceId)
  }

  async findAll(workspaceId: string, filters: GoalFilters = {}): Promise<GoalWithMetrics[]> {
    const allWorkspaceGoals = await this.goalRepo
      .createQueryBuilder('g')
      .where('g.workspace_id = :workspaceId', { workspaceId })
      .andWhere('g.deleted_at IS NULL')
      .orderBy('g.created_at', 'DESC')
      .getMany()

    const filtered = allWorkspaceGoals.filter((g) => {
      if (filters.status && g.status !== filters.status) return false
      if (filters.ownerType && g.ownerType !== filters.ownerType) return false
      if (filters.ownerId && g.ownerId !== filters.ownerId) return false
      return true
    })

    return this.enrichGoals(filtered, allWorkspaceGoals)
  }

  async findOne(id: string, workspaceId: string): Promise<GoalWithMetrics> {
    const goal = await this.goalRepo.findOne({ where: { id, workspaceId } })
    if (!goal) throw new NotFoundException('Goal not found')
    const allWorkspaceGoals = await this.goalRepo.find({ where: { workspaceId } })
    return this.enrichGoals([goal], allWorkspaceGoals)[0]
  }

  async update(id: string, workspaceId: string, userId: string, dto: UpdateGoalDto): Promise<GoalWithMetrics> {
    const goal = await this.goalRepo.findOne({ where: { id, workspaceId } })
    if (!goal) throw new NotFoundException('Goal not found')

    if (dto.parentGoalId) {
      if (dto.parentGoalId === id) {
        throw new BadRequestException('A goal cannot be its own parent')
      }
      const parent = await this.goalRepo.findOne({
        where: { id: dto.parentGoalId, workspaceId },
      })
      if (!parent) {
        throw new BadRequestException('Parent goal not found in this workspace')
      }
    }

    const update = { ...(dto as object), updatedBy: userId } as Partial<GoalEntity>
    if (dto.dueDate) update.dueDate = new Date(dto.dueDate)
    Object.assign(goal, update)
    await this.goalRepo.save(goal)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'goal',
      entityId: goal.id,
      event: 'goal.updated',
      payload: dto,
    })

    await this.recalculateWorkspaceGoals(workspaceId)
    return this.findOne(id, workspaceId)
  }

  async updateProgress(id: string, workspaceId: string, userId: string, dto: UpdateGoalProgressDto): Promise<GoalWithMetrics> {
    const goal = await this.goalRepo.findOne({ where: { id, workspaceId } })
    if (!goal) throw new NotFoundException('Goal not found')

    goal.current = dto.current
    goal.updatedBy = userId

    if (goal.target !== null && Number(goal.current) >= Number(goal.target)) {
      goal.status = 'completed'
    } else if (goal.status === 'draft' && Number(goal.current) > 0) {
      goal.status = 'active'
    }

    await this.goalRepo.save(goal)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'goal',
      entityId: goal.id,
      event: 'goal.progress_updated',
      payload: { current: dto.current, target: goal.target },
    })

    await this.recalculateWorkspaceGoals(workspaceId)
    return this.findOne(id, workspaceId)
  }

  async complete(id: string, workspaceId: string, userId: string): Promise<GoalWithMetrics> {
    const goal = await this.goalRepo.findOne({ where: { id, workspaceId } })
    if (!goal) throw new NotFoundException('Goal not found')
    goal.status = 'completed'
    goal.updatedBy = userId
    await this.goalRepo.save(goal)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'goal',
      entityId: goal.id,
      event: 'goal.completed',
    })

    await this.recalculateWorkspaceGoals(workspaceId)
    return this.findOne(id, workspaceId)
  }

  async cancel(id: string, workspaceId: string, userId: string): Promise<GoalWithMetrics> {
    const goal = await this.goalRepo.findOne({ where: { id, workspaceId } })
    if (!goal) throw new NotFoundException('Goal not found')
    goal.status = 'cancelled'
    goal.updatedBy = userId
    await this.goalRepo.save(goal)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'goal',
      entityId: goal.id,
      event: 'goal.cancelled',
    })

    await this.recalculateWorkspaceGoals(workspaceId)
    return this.findOne(id, workspaceId)
  }

  /**
   * Recomputes all auto-tracked goals (`metricSource !== 'manual'`) in a workspace
   * and cascades rollups upwards to any `child_goals` parents.
   */
  async recalculateWorkspaceGoals(workspaceId: string): Promise<void> {
    const queryFn = this.goalRepo.manager?.query
    if (typeof queryFn !== 'function') return

    const goals = await this.goalRepo.find({ where: { workspaceId } })
    const autoGoals = goals.filter((g) => g.metricSource && g.metricSource !== 'manual' && g.status !== 'cancelled')
    if (!autoGoals.length) return

    const conn = this.goalRepo.manager
    const changed = new Set<string>()

    // 1) Leaf auto-calculated sources
    for (const g of autoGoals) {
      if (g.metricSource === 'child_goals') continue

      let nextCurrent: number | null = null
      let nextTarget: number | null = g.target !== null ? Number(g.target) : null

      if (g.metricSource === 'project_progress' && g.ownerType === 'project') {
        const [proj] = (await conn.query(
          `SELECT progress FROM projects WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NULL LIMIT 1`,
          [g.ownerId, workspaceId],
        )) as Array<{ progress: number | string }>
        if (proj) {
          nextCurrent = Number(proj.progress ?? 0)
          nextTarget = 100
        }
      } else if (
        (g.metricSource === 'project_tasks_done' || (g.metricSource === 'tasks_completed' && g.ownerType === 'project')) &&
        g.ownerType === 'project'
      ) {
        const [row] = (await conn.query(
          `SELECT
             COUNT(*) FILTER (WHERE t.status != 'cancelled') AS total,
             COUNT(*) FILTER (
               WHERE t.status = 'done' OR EXISTS (
                 SELECT 1 FROM workflow_states ws WHERE ws.id = t.workflow_state_id AND ws.is_final = true AND ws.deleted_at IS NULL
               )
             ) AS done
           FROM tasks t
           WHERE t.project_id = $1 AND t.workspace_id = $2 AND t.deleted_at IS NULL`,
          [g.ownerId, workspaceId],
        )) as Array<{ total: string; done: string }>
        if (row) {
          nextCurrent = Number(row.done ?? 0)
          if (nextTarget === null || nextTarget <= 0 || Number(row.total ?? 0) > 0) {
            nextTarget = Number(row.total ?? 0) > 0 ? Number(row.total) : nextTarget
          }
        }
      } else if (g.metricSource === 'project_billing' && g.ownerType === 'project') {
        const [proj] = (await conn.query(
          `SELECT budget_amount AS "budgetAmount", billed_amount AS "billedAmount"
           FROM projects WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NULL LIMIT 1`,
          [g.ownerId, workspaceId],
        )) as Array<{ budgetAmount: string | null; billedAmount: string | null }>
        if (proj) {
          // Store in millions or full amount? Match project currency scale if <= 1e7, otherwise keep exact clamped decimal(10,2)
          // Note: goals.target/current is DECIMAL(10,2) -> max 99,999,999.99, so represent large IDR RAB amounts in Millions (Rp Juta) if >= 1,000,000!
          const billedRaw = Number(proj.billedAmount ?? 0)
          const budgetRaw = Number(proj.budgetAmount ?? 0)
          if (budgetRaw >= 1_000_000 || billedRaw >= 1_000_000) {
            nextCurrent = Math.round((billedRaw / 1_000_000) * 100) / 100
            if (budgetRaw > 0) nextTarget = Math.round((budgetRaw / 1_000_000) * 100) / 100
          } else {
            nextCurrent = billedRaw
            if (budgetRaw > 0) nextTarget = budgetRaw
          }
        }
      } else if (g.metricSource === 'team_projects_progress' && g.ownerType === 'team') {
        const [row] = (await conn.query(
          `SELECT COALESCE(ROUND(AVG(progress)), 0) AS avg_progress
           FROM projects
           WHERE team_id = $1 AND workspace_id = $2 AND deleted_at IS NULL AND status NOT IN ('cancelled', 'archived')`,
          [g.ownerId, workspaceId],
        )) as Array<{ avg_progress: string }>
        nextCurrent = Number(row?.avg_progress ?? 0)
        nextTarget = 100
      } else if (g.metricSource === 'tasks_completed') {
        let row: { total: string; done: string } | undefined
        if (g.ownerType === 'member') {
          ;[row] = (await conn.query(
            `SELECT
               COUNT(*) FILTER (WHERE t.status != 'cancelled') AS total,
               COUNT(*) FILTER (
                 WHERE t.status = 'done' OR EXISTS (
                   SELECT 1 FROM workflow_states ws WHERE ws.id = t.workflow_state_id AND ws.is_final = true AND ws.deleted_at IS NULL
                 )
               ) AS done
             FROM tasks t
             WHERE t.assignee_id = $1 AND t.workspace_id = $2 AND t.deleted_at IS NULL`,
            [g.ownerId, workspaceId],
          )) as Array<{ total: string; done: string }>
        } else if (g.ownerType === 'team') {
          ;[row] = (await conn.query(
            `SELECT
               COUNT(DISTINCT t.id) FILTER (WHERE t.status != 'cancelled') AS total,
               COUNT(DISTINCT t.id) FILTER (
                 WHERE t.status = 'done' OR EXISTS (
                   SELECT 1 FROM workflow_states ws WHERE ws.id = t.workflow_state_id AND ws.is_final = true AND ws.deleted_at IS NULL
                 )
               ) AS done
             FROM tasks t
             LEFT JOIN projects p ON p.id = t.project_id AND p.deleted_at IS NULL
             LEFT JOIN team_members tm ON tm.member_id = t.assignee_id AND tm.workspace_id = $2 AND tm.deleted_at IS NULL
             WHERE t.workspace_id = $2 AND t.deleted_at IS NULL AND (p.team_id = $1 OR tm.team_id = $1)`,
            [g.ownerId, workspaceId],
          )) as Array<{ total: string; done: string }>
        } else {
          ;[row] = (await conn.query(
            `SELECT
               COUNT(*) FILTER (WHERE t.status != 'cancelled') AS total,
               COUNT(*) FILTER (
                 WHERE t.status = 'done' OR EXISTS (
                   SELECT 1 FROM workflow_states ws WHERE ws.id = t.workflow_state_id AND ws.is_final = true AND ws.deleted_at IS NULL
                 )
               ) AS done
             FROM tasks t
             WHERE t.workspace_id = $1 AND t.deleted_at IS NULL`,
            [workspaceId],
          )) as Array<{ total: string; done: string }>
        }
        if (row) {
          nextCurrent = Number(row.done ?? 0)
          if (Number(row.total ?? 0) > 0) {
            nextTarget = Number(row.total)
          }
        }
      }

      if (nextCurrent !== null) {
        const nextStatus =
          nextTarget && nextTarget > 0 && nextCurrent >= nextTarget
            ? 'completed'
            : g.status === 'completed' || g.status === 'draft'
              ? 'active'
              : g.status

        if (
          Number(g.current) !== nextCurrent ||
          (g.target !== null ? Number(g.target) : null) !== nextTarget ||
          g.status !== nextStatus
        ) {
          g.current = nextCurrent
          g.target = nextTarget
          g.status = nextStatus
          changed.add(g.id)
        }
      }
    }

    // 2) Hierarchical bottom-up rollup for `child_goals` parents (up to 5 levels deep)
    const rollupParents = autoGoals.filter((g) => g.metricSource === 'child_goals')
    for (let pass = 0; pass < 5 && rollupParents.length > 0; pass++) {
      for (const parent of rollupParents) {
        const children = goals.filter(
          (c) => c.parentGoalId === parent.id && c.status !== 'cancelled',
        )
        if (!children.length) continue
        const avgPct = Math.round(
          children.reduce((acc, c) => acc + computeGoalActualPercent(c), 0) / children.length,
        )
        const nextStatus =
          avgPct >= 100
            ? 'completed'
            : parent.status === 'completed' || parent.status === 'draft'
              ? 'active'
              : parent.status

        if (
          Number(parent.current) !== avgPct ||
          Number(parent.target ?? 0) !== 100 ||
          parent.status !== nextStatus
        ) {
          parent.current = avgPct
          parent.target = 100
          parent.status = nextStatus
          changed.add(parent.id)
        }
      }
    }

    if (changed.size > 0) {
      const toSave = goals.filter((g) => changed.has(g.id))
      await this.goalRepo.save(toSave)
    }
  }

  private enrichGoals(targetGoals: GoalEntity[], allWorkspaceGoals: GoalEntity[]): GoalWithMetrics[] {
    const childCounts = new Map<string, number>()
    for (const g of allWorkspaceGoals) {
      if (g.parentGoalId && g.status !== 'cancelled') {
        childCounts.set(g.parentGoalId, (childCounts.get(g.parentGoalId) ?? 0) + 1)
      }
    }

    return targetGoals.map((g) => {
      const { actualPercent, expectedPercent, paceHealth } = computeGoalPace(g)
      const childCount = childCounts.get(g.id) ?? 0
      const baseLabel = SOURCE_LABELS[g.metricSource ?? 'manual'] ?? 'Input manual'
      const sourceSummary =
        g.metricSource === 'child_goals'
          ? `Rollup · ${childCount} sub-target`
          : g.metricSource === 'project_billing'
            ? `${baseLabel} (Rp Juta)`
            : baseLabel

      return {
        ...g,
        current: Number(g.current ?? 0),
        target: g.target !== null && g.target !== undefined ? Number(g.target) : null,
        actualPercent,
        expectedPercent,
        paceHealth,
        sourceSummary,
        childCount,
      }
    })
  }
}
