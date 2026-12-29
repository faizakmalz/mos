import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsBoolean,
  IsIn,
  IsUUID,
} from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { TASK_STATUSES } from '../../task/dto/update-task-status.dto'
import { WORKFLOW_NOTIFY_TARGETS, WORKFLOW_AUTO_REVIEWERS } from './create-workflow.dto'

/**
 * `POST /workflows/:id/states`.
 *
 * `isInitial` is exclusive: promoting a state to initial demotes whichever state
 * currently holds the flag, because two initial states would make
 * `getAvailableTransitions` ambiguous for anything entering the workflow.
 */
export class CreateWorkflowStateDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  color?: string

  @ApiPropertyOptional({ description: 'Defaults to one past the highest existing position.' })
  @IsOptional()
  @IsInt()
  position?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isInitial?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFinal?: boolean

  @ApiPropertyOptional({ enum: TASK_STATUSES })
  @IsOptional()
  @IsIn(TASK_STATUSES)
  statusCategory?: string

  @ApiPropertyOptional({ enum: WORKFLOW_NOTIFY_TARGETS })
  @IsOptional()
  @IsIn(WORKFLOW_NOTIFY_TARGETS)
  notifyTargetType?: string

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  notifyMemberId?: string | null

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  notifyRoleId?: string | null

  @ApiPropertyOptional({ enum: WORKFLOW_AUTO_REVIEWERS })
  @IsOptional()
  @IsIn(WORKFLOW_AUTO_REVIEWERS)
  autoAssignReviewer?: string
}