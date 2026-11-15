import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsBoolean,
} from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

/**
 * `POST /workflows/:id/states`.
 *
 * `isInitial` is exclusive: promoting a state to initial demotes whichever state
 * currently holds the flag, because two initial states would make
 * `getAvailableTransitions` ambiguous for anything entering the workflow.
 */
export class CreateWorkflowStateDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  color?: string

  @ApiPropertyOptional({ description: 'Defaults to one past the highest existing position.' })
  @IsOptional()
  @IsInt()
  position?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isInitial?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFinal?: boolean
}