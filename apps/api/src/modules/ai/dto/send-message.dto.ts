import { IsString, IsNotEmpty, IsOptional, IsUUID } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class SendMessageDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  content: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  conversationId?: string
}
