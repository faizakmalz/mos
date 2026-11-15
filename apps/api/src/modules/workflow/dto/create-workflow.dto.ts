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

/**
 * Transitions reference their endpoints by **state name** rather than id,
 * because the states in the same payload have no ids until they are saved.
 * The service resolves the names and rejects unknown ones.
 */
export class WorkflowTransitionInputDto {
  @ApiProperty({ description: 'Name of a state declared in this payload\'s `states`.' })
  @IsString()
  @IsNotEmpty()
  fromState: string

  @ApiProperty({ description: 'Name of a state declared in this payload\'s `states`.' })
  @IsString()
  @IsNotEmpty()
  toState: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  requiredRole?: string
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

  @ApiPropertyOptional({ type: [WorkflowTransitionInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkflowTransitionInputDto)
  transitions?: WorkflowTransitionInputDto[]
}
