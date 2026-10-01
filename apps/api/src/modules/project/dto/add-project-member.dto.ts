import { IsUUID, IsNotEmpty, IsOptional, IsIn } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class AddProjectMemberDto {
  @ApiProperty()
  @IsUUID()
  @IsNotEmpty()
  memberId: string

  @ApiPropertyOptional({ enum: ['owner', 'member'] })
  @IsOptional()
  @IsIn(['owner', 'member'])
  role?: string
}
