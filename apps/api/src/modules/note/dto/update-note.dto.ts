import { IsString, IsOptional, IsUUID, IsBoolean, IsInt, Min, IsArray } from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'
import type { NoteBlock } from '../entities/note.entity'

export class UpdateNoteDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string | null

  @ApiPropertyOptional({ isArray: true })
  @IsOptional()
  @IsArray()
  content?: NoteBlock[] | null

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  icon?: string | null

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  color?: string | null

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPinned?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isArchived?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number
}
