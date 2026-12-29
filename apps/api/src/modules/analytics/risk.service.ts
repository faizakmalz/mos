import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Not, Repository } from 'typeorm'
import { TaskEntity } from '../task/entities/task.entity'
import { ProjectEntity } from '../project/entities/project.entity'
import { GoalEntity } from '../goal/entities/goal.entity'
import { ActivityEntity } from '../activity/entities/activity.entity'
import {
  DEFAULT_THRESHOLDS,
  RiskSeverity,
  RiskSignal,
  RiskThresholds,
  RiskType,
} from './risk.types'

/** Statuses that mean "this work is finished and needs no further attention". */
const CLOSED_TASK_STATUSES = ['done', 'cancelled']
/** Statuses that mean "actively being worked on". */
const CLOSED_GOAL_STATUSES = ['completed', 'cancelled']
const CLOSED_PROJECT_STATUSES = ['completed', 'archived', 'cancelled']

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Derives operational risk from data the app already stores.
 *
 * This is the product's core promise made computable: `vision.md` claims a manager
 * can see team blockers "without asking", and `north-star.md` makes workflow
 * health (overdue items, blocked work, approval delay, bottlenecks) a health
 * indicator. Nothing previously computed any of it.
 *
 * `computeSignals` is deliberately pure so the rules can be tested without a
 * database; `findSignals` only supplies rows.
 */
@Injectable()
export class RiskService {
  constructor(
    @InjectRepository(TaskEntity)
    private readonly taskRepo: Repository<TaskEntity>,
    @InjectRepository(ProjectEntity)
    private readonly projectRepo: Repository<ProjectEntity>,
    @InjectRepository(GoalEntity)
    private readonly goalRepo: Repository<GoalEntity>,
    @InjectRepository(ActivityEntity)
    private readonly activityRepo: Repository<ActivityEntity>,
  ) {}

  async findSignals(
    workspaceId: string,
    options: { types?: RiskType[]; entityId?: string } = {},
    thresholds: RiskThresholds = DEFAULT_THRESHOLDS,
  ): Promise<{ signals: RiskSignal[]; thresholds: RiskThresholds }> {
    const now = new Date()
    const wanted = options.types?.length ? new Set(options.types) : null

    const tasks = await this.taskRepo.find({
      where: { workspaceId, status: Not(In(CLOSED_TASK_STATUSES)) },
    })
    const projects = await this.projectRepo.find({
      where: { workspaceId, status: Not(In(CLOSED_PROJECT_STATUSES)) },
    })
    const goals = await this.goalRepo.find({
      where: { workspaceId, status: Not(In(CLOSED_GOAL_STATUSES)) },
    })

    // Only the recent window is needed to decide whether a task has gone quiet.
    const activityCutoff = new Date(
      now.getTime() - Math.max(thresholds.stalledDays, 1) * DAY_MS,
    )
    const activities = await this.activityRepo
      .createQueryBuilder('a')
      .where('a.workspaceId = :workspaceId', { workspaceId })
      .andWhere('a.entityType = :entityType', { entityType: 'task' })
      .andWhere('a.createdAt >= :cutoff', { cutoff: activityCutoff })
      .getMany()

    const signals = this.computeSignals({
      tasks,
      projects,
      goals,
      activities,
      thresholds,
      now,
    }).filter((s) => {
      if (options.entityId && s.entityId !== options.entityId) return false
      return wanted ? wanted.has(s.type) : true
    })

    return { signals, thresholds }
  }

