import { IsString, IsNotEmpty, IsOptional, IsUUID, IsDateString, IsIn, MaxLength, IsArray, ArrayMaxSize } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class CreateProjectDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string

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
  @IsString()
  @MaxLength(120)
  clientName?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  clientContact?: string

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

  @ApiPropertyOptional({ enum: ['draft', 'planned', 'active'] })
  @IsOptional()
  @IsIn(['draft', 'planned', 'active'])
  status?: 'draft' | 'planned' | 'active'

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

  @ApiPropertyOptional({ description: 'Project budget (RAB) in IDR' })
  @IsOptional()
  budgetAmount?: number

  @ApiPropertyOptional({ description: 'Billed amount (termin) in IDR' })
  @IsOptional()
  billedAmount?: number

  @ApiPropertyOptional({ type: [String], description: 'Shared workspace/project document UUIDs linked to this project' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsUUID(undefined, { each: true })
  relatedDocIds?: string[]
}
