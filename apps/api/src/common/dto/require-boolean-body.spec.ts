import { BadRequestException } from '@nestjs/common'
import {
  assertBooleanFields,
  requireBooleanBody,
} from './require-boolean-body'

/**
 * These exist because the global ValidationPipe's enableImplicitConversion turns
 * any non-empty string into the boolean `true` BEFORE @IsBoolean runs. A custom
 * @Transform does not prevent it. So `{ pinned: "false" }` used to PIN an item
 * when the caller asked to unpin it.
 */
describe('requireBooleanBody', () => {
  it('accepts real booleans', () => {
    expect(requireBooleanBody({ pinned: true }, 'pinned')).toBe(true)
    expect(requireBooleanBody({ pinned: false }, 'pinned')).toBe(false)
  })

  it.each([
    ['the string "false"', 'false'],
    ['the string "true"', 'true'],
    ['any other string', 'not-a-boolean'],
    ['the empty string', ''],
    ['numeric 0', 0],
    ['numeric 1', 1],
    ['null', null],
    ['an object', {}],
    ['an array', []],
  ])('rejects %s rather than coercing it', (_label, value) => {
    expect(() => requireBooleanBody({ pinned: value }, 'pinned')).toThrow(BadRequestException)
  })

  it('rejects a missing key', () => {
    expect(() => requireBooleanBody({}, 'pinned')).toThrow(BadRequestException)
  })

  it('rejects a non-object body', () => {
    expect(() => requireBooleanBody(undefined, 'pinned')).toThrow(BadRequestException)
    expect(() => requireBooleanBody(null, 'pinned')).toThrow(BadRequestException)
    expect(() => requireBooleanBody('pinned=true', 'pinned')).toThrow(BadRequestException)
  })

  it('names the offending field in the message', () => {
    expect(() => requireBooleanBody({}, 'archived')).toThrow(/`archived`/)
  })
})

describe('assertBooleanFields', () => {
  it('passes when every present field is a boolean', () => {
    expect(() =>
      assertBooleanFields({ isPinned: true, isArchived: false }, ['isPinned', 'isArchived']),
    ).not.toThrow()
  })

  it('ignores absent fields', () => {
    expect(() => assertBooleanFields({ isPinned: true }, ['isPinned', 'isArchived'])).not.toThrow()
    expect(() => assertBooleanFields({}, ['isPinned'])).not.toThrow()
  })

  it('rejects a present field with the wrong type', () => {
    expect(() => assertBooleanFields({ isPinned: 'false' }, ['isPinned'])).toThrow(
      BadRequestException,
    )
  })

  it('tolerates a non-object body', () => {
    expect(() => assertBooleanFields(undefined, ['isPinned'])).not.toThrow()
  })
})