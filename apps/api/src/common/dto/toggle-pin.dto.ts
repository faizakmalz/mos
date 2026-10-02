import { IsBoolean } from 'class-validator'

/**
 * Schema for the `PATCH /docs/:id/pin` and `PATCH /notes/:id/pin` body.
 *
 * Used for the OpenAPI schema only. Runtime validation goes through
 * requireBooleanBody(), because the global ValidationPipe's implicit conversion
 * would coerce a string such as "false" into the boolean `true` before any
 * validator saw it -- pinning the item when the caller asked to unpin it.
 */
export class TogglePinDto {
  @IsBoolean()
  pinned!: boolean
}