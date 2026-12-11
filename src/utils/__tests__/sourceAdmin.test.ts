import { describe, expect, it } from 'vitest'
import type { SourceRecord, SourceStatsRow } from '@/types/sourceAdmin'
import type { SuggestStationForm } from '../sourceAdmin'
import {
  allowedActions,
  detectLinkKind,
  filterSourceRows,
  findExistingSource,
  formatDuration,
  formatHours,
  getSourceHealth,
  safeExternalUrl,
  sortSourceRows,
  validateAddFeed,
  validateSuggestStation
} from '../sourceAdmin'

const makeRow = (source: Partial<SourceRecord> = {}, stats: Partial<SourceStatsRow> = {}): SourceStatsRow => ({
  source: {
    id: source.display_name ?? 'id',
    type: 'radio',
    code: null,
    external_id: 'ext',
    display_name: 'Source',
    status: 'active',
    status_reason: null,
    languages: ['es'],
    language: 'es',
    location_state: null,
    market: null,
    homepage_url: null,
    platform_id: null,
    stream_url: null,
    call_sign: null,
    frequency: null,
    band: null,
    added_by: null,
    added_reason: null,
    enabled: true,
    last_error: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...source
  },
  max_hours_per_day: null,
  recordings_7d: 0,
  recordings_30d: 0,
  audio_hours_7d: 0,
  audio_hours_30d: 0,
  clips_7d: 0,
  clips_30d: 0,
  public_clips_7d: 0,
  public_clips_30d: 0,
  last_recording_at: '2026-12-11T10:00:00Z',
  last_success_at: null,
  consecutive_failures: 0,
  stopped: false,
  ...stats
})

// Built from parts so the linter does not read it as a script URL in this file.
const SCRIPT_LINK = ['javascript', 'alert(1)'].join(':')

const names = (rows: SourceStatsRow[]) => rows.map(row => row.source.display_name)

describe('safeExternalUrl', () => {
  it.each([
    ['http://a.example', 'http://a.example'],
    ['https://a.example/x', 'https://a.example/x'],
    [SCRIPT_LINK, null],
    ['data:text/html,hi', null],
    ['/relative/path', null],
    ['garbage', null],
    [null, null]
  ])('%s -> %s', (input, expected) => {
    expect(safeExternalUrl(input)).toBe(expected)
  })
})

describe('detectLinkKind', () => {
  it.each([
    ['https://www.youtube.com/@vozmedia', 'youtube'],
    ['https://youtube.com/channel/UCabc', 'youtube'],
    ['youtube.com/watch?v=abc', 'youtube'],
    ['https://m.youtube.com/watch?v=abc', 'youtube'],
    ['https://youtu.be/abc', 'youtube'],
    ['@vozmedia', 'youtube'],
    ['https://feeds.example.com/podcast.rss', 'podcast'],
    ['feeds.example.com/rss', 'podcast'],
    ['hello world', 'unknown'],
    ['', 'unknown'],
    [SCRIPT_LINK, 'unknown']
  ])('%s -> %s', (input, expected) => {
    expect(detectLinkKind(input)).toBe(expected)
  })
})

describe('getSourceHealth', () => {
  it('flags a stopped radio station', () => {
    expect(getSourceHealth(makeRow({}, { stopped: true }))).toBe('stopped')
  })

  it('flags a feed as failing at 3 failures, not at 2', () => {
    expect(getSourceHealth(makeRow({ type: 'podcast' }, { consecutive_failures: 2 }))).toBe('ok')
    expect(getSourceHealth(makeRow({ type: 'podcast' }, { consecutive_failures: 3 }))).toBe('failing')
  })

  it('never flags radio as failing', () => {
    expect(getSourceHealth(makeRow({ type: 'radio' }, { consecutive_failures: 9 }))).toBe('ok')
  })

  it.each(['paused', 'retired', 'candidate'] as const)('never flags a %s source', status => {
    expect(getSourceHealth(makeRow({ status }, { stopped: true, consecutive_failures: 9 }))).toBe('off')
  })

  it('marks an enabled feed with nothing in 30 days as quiet', () => {
    expect(getSourceHealth(makeRow({ type: 'youtube' }, { last_recording_at: null }))).toBe('quiet')
  })
})

