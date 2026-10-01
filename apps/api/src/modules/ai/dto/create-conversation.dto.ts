import { IsString, IsOptional, IsIn, IsUUID } from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'

export class CreateConversationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string

  @ApiPropertyOptional({ enum: ['workspace', 'project', 'task'] })
  @IsOptional()
  @IsIn(['workspace', 'project', 'task'])
  contextType?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  contextId?: string
}
