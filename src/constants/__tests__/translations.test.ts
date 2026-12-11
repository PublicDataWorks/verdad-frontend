import { describe, expect, it } from 'vitest'
import { translations } from '../translations'

// Every key path with the type of its value ("function", "string", "object" for nested objects).
const shape = (value: unknown, prefix = ''): Record<string, string> => {
  if (typeof value !== 'object' || value === null) return { [prefix]: typeof value }
  return Object.entries(value).reduce<Record<string, string>>(
    (acc, [key, child]) => ({
      ...acc,
      ...(typeof child === 'object' && child !== null
        ? shape(child, `${prefix}${key}.`)
        : { [`${prefix}${key}`]: typeof child })
    }),
    {}
  )
}

describe('translations', () => {
  it('has the same keys, with the same kind of value, in English and Spanish', () => {
    expect(shape(translations.spanish)).toEqual(shape(translations.english))
  })
})
