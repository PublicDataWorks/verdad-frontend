import type { Language } from '@/providers/language'

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const MONTH = 30 * DAY
const YEAR = 365 * DAY

const JUST_NOW: Record<Language, string> = { english: 'just now', spanish: 'ahora mismo' }

export const localeFor = (language: Language): string => (language === 'spanish' ? 'es' : 'en')

/**
 * "12 minutes ago" / "hace 12 minutos", "yesterday" / "ayer". Null or an invalid date gives null.
 * Under a minute, and any future date, reads "just now". `now` is injectable for tests.
 */
export function formatRelativeTime(
  iso: string | null | undefined,
  language: Language,
  now: Date = new Date()
): string | null {
  if (!iso) return null
  const time = new Date(iso).getTime()
  if (Number.isNaN(time)) return null

  const seconds = Math.floor((now.getTime() - time) / 1000)
  if (seconds < MINUTE) return JUST_NOW[language]

  const rtf = new Intl.RelativeTimeFormat(localeFor(language), { numeric: 'auto' })
  if (seconds < HOUR) return rtf.format(-Math.floor(seconds / MINUTE), 'minute')
  if (seconds < DAY) return rtf.format(-Math.floor(seconds / HOUR), 'hour')
  if (seconds < MONTH) return rtf.format(-Math.floor(seconds / DAY), 'day')
  if (seconds < YEAR) return rtf.format(-Math.floor(seconds / MONTH), 'month')
  return rtf.format(-Math.floor(seconds / YEAR), 'year')
}
