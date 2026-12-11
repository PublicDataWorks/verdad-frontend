import { describe, expect, it } from 'vitest'
import { translations } from '../translations'

// Lists every key path with the type of its value, so a key missing in one language shows up as a diff.
const shape = (value: unknown, path = ''): string[] =>
  value !== null && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, child]) => shape(child, path ? `${path}.${key}` : key))
    : [`${path}: ${typeof value}`]

describe('translations.sources', () => {
  it('has the same keys and value types in English and Spanish', () => {
    expect(shape(translations.spanish.sources).sort()).toEqual(shape(translations.english.sources).sort())
  })
})