describe('allowedActions', () => {
  it.each([
    ['active', 'radio', [{ action: 'pause' }, { action: 'remove' }]],
    ['probation', 'youtube', [{ action: 'pause' }, { action: 'remove' }]],
    ['paused', 'radio', [{ action: 'resume' }, { action: 'remove' }]],
    ['candidate', 'radio', [{ action: 'resume', blockedBy: 'candidate' }, { action: 'remove' }]],
    ['candidate', 'podcast', [{ action: 'resume' }, { action: 'remove' }]],
    ['retired', 'youtube', [{ action: 'resume' }]],
    ['retired', 'podcast', [{ action: 'resume' }]],
    ['retired', 'radio', [{ action: 'resume', blockedBy: 'retiredRadio' }]]
  ] as const)('%s %s', (status, type, expected) => {
    expect(allowedActions({ status, type })).toEqual(expected)
  })
})

describe('filterSourceRows', () => {
  const rows = [
    makeRow({ display_name: 'Radio Mambí', code: 'WAQI', location_state: 'Florida' }),
    makeRow({ display_name: 'Voz Media', type: 'youtube', status: 'paused' }),
    makeRow({ display_name: 'El Hilo', type: 'podcast' }, { consecutive_failures: 5 }),
    makeRow({ display_name: 'La Poderosa', call_sign: 'WWFE' }, { stopped: true })
  ]
  const none = { q: '', type: null, status: null, attention: false }

  it('searches name, code, call sign and state, ignoring case and accents', () => {
    expect(names(filterSourceRows(rows, { ...none, q: 'MAMBI' }))).toEqual(['Radio Mambí'])
    expect(names(filterSourceRows(rows, { ...none, q: 'waqi' }))).toEqual(['Radio Mambí'])
    expect(names(filterSourceRows(rows, { ...none, q: 'wwfe' }))).toEqual(['La Poderosa'])
    expect(names(filterSourceRows(rows, { ...none, q: 'florida' }))).toEqual(['Radio Mambí'])
  })

  it('filters by type, status and attention', () => {
    expect(names(filterSourceRows(rows, { ...none, type: 'youtube' }))).toEqual(['Voz Media'])
    expect(names(filterSourceRows(rows, { ...none, status: 'paused' }))).toEqual(['Voz Media'])
    expect(names(filterSourceRows(rows, { ...none, attention: true }))).toEqual(['El Hilo', 'La Poderosa'])
  })

  it('returns everything without filters', () => {
    expect(filterSourceRows(rows, none)).toHaveLength(4)
  })
})

describe('sortSourceRows', () => {
  const a = makeRow(
    { display_name: 'alpha', status: 'paused' },
    { recordings_7d: 5, recordings_30d: 1, audio_hours_7d: 1, clips_7d: 9, last_recording_at: '2026-12-10T00:00:00Z' }
  )
  const b = makeRow(
    { display_name: 'Bravo', status: 'active' },
    { recordings_7d: 1, recordings_30d: 50, audio_hours_7d: 3, clips_7d: 0, last_recording_at: null }
  )
  const c = makeRow(
    { display_name: 'charlie', type: 'youtube', status: 'candidate' },
    {
      recordings_7d: 3,
      recordings_30d: 3,
      audio_hours_7d: 2,
      clips_7d: 4,
      last_recording_at: '2026-01-01T00:00:00Z',
      last_success_at: '2026-12-11T00:00:00Z'
    }
  )
  const rows = [c, b, a]

  it('sorts by name case-insensitively', () => {
    expect(names(sortSourceRows(rows, 'name', 'asc', '7'))).toEqual(['alpha', 'Bravo', 'charlie'])
    expect(names(sortSourceRows(rows, 'name', 'desc', '7'))).toEqual(['charlie', 'Bravo', 'alpha'])
  })

  it('sorts by status in the plan order', () => {
    expect(names(sortSourceRows(rows, 'status', 'asc', '7'))).toEqual(['Bravo', 'charlie', 'alpha'])
  })

  it('uses the chosen window for numbers', () => {
    expect(names(sortSourceRows(rows, 'recordings', 'desc', '7'))).toEqual(['alpha', 'charlie', 'Bravo'])
    expect(names(sortSourceRows(rows, 'recordings', 'desc', '30'))).toEqual(['Bravo', 'charlie', 'alpha'])
    expect(names(sortSourceRows(rows, 'hours', 'asc', '7'))).toEqual(['alpha', 'charlie', 'Bravo'])
    expect(names(sortSourceRows(rows, 'clips', 'asc', '7'))).toEqual(['Bravo', 'charlie', 'alpha'])
  })

  it('sorts last worked with feeds on their last check and nulls last both ways', () => {
    expect(names(sortSourceRows(rows, 'lastWorked', 'desc', '7'))).toEqual(['charlie', 'alpha', 'Bravo'])
    expect(names(sortSourceRows(rows, 'lastWorked', 'asc', '7'))).toEqual(['alpha', 'charlie', 'Bravo'])
  })

  it('does not change the input', () => {
    sortSourceRows(rows, 'name', 'asc', '7')
    expect(names(rows)).toEqual(['charlie', 'Bravo', 'alpha'])
  })
})

