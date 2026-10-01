import {
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  IsIn,
  IsObject,
} from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'

export class UpdateTimelineEventDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string

  @ApiPropertyOptional({ enum: ['milestone', 'deadline', 'review', 'kickoff', 'meeting', 'release', 'custom'] })
  @IsOptional()
  @IsIn(['milestone', 'deadline', 'review', 'kickoff', 'meeting', 'release', 'custom'])
  eventType?: string

  @ApiPropertyOptional({ enum: ['project', 'team', 'task', 'goal'] })
  @IsOptional()
  @IsIn(['project', 'team', 'task', 'goal'])
  entityType?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  entityId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endDate?: string

  @ApiPropertyOptional({ enum: ['scheduled', 'in_progress', 'completed', 'cancelled', 'delayed'] })
  @IsOptional()
  @IsIn(['scheduled', 'in_progress', 'completed', 'cancelled', 'delayed'])
  status?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  color?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  ownerMemberId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>
}
