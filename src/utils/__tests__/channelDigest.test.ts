import { describe, expect, it } from 'vitest'
import type { StarredSnippet } from '@/types/channel'
import type { Snippet } from '@/types/snippet'
import { buildChannelDigest } from '../channelDigest'

const now = new Date('2026-12-11T12:00:00Z')
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString()

const snippet = (id: string, recordedHoursAgo: number): Snippet =>
  ({ id, title: `Snippet ${id}`, recorded_at: hoursAgo(recordedHoursAgo) }) as Snippet

const starred = (id: string, starredHoursAgo: number, recordedHoursAgo = 500): StarredSnippet => ({
  ...snippet(id, recordedHoursAgo),
  starred_by: ['u1'],
  last_starred_at: hoursAgo(starredHoursAgo)
})

const channel = { id: 'c1', name: 'Miami immigration' }
const base = { channel, now, language: 'english' as const, origin: 'https://verdad.app/' }

describe('buildChannelDigest', () => {
  it('uses a 24 hour window for daily and 7 days for weekly', () => {
    const latest = [snippet('a', 2), snippet('b', 30), snippet('c', 200)]
    const daily = buildChannelDigest({ ...base, starred: [], latest, frequency: 'daily', content: 'starred_and_new' })
    const weekly = buildChannelDigest({ ...base, starred: [], latest, frequency: 'weekly', content: 'starred_and_new' })
    expect(daily.fresh.map(s => s.id)).toEqual(['a'])
    expect(weekly.fresh.map(s => s.id)).toEqual(['a', 'b'])
    expect(daily.periodStart).toBe(hoursAgo(24))
    expect(weekly.periodStart).toBe(hoursAgo(168))
    expect(weekly.periodEnd).toBe(now.toISOString())
    expect(weekly.channelUrl).toBe('https://verdad.app/channels/c1')
  })

  it('selects starred by last_starred_at, newest first', () => {
    const digest = buildChannelDigest({
      ...base,
      starred: [starred('s1', 50), starred('s2', 3), starred('old', 400)],
      latest: [],
      frequency: 'weekly',
      content: 'starred_and_new'
    })
    expect(digest.starred.map(s => s.id)).toEqual(['s2', 's1'])
  })

  it('leaves new snippets out for starred-only content', () => {
    const digest = buildChannelDigest({
      ...base,
      starred: [starred('s1', 3)],
      latest: [snippet('a', 2)],
      frequency: 'daily',
      content: 'starred'
    })
    expect(digest.fresh).toEqual([])
    expect(digest.subject).toBe('Miami immigration: 1 starred today')
  })

  it('shows a snippet that is starred and new only once', () => {
    const digest = buildChannelDigest({
      ...base,
      starred: [starred('a', 1, 2)],
      latest: [snippet('a', 2), snippet('b', 3)],
      frequency: 'daily',
      content: 'starred_and_new'
    })
    expect(digest.starred.map(s => s.id)).toEqual(['a'])
    expect(digest.fresh.map(s => s.id)).toEqual(['b'])
  })

  it('caps starred at 5 and fresh at 10, counting the rest', () => {
    const digest = buildChannelDigest({
      ...base,
      starred: Array.from({ length: 7 }, (_, i) => starred(`s${i}`, i + 1)),
      latest: Array.from({ length: 13 }, (_, i) => snippet(`n${i}`, i + 1)),
      frequency: 'weekly',
      content: 'starred_and_new'
    })
    expect(digest.starred).toHaveLength(5)
    expect(digest.fresh).toHaveLength(10)
    expect(digest.moreCount).toBe(3)
    expect(digest.subject).toBe('Miami immigration: 7 starred, 13 new this week')
  })

  it('is empty when nothing happened in the period', () => {
    const digest = buildChannelDigest({
      ...base,
      starred: [starred('s1', 100)],
      latest: [snippet('a', 100)],
      frequency: 'daily',
      content: 'starred_and_new'
    })
    expect(digest.isEmpty).toBe(true)
    expect(digest.subject).toBe('Miami immigration: 0 starred, 0 new today')
  })

  it('writes the subject in Spanish', () => {
    const digest = buildChannelDigest({
      ...base,
      language: 'spanish',
      starred: [starred('s1', 3)],
      latest: [snippet('a', 2), snippet('b', 5)],
      frequency: 'weekly',
      content: 'starred_and_new'
    })
    expect(digest.subject).toBe('Miami immigration: 1 destacados, 2 nuevos esta semana')
  })
})
