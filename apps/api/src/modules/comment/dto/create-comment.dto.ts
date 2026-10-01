import { IsString, IsNotEmpty, IsUUID } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class CreateCommentDto {
  @ApiProperty()
  @IsUUID()
  taskId: string

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  content: string
}