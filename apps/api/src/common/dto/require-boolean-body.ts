import { BadRequestException } from '@nestjs/common'

/**
 * Reads a required boolean out of the RAW request body.
 *
 * Why not a DTO with @IsBoolean()? The global ValidationPipe runs with
 * `enableImplicitConversion`, and class-transformer applies that conversion from
 * the reflected `design:type` BEFORE @IsBoolean is evaluated -- a custom
 * @Transform cannot stop it. So `{ pinned: "false" }` arrives at the handler as
 * the boolean `true`, and the item gets pinned when the caller explicitly asked
 * to unpin it.
 *
 * `req.body` still holds the parsed-but-untransformed JSON (pipes transform the
 * value handed to the parameter, they do not rewrite the request), which is why
 * this check reads it directly.
 *
 * @throws BadRequestException unless the key is present and a real boolean.
 */
export function requireBooleanBody(body: unknown, key: string): boolean {
  const value =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)[key]
      : undefined

  if (typeof value !== 'boolean') {
    throw new BadRequestException(
      `\`${key}\` must be a boolean`,
    )
  }
  return value
}

/**
 * Validates that the given keys, when present, are real booleans.
 *
 * For DTO-backed endpoints where most fields still want normal class-validator
 * behaviour, but individual booleans must not be silently coerced. The DTO will
 * already hold a coerced value by the time the handler runs, so this reads the
 * raw body and throws first.
 *
 * @throws BadRequestException on the first present key that is not a boolean.
 */
export function assertBooleanFields(body: unknown, keys: string[]): void {
  if (typeof body !== 'object' || body === null) return
  const record = body as Record<string, unknown>
  for (const key of keys) {
    if (record[key] !== undefined) requireBooleanBody(record, key)
  }
}