import { IsString, IsIn, IsOptional, IsInt, Min, IsUUID } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class MoveTaskDto {
  @ApiProperty({ enum: ['backlog', 'todo', 'in_progress', 'review', 'done', 'cancelled'] })
  @IsString()
  @IsIn(['backlog', 'todo', 'in_progress', 'review', 'done', 'cancelled'])
  status: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  workflowStateId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number
}
