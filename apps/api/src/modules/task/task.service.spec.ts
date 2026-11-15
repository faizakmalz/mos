import { BadRequestException } from '@nestjs/common'
import { TaskService } from './task.service'

/**
 * `PATCH /tasks/:id/status` and `PATCH /tasks/:id` both write `status`, but only
 * `move()` used to call `validateTransition`. A task bound to a workflow could
 * therefore reach any status without the transition being declared.
 */

const WS = 'ws-1'
const USER = 'user-1'

describe('TaskService workflow transition enforcement', () => {
  let service: TaskService
  let taskRepo: Record<string, jest.Mock>
  let workflowService: { validateTransition: jest.Mock; findOne: jest.Mock }
  let activityService: { log: jest.Mock }
  let projectService: { recalculateProgress: jest.Mock }

  /** A task as `findOne` returns it, bound to a workflow. */
  function boundTask(overrides: Record<string, unknown> = {}) {
    return {
      id: 't1',
      projectId: 'p1',
      workspaceId: WS,
      status: 'todo',
      workflowId: 'wf-1',
      workflowStateId: 'state-todo',
      ...overrides,
    }
  }

  beforeEach(() => {
    taskRepo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn(async (t: unknown) => t),
      create: jest.fn((d: unknown) => d),
    }
    workflowService = {
      validateTransition: jest.fn().mockResolvedValue(true),
      findOne: jest.fn().mockResolvedValue({ states: [] }),
    }
    activityService = { log: jest.fn().mockResolvedValue(undefined) }
    projectService = { recalculateProgress: jest.fn().mockResolvedValue(undefined) }

    service = new TaskService(
      taskRepo as never,
      activityService as never,
      projectService as never,
      {} as never, // memberService
      workflowService as never,
    )
  })

  /** Stub `findOne` + `enrich` so `updateStatus` runs through to its assertions. */
  function givenTask(task: Record<string, unknown>) {
    jest.spyOn(service, 'findOne').mockResolvedValue(task as never)
    jest.spyOn(service, 'enrich').mockResolvedValue([task] as never)
  }

  describe('updateStatus on a workflow-bound task', () => {
    it('rejects a status change with no workflowStateId', async () => {
      givenTask(boundTask())

      await expect(
        service.updateStatus('t1', WS, USER, { status: 'done' }),
      ).rejects.toThrow(BadRequestException)
      expect(taskRepo.save).not.toHaveBeenCalled()
    })

    it('rejects a transition the workflow does not declare', async () => {
      workflowService.validateTransition.mockResolvedValue(false)
      givenTask(boundTask())

      await expect(
        service.updateStatus('t1', WS, USER, {
          status: 'done',
          workflowStateId: 'state-done',
        }),
      ).rejects.toThrow(/Invalid workflow transition/)
      expect(taskRepo.save).not.toHaveBeenCalled()
    })

    it('allows a declared transition', async () => {
      givenTask(boundTask())

      const task = await service.updateStatus('t1', WS, USER, {
        status: 'done',
        workflowStateId: 'state-done',
      })

      expect(workflowService.validateTransition).toHaveBeenCalledWith(
        'wf-1',
        'state-todo',
        'state-done',
        WS,
      )
      expect(taskRepo.save).toHaveBeenCalledTimes(1)
      expect(task.status).toBe('done')
      expect(task.workflowStateId).toBe('state-done')
    })

    it('does not require workflowStateId for a task with no workflow', async () => {
      givenTask(boundTask({ workflowId: null, workflowStateId: null }))

      const task = await service.updateStatus('t1', WS, USER, { status: 'done' })

      expect(workflowService.validateTransition).not.toHaveBeenCalled()
      expect(task.status).toBe('done')
    })

    it('recalculates project progress after a status change', async () => {
      givenTask(boundTask({ workflowId: null, workflowStateId: null }))

      await service.updateStatus('t1', WS, USER, { status: 'done' })

      expect(projectService.recalculateProgress).toHaveBeenCalledWith('p1')
    })

    it('logs the transition from the previous status', async () => {
      givenTask(boundTask({ workflowId: null, workflowStateId: null }))

      await service.updateStatus('t1', WS, USER, { status: 'in_progress' })

      expect(activityService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: 'task',
          event: 'task.status_changed',
          payload: { from: 'todo', to: 'in_progress' },
        }),
      )
    })
  })
})