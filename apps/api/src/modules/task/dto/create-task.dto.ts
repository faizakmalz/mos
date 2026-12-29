import { IsString, IsNotEmpty, IsOptional, IsUUID, IsDateString, IsIn, IsInt, Min, IsArray, ArrayMaxSize, ValidateNested } from 'class-validator'
import { Type } from 'class-transformer'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { TaskChecklistItemDto } from './checklist-item.dto'

export class CreateTaskDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title: string

  @ApiProperty()
  @IsUUID()
  @IsNotEmpty()
  projectId: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentTaskId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string

  @ApiPropertyOptional({ enum: ['backlog', 'todo', 'in_progress', 'review', 'done', 'cancelled'] })
  @IsOptional()
  @IsIn(['backlog', 'todo', 'in_progress', 'review', 'done', 'cancelled'])
  status?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  workflowId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  workflowStateId?: string

  @ApiPropertyOptional({ enum: ['low', 'medium', 'high', 'critical'] })
  @IsOptional()
  @IsIn(['low', 'medium', 'high', 'critical'])
  priority?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assigneeId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  reviewerId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dueDate?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number

  @ApiPropertyOptional({ enum: ['none', 'monthly', 'quarterly', 'yearly'] })
  @IsOptional()
  @IsIn(['none', 'monthly', 'quarterly', 'yearly'])
  recurrenceRule?: 'none' | 'monthly' | 'quarterly' | 'yearly'

  @ApiPropertyOptional({ type: [TaskChecklistItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TaskChecklistItemDto)
  checklist?: TaskChecklistItemDto[]

  @ApiPropertyOptional({ type: [String], description: 'Shared workspace/project document UUIDs linked to this task' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsUUID(undefined, { each: true })
  relatedDocIds?: string[]
}
