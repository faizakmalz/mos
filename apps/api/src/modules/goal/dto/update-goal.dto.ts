import { IsString, IsOptional, IsIn, IsNumber, IsDateString, IsUUID } from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'
import { GOAL_METRIC_SOURCES } from './create-goal.dto'

export class UpdateGoalDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string

  @ApiPropertyOptional({ enum: ['draft', 'active', 'completed', 'cancelled'] })
  @IsOptional()
  @IsIn(['draft', 'active', 'completed', 'cancelled'])
  status?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  target?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dueDate?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentGoalId?: string

  @ApiPropertyOptional({ enum: GOAL_METRIC_SOURCES })
  @IsOptional()
  @IsIn(GOAL_METRIC_SOURCES)
  metricSource?: string
}
