import { IsString, IsIn } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export const TIMELINE_EVENT_STATUSES = [
  'scheduled',
  'in_progress',
  'completed',
  'cancelled',
  'delayed',
] as const

/**
 * `PATCH /timeline/:id/status` previously took a bare `@Body('status') status: string`,
 * bypassing the `@IsIn` already present on the timeline create/update DTOs.
 */
export class UpdateTimelineEventStatusDto {
  @ApiProperty({ enum: TIMELINE_EVENT_STATUSES })
  @IsString()
  @IsIn(TIMELINE_EVENT_STATUSES)
  status: string
}