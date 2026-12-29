import { BadRequestException, NotFoundException } from '@nestjs/common'
import { WorkflowService } from './workflow.service'

/**
 * The workflow engine was unusable: there was no endpoint to create a state or a
 * transition, so `validateTransition` could only ever match rows inserted by hand.
 * These cover the write paths added to close that, and the invariants that keep a
 * workflow deterministic (one initial state, transitions scoped to their workflow).
 */

const WS = 'ws-1'
const USER = 'user-1'
const WF = 'wf-1'

/** Minimal stand-in for a TypeORM repository. */
function repo<T = Record<string, unknown>>() {
  return {
    create: jest.fn((data: T) => data),
    save: jest.fn(async (data: T) => data),
    find: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    createQueryBuilder: jest.fn(),
  }
}

/**
 * TypeORM's `save()` mutates the entity it is given, populating generated
 * columns. The service relies on that (it ignores the return value of
 * `workflowRepo.save` and reads `workflow.id` afterwards), so a stub that only
 * returns a value would not reproduce production behaviour.
 *
 * A single entity takes the prefix verbatim; an array is numbered from 1.
 */
function stampIds(target: { save: jest.Mock }, prefix: string) {
  target.save.mockImplementation(async (rows: unknown) => {
    if (!Array.isArray(rows)) return Object.assign(rows as object, { id: prefix })
    return rows.map((row, i) => Object.assign(row as object, { id: `${prefix}${i + 1}` }))
  })
}

