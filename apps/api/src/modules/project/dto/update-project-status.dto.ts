import { IsString, IsIn } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export const PROJECT_STATUSES = [
  'draft',
  'planned',
  'active',
  'on_hold',
  'completed',
  'archived',
  'cancelled',
] as const

/**
 * `PATCH /projects/:id/status` previously took a bare `@Body('status') status: string`,
 * bypassing the `@IsIn` already present on `UpdateProjectDto.status`.
 */
export class UpdateProjectStatusDto {
  @ApiProperty({ enum: PROJECT_STATUSES })
  @IsString()
  @IsIn(PROJECT_STATUSES)
  status: string
}