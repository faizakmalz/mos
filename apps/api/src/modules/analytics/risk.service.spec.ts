import { RiskService } from './risk.service'
import { DEFAULT_THRESHOLDS, RiskThresholds, RiskType } from './risk.types'
import type { TaskEntity } from '../task/entities/task.entity'
import type { ProjectEntity } from '../project/entities/project.entity'
import type { GoalEntity } from '../goal/entities/goal.entity'
import type { ActivityEntity } from '../activity/entities/activity.entity'

/**
 * These rules are the product: `vision.md` promises a manager can see team
 * blockers "without asking" and `north-star.md` lists overdue items, blocked work
 * and bottlenecks as workflow health indicators. Nothing else computed them.
 *
 * `computeSignals` is pure, so no database is involved.
 */

const NOW = new Date('2026-06-01T00:00:00.000Z')
const DAY = 24 * 60 * 60 * 1000

const THRESHOLDS: RiskThresholds = { ...DEFAULT_THRESHOLDS }

function daysAgo(n: number): Date {
  return new Date(NOW.getTime() - n * DAY)
}
function daysAhead(n: number): Date {
  return new Date(NOW.getTime() + n * DAY)
}

function task(over: Partial<TaskEntity> = {}): TaskEntity {
  return {
    id: 't1',
    projectId: 'p1',
    parentTaskId: null,
    title: 'A task',
    description: null,
    status: 'todo',
    workflowId: null,
    workflowStateId: null,
    priority: 'medium',
    assigneeId: null,
    reviewerId: null,
    startDate: null,
    dueDate: null,
    position: 0,
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
    ...over,
  } as TaskEntity
}

function project(over: Partial<ProjectEntity> = {}): ProjectEntity {
  return {
    id: 'p1',
    name: 'A project',
    status: 'active',
    progress: 0,
    dueDate: null,
    ...over,
  } as ProjectEntity
}

function goal(over: Partial<GoalEntity> = {}): GoalEntity {
  return {
    id: 'g1',
    title: 'A goal',
    status: 'active',
    target: 100,
    current: 0,
    dueDate: null,
    ...over,
  } as GoalEntity
}

function activity(over: Partial<ActivityEntity> = {}): ActivityEntity {
  return {
    entityType: 'task',
    event: 'task.status_changed',
    createdAt: daysAgo(1),
    ...over,
  } as ActivityEntity
}

