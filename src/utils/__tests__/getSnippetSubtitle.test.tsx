import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { getSnippetSubtitle } from '../getSnippetSubtitle'
import type { SubtitleSnippet } from '../getSnippetSubtitle'
import type { SnippetSource } from '@/types/source'

vi.mock('@/components/ui/ConfidenceScoreBar', () => ({ ConfidenceChart: () => null }))
// Pin the zone so the formatted dates do not depend on the machine running the tests.
vi.mock('date-fns-tz', async importOriginal => {
  const actual = await importOriginal<typeof import('date-fns-tz')>()
  return {
    ...actual,
    format: (date: Date, pattern: string) => actual.formatInTimeZone(date, 'UTC', pattern)
  }
})

const snippet: SubtitleSnippet = {
  audio_file: { radio_station_name: 'Radio Mambí', radio_station_code: 'WAQI', location_state: 'Florida' },
  recorded_at: '2026-12-03T14:05:00Z'
}

const source = (overrides: Partial<SnippetSource> = {}): SnippetSource => ({
  snippet_id: 's1',
  source_type: 'youtube',
  source_name: 'Voz Media',
  source_code: 'VOZMEDIA',
  original_url: null,
  original_offset_seconds: null,
  item_title: null,
  published_at: null,
  ...overrides
})

const textOf = (element: JSX.Element) => render(<p>{element}</p>).container.textContent

describe('getSnippetSubtitle', () => {
  const radioText = 'Radio Mambí • WAQI • Florida • Dec 3, 2026 14:05 UTC'

  it('renders the station, code, state and date without a source', () => {
    expect(textOf(getSnippetSubtitle(snippet, 'english'))).toBe(radioText)
  })

  it('renders exactly the same for a radio source', () => {
    expect(
      textOf(getSnippetSubtitle(snippet, 'english', source({ source_type: 'radio', source_name: 'Other name' })))
    ).toBe(radioText)
  })

  it('uses the source name, drops the code and prefers the publish time for a feed clip', () => {
    const text = textOf(
      getSnippetSubtitle(
        { ...snippet, audio_file: { ...snippet.audio_file, location_state: '' } },
        'english',
        source({ published_at: '2026-12-01T09:00:00Z' })
      )
    )

    expect(text).toBe('Voz Media • Dec 1, 2026 09:00 UTC')
  })

  it('falls back to recorded_at when the publish time is unknown', () => {
    expect(
      textOf(getSnippetSubtitle(snippet, 'english', source({ source_type: 'podcast', source_name: 'El Hilo' })))
    ).toBe('El Hilo • Florida • Dec 3, 2026 14:05 UTC')
  })
})
