import { describe, expect, it } from 'vitest'
import { formatOffset } from '../duration'

describe('formatOffset', () => {
  it.each([
    [0, '0:00'],
    [5, '0:05'],
    [59, '0:59'],
    [60, '1:00'],
    [754, '12:34'],
    [3599, '59:59'],
    [3600, '1:00:00'],
    [3723, '1:02:03'],
    [36000, '10:00:00'],
    [754.9, '12:34']
  ])('formats %s seconds as %s', (seconds, expected) => {
    expect(formatOffset(seconds)).toBe(expected)
  })

  it.each([null, undefined, Number.NaN, -1, Number.POSITIVE_INFINITY])('returns null for %s', value => {
    expect(formatOffset(value)).toBeNull()
  })
})
