import { IsString, IsNotEmpty, IsIn, IsOptional, IsArray, ValidateNested, IsBoolean, IsInt } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'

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
}