describe('validateSuggestStation', () => {
  const valid: SuggestStationForm = {
    displayName: 'Radio Paz',
    stationId: '',
    streamUrl: '',
    locationState: 'Texas',
    languages: ['es'],
    homepageUrl: '',
    reason: 'Local news for Texas'
  }

  it('accepts a valid form', () => {
    expect(validateSuggestStation(valid)).toEqual({})
  })

  it('requires name, state, a language and a reason', () => {
    expect(
      validateSuggestStation({ ...valid, displayName: ' ', locationState: '', languages: [], reason: 'ok' })
    ).toEqual({
      displayName: 'nameRequired',
      locationState: 'stateRequired',
      languages: 'languageRequired',
      reason: 'reasonRequired'
    })
  })

  it('limits the reason to 300 characters', () => {
    expect(validateSuggestStation({ ...valid, reason: 'x'.repeat(301) })).toEqual({ reason: 'reasonTooLong' })
    expect(validateSuggestStation({ ...valid, reason: 'x'.repeat(300) })).toEqual({})
  })

  it.each(['KABA - 90.3 FM', 'WRUM HD2 - 97.1 FM', 'WAQI - 710 AM'])('accepts the station id %s', stationId => {
    expect(validateSuggestStation({ ...valid, stationId })).toEqual({})
  })

  it.each(['KABA 90.3', 'kaba - 90.3 FM', 'KABA - 90.3 XM'])('rejects the station id %s', stationId => {
    expect(validateSuggestStation({ ...valid, stationId })).toEqual({ stationId: 'stationIdFormat' })
  })

  it('checks optional links only when given', () => {
    expect(validateSuggestStation({ ...valid, streamUrl: 'ftp://x', homepageUrl: 'example.com' })).toEqual({
      streamUrl: 'linkInvalid',
      homepageUrl: 'linkInvalid'
    })
    expect(validateSuggestStation({ ...valid, streamUrl: 'https://s.example/live' })).toEqual({})
  })
})

describe('validateAddFeed', () => {
  it('requires name, language and reason', () => {
    expect(validateAddFeed({ displayName: '', languages: [], reason: '' })).toEqual({
      displayName: 'nameRequired',
      languages: 'languageRequired',
      reason: 'reasonRequired'
    })
    expect(validateAddFeed({ displayName: 'Voz', languages: ['es'], reason: 'Good reason' })).toEqual({})
  })
})

describe('findExistingSource', () => {
  it('matches on type and channel id', () => {
    const row = makeRow({ type: 'youtube', external_id: 'UC1', display_name: 'Voz' })
    expect(findExistingSource([row], 'youtube', 'UC1')).toBe(row)
    expect(findExistingSource([row], 'podcast', 'UC1')).toBeUndefined()
    expect(findExistingSource([row], 'youtube', 'UC2')).toBeUndefined()
  })
})

describe('formatHours', () => {
  it.each([
    [1, '1 hour', '1 hora'],
    [2.5, '2.5 hours', '2,5 horas'],
    [0.4, '24 minutes', '24 minutos'],
    [0, '0 hours', '0 horas'],
    [9.04, '9 hours', '9 horas']
  ])('%d', (hours, english, spanish) => {
    expect(formatHours(hours, 'english')).toBe(english)
    expect(formatHours(hours, 'spanish')).toBe(spanish)
  })
})

describe('formatDuration', () => {
  it.each([
    [0, '0:00'],
    [5, '0:05'],
    [754, '12:34'],
    [4360, '1:12:40'],
    [59.9, '0:59'],
    [null, null],
    [-1, null],
    [Number.NaN, null]
  ])('%s -> %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected)
  })
})
