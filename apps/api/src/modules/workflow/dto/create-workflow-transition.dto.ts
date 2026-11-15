import { IsString, IsOptional, IsUUID } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

/**
 * `POST /workflows/:id/transitions`.
 *
 * Both state ids are resolved against the workflow and workspace in the service
 * layer, so an id from another tenant is rejected rather than creating a
 * cross-workspace transition row.
 */
export class CreateWorkflowTransitionDto {
  @ApiProperty()
  @IsUUID()
  fromStateId: string

  @ApiProperty()
  @IsUUID()
  toStateId: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string

  @ApiPropertyOptional({ description: 'Role permitted to perform this transition.' })
  @IsOptional()
  @IsString()
  requiredRole?: string
}