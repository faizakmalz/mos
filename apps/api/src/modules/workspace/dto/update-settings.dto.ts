import { IsString, IsOptional, IsArray, IsNumber } from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'

export class UpdateSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  timezone?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  locale?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currency?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  dateFormat?: string

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  workingDays?: number[]

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  businessHoursStart?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  businessHoursEnd?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  brandColor?: string

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  enabledModules?: string[]
}