describe('RiskService.computeSignals', () => {
  let service: RiskService

  beforeEach(() => {
    service = new RiskService({} as never, {} as never, {} as never, {} as never)
  })

  function compute(
    input: {
      tasks?: TaskEntity[]
      projects?: ProjectEntity[]
      goals?: GoalEntity[]
      activities?: ActivityEntity[]
      thresholds?: RiskThresholds
    } = {},
  ) {
    return service.computeSignals({
      tasks: input.tasks ?? [],
      projects: input.projects ?? [],
      goals: input.goals ?? [],
      activities: input.activities ?? [],
      thresholds: input.thresholds ?? THRESHOLDS,
      now: NOW,
    })
  }

  describe('overdue', () => {
    it('flags an open task past its due date', () => {
      const signals = compute({ tasks: [task({ dueDate: daysAgo(3) })] })

      expect(signals).toHaveLength(1)
      expect(signals[0]).toMatchObject({
        type: RiskType.OVERDUE,
        entityId: 't1',
        measure: 3,
        severity: 'medium',
      })
      expect(signals[0].detail).toBe('Overdue by 3 days')
    })

    it('ignores a task that is not yet due', () => {
      expect(compute({ tasks: [task({ dueDate: daysAhead(2) })] })).toEqual([])
    })

    it('ignores a task with no due date', () => {
      expect(compute({ tasks: [task({ dueDate: null })] })).toEqual([])
    })

    it('escalates to high at 7 days', () => {
      const signals = compute({ tasks: [task({ dueDate: daysAgo(9) })] })
      expect(signals[0].severity).toBe('high')
    })

    it('uses low severity on the due date itself', () => {
      const signals = compute({ tasks: [task({ dueDate: daysAgo(0.5) })] })
      expect(signals[0].severity).toBe('low')
      expect(signals[0].detail).toBe('Overdue by 0 days')
    })

    it('singularises a one-day detail message', () => {
      const signals = compute({ tasks: [task({ dueDate: daysAgo(1) })] })
      expect(signals[0].detail).toBe('Overdue by 1 day')
    })

    it('accepts a date column delivered as a string', () => {
      // `type: 'date'` columns come back as strings from the pg driver.
      const signals = compute({
        tasks: [task({ dueDate: '2026-05-25' as unknown as Date })],
      })
      expect(signals[0].type).toBe(RiskType.OVERDUE)
    })
  })

  describe('blocked', () => {
    it('flags a task whose parent is still open', () => {
      const signals = compute({
        tasks: [
          task({ id: 'parent', title: 'Parent', status: 'in_progress' }),
          task({ id: 'child', title: 'Child', parentTaskId: 'parent' }),
        ],
      })

      const blocked = signals.filter((s) => s.type === RiskType.BLOCKED)
      expect(blocked).toHaveLength(1)
      expect(blocked[0]).toMatchObject({ entityId: 'child', severity: 'high', measure: 1 })
      expect(blocked[0].detail).toBe('Waiting on "Parent"')
    })

    it('does not flag a task whose parent is finished', () => {
      const signals = compute({
        tasks: [
          task({ id: 'parent', status: 'done' }),
          task({ id: 'child', parentTaskId: 'parent' }),
        ],
      })
      expect(signals.filter((s) => s.type === RiskType.BLOCKED)).toEqual([])
    })

    it('does not flag a top-level task', () => {
      expect(compute({ tasks: [task({ parentTaskId: null })] })).toEqual([])
    })

    it('ignores a parent that is not in scope for this workspace', () => {
      // The repository query is workspace-scoped, so a missing parent means
      // "not ours" rather than "open".
      const signals = compute({
        tasks: [task({ id: 'child', parentTaskId: 'other-tenant-parent' })],
      })
      expect(signals.filter((s) => s.type === RiskType.BLOCKED)).toEqual([])
    })

    it('does not flag a task blocked by its own cancelled parent as needing work', () => {
      const signals = compute({
        tasks: [
          task({ id: 'parent', status: 'cancelled' }),
          task({ id: 'child', parentTaskId: 'parent' }),
        ],
      })
      expect(signals.filter((s) => s.type === RiskType.BLOCKED)).toEqual([])
    })
  })

  describe('stalled', () => {
    it('flags an open task with no recorded activity past the threshold', () => {
      const signals = compute({
        tasks: [task({ dueDate: daysAhead(30), updatedAt: daysAgo(20) })],
        activities: [activity({ entityId: 't1', createdAt: daysAgo(20) })],
      })

      const stalled = signals.filter((s) => s.type === RiskType.STALLED)
      expect(stalled).toHaveLength(1)
      expect(stalled[0].measure).toBe(20)
      expect(stalled[0].detail).toBe('No status change for 20 days')
    })

    it('does not flag a task touched inside the threshold', () => {
      const signals = compute({
        tasks: [task({ dueDate: daysAhead(30) })],
        activities: [activity({ entityId: 't1', createdAt: daysAgo(3) })],
      })
      expect(signals.filter((s) => s.type === RiskType.STALLED)).toEqual([])
    })

    it('does not flag an untouched task that has no due date', () => {
      // Nothing was promised, so nothing has been missed.
      const signals = compute({ tasks: [task({ dueDate: null, createdAt: daysAgo(60) })] })
      expect(signals.filter((s) => s.type === RiskType.STALLED)).toEqual([])
    })

    it('escalates to high at twice the threshold', () => {
      const signals = compute({
        tasks: [task({ dueDate: daysAhead(30) })],
        activities: [activity({ entityId: 't1', createdAt: daysAgo(31) })],
      })
      expect(signals.filter((s) => s.type === RiskType.STALLED)[0].severity).toBe('high')
    })

    it('ignores activity for other tasks', () => {
      const signals = compute({
        tasks: [task({ id: 't1', dueDate: daysAhead(30), createdAt: daysAgo(60) })],
        activities: [activity({ entityId: 'other', createdAt: daysAgo(1) })],
      })
      expect(signals.filter((s) => s.type === RiskType.STALLED)).toHaveLength(1)
    })

    it('ignores activity that is not a task status change', () => {
      const signals = compute({
        tasks: [task({ dueDate: daysAhead(30), createdAt: daysAgo(60) })],
        activities: [activity({ entityId: 't1', event: 'task.commented', createdAt: daysAgo(60) })],
      })
      expect(signals.filter((s) => s.type === RiskType.STALLED)).toHaveLength(1)
    })

    it('respects a custom threshold', () => {
      const strict = { ...THRESHOLDS, stalledDays: 3 }
      const signals = compute({
        tasks: [task({ dueDate: daysAhead(30) })],
        activities: [activity({ entityId: 't1', createdAt: daysAgo(5) })],
        thresholds: strict,
      })
      expect(signals.filter((s) => s.type === RiskType.STALLED)).toHaveLength(1)
    })
  })

  describe('overloaded', () => {
    it('flags a member at the open-task threshold', () => {
      const tasks = Array.from({ length: THRESHOLDS.overloadTaskCount }, (_, i) =>
        task({ id: `t${i}`, assigneeId: 'm1' }),
      )
      const signals = compute({ tasks })

      const loaded = signals.filter((s) => s.type === RiskType.OVERLOADED)
      expect(loaded).toHaveLength(1)
      expect(loaded[0]).toMatchObject({ entityId: 'm1', measure: 8, severity: 'medium' })
      expect(loaded[0].detail).toBe('8 open tasks, 0 overdue')
    })

    it('flags a member with enough overdue work below the task threshold', () => {
      const tasks = Array.from({ length: THRESHOLDS.overloadOverdueCount }, (_, i) =>
        task({ id: `t${i}`, assigneeId: 'm1', dueDate: daysAgo(4) }),
      )
      const signals = compute({ tasks })

      expect(signals.filter((s) => s.type === RiskType.OVERLOADED)).toHaveLength(1)
    })

    it('does not flag a member with fewer overdue tasks than the threshold', () => {
      const tasks = Array.from({ length: THRESHOLDS.overloadOverdueCount - 1 }, (_, i) =>
        task({ id: `t${i}`, assigneeId: 'm1', dueDate: daysAgo(4) }),
      )
      expect(compute({ tasks }).filter((s) => s.type === RiskType.OVERLOADED)).toEqual([])
    })

    it('does not flag a member under the threshold', () => {
      const tasks = Array.from({ length: THRESHOLDS.overloadTaskCount - 1 }, (_, i) =>
        task({ id: `t${i}`, assigneeId: 'm1' }),
      )
      expect(compute({ tasks }).filter((s) => s.type === RiskType.OVERLOADED)).toEqual([])
    })

    it('ignores unassigned tasks', () => {
      const tasks = Array.from({ length: 12 }, (_, i) => task({ id: `t${i}`, assigneeId: null }))
      expect(compute({ tasks }).filter((s) => s.type === RiskType.OVERLOADED)).toEqual([])
    })

    it('uses the singular form for a single task', () => {
      // Reaching a one-task overload needs a lowered threshold, since the defaults
      // require 8 open tasks or 3 overdue.
      const signals = compute({
        tasks: [task({ assigneeId: 'm1' })],
        thresholds: { ...THRESHOLDS, overloadTaskCount: 1 },
      })
      const loaded = signals.filter((s) => s.type === RiskType.OVERLOADED)
      expect(loaded[0].detail).toBe('1 open task, 0 overdue')
    })

    it('separates members', () => {
      const tasks = [
        ...Array.from({ length: 8 }, (_, i) => task({ id: `a${i}`, assigneeId: 'm1' })),
        task({ id: 'b0', assigneeId: 'm2' }),
      ]
      const loaded = compute({ tasks }).filter((s) => s.type === RiskType.OVERLOADED)
      expect(loaded).toHaveLength(1)
      expect(loaded[0].entityId).toBe('m1')
    })
  })

  describe('at risk (project)', () => {
    it('flags a project due soon with progress behind schedule', () => {
      const signals = compute({
        projects: [project({ progress: 10, dueDate: daysAhead(5) })],
      })

      const atRisk = signals.filter((s) => s.type === RiskType.AT_RISK)
      expect(atRisk).toHaveLength(1)
      expect(atRisk[0]).toMatchObject({ entityType: 'project', severity: 'medium' })
      expect(atRisk[0].detail).toBe('Due in 5 days at 10% progress')
    })

    it('escalates to high within three days', () => {
      const signals = compute({
        projects: [project({ progress: 0, dueDate: daysAhead(2) })],
      })
      expect(signals.filter((s) => s.type === RiskType.AT_RISK)[0].severity).toBe('high')
    })

    it('does not flag a project already on schedule', () => {
      expect(
        compute({ projects: [project({ progress: 80, dueDate: daysAhead(3) })] }),
      ).toEqual([])
    })

    it('does not flag a project due beyond the window', () => {
      expect(
        compute({ projects: [project({ progress: 0, dueDate: daysAhead(60) })] }),
      ).toEqual([])
    })

    it('does not flag a project already past due', () => {
      expect(
        compute({ projects: [project({ progress: 0, dueDate: daysAgo(5) })] }),
      ).toEqual([])
    })

    it('does not flag a project with no due date', () => {
      expect(compute({ projects: [project({ progress: 0, dueDate: null })] })).toEqual([])
    })

    it('handles a due date today', () => {
      const signals = compute({
        projects: [project({ progress: 0, dueDate: NOW })],
      })
      expect(signals[0].detail).toBe('Due today with progress behind schedule')
    })
  })

  describe('at risk (goal)', () => {
    it('flags a goal due soon at a low fraction of target', () => {
      const signals = compute({
        goals: [goal({ target: 100, current: 20, dueDate: daysAhead(4) })],
      })

      const atRisk = signals.filter((s) => s.type === RiskType.AT_RISK)
      expect(atRisk).toHaveLength(1)
      expect(atRisk[0]).toMatchObject({ entityType: 'goal' })
      expect(atRisk[0].detail).toBe('Due in 4 days at 20% of target')
    })

    it('does not flag a goal on pace', () => {
      expect(
        compute({ goals: [goal({ target: 100, current: 90, dueDate: daysAhead(4) })] }),
      ).toEqual([])
    })

    it('ignores a goal with no numeric target', () => {
      expect(
        compute({ goals: [goal({ target: null, current: 0, dueDate: daysAhead(2) })] }),
      ).toEqual([])
    })

    it('ignores a zero target rather than dividing by it', () => {
      expect(
        compute({ goals: [goal({ target: 0, current: 0, dueDate: daysAhead(2) })] }),
      ).toEqual([])
    })
  })

  describe('ordering', () => {
    it('puts high severity before medium and low', () => {
      const signals = compute({
        tasks: [
          task({ id: 'low', dueDate: daysAgo(0.5) }),
          task({ id: 'high', dueDate: daysAgo(30) }),
          task({ id: 'med', dueDate: daysAgo(3) }),
        ],
      })
      expect(signals.map((s) => s.severity)).toEqual(['high', 'medium', 'low'])
    })

    it('orders by measure within a severity', () => {
      const signals = compute({
        tasks: [
          task({ id: 'a', dueDate: daysAgo(4) }),
          task({ id: 'b', dueDate: daysAgo(20) }),
        ],
      })
      expect(signals.map((s) => s.measure)).toEqual([20, 4])
    })
  })

  it('reports nothing for an empty workspace', () => {
    expect(compute()).toEqual([])
  })
})