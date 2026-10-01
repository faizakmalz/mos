import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsDateString,
  IsIn,
  IsObject,
} from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class CreateTimelineEventDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string

  @ApiProperty({ enum: ['milestone', 'deadline', 'review', 'kickoff', 'meeting', 'release', 'custom'] })
  @IsString()
  @IsIn(['milestone', 'deadline', 'review', 'kickoff', 'meeting', 'release', 'custom'])
  eventType: string

  @ApiPropertyOptional({ enum: ['project', 'team', 'task', 'goal'] })
  @IsOptional()
  @IsIn(['project', 'team', 'task', 'goal'])
  entityType?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  entityId?: string

  @ApiProperty()
  @IsDateString()
  startDate: string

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
