import { IsBoolean, IsNotEmpty, IsString, MaxLength } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class TaskChecklistItemDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  id: string

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  label: string

  @ApiProperty()
  @IsBoolean()
  done: boolean
}
