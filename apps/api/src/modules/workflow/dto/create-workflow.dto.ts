import {
  IsString,
  IsNotEmpty,
  IsIn,
  IsOptional,
  IsArray,
  ValidateNested,
  IsBoolean,
  IsInt,
  IsUUID,
} from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { TASK_STATUSES } from '../../task/dto/update-task-status.dto'

export const WORKFLOW_NOTIFY_TARGETS = [
  'none',
  'project_owner',
  'team_lead',
  'reviewer',
  'assignee',
  'member',
  'role',
] as const

export const WORKFLOW_AUTO_REVIEWERS = ['none', 'team_lead', 'project_owner'] as const

export class WorkflowStateInputDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  color?: string

  @ApiProperty()
  @IsInt()
  position: number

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

/**
 * Transitions reference their endpoints by **state name** rather than id,
 * because the states in the same payload have no ids until they are saved.
 * The service resolves the names and rejects unknown ones.
 */
export class WorkflowTransitionInputDto {
  @ApiProperty({ description: 'Name of a state declared in this payload\'s `states`.' })
  @IsString()
  @IsNotEmpty()
  fromState: string

  @ApiProperty({ description: 'Name of a state declared in this payload\'s `states`.' })
  @IsString()
  @IsNotEmpty()
  toState: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  requiredRole?: string
}

export class CreateWorkflowDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({ enum: ['project', 'task', 'goal'] })
  @IsIn(['project', 'task', 'goal'])
  entityType: string

  @ApiPropertyOptional({ type: [WorkflowStateInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkflowStateInputDto)
  states?: WorkflowStateInputDto[]

  @ApiPropertyOptional({ type: [WorkflowTransitionInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkflowTransitionInputDto)
  transitions?: WorkflowTransitionInputDto[]
}
