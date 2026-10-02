import { IsBoolean } from 'class-validator'

/**
 * Schema for the `PATCH /docs/:id/archive` and `PATCH /notes/:id/archive` body.
 * See TogglePinDto for why runtime validation is done separately.
 */
export class ToggleArchiveDto {
  @IsBoolean()
  archived!: boolean
}