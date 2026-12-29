import { IsString, IsOptional, IsUUID } from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'

export class UpdateTeamDto {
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
  @IsUUID()
  organizationId?: string

  @ApiPropertyOptional({ nullable: true, description: 'Optional parent team/division for multi-level hierarchy' })
  @IsOptional()
  @IsUUID()
  parentId?: string | null

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  leadMemberId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string
}
