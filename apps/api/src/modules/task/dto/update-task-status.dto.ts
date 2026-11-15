import { IsString, IsIn, IsOptional, IsUUID } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export const TASK_STATUSES = [
  'backlog',
  'todo',
  'in_progress',
  'review',
  'done',
  'cancelled',
] as const

/**
 * `PATCH /tasks/:id/status` previously took a bare `@Body('status') status: string`,
 * which let any string be written to the column. This mirrors `MoveTaskDto`.
 *
 * A task bound to a workflow must supply `workflowStateId`: without it the status
 * change would skip transition validation, which is the path `PATCH /tasks/:id/move`
 * exists to guard.
 */
export class UpdateTaskStatusDto {
  @ApiProperty({ enum: TASK_STATUSES })
  @IsString()
  @IsIn(TASK_STATUSES)
  status: string

  @ApiPropertyOptional({ description: 'Required when the task is bound to a workflow.' })
  @IsOptional()
  @IsUUID()
  workflowStateId?: string
}