import { IsString, IsNotEmpty, IsOptional, IsUUID } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class CreateTeamDto {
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
  @IsUUID()
  organizationId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  leadMemberId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string
}
