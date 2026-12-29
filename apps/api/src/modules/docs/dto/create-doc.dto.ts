import { IsString, IsNotEmpty, IsOptional, IsUUID, IsIn, IsBoolean, IsInt, Min, IsArray } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import type { DocType } from '../entities/doc.entity'

export class CreateDocDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title: string

  @ApiProperty({ enum: ['docx', 'xlsx'] })
  @IsIn(['docx', 'xlsx'])
  type: DocType

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPinned?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number

  @ApiPropertyOptional({ isArray: true })
  @IsOptional()
  @IsArray()
  content?: Record<string, unknown>[] | null
}