  /** Pure rule set. Exported for unit testing without a repository. */
  computeSignals(input: {
    tasks: TaskEntity[]
    projects: ProjectEntity[]
    goals: GoalEntity[]
    activities: ActivityEntity[]
    thresholds: RiskThresholds
    now: Date
  }): RiskSignal[] {
    const { tasks, projects, goals, activities, thresholds, now } = input
    const signals: RiskSignal[] = []

    const openTasks = tasks.filter((t) => !CLOSED_TASK_STATUSES.includes(t.status))
    const tasksById = new Map(openTasks.map((t) => [t.id, t]))

    // Last recorded status change per task, used to spot work that went quiet.
    const lastTouched = new Map<string, Date>()
    for (const activity of activities) {
      if (activity.event !== 'task.status_changed' && activity.event !== 'task.updated') continue
      const at = activity.createdAt
      const current = lastTouched.get(activity.entityId)
      if (!current || at > current) lastTouched.set(activity.entityId, at)
    }

    signals.push(...this.overdueSignals(openTasks, now))
    signals.push(...this.blockedSignals(openTasks, tasksById))
    signals.push(...this.stalledSignals(openTasks, lastTouched, thresholds, now))
    signals.push(...this.overloadedSignals(openTasks, now, thresholds))
    signals.push(...this.atRiskProjectSignals(projects, tasks, now, thresholds))
    signals.push(...this.atRiskGoalSignals(goals, now, thresholds))

    return this.sort(signals)
  }

  private overdueSignals(tasks: TaskEntity[], now: Date): RiskSignal[] {
    const signals: RiskSignal[] = []
    for (const task of tasks) {
      if (!task.dueDate) continue
      const due = this.toDate(task.dueDate)
      if (due >= now) continue

      const days = Math.floor((now.getTime() - due.getTime()) / DAY_MS)
      signals.push({
        type: RiskType.OVERDUE,
        severity: days >= 7 ? 'high' : days >= 1 ? 'medium' : 'low',
        entityType: 'task',
        entityId: task.id,
        projectId: task.projectId,
        title: task.title,
        detail: `Overdue by ${days} day${days === 1 ? '' : 's'}`,
        measure: days,
        occurredAt: due.toISOString(),
      })
    }
    return signals
  }

  private blockedSignals(tasks: TaskEntity[], tasksById: Map<string, TaskEntity>): RiskSignal[] {
    const signals: RiskSignal[] = []
    for (const task of tasks) {
      if (!task.parentTaskId) continue
      const parent = tasksById.get(task.parentTaskId)
      // The parent is open, so anything waiting on it cannot start.
      if (!parent) continue

      signals.push({
        type: RiskType.BLOCKED,
        severity: 'high',
        entityType: 'task',
        entityId: task.id,
        projectId: task.projectId,
        title: task.title,
        detail: `Waiting on "${parent.title}"`,
        measure: 1,
        occurredAt: (parent.updatedAt ?? this.toDate(parent.createdAt)).toISOString(),
      })
    }
    return signals
  }

  private stalledSignals(
    tasks: TaskEntity[],
    lastTouched: Map<string, Date>,
    thresholds: RiskThresholds,
    now: Date,
  ): RiskSignal[] {
    const signals: RiskSignal[] = []
    for (const task of tasks) {
      // A task with no due date and no activity is simply unstarted, not stalled.
      if (!lastTouched.has(task.id) && !task.dueDate) continue

      const reference = lastTouched.get(task.id) ?? this.toDate(task.createdAt)
      const idleDays = Math.floor((now.getTime() - reference.getTime()) / DAY_MS)
      if (idleDays < thresholds.stalledDays) continue

      signals.push({
        type: RiskType.STALLED,
        severity: idleDays >= thresholds.stalledDays * 2 ? 'high' : 'medium',
        entityType: 'task',
        entityId: task.id,
        projectId: task.projectId,
        title: task.title,
        detail: `No status change for ${idleDays} days`,
        measure: idleDays,
        occurredAt: reference.toISOString(),
      })
    }
    return signals
  }

  private overloadedSignals(
    tasks: TaskEntity[],
    now: Date,
    thresholds: RiskThresholds,
  ): RiskSignal[] {
    const byAssignee = new Map<string, TaskEntity[]>()
    for (const task of tasks) {
      if (!task.assigneeId) continue
      const list = byAssignee.get(task.assigneeId) ?? []
      list.push(task)
      byAssignee.set(task.assigneeId, list)
    }

    const signals: RiskSignal[] = []
    for (const [assigneeId, assigned] of byAssignee) {
      const overdue = assigned.filter((t) => {
        if (!t.dueDate) return false
        return this.toDate(t.dueDate) < now
      }).length

      const isOverloaded =
        assigned.length >= thresholds.overloadTaskCount ||
        overdue >= thresholds.overloadOverdueCount
      if (!isOverloaded) continue

      signals.push({
        type: RiskType.OVERLOADED,
        severity: overdue >= thresholds.overloadOverdueCount ? 'high' : 'medium',
        entityType: 'member',
        entityId: assigneeId,
        title: 'Workload',
        detail: `${assigned.length} open task${assigned.length === 1 ? '' : 's'}, ${overdue} overdue`,
        measure: assigned.length,
        occurredAt: now.toISOString(),
      })
    }
    return signals
  }

