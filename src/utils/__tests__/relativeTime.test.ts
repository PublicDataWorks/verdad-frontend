import { describe, expect, it } from 'vitest'
import { formatRelativeTime } from '../relativeTime'

const NOW = new Date('2026-12-11T12:00:00Z')
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000).toISOString()

describe('formatRelativeTime', () => {
  it.each([
    [10, 'just now', 'ahora mismo'],
    [12 * 60, '12 minutes ago', 'hace 12 minutos'],
    [3 * 3600, '3 hours ago', 'hace 3 horas'],
    [26 * 3600, 'yesterday', 'ayer'],
    [3 * 86_400, '3 days ago', 'hace 3 días'],
    [45 * 86_400, 'last month', 'el mes pasado'],
    [2 * 365 * 86_400, '2 years ago', 'hace 2 años']
  ])('%i seconds ago', (seconds, english, spanish) => {
    expect(formatRelativeTime(ago(seconds), 'english', NOW)).toBe(english)
    expect(formatRelativeTime(ago(seconds), 'spanish', NOW)).toBe(spanish)
  })

  it('returns null for null, undefined and invalid strings', () => {
    expect(formatRelativeTime(null, 'english', NOW)).toBeNull()
    expect(formatRelativeTime(undefined, 'english', NOW)).toBeNull()
    expect(formatRelativeTime('not a date', 'english', NOW)).toBeNull()
  })

  it('clamps future dates to "just now"', () => {
    expect(formatRelativeTime(ago(-3600), 'english', NOW)).toBe('just now')
  })
})
