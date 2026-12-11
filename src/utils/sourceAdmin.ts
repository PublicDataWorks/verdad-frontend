import type { Language } from '@/providers/language'
import type { SourceType } from '@/types/source'
import type { SourceStatsRow, SourceStatus } from '@/types/sourceAdmin'
import { SOURCE_STATUSES } from '@/types/sourceAdmin'

// ---------------------------------------------------------------------------------------------------------------
// Links

/**
 * The URL if it is an absolute http(s) link, else null. Homepages and feed links come from third parties, so this
 * keeps `javascript:` and `data:` links off the page. Same rule as `safeExternalUrl` in `utils/sourceLink.ts`
 * (VER-526); merge the two once both land.
 */
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const { protocol } = new URL(url)
    return protocol === 'http:' || protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

export type LinkKind = 'youtube' | 'podcast' | 'unknown'

/** Guesses what a pasted link is, only to tune the hint text; the server decides. */
export function detectLinkKind(input: string): LinkKind {
  const value = input.trim()
  if (value.length === 0) return 'unknown'
  if (/^@[\w.-]+$/.test(value)) return 'youtube'
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`
  try {
    const { hostname, protocol } = new URL(withScheme)
    if (protocol !== 'http:' && protocol !== 'https:') return 'unknown'
    const host = hostname.toLowerCase().replace(/^www\.|^m\./, '')
    if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be') return 'youtube'
    return host.includes('.') ? 'podcast' : 'unknown'
  } catch {
    return 'unknown'
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Health and actions

export type SourceHealth = 'ok' | 'stopped' | 'failing' | 'quiet' | 'off'

/** Checks in a row that failed before a feed shows as "Failing". */
export const FAILING_THRESHOLD = 3

export function getSourceHealth(row: SourceStatsRow): SourceHealth {
  const { status, type, enabled } = row.source
  if (status === 'candidate' || status === 'paused' || status === 'retired') return 'off'
  if (row.stopped) return 'stopped'
  if (type !== 'radio' && row.consecutive_failures >= FAILING_THRESHOLD) return 'failing'
  if (type !== 'radio' && enabled && row.last_recording_at === null) return 'quiet'
  return 'ok'
}

export const needsAttention = (row: SourceStatsRow): boolean => {
  const health = getSourceHealth(row)
  return health === 'stopped' || health === 'failing'
}

export type StatusAction = 'pause' | 'resume' | 'remove'
/** Why an action is shown but cannot be used. */
export type ActionBlock = 'candidate' | 'retiredRadio'

export interface SourceActionOption {
  action: StatusAction
  blockedBy?: ActionBlock
}

/**
 * The status changes the row menu and the detail sheet offer. A suggested radio station only starts after PDW tests
 * the stream, and a removed radio station may no longer have a recorder, so for those two "Resume" is shown disabled.
 */
export function allowedActions(source: { status: SourceStatus; type: SourceType }): SourceActionOption[] {
  const isRadio = source.type === 'radio'
  switch (source.status) {
    case 'active':
    case 'probation': {
      return [{ action: 'pause' }, { action: 'remove' }]
    }
    case 'paused': {
      return [{ action: 'resume' }, { action: 'remove' }]
    }
    case 'candidate': {
      return isRadio
        ? [{ action: 'resume', blockedBy: 'candidate' }, { action: 'remove' }]
        : [{ action: 'resume' }, { action: 'remove' }]
    }
    case 'retired': {
      return isRadio ? [{ action: 'resume', blockedBy: 'retiredRadio' }] : [{ action: 'resume' }]
    }
    default: {
      return []
    }
  }
}

export const STATUS_FOR_ACTION = { pause: 'paused', resume: 'active', remove: 'retired' } as const

// ---------------------------------------------------------------------------------------------------------------
// Filtering and sorting

export type StatsWindow = '7' | '30'
export type SortKey = 'name' | 'status' | 'recordings' | 'hours' | 'clips' | 'lastWorked'
export type SortDir = 'asc' | 'desc'

export interface SourceRowFilter {
  q: string
  type: SourceType | null
  status: SourceStatus | null
  attention: boolean
}

/** Lower case without accents, so "mambi" finds "Radio Mambí". */
export const foldText = (value: string): string => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function filterSourceRows(rows: SourceStatsRow[], filter: SourceRowFilter): SourceStatsRow[] {
  const query = foldText(filter.q.trim())
  return rows.filter(row => {
    const { source } = row
    if (filter.type && source.type !== filter.type) return false
    if (filter.status && source.status !== filter.status) return false
    if (filter.attention && !needsAttention(row)) return false
    if (query.length === 0) return true
    return [source.display_name, source.code, source.call_sign, source.location_state].some(
      field => typeof field === 'string' && foldText(field).includes(query)
    )
  })
}

export const windowValues = (row: SourceStatsRow, window: StatsWindow) =>
  window === '7'
    ? {
        recordings: row.recordings_7d,
        hours: row.audio_hours_7d,
        clips: row.clips_7d,
        publicClips: row.public_clips_7d
      }
    : {
        recordings: row.recordings_30d,
        hours: row.audio_hours_30d,
        clips: row.clips_30d,
        publicClips: row.public_clips_30d
      }

/** Radio: last recording. Feeds: last successful check, else last recording. */
export const lastWorkedAt = (row: SourceStatsRow): string | null =>
  row.source.type === 'radio' ? row.last_recording_at : row.last_success_at ?? row.last_recording_at

const sortValue = (row: SourceStatsRow, sort: SortKey, window: StatsWindow): number | string | null => {
  switch (sort) {
    case 'status': {
      return SOURCE_STATUSES.indexOf(row.source.status)
    }
    case 'recordings': {
      return windowValues(row, window).recordings
    }
    case 'hours': {
      return windowValues(row, window).hours
    }
    case 'clips': {
      return windowValues(row, window).clips
    }
    case 'lastWorked': {
      const at = lastWorkedAt(row)
      const time = at ? new Date(at).getTime() : Number.NaN
      return Number.isNaN(time) ? null : time
    }
    default: {
      return row.source.display_name
    }
  }
}

const byName = (a: SourceStatsRow, b: SourceStatsRow) =>
  a.source.display_name.localeCompare(b.source.display_name, undefined, { sensitivity: 'base' })

/** Sorts a copy. Nulls go last in both directions; ties fall back to the name. */
export function sortSourceRows(
  rows: SourceStatsRow[],
  sort: SortKey,
  dir: SortDir,
  window: StatsWindow
): SourceStatsRow[] {
  const sign = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const va = sortValue(a, sort, window)
    const vb = sortValue(b, sort, window)
    if (va === null && vb === null) return byName(a, b)
    if (va === null) return 1
    if (vb === null) return -1
    let diff = 0
    if (typeof va === 'string' && typeof vb === 'string') {
      diff = va.localeCompare(vb, undefined, { sensitivity: 'base' })
    } else {
      diff = Number(va) - Number(vb)
    }
    return diff === 0 ? byName(a, b) : sign * diff
  })
}

// ---------------------------------------------------------------------------------------------------------------
// Forms

export const REASON_MIN_LENGTH = 3
export const REASON_MAX_LENGTH = 300

/** The backend's station id pattern, e.g. "KABA - 90.3 FM" or "WRUM HD2 - 97.1 FM". */
export const STATION_ID_PATTERN = /^[A-Z0-9]+( HD[0-9])? - [0-9]+(\.[0-9]+)? (AM|FM)$/

export type ValidationErrorKey =
  | 'nameRequired'
  | 'stateRequired'
  | 'languageRequired'
  | 'reasonRequired'
  | 'reasonTooLong'
  | 'linkInvalid'
  | 'stationIdFormat'

export function validateReason(reason: string): ValidationErrorKey | undefined {
  const { length } = reason.trim()
  if (length < REASON_MIN_LENGTH) return 'reasonRequired'
  if (length > REASON_MAX_LENGTH) return 'reasonTooLong'
  return undefined
}

const isEmpty = (value: string | null | undefined) => (value ?? '').trim().length === 0

const optionalLinkError = (value: string | null | undefined): ValidationErrorKey | undefined =>
  isEmpty(value) || safeExternalUrl((value ?? '').trim()) ? undefined : 'linkInvalid'

export type FieldErrors<F extends string> = Partial<Record<F, ValidationErrorKey>>

const compact = <F extends string>(errors: Record<F, ValidationErrorKey | undefined>): FieldErrors<F> =>
  Object.fromEntries(Object.entries(errors).filter(([, value]) => value !== undefined)) as FieldErrors<F>

export interface SuggestStationForm {
  displayName: string
  stationId: string
  streamUrl: string
  locationState: string
  languages: string[]
  homepageUrl: string
  reason: string
}

export function validateSuggestStation(input: SuggestStationForm): FieldErrors<keyof SuggestStationForm> {
  const stationId = input.stationId.trim()
  return compact<keyof SuggestStationForm>({
    displayName: isEmpty(input.displayName) ? 'nameRequired' : undefined,
    stationId: stationId.length > 0 && !STATION_ID_PATTERN.test(stationId) ? 'stationIdFormat' : undefined,
    streamUrl: optionalLinkError(input.streamUrl),
    locationState: isEmpty(input.locationState) ? 'stateRequired' : undefined,
    languages: input.languages.length === 0 ? 'languageRequired' : undefined,
    homepageUrl: optionalLinkError(input.homepageUrl),
    reason: validateReason(input.reason)
  })
}

export interface AddFeedForm {
  displayName: string
  languages: string[]
  reason: string
}

export function validateAddFeed(input: AddFeedForm): FieldErrors<keyof AddFeedForm> {
  return compact<keyof AddFeedForm>({
    displayName: isEmpty(input.displayName) ? 'nameRequired' : undefined,
    languages: input.languages.length === 0 ? 'languageRequired' : undefined,
    reason: validateReason(input.reason)
  })
}

/** The source already in the list with this type and channel id / feed URL, if any. */
export const findExistingSource = (
  rows: SourceStatsRow[],
  type: SourceType,
  platformId: string
): SourceStatsRow | undefined =>
  rows.find(
    row => row.source.type === type && (row.source.external_id === platformId || row.source.platform_id === platformId)
  )

// ---------------------------------------------------------------------------------------------------------------
// Numbers

const HOUR_WORDS: Record<Language, { one: string; many: string; minute: string; minutes: string }> = {
  english: { one: 'hour', many: 'hours', minute: 'minute', minutes: 'minutes' },
  spanish: { one: 'hora', many: 'horas', minute: 'minuto', minutes: 'minutos' }
}

/** 2.5 -> "2.5 hours", 1 -> "1 hour", 0.4 -> "24 minutes". Spanish uses a decimal comma. */
export function formatHours(hours: number, language: Language): string {
  const words = HOUR_WORDS[language]
  const locale = language === 'spanish' ? 'es' : 'en'
  if (!Number.isFinite(hours) || hours <= 0) return `0 ${words.many}`
  if (hours < 1) {
    const minutes = Math.max(1, Math.round(hours * 60))
    return minutes === 60 ? `1 ${words.one}` : `${minutes} ${minutes === 1 ? words.minute : words.minutes}`
  }
  const rounded = Math.round(hours * 10) / 10
  const text = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(rounded)
  return `${text} ${rounded === 1 ? words.one : words.many}`
}

/** 1234.5 -> "1,234.5" (en) / "1234,5" (es) with at most one decimal. */
export const formatNumber = (value: number, language: Language): string =>
  new Intl.NumberFormat(language === 'spanish' ? 'es' : 'en', { maximumFractionDigits: 1 }).format(value)

/** 754 -> "12:34", 4360 -> "1:12:40". Null for a missing or negative value. */
export function formatDuration(seconds: number | null | undefined): string | null {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return null
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}
