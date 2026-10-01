import { IsString, IsNotEmpty, IsOptional, IsUUID, IsIn, IsNumber, IsDateString } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class CreateGoalDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string

  @ApiProperty({ enum: ['organization', 'team', 'project', 'member'] })
  @IsIn(['organization', 'team', 'project', 'member'])
  ownerType: string

  @ApiProperty()
  @IsUUID()
  ownerId: string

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
}
