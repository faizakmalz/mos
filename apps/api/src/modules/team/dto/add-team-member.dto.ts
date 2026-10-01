import { IsUUID, IsNotEmpty } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class AddTeamMemberDto {
  @ApiProperty()
  @IsUUID()
  @IsNotEmpty()
  memberId: string
}
