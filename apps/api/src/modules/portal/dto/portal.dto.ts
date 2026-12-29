import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import type { PortalDeliverableStatus } from '../entities/portal-deliverable.entity'

export class CreatePortalLinkDto {
  @ApiPropertyOptional({ description: 'Optional 4-digit PIN required for clients' })
  @IsOptional()
  @Matches(/^\d{4}$/, { message: 'PIN must be exactly 4 digits' })
  pin?: string

  @ApiPropertyOptional({ default: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  revisionLimit?: number

  @ApiPropertyOptional({ default: 30 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  expiresInDays?: number
}

export class CreateDeliverableDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  fileUrl?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  docId?: string

  @ApiPropertyOptional({ enum: ['draft', 'review', 'revision_requested', 'approved', 'done'] })
  @IsOptional()
  @IsIn(['draft', 'review', 'revision_requested', 'approved', 'done'])
  status?: PortalDeliverableStatus
}

export class UpdateDeliverableDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  fileUrl?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  version?: number

  @ApiPropertyOptional({ enum: ['draft', 'review', 'revision_requested', 'approved', 'done'] })
  @IsOptional()
  @IsIn(['draft', 'review', 'revision_requested', 'approved', 'done'])
  status?: PortalDeliverableStatus

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  teamComment?: string
}

export class VerifyPortalPinDto {
  @ApiProperty({ example: '1234' })
  @Matches(/^\d{4}$/, { message: 'PIN must be exactly 4 digits' })
  pin: string
}

export class RespondDeliverableDto {
  @ApiProperty({ enum: ['approve', 'request_revision'] })
  @IsIn(['approve', 'request_revision'])
  action: 'approve' | 'request_revision'

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  clientName?: string
}
