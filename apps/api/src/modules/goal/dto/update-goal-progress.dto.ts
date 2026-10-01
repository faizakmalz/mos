import { IsNumber, Min } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class UpdateGoalProgressDto {
  @ApiProperty()
  @IsNumber()
  @Min(0)
  current: number
}
