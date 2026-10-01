import { IsString, IsOptional, IsUUID, IsDateString, IsIn, IsNumber } from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'

export class UpdateProjectDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  code?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  teamId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  workflowId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  ownerMemberId?: string

  @ApiPropertyOptional({ enum: ['draft', 'planned', 'active', 'on_hold', 'completed', 'archived', 'cancelled'] })
  @IsOptional()
  @IsIn(['draft', 'planned', 'active', 'on_hold', 'completed', 'archived', 'cancelled'])
  status?: string

  @ApiPropertyOptional({ enum: ['low', 'medium', 'high', 'critical'] })
  @IsOptional()
  @IsIn(['low', 'medium', 'high', 'critical'])
  priority?: string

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
  @IsNumber()
  progress?: number
}
