import { GoalService, computeGoalPace } from './goal.service'

describe('GoalService', () => {
  it('computes paceHealth behind when past dueDate and incomplete', () => {
    const res = computeGoalPace(
      {
        createdAt: new Date('2026-01-01T00:00:00Z'),
        dueDate: new Date('2026-02-01T00:00:00Z'),
        status: 'active',
        current: 40,
        target: 100,
      },
      new Date('2026-02-10T00:00:00Z'),
    )
    expect(res.actualPercent).toBe(40)
    expect(res.paceHealth).toBe('behind')
  })

  it('rolls up project progress into project goal and parent child_goals goal', async () => {
    const projectGoal = {
      id: 'g-proj',
      workspaceId: 'ws-1',
      ownerType: 'project',
      ownerId: 'p-1',
      metricSource: 'project_progress',
      parentGoalId: 'g-org',
      current: 0,
      target: 100,
      status: 'active',
      createdAt: new Date(),
      dueDate: null,
    }
    const orgGoal = {
      id: 'g-org',
      workspaceId: 'ws-1',
      ownerType: 'organization',
      ownerId: 'org-1',
      metricSource: 'child_goals',
      parentGoalId: null,
      current: 0,
      target: 100,
      status: 'active',
      createdAt: new Date(),
      dueDate: null,
    }

    const goalRepo = {
      find: jest.fn().mockResolvedValue([projectGoal, orgGoal]),
      save: jest.fn(async (rows: unknown) => rows),
      manager: {
        query: jest.fn().mockResolvedValue([{ progress: 100 }]),
      },
    }

    const svc = new GoalService(goalRepo as never, { log: jest.fn() } as never)
    await svc.recalculateWorkspaceGoals('ws-1')

    expect(projectGoal.current).toBe(100)
    expect(projectGoal.status).toBe('completed')
    expect(orgGoal.current).toBe(100)
    expect(orgGoal.status).toBe('completed')
    expect(goalRepo.save).toHaveBeenCalledTimes(1)
  })
})
