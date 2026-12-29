import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsBoolean,
  IsIn,
  IsUUID,
} from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'
import { TASK_STATUSES } from '../../task/dto/update-task-status.dto'
import { WORKFLOW_NOTIFY_TARGETS, WORKFLOW_AUTO_REVIEWERS } from './create-workflow.dto'

export class UpdateWorkflowStateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  color?: string

  @ApiPropertyOptional()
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
