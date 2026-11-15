import { plainToInstance } from 'class-transformer'
import { validateSync } from 'class-validator'
import { UpdateTaskStatusDto, TASK_STATUSES } from './task/dto/update-task-status.dto'
import { UpdateProjectStatusDto, PROJECT_STATUSES } from './project/dto/update-project-status.dto'
import { UpdateTimelineEventStatusDto, TIMELINE_EVENT_STATUSES } from './timeline/dto/update-timeline-event-status.dto'

/**
 * These three routes previously took a bare `@Body('status') status: string`, so
 * any string reached the column while the sibling create/update DTOs were already
 * `@IsIn`-guarded. Each status route now validates against the same enum.
 */

function errorsFor(cls: new () => object, payload: Record<string, unknown>) {
  return validateSync(plainToInstance(cls, payload)).map((e) => e.property)
}

describe('status DTOs', () => {
  it.each([
    ['UpdateTaskStatusDto', UpdateTaskStatusDto, TASK_STATUSES],
    ['UpdateProjectStatusDto', UpdateProjectStatusDto, PROJECT_STATUSES],
    ['UpdateTimelineEventStatusDto', UpdateTimelineEventStatusDto, TIMELINE_EVENT_STATUSES],
  ])('%s accepts every documented status', (_name, cls, statuses) => {
    for (const status of statuses) {
      expect(errorsFor(cls as new () => object, { status })).toEqual([])
    }
  })

  it.each([
    ['UpdateTaskStatusDto', UpdateTaskStatusDto],
    ['UpdateProjectStatusDto', UpdateProjectStatusDto],
    ['UpdateTimelineEventStatusDto', UpdateTimelineEventStatusDto],
  ])('%s rejects a status outside its enum', (_name, cls) => {
    expect(errorsFor(cls as new () => object, { status: 'not-a-status' })).toContain('status')
  })

  it.each([
    ['UpdateTaskStatusDto', UpdateTaskStatusDto],
    ['UpdateProjectStatusDto', UpdateProjectStatusDto],
    ['UpdateTimelineEventStatusDto', UpdateTimelineEventStatusDto],
  ])('%s requires a status', (_name, cls) => {
    expect(errorsFor(cls as new () => object, {})).toContain('status')
  })

  describe('UpdateTaskStatusDto.workflowStateId', () => {
    it('is optional so tasks without a workflow can still change status', () => {
      expect(errorsFor(UpdateTaskStatusDto, { status: 'done' })).toEqual([])
    })

    it('must be a uuid when supplied', () => {
      expect(
        errorsFor(UpdateTaskStatusDto, { status: 'done', workflowStateId: 'nope' }),
      ).toContain('workflowStateId')
    })

    it('accepts a uuid', () => {
      expect(
        errorsFor(UpdateTaskStatusDto, {
          status: 'done',
          workflowStateId: '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
        }),
      ).toEqual([])
    })
  })
})