  private atRiskProjectSignals(
    projects: ProjectEntity[],
    tasks: TaskEntity[],
    now: Date,
    thresholds: RiskThresholds,
  ): RiskSignal[] {
    const tasksByProject = new Map<string, TaskEntity[]>()
    for (const task of tasks) {
      const list = tasksByProject.get(task.projectId) ?? []
      list.push(task)
      tasksByProject.set(task.projectId, list)
    }

    const signals: RiskSignal[] = []
    for (const project of projects) {
      if (!project.dueDate) continue
      const due = this.toDate(project.dueDate)
      const daysLeft = Math.ceil((due.getTime() - now.getTime()) / DAY_MS)
      if (daysLeft < 0 || daysLeft > thresholds.atRiskWindowDays) continue

      // `progress` is a percentage (0-100) — the UI renders `{progress}%` — while the
// threshold is expressed as a 0-1 ratio, so normalise before comparing.
const progressPercent = Number(project.progress ?? 0)
if (progressPercent / 100 >= thresholds.atRiskProgressRatio) continue

      signals.push({
        type: RiskType.AT_RISK,
        severity: daysLeft <= 3 ? 'high' : 'medium',
        entityType: 'project',
        entityId: project.id,
        projectId: project.id,
        title: project.name,
        detail:
          daysLeft === 0
            ? 'Due today with progress behind schedule'
            : `Due in ${daysLeft} day${daysLeft === 1 ? '' : 's'} at ${Math.round(progressPercent)}% progress`,
        measure: daysLeft,
        occurredAt: due.toISOString(),
      })
    }
    return signals
  }

  private atRiskGoalSignals(
    goals: GoalEntity[],
    now: Date,
    thresholds: RiskThresholds,
  ): RiskSignal[] {
    const signals: RiskSignal[] = []
    for (const goal of goals) {
      if (!goal.dueDate) continue
      const due = this.toDate(goal.dueDate)
      const daysLeft = Math.ceil((due.getTime() - now.getTime()) / DAY_MS)
      if (daysLeft < 0 || daysLeft > thresholds.atRiskWindowDays) continue

      const target = goal.target ? Number(goal.target) : null
      if (target === null || target <= 0) continue

      const ratio = Number(goal.current ?? 0) / target
      if (ratio >= thresholds.atRiskProgressRatio) continue

      signals.push({
        type: RiskType.AT_RISK,
        severity: daysLeft <= 3 ? 'high' : 'medium',
        entityType: 'goal',
        entityId: goal.id,
        title: goal.title,
        detail: `Due in ${daysLeft} day${daysLeft === 1 ? '' : 's'} at ${Math.round(ratio * 100)}% of target`,
        measure: daysLeft,
        occurredAt: due.toISOString(),
      })
    }
    return signals
  }

  /** Worst first, so the UI can show the top of the list and stop. */
  private sort(signals: RiskSignal[]): RiskSignal[] {
    const rank: Record<RiskSeverity, number> = { high: 0, medium: 1, low: 2 }
    return [...signals].sort(
      (a, b) =>
        rank[a.severity] - rank[b.severity] ||
        b.measure - a.measure ||
        a.occurredAt.localeCompare(b.occurredAt),
    )
  }

  /**
   * `date` columns come back as `string` from the pg driver for `type: 'date'`,
   * so both shapes have to be accepted.
   */
  private toDate(value: Date | string): Date {
    return value instanceof Date ? value : new Date(value)
  }
}