describe('WorkflowService', () => {
  let workflowRepo: ReturnType<typeof repo>
  let stateRepo: ReturnType<typeof repo>
  let transitionRepo: ReturnType<typeof repo>
  let activityService: { log: jest.Mock }
  let service: WorkflowService

  beforeEach(() => {
    workflowRepo = repo()
    stateRepo = repo()
    transitionRepo = repo()
    activityService = { log: jest.fn().mockResolvedValue(undefined) }
    service = new WorkflowService(
      workflowRepo as never,
      stateRepo as never,
      transitionRepo as never,
      activityService as never,
    )
  })

  describe('create', () => {
    it('creates a workflow with no states or transitions', async () => {
      stampIds(workflowRepo, WF)

      await service.create(WS, USER, { name: 'Task flow', entityType: 'task' })

      expect(stateRepo.save).not.toHaveBeenCalled()
      expect(transitionRepo.save).not.toHaveBeenCalled()
    })

    it('persists states', async () => {
      stampIds(workflowRepo, WF)
      stampIds(stateRepo, 'state-')

      await service.create(WS, USER, {
        name: 'Task flow',
        entityType: 'task',
        states: [
          { name: 'Todo', position: 0, isInitial: true },
          { name: 'Done', position: 1, isFinal: true },
        ],
      })

      expect(stateRepo.save).toHaveBeenCalledTimes(1)
      expect(stateRepo.save.mock.calls[0][0]).toHaveLength(2)
    })

    it('resolves transition endpoints from state names to ids', async () => {
      stampIds(workflowRepo, WF)
      stampIds(stateRepo, 'state-')

      await service.create(WS, USER, {
        name: 'Task flow',
        entityType: 'task',
        states: [
          { name: 'Todo', position: 0 },
          { name: 'Review', position: 1 },
          { name: 'Done', position: 2 },
        ],
        transitions: [
          { fromState: 'Todo', toState: 'Review' },
          { fromState: 'Review', toState: 'Done', name: 'approve' },
        ],
      })

      expect(transitionRepo.save).toHaveBeenCalledTimes(1)
      const created = transitionRepo.create.mock.calls.map((c) => c[0])
      expect(created).toEqual([
        expect.objectContaining({
          workflowId: WF,
          fromStateId: 'state-1',
          toStateId: 'state-2',
          name: null,
        }),
        expect.objectContaining({
          fromStateId: 'state-2',
          toStateId: 'state-3',
          name: 'approve',
        }),
      ])
    })

    it('rejects a transition referencing a state not in the payload', async () => {
      stampIds(workflowRepo, WF)
      stampIds(stateRepo, 'state-')

      await expect(
        service.create(WS, USER, {
          name: 'Task flow',
          entityType: 'task',
          states: [{ name: 'Todo', position: 0 }],
          transitions: [{ fromState: 'Todo', toState: 'Nonexistent' }],
        }),
      ).rejects.toThrow(BadRequestException)
      expect(transitionRepo.save).not.toHaveBeenCalled()
    })

    it('rejects transitions sent without any states', async () => {
      stampIds(workflowRepo, WF)

      await expect(
        service.create(WS, USER, {
          name: 'Task flow',
          entityType: 'task',
          transitions: [{ fromState: 'Todo', toState: 'Done' }],
        }),
      ).rejects.toThrow(BadRequestException)
    })

    it('rejects more than one initial state', async () => {
      stampIds(workflowRepo, WF)

      await expect(
        service.create(WS, USER, {
          name: 'Task flow',
          entityType: 'task',
          states: [
            { name: 'Todo', position: 0, isInitial: true },
            { name: 'Triage', position: 1, isInitial: true },
          ],
        }),
      ).rejects.toThrow(/Only one state can be initial/)
    })

    it('rejects duplicate state names regardless of case', async () => {
      stampIds(workflowRepo, WF)

      await expect(
        service.create(WS, USER, {
          name: 'Task flow',
          entityType: 'task',
          states: [
            { name: 'Todo', position: 0 },
            { name: 'todo', position: 1 },
          ],
        }),
      ).rejects.toThrow(/Duplicate state name/)
    })
  })

  describe('addState', () => {
    beforeEach(() => {
      workflowRepo.findOne.mockResolvedValue({ id: WF, entityType: 'task' })
    })

    it('defaults position to one past the highest existing', async () => {
      stateRepo.find.mockResolvedValue([
        { id: 's1', name: 'Todo', position: 0 },
        { id: 's2', name: 'Review', position: 5 },
      ])

      const state = await service.addState(WF, WS, USER, { name: 'Done' })

      expect(state.position).toBe(6)
    })

    it('starts positions at zero for the first state', async () => {
      stateRepo.find.mockResolvedValue([])

      const state = await service.addState(WF, WS, USER, { name: 'Todo' })

      expect(state.position).toBe(0)
    })

    it('demotes the previous initial state when a new one is promoted', async () => {
      stateRepo.find.mockResolvedValue([{ id: 's1', name: 'Todo', position: 0 }])

      await service.addState(WF, WS, USER, { name: 'Triage', isInitial: true })

      expect(stateRepo.update).toHaveBeenCalledWith(
        { workflowId: WF, workspaceId: WS },
        { isInitial: false },
      )
    })

    it('leaves the initial flag alone when none is requested', async () => {
      stateRepo.find.mockResolvedValue([{ id: 's1', name: 'Todo', position: 0 }])

      await service.addState(WF, WS, USER, { name: 'Review' })

      expect(stateRepo.update).not.toHaveBeenCalled()
    })

    it('rejects a duplicate state name', async () => {
      stateRepo.find.mockResolvedValue([{ id: 's1', name: 'Todo', position: 0 }])

      await expect(
        service.addState(WF, WS, USER, { name: 'todo' }),
      ).rejects.toThrow(/already exists/)
    })

    it('refuses a workflow from another workspace', async () => {
      workflowRepo.findOne.mockResolvedValue(null)

      await expect(service.addState(WF, WS, USER, { name: 'Todo' })).rejects.toThrow(
        NotFoundException,
      )
      expect(stateRepo.save).not.toHaveBeenCalled()
    })
  })

  describe('addTransition', () => {
    beforeEach(() => {
      workflowRepo.findOne.mockResolvedValue({ id: WF, entityType: 'task' })
    })

    /** Query-builder chain resolving to the states found for the given ids. */
    function statesFound(rows: { id: string }[]) {
      const qb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue(rows),
      }
      stateRepo.createQueryBuilder.mockReturnValue(qb)
      return qb
    }

    it('creates a transition between two states of the workflow', async () => {
      statesFound([{ id: 's1' }, { id: 's2' }])
      transitionRepo.findOne.mockResolvedValue(null)

      const transition = await service.addTransition(WF, WS, USER, {
        fromStateId: 's1',
        toStateId: 's2',
        name: 'submit',
      })

      expect(transition).toEqual(
        expect.objectContaining({
          workflowId: WF,
          fromStateId: 's1',
          toStateId: 's2',
          name: 'submit',
        }),
      )
    })

    it('scopes the state lookup to the workflow and workspace', async () => {
      const qb = statesFound([{ id: 's1' }, { id: 's2' }])
      transitionRepo.findOne.mockResolvedValue(null)

      await service.addTransition(WF, WS, USER, { fromStateId: 's1', toStateId: 's2' })

      expect(qb.andWhere).toHaveBeenCalledWith('s.workflowId = :workflowId', {
        workflowId: WF,
      })
      expect(qb.andWhere).toHaveBeenCalledWith('s.workspaceId = :workspaceId', {
        workspaceId: WS,
      })
    })

    it('rejects a state id belonging to another workflow or tenant', async () => {
      // Only one of the two ids resolves inside this workflow.
      statesFound([{ id: 's1' }])
      transitionRepo.findOne.mockResolvedValue(null)

      await expect(
        service.addTransition(WF, WS, USER, { fromStateId: 's1', toStateId: 'foreign' }),
      ).rejects.toThrow(BadRequestException)
      expect(transitionRepo.save).not.toHaveBeenCalled()
    })

    it('rejects a self-transition', async () => {
      await expect(
        service.addTransition(WF, WS, USER, { fromStateId: 's1', toStateId: 's1' }),
      ).rejects.toThrow(/cannot start and end at the same state/)
      expect(stateRepo.createQueryBuilder).not.toHaveBeenCalled()
    })

    it('rejects a duplicate transition', async () => {
      statesFound([{ id: 's1' }, { id: 's2' }])
      transitionRepo.findOne.mockResolvedValue({ id: 'existing' })

      await expect(
        service.addTransition(WF, WS, USER, { fromStateId: 's1', toStateId: 's2' }),
      ).rejects.toThrow(/already exists/)
    })
  })

  describe('update', () => {
    it('demotes sibling defaults before promoting a new one', async () => {
      workflowRepo.findOne.mockResolvedValue({ id: WF, entityType: 'task' })

      await service.update(WF, WS, USER, { isDefault: true })

      expect(workflowRepo.update).toHaveBeenCalledWith(
        { workspaceId: WS, entityType: 'task' },
        { isDefault: false },
      )
    })

    it('does not touch siblings when isDefault is not being set', async () => {
      workflowRepo.findOne.mockResolvedValue({ id: WF, entityType: 'task' })

      await service.update(WF, WS, USER, { name: 'Renamed' })

      expect(workflowRepo.update).not.toHaveBeenCalled()
    })
  })

  describe('removeState', () => {
    it('soft-deletes the state and every transition touching it', async () => {
      workflowRepo.findOne.mockResolvedValue({ id: WF, entityType: 'task' })
      stateRepo.findOne.mockResolvedValue({ id: 's1', name: 'Review' })

      await service.removeState(WF, 's1', WS, USER)

      expect(transitionRepo.softDelete).toHaveBeenCalledWith({
        workflowId: WF,
        workspaceId: WS,
        fromStateId: 's1',
      })
      expect(transitionRepo.softDelete).toHaveBeenCalledWith({
        workflowId: WF,
        workspaceId: WS,
        toStateId: 's1',
      })
      expect(stateRepo.softDelete).toHaveBeenCalledWith({ id: 's1' })
    })

    it('refuses a state that belongs to another workflow', async () => {
      workflowRepo.findOne.mockResolvedValue({ id: WF, entityType: 'task' })
      stateRepo.findOne.mockResolvedValue(null)

      await expect(service.removeState(WF, 'foreign', WS, USER)).rejects.toThrow(
        NotFoundException,
      )
      expect(stateRepo.softDelete).not.toHaveBeenCalled()
    })
  })

  describe('remove', () => {
    it('soft-deletes the workflow with its states and transitions', async () => {
      workflowRepo.findOne.mockResolvedValue({ id: WF, name: 'Task flow' })

      await service.remove(WF, WS, USER)

      expect(transitionRepo.softDelete).toHaveBeenCalledWith({ workflowId: WF, workspaceId: WS })
      expect(stateRepo.softDelete).toHaveBeenCalledWith({ workflowId: WF, workspaceId: WS })
      expect(workflowRepo.softDelete).toHaveBeenCalledWith({ id: WF })
    })

    it('refuses a workflow from another workspace', async () => {
      workflowRepo.findOne.mockResolvedValue(null)

      await expect(service.remove(WF, WS, USER)).rejects.toThrow(NotFoundException)
      expect(workflowRepo.softDelete).not.toHaveBeenCalled()
    })
  })

  describe('getAvailableTransitions', () => {
    it('scopes the returned states to the workflow and workspace', async () => {
      transitionRepo.find.mockResolvedValue([
        { fromStateId: 's1', toStateId: 's2' },
        { fromStateId: 's1', toStateId: 's3' },
      ])
      const qb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      }
      stateRepo.createQueryBuilder.mockReturnValue(qb)

      await service.getAvailableTransitions(WF, 's1', WS)

      expect(qb.andWhere).toHaveBeenCalledWith('s.workspaceId = :workspaceId', {
        workspaceId: WS,
      })
      expect(qb.andWhere).toHaveBeenCalledWith('s.workflowId = :workflowId', {
        workflowId: WF,
      })
    })

    it('returns nothing when the state has no outgoing transitions', async () => {
      transitionRepo.find.mockResolvedValue([])

      await expect(service.getAvailableTransitions(WF, 's1', WS)).resolves.toEqual([])
      expect(stateRepo.createQueryBuilder).not.toHaveBeenCalled()
    })
  })

  describe('validateTransition & updateState', () => {
    it('allows free-flow moves when workflow declares zero transitions', async () => {
      transitionRepo.findOne.mockResolvedValue(null)
      stateRepo.findOne.mockResolvedValue({ id: 's2', workflowId: WF, workspaceId: WS })

      await expect(service.validateTransition(WF, 's1', 's2', WS)).resolves.toBe(true)
    })

    it('updates workflow state name and statusCategory cleanly', async () => {
      workflowRepo.findOne.mockResolvedValue({ id: WF, entityType: 'task' })
      stateRepo.findOne.mockResolvedValue({ id: 's1', name: 'Old', workflowId: WF, workspaceId: WS })
      stateRepo.find.mockResolvedValue([{ id: 's1', name: 'Old' }])

      const updated = await service.updateState(WF, 's1', WS, USER, {
        name: 'QC Internal',
        statusCategory: 'review',
      })

      expect(stateRepo.save).toHaveBeenCalled()
      expect(updated.name).toBe('QC Internal')
      expect(updated.statusCategory).toBe('review')
    })
  })
})