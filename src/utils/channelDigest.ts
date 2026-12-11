import { translations } from '@/constants/translations'
import type { Language } from '@/providers/language'
import type { Channel, DigestContent, StarredSnippet } from '@/types/channel'
import type { Snippet } from '@/types/snippet'

export const DIGEST_STARRED_MAX = 5
export const DIGEST_FRESH_MAX = 10

const DAY_MS = 24 * 60 * 60 * 1000

export interface ChannelDigest {
  /** "Miami immigration: 4 starred, 12 new this week" */
  subject: string
  periodStart: string
  periodEnd: string
  /** Starred in the period (by `last_starred_at`), newest first, at most 5. */
  starred: StarredSnippet[]
  /** Recorded in the period and not already under starred, at most 10. Empty for "starred only". */
  fresh: Snippet[]
  /** Fresh rows beyond the 10 shown, among the rows that were loaded ("and N more"). */
  moreCount: number
  /** Nothing to say: no email would be sent. */
  isEmpty: boolean
  channelUrl: string
}

const inPeriod = (iso: string | null | undefined, start: number, end: number) => {
  if (!iso) return false
  const time = new Date(iso).getTime()
  return !Number.isNaN(time) && time > start && time <= end
}

/**
 * The email a person would get for a channel, built from data the channel page already has: the starred section
 * and page 0 of the feed. Period: the 24 hours (daily) or 7 days (weekly) up to `now`. Preview only; nothing sends.
 */
export function buildChannelDigest({
  channel,
  starred,
  latest,
  frequency,
  content,
  now,
  language,
  origin
}: {
  channel: Pick<Channel, 'id' | 'name'>
  starred: StarredSnippet[]
  latest: Snippet[]
  frequency: 'daily' | 'weekly'
  content: DigestContent
  now: Date
  language: Language
  origin: string
}): ChannelDigest {
  const t = translations[language].channels.digest
  const end = now.getTime()
  const start = end - (frequency === 'daily' ? DAY_MS : 7 * DAY_MS)

  const starredInPeriod = starred
    .filter(snippet => inPeriod(snippet.last_starred_at, start, end))
    .sort((a, b) => new Date(b.last_starred_at).getTime() - new Date(a.last_starred_at).getTime())
  const shownStarred = starredInPeriod.slice(0, DIGEST_STARRED_MAX)
  const starredIds = new Set(shownStarred.map(snippet => snippet.id))

  const freshInPeriod =
    content === 'starred'
      ? []
      : latest.filter(snippet => !starredIds.has(snippet.id) && inPeriod(snippet.recorded_at, start, end))
  const fresh = freshInPeriod.slice(0, DIGEST_FRESH_MAX)

  const period = frequency === 'daily' ? t.periodDaily : t.periodWeekly
  const subject =
    content === 'starred'
      ? t.subjectStarredOnly(channel.name, starredInPeriod.length, period)
      : t.subject(channel.name, starredInPeriod.length, freshInPeriod.length, period)

  return {
    subject,
    periodStart: new Date(start).toISOString(),
    periodEnd: now.toISOString(),
    starred: shownStarred,
    fresh,
    moreCount: Math.max(0, freshInPeriod.length - fresh.length),
    isEmpty: shownStarred.length === 0 && fresh.length === 0,
    channelUrl: `${origin.replace(/\/$/, '')}/channels/${channel.id}`
  }
}
