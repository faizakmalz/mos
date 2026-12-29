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

  describe('recurring task auto-spawning', () => {
    it('spawns next monthly cycle with reset checklist when completed', async () => {
      const recurring = {
        id: 't-tax-1',
        projectId: 'p1',
        workspaceId: WS,
        title: 'Lapor PPh 21 Masa',
        status: 'in_progress',
        priority: 'high',
        dueDate: new Date('2027-01-20T00:00:00.000Z'),
        startDate: null,
        recurrenceRule: 'monthly',
        checklist: [{ id: 'c1', label: 'Bukti potong', done: true }],
        workflowId: null,
        workflowStateId: null,
      }
      givenTask(recurring)

      await service.updateStatus('t-tax-1', WS, USER, { status: 'done' })

      expect(taskRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Lapor PPh 21 Masa',
          status: 'todo',
          recurrenceRule: 'monthly',
          dueDate: new Date('2027-02-20T00:00:00.000Z'),
          checklist: [{ id: 'c1', label: 'Bukti potong', done: false }],
        }),
      )
      expect(taskRepo.save).toHaveBeenCalledTimes(2)
    })
  })

  describe('workflow auto-reviewer and notifications', () => {
    it('auto-assigns team lead and notifies them when moving to review without workflow', async () => {
      const notificationService = { notifyMembers: jest.fn().mockResolvedValue([]) }
      const query = jest.fn().mockResolvedValue([{ lead_member_id: 'lead-1' }])
      const transaction = jest.fn(async (cb: (em: { update: jest.Mock }) => Promise<void>) =>
        cb({ update: jest.fn().mockResolvedValue(undefined) }),
      )
      const svc = new TaskService(
        { ...taskRepo, manager: { query, transaction } } as never,
        activityService as never,
        {
          recalculateProgress: jest.fn().mockResolvedValue(undefined),
          findOne: jest.fn().mockResolvedValue({
            id: 'p1',
            name: 'Project Alpha',
            teamId: 'team-1',
            ownerMemberId: 'owner-1',
          }),
        } as never,
        { findMemberByProfile: jest.fn().mockResolvedValue({ id: 'actor-m' }) } as never,
        workflowService as never,
        undefined,
        notificationService as never,
      )

      const task = {
        id: 't-rev-1',
        projectId: 'p1',
        workspaceId: WS,
        title: 'Submit Final Report',
        status: 'in_progress',
        assigneeId: 'member-2',
        reviewerId: null,
        workflowId: null,
        workflowStateId: null,
      }
      jest.spyOn(svc, 'findOne').mockResolvedValue(task as never)
      jest.spyOn(svc, 'enrich').mockImplementation(async (rows) => rows as never)

      const moved = await svc.move('t-rev-1', WS, USER, { status: 'review' })

      expect(moved.reviewerId).toBe('lead-1')
      expect(notificationService.notifyMembers).toHaveBeenCalledWith(
        WS,
        expect.objectContaining({
          recipientMemberIds: ['lead-1'],
          type: 'task.review_requested',
          entityId: 't-rev-1',
        }),
      )
    })

    it('applies custom workflow state autoAssignReviewer and notifyTargetType rules', async () => {
      const notificationService = { notifyMembers: jest.fn().mockResolvedValue([]) }
      const wfWithRules = {
        id: 'wf-1',
        states: [
          { id: 's-1', name: 'In Progress', statusCategory: 'in_progress', position: 0 },
          {
            id: 's-2',
            name: 'QA / Client Signoff',
            statusCategory: 'review',
            position: 1,
            autoAssignReviewer: 'project_owner',
            notifyTargetType: 'member',
            notifyMemberId: 'member-99',
          },
        ],
      }
      workflowService.findOne.mockResolvedValue(wfWithRules)

      const transaction = jest.fn(async (cb: (em: { update: jest.Mock }) => Promise<void>) =>
        cb({ update: jest.fn().mockResolvedValue(undefined) }),
      )
      const svc = new TaskService(
        { ...taskRepo, manager: { query: jest.fn().mockResolvedValue([]), transaction } } as never,
        activityService as never,
        {
          recalculateProgress: jest.fn().mockResolvedValue(undefined),
          findOne: jest.fn().mockResolvedValue({
            id: 'p1',
            name: 'Project Alpha',
            teamId: null,
            ownerMemberId: 'owner-1',
          }),
        } as never,
        { findMemberByProfile: jest.fn().mockResolvedValue({ id: 'actor-m' }) } as never,
        workflowService as never,
        undefined,
        notificationService as never,
      )

      const task = boundTask({
        id: 't-wf-1',
        title: 'Custom Review Step',
        workflowStateId: 's-1',
        reviewerId: null,
      })
      jest.spyOn(svc, 'findOne').mockResolvedValue(task as never)
      jest.spyOn(svc, 'enrich').mockImplementation(async (rows) => rows as never)

      const moved = await svc.move('t-wf-1', WS, USER, {
        status: 'review',
        workflowStateId: 's-2',
      })

      expect(moved.reviewerId).toBe('owner-1')
      expect(notificationService.notifyMembers).toHaveBeenCalledWith(
        WS,
        expect.objectContaining({
          recipientMemberIds: ['member-99'],
          entityId: 't-wf-1',
        }),
      )
    })
  })
})