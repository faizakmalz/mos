import { IsString, IsNotEmpty, IsOptional, IsUUID, IsBoolean, IsInt, Min, IsArray } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import type { NoteBlock } from '../entities/note.entity'

export class CreateNoteDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string

  @ApiPropertyOptional({ isArray: true })
  @IsOptional()
  @IsArray()
  content?: NoteBlock[] | null

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  icon?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  color?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPinned?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number
